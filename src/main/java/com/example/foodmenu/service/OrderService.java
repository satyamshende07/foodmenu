
package com.example.foodmenu.service;

import com.example.foodmenu.dto.OrderTrackingDTO;
import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.entity.OrderStatusHistory;
import java.util.ArrayList;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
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
    private final SimpMessagingTemplate messagingTemplate;

    public OrderService(
            OrderRepository orderRepository,
            UserRepository userRepository,
            EmailService emailService,
            SimpMessagingTemplate messagingTemplate) {

        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
        this.messagingTemplate = messagingTemplate;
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

        order.setStatusHistory(new ArrayList<>());
        order.getStatusHistory().add(
                new OrderStatusHistory("PENDING", LocalDateTime.now())
        );

        order.setPaymentStatus("PENDING");
        order.setOrderDate(LocalDateTime.now());
        order.setFeedbackEmailSent(false);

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
                        "Order email could not be sent: "
                                + e.getMessage()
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

        return createTrackingDTO(order);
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

        recordStatusChange(order, "CANCELLED");

        Order savedOrder = orderRepository.save(order);

        // Publish real-time order update
        publishOrderUpdate(savedOrder);

        return savedOrder;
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

        recordStatusChange(order, status);

        // Save updated order
        Order savedOrder = orderRepository.save(order);

        // Send feedback email when order is delivered
        if ("DELIVERED".equals(savedOrder.getOrderStatus())) {

            sendFeedbackEmailIfNeeded(savedOrder);
        }

        // Publish real-time order update
        publishOrderUpdate(savedOrder);

        return savedOrder;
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

        // Verify delivery partner role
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

        // Check whether assignment has changed
        boolean assignmentChanged =
                !partner.getId().equals(order.getDeliveryPartnerId());

        // Assign partner
        order.setDeliveryPartnerId(partner.getId());
        order.setDeliveryPartnerName(partner.getUsername());

        // Save assigned order first
        Order savedOrder = orderRepository.save(order);

        if (assignmentChanged) {

            // Send assignment email to delivery partner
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

            // Notify customer about assigned delivery partner
            publishOrderUpdate(savedOrder);

            System.out.println(
                    "Delivery partner assigned to order: "
                            + savedOrder.getId()
                            + " - Partner: "
                            + savedOrder.getDeliveryPartnerName()
            );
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

        // Verify order assignment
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

        recordStatusChange(order, status);

        // Save updated order
        Order savedOrder = orderRepository.save(order);

        // Send feedback email after delivery
        if ("DELIVERED".equals(savedOrder.getOrderStatus())) {

            sendFeedbackEmailIfNeeded(savedOrder);
        }

        // Publish real-time order update
        publishOrderUpdate(savedOrder);

        return savedOrder;
    }

    // Mark COD order as paid (Delivery Partner)
    public Order markOrderAsPaid(String orderId, String username) {

        User partner = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        // Verify delivery partner role
        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can mark orders as paid"
            );
        }

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify order assignment
        if (!partner.getId().equals(order.getDeliveryPartnerId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This order is not assigned to you"
            );
        }

        // Only Cash on Delivery orders can be marked paid here
        if (!"COD".equals(order.getPaymentMethod())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only Cash on Delivery orders can be marked paid"
            );
        }

        // Allow payment confirmation only during or after delivery
        if (!Set.of("OUT_FOR_DELIVERY", "DELIVERED")
                .contains(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment can only be confirmed during or after delivery"
            );
        }

        // Prevent duplicate payment confirmation
        if ("PAID".equals(order.getPaymentStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This order is already marked as paid"
            );
        }

        order.setPaymentStatus("PAID");

        Order savedOrder = orderRepository.save(order);

        // Notify customer about payment update
        publishOrderUpdate(savedOrder);

        return savedOrder;
    }

    // Record order status changes with timestamps
    private void recordStatusChange(Order order, String status) {

        if (order.getStatusHistory() == null) {
            order.setStatusHistory(new ArrayList<>());
        }

        order.setOrderStatus(status);

        order.getStatusHistory().add(
                new OrderStatusHistory(status, LocalDateTime.now())
        );
    }

    // Create tracking DTO containing order and delivery partner information
    private OrderTrackingDTO createTrackingDTO(Order order) {

        return new OrderTrackingDTO(
                order.getId(),
                order.getOrderStatus(),
                order.getOrderDate(),
                order.getTotalAmount(),
                order.getDeliveryPartnerId(),
                order.getDeliveryPartnerName(),
                order.getDeliveryPartnerId() != null,
                order.getPaymentStatus(),
                order.getStatusHistory()
        );
    }

    // Publish order updates to connected WebSocket clients
    private void publishOrderUpdate(Order order) {

        OrderTrackingDTO trackingUpdate = createTrackingDTO(order);

        String destination =
                "/topic/orders/" + order.getId();

        try {

            messagingTemplate.convertAndSend(
                    destination,
                    trackingUpdate
            );

            System.out.println(
                    "Real-time order update sent: "
                            + order.getId()
                            + " - Status: "
                            + order.getOrderStatus()
                            + " - Delivery Partner: "
                            + order.getDeliveryPartnerName()
            );

        } catch (Exception e) {

            System.err.println(
                    "WebSocket notification could not be sent: "
                            + e.getMessage()
            );
        }
    }

    // Send feedback email only once after successful delivery
    private void sendFeedbackEmailIfNeeded(Order order) {

        // Verify that order is delivered
        if (!"DELIVERED".equals(order.getOrderStatus())) {
            return;
        }

        // Prevent duplicate feedback emails
        if (Boolean.TRUE.equals(order.getFeedbackEmailSent())) {

            System.out.println(
                    "Feedback email already sent for order: "
                            + order.getId()
            );

            return;
        }

        try {

            // Find the customer
            if (order.getUserId() == null
                    || order.getUserId().isBlank()) {

                System.err.println(
                        "Customer ID missing for order: "
                                + order.getId()
                );

                return;
            }

            User customer = userRepository.findById(order.getUserId())
                    .orElse(null);

            if (customer == null) {

                System.err.println(
                        "Customer not found for order: "
                                + order.getId()
                );

                return;
            }

            // Check customer email
            if (customer.getEmail() == null
                    || customer.getEmail().isBlank()) {

                System.err.println(
                        "Customer email not available for order: "
                                + order.getId()
                );

                return;
            }

            // Send feedback invitation email
            emailService.sendDeliveryFeedbackRequest(
                    customer.getEmail(),
                    order
            );

            // Mark feedback email as sent only after successful sending
            order.setFeedbackEmailSent(true);

            orderRepository.save(order);

            System.out.println(
                    "Feedback invitation sent to customer: "
                            + customer.getEmail()
            );

        } catch (Exception e) {

            System.err.println(
                    "Feedback invitation email failed for order "
                            + order.getId()
                            + ": "
                            + e.getMessage()
            );
        }
    }
}
