
package com.example.foodmenu.security;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.repository.DiningGroupRepository;
import java.security.Principal;


import io.jsonwebtoken.JwtException;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;

public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final DiningGroupRepository diningGroupRepository;
    private final OrderRepository orderRepository;

    public WebSocketAuthInterceptor(
            JwtService jwtService,
            UserRepository userRepository,
            DiningGroupRepository diningGroupRepository,
            OrderRepository orderRepository) {

        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.diningGroupRepository = diningGroupRepository;
        this.orderRepository = orderRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {

        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(
                        message,
                        StompHeaderAccessor.class
                );

        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        // Authenticate user when connecting
        if (StompCommand.CONNECT.equals(accessor.getCommand())) {

            String authHeader =
                    accessor.getFirstNativeHeader("Authorization");

            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                throw new MessageDeliveryException(
                        "Missing WebSocket authentication token"
                );
            }

            try {
                String token = authHeader.substring(7);
                String username = jwtService.extractUsername(token);

                User user = userRepository.findByUsername(username)
                        .orElseThrow(() ->
                                new MessageDeliveryException("User not found"));

                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(
                                user.getUsername(),
                                null,
                                List.of(
                                        new SimpleGrantedAuthority(
                                                "ROLE_" + user.getRole()
                                        )
                                )
                        );

                accessor.setUser(authentication);

            } catch (JwtException | IllegalArgumentException exception) {
                throw new MessageDeliveryException(
                        "Invalid or expired WebSocket token"
                );
            }
        }

        // Authorize subscriptions
        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {

            String destination = accessor.getDestination();

            if (destination == null) {
                throw new MessageDeliveryException(
                        "Subscription destination is required"
                );
            }


// Customer-only private delivery OTP subscription
            if (destination.startsWith("/user/queue/orders/")) {

                String[] parts = destination.split("/", -1);

                // Expected:
                // /user/queue/orders/{orderId}/delivery-otp
                boolean validOtpDestination =
                        parts.length == 6
                                && "".equals(parts[0])
                                && "user".equals(parts[1])
                                && "queue".equals(parts[2])
                                && "orders".equals(parts[3])
                                && !parts[4].isBlank()
                                && "delivery-otp".equals(parts[5]);

                if (!validOtpDestination) {
                    throw new MessageDeliveryException(
                            "Invalid delivery OTP subscription destination"
                    );
                }

                if (accessor.getUser() == null) {
                    throw new MessageDeliveryException(
                            "Authentication required"
                    );
                }

                String username = accessor.getUser().getName();

                User user = userRepository.findByUsername(username)
                        .orElseThrow(() ->
                                new MessageDeliveryException("User not found"));

                Order order = orderRepository.findById(parts[4])
                        .orElseThrow(() ->
                                new MessageDeliveryException("Order not found"));

                // Only the customer who owns this order can receive its OTP
                if (!user.getId().equals(order.getUserId())) {
                    throw new MessageDeliveryException(
                            "Only the customer who owns this order can receive its delivery OTP"
                    );
                }
            }

            // ==========================================
// SUPPORT WEBSOCKET SUBSCRIPTION
// ==========================================

            if ("/user/queue/support".equals(destination)) {

                Principal principal = accessor.getUser();

                if (principal == null) {
                    throw new MessageDeliveryException(
                            message,
                            "Unauthorized support WebSocket subscription."
                    );
                }

                User user = userRepository.findByUsername(principal.getName())
                        .orElseThrow(() -> new MessageDeliveryException(
                                message,
                                "User not found."
                        ));

                if (!"USER".equals(user.getRole())
                        && !"SUPPORT_AGENT".equals(user.getRole())
                        && !"ADMIN".equals(user.getRole())) {

                    throw new MessageDeliveryException(
                            message,
                            "You are not authorized to access support updates."
                    );
                }
            }


            // Order and live location subscription authorization
            if (destination.startsWith("/topic/orders/")) {

                String[] parts = destination.split("/", -1);

                // Supported destinations:
                // /topic/orders/{orderId}
                // /topic/orders/{orderId}/location

                boolean validOrderDestination =
                        parts.length == 4 &&
                                "topic".equals(parts[1]) &&
                                "orders".equals(parts[2]) &&
                                !parts[3].isBlank();

                boolean validLocationDestination =
                        parts.length == 5 &&
                                "topic".equals(parts[1]) &&
                                "orders".equals(parts[2]) &&
                                !parts[3].isBlank() &&
                                "location".equals(parts[4]);

                if (!validOrderDestination && !validLocationDestination) {
                    throw new MessageDeliveryException(
                            "Invalid order subscription destination"
                    );
                }

                if (accessor.getUser() == null) {
                    throw new MessageDeliveryException(
                            "Authentication required"
                    );
                }

                String username = accessor.getUser().getName();

                User user = userRepository.findByUsername(username)
                        .orElseThrow(() ->
                                new MessageDeliveryException("User not found"));

                Order order = orderRepository.findById(parts[3])
                        .orElseThrow(() ->
                                new MessageDeliveryException("Order not found"));

                boolean isAdmin =
                        "ADMIN".equalsIgnoreCase(user.getRole());

                boolean isCustomer =
                        user.getId().equals(order.getUserId());

                boolean isAssignedPartner =
                        "DELIVERY_PARTNER".equalsIgnoreCase(user.getRole())
                                && user.getId().equals(
                                order.getDeliveryPartnerId()
                        );

                if (!isAdmin && !isCustomer && !isAssignedPartner) {
                    throw new MessageDeliveryException(
                            "You are not allowed to track this order"
                    );
                }
            }

            // Keep existing Dining Group subscription authorization here
            // if your previous interceptor contained additional checks.
        }

        // Prevent clients from sending messages directly to broker topics
        if (StompCommand.SEND.equals(accessor.getCommand())) {

            String destination = accessor.getDestination();

            if (destination != null &&
                    destination.startsWith("/topic/")) {

                throw new MessageDeliveryException(
                        "Direct messages to topic destinations are not allowed"
                );
            }
        }

        return message;
    }
}
