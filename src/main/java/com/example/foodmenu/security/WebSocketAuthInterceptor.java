
package com.example.foodmenu.security;

import com.example.foodmenu.entity.DiningGroup;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.DiningGroupRepository;
import com.example.foodmenu.repository.UserRepository;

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
import java.util.Locale;

public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final DiningGroupRepository diningGroupRepository;

    public WebSocketAuthInterceptor(
            JwtService jwtService,
            UserRepository userRepository,
            DiningGroupRepository diningGroupRepository) {

        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.diningGroupRepository = diningGroupRepository;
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

        // Authenticate the user when the WebSocket connects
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

        // Verify group membership before allowing cart or voting subscriptions
        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {

            String destination = accessor.getDestination();

            if (destination != null &&
                    destination.startsWith("/topic/groups/")) {

                String[] parts = destination.split("/");

                if (parts.length != 5 ||
                        !("cart".equals(parts[4]) ||
                                "votes".equals(parts[4]))) {

                    throw new MessageDeliveryException(
                            "Invalid subscription destination"
                    );
                }

                String groupCode = parts[3].toUpperCase(Locale.ROOT);

                if (accessor.getUser() == null) {
                    throw new MessageDeliveryException(
                            "Authentication required"
                    );
                }

                String username = accessor.getUser().getName();

                User user = userRepository.findByUsername(username)
                        .orElseThrow(() ->
                                new MessageDeliveryException("User not found"));

                DiningGroup group = diningGroupRepository
                        .findByGroupCode(groupCode)
                        .orElseThrow(() ->
                                new MessageDeliveryException("Group not found"));

                boolean isMember = group.getMembers().stream()
                        .anyMatch(member ->
                                member.getUserId().equals(user.getId()));

                if (!isMember || !"OPEN".equalsIgnoreCase(group.getStatus())) {
                    throw new MessageDeliveryException(
                            "You are not allowed to access this group's cart or votes"
                    );
                }
            }
        }

        // Clients must not send messages directly to broker topics
        if (StompCommand.SEND.equals(accessor.getCommand())) {

            String destination = accessor.getDestination();

            if (destination != null && destination.startsWith("/topic/")) {
                throw new MessageDeliveryException(
                        "Direct messages to topic destinations are not allowed"
                );
            }
        }

        return message;
    }
}
