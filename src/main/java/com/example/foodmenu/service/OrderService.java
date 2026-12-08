
package com.example.foodmenu.service;

import com.example.foodmenu.dto.OrderTrackingDTO;
import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;

    public OrderService(
            OrderRepository orderRepository,
            UserRepository userRepository,
            EmailService emailService) {

        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
    }

    // Place a new order and send confirmation email
    public Order placeOrder(Order order, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        order.setUserId(user.getId());
        order.setOrderStatus("PENDING");
        order.setOrderDate(LocalDateTime.now());

        // Save order first
        Order savedOrder = orderRepository.save(order);

        // Send confirmation email
        if (user.getEmail() != null && !user.getEmail().isBlank()) {
            try {
                emailService.sendOrderConfirmation(
                        user.getEmail(),
                        savedOrder
                );

            } catch (Exception e) {
                System.err.println(
                        "Order email could not be sent: " + e.getMessage()
                );
            }
        }

        return savedOrder;
    }

    // Get all orders (Admin)
    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }

    // Get orders belonging to the logged-in customer
    public List<Order> getMyOrders(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        return orderRepository.findByUserId(user.getId());
    }

    // Track a specific order
    public OrderTrackingDTO trackOrder(
            String orderId,
            String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify order ownership
        if (!order.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot track another user's order"
            );
        }

        return new OrderTrackingDTO(
                order.getId(),
                order.getOrderStatus(),
                order.getOrderDate(),
                order.getTotalAmount()
        );
    }

    // Cancel an order
    public Order cancelOrder(String orderId, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify order ownership
        if (!order.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot cancel another user's order"
            );
        }

        // Only pending or confirmed orders can be cancelled
        if (!Set.of("PENDING", "CONFIRMED")
                .contains(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This order can no longer be cancelled"
            );
        }

        order.setOrderStatus("CANCELLED");

        return orderRepository.save(order);
    }

    // Update order status (Admin)
    public Order updateOrderStatus(String id, String status) {

        Set<String> validStatuses = Set.of(
                "PENDING",
                "CONFIRMED",
                "PREPARING",
                "OUT_FOR_DELIVERY",
                "DELIVERED",
                "CANCELLED"
        );

        if (!validStatuses.contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid order status"
            );
        }

        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        order.setOrderStatus(status);

        return orderRepository.save(order);
    }

    // Assign order to a delivery partner (Admin)
    public Order assignDeliveryPartner(
            String orderId,
            String deliveryPartnerId) {

        // Find the order
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Find the delivery partner
        User partner = userRepository.findById(deliveryPartnerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        // Verify that the selected user is a delivery partner
        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Selected user is not a delivery partner"
            );
        }

        // Prevent assignment of completed or cancelled orders
        if (Set.of("DELIVERED", "CANCELLED")
                .contains(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot assign a completed or cancelled order"
            );
        }

        // Check whether the assignment has changed
        boolean assignmentChanged =
                !partner.getId().equals(order.getDeliveryPartnerId());

        // Assign partner
        order.setDeliveryPartnerId(partner.getId());
        order.setDeliveryPartnerName(partner.getUsername());

        // Save the assigned order first
        Order savedOrder = orderRepository.save(order);

        // Send email only for a new or changed assignment
        if (assignmentChanged) {

            if (partner.getEmail() != null
                    && !partner.getEmail().isBlank()) {

                try {
                    emailService.sendDeliveryAssignmentNotification(
                            partner.getEmail(),
                            savedOrder,
                            partner.getUsername()
                    );

                    System.out.println(
                            "Delivery assignment email sent to: "
                                    + partner.getEmail()
                    );

                } catch (Exception e) {
                    System.err.println(
                            "Delivery assignment email could not be sent: "
                                    + e.getMessage()
                    );
                }

            } else {
                System.err.println(
                        "Delivery partner does not have a registered email."
                );
            }
        }

        return savedOrder;
    }

    // Get orders assigned to the logged-in delivery partner
    public List<Order> getMyAssignedOrders(String username) {

        User partner = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        // Verify delivery partner role
        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can access assigned orders"
            );
        }

        return orderRepository.findByDeliveryPartnerId(partner.getId());
    }

    // Update delivery status (Delivery Partner)
    public Order updateDeliveryStatus(
            String orderId,
            String username,
            String status) {

        User partner = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can update delivery status"
            );
        }

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify that this order belongs to the logged-in partner
        if (!partner.getId().equals(order.getDeliveryPartnerId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This order is not assigned to you"
            );
        }

        // Partners can only update these delivery statuses
        if (!Set.of("OUT_FOR_DELIVERY", "DELIVERED").contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid delivery status"
            );
        }

        // Enforce delivery status sequence
        if ("OUT_FOR_DELIVERY".equals(status)
                && !"PREPARING".equals(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only preparing orders can be marked out for delivery"
            );
        }

        if ("DELIVERED".equals(status)
                && !"OUT_FOR_DELIVERY".equals(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only out-for-delivery orders can be marked delivered"
            );
        }

        order.setOrderStatus(status);

        return orderRepository.save(order);
    }
}
