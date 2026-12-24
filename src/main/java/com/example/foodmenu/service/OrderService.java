package com.example.foodmenu.service;

import com.example.foodmenu.dto.OrderTrackingDTO;
import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.entity.OrderStatusHistory;
import com.example.foodmenu.dto.DeliveryOtpEvent;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.security.SecureRandom;
import java.time.LocalDateTime;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.scheduling.annotation.Scheduled;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final SimpMessagingTemplate messagingTemplate;
    private final PasswordEncoder passwordEncoder;

    private final SecureRandom secureRandom = new SecureRandom();

    public OrderService(
            OrderRepository orderRepository,
            UserRepository userRepository,
            EmailService emailService,
            SimpMessagingTemplate messagingTemplate,
            PasswordEncoder passwordEncoder) {

        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
        this.messagingTemplate = messagingTemplate;
        this.passwordEncoder = passwordEncoder;
    }

    // Validate scheduled delivery details
    private void validateScheduledDelivery(Order order) {

        String deliveryType = order.getDeliveryType();

        // Treat missing delivery type as NOW for older clients
        if (deliveryType == null || deliveryType.isBlank()) {
            order.setDeliveryType("NOW");
            deliveryType = "NOW";
        }

        if (!Set.of("NOW", "SCHEDULED").contains(deliveryType)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid delivery type. Choose NOW or SCHEDULED."
            );
        }

        // Immediate delivery does not need a scheduled date
        if ("NOW".equals(deliveryType)) {
            order.setScheduledDeliveryAt(null);
            return;
        }

        // Scheduled delivery requires a date and time
        if (order.getScheduledDeliveryAt() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please select a scheduled delivery date and time."
            );
        }

        // Require at least one hour of advance notice
        if (order.getScheduledDeliveryAt().isBefore(
                LocalDateTime.now().plusHours(1))) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Scheduled delivery must be at least one hour in advance."
            );
        }
    }

    // Place a new order and send confirmation email
    public Order placeOrder(Order order, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        order.setUserId(user.getId());
        validateScheduledDelivery(order);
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

    // Prevent scheduled orders from being processed too early
    private void validateScheduledOrderTime(Order order) {

        // Existing orders and immediate orders are not restricted
        if (!"SCHEDULED".equals(order.getDeliveryType())) {
            return;
        }

        if (order.getScheduledDeliveryAt() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Scheduled delivery time is missing."
            );
        }

        if (LocalDateTime.now().isBefore(order.getScheduledDeliveryAt())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This scheduled order cannot be processed before its delivery time."
            );
        }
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
        // Do not start processing a scheduled order early
        if (Set.of("PREPARING", "OUT_FOR_DELIVERY", "DELIVERED")
                .contains(status)) {
            validateScheduledOrderTime(order);
        }

        // Prevent admin from bypassing delivery OTP verification
        if ("DELIVERED".equals(status)
                && !Boolean.TRUE.equals(order.getDeliveryOtpVerified())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Delivery OTP must be verified before completing the order"
            );
        }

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

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));
        // Do not assign scheduled orders before their delivery time
        validateScheduledOrderTime(order);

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

        // Prevent assigning new orders to offline delivery partners
        if (assignmentChanged && !Boolean.TRUE.equals(partner.getIsAvailable())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This delivery partner is currently offline"
            );
        }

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

    // Generate and send delivery OTP to customer
    private void generateAndSendDeliveryOtp(Order order) {

        User customer = userRepository.findById(order.getUserId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer not found"
                ));

        if (customer.getEmail() == null || customer.getEmail().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer email is not available"
            );
        }

        // Generate a six-digit OTP
        int otpNumber = 100000 + secureRandom.nextInt(900000);
        String otp = String.valueOf(otpNumber);

        // Store only the hashed OTP
        order.setDeliveryOtpHash(passwordEncoder.encode(otp));

        // OTP expires after 10 minutes
        LocalDateTime expiryTime = LocalDateTime.now().plusMinutes(10);

        order.setDeliveryOtpExpiresAt(expiryTime);
        order.setDeliveryOtpLastSentAt(LocalDateTime.now());
        order.setDeliveryOtpVerified(false);

        // Save the OTP details
        orderRepository.save(order);

        // Send the same OTP through email
        emailService.sendDeliveryOtp(
                customer.getEmail(),
                otp,
                order.getId()
        );

        // Send OTP privately to the customer's WebSocket session
        DeliveryOtpEvent event = new DeliveryOtpEvent(
                order.getId(),
                otp,
                expiryTime,
                "Your delivery OTP is ready. Share it with the delivery partner."
        );

        messagingTemplate.convertAndSendToUser(
                customer.getUsername(),
                "/queue/orders/" + order.getId() + "/delivery-otp",
                event
        );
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

        List<Order> assignedOrders =
                orderRepository.findByDeliveryPartnerId(partner.getId());

        // Offline partners can access only past orders
        if (!Boolean.TRUE.equals(partner.getIsAvailable())) {
            return assignedOrders.stream()
                    .filter(order ->
                            "DELIVERED".equals(order.getOrderStatus())
                                    || "CANCELLED".equals(order.getOrderStatus())
                    )
                    .toList();
        }

        // Online partners can access all assigned orders
        return assignedOrders;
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



        // Verify delivery partner role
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
        // OTP verification is required before delivery completion
        if ("DELIVERED".equals(status)
                && !Boolean.TRUE.equals(order.getDeliveryOtpVerified())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Delivery OTP must be verified before completing the order"
            );
        }


        // Record status change with timestamp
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

    // Generate OTP when the delivery partner reaches the customer
    public Order reachedCustomer(String orderId, String username) {

        User partner = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can request a delivery OTP"
            );
        }

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        if (!partner.getId().equals(order.getDeliveryPartnerId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This order is not assigned to you"
            );
        }

        if (!"OUT_FOR_DELIVERY".equals(order.getOrderStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order must be out for delivery first"
            );
        }

        if (Boolean.TRUE.equals(order.getDeliveryCustomerReached())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer arrival has already been recorded. Use Resend OTP if needed."
            );
        }

        order.setDeliveryCustomerReached(true);

        generateAndSendDeliveryOtp(order);

        publishOrderUpdate(order);

        return order;
    }


    // Resend a fresh OTP after the customer has been reached
    public Order resendDeliveryOtp(String orderId, String username) {

        User partner = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can resend a delivery OTP"
            );
        }

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        if (!partner.getId().equals(order.getDeliveryPartnerId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This order is not assigned to you"
            );
        }

        if (!"OUT_FOR_DELIVERY".equals(order.getOrderStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order must be out for delivery"
            );
        }

        if (!Boolean.TRUE.equals(order.getDeliveryCustomerReached())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please mark Reached Customer first"
            );
        }

        if (Boolean.TRUE.equals(order.getDeliveryOtpVerified())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Delivery OTP has already been verified"
            );
        }

        LocalDateTime now = LocalDateTime.now();

        if (order.getDeliveryOtpLastSentAt() != null
                && now.isBefore(order.getDeliveryOtpLastSentAt().plusSeconds(60))) {

            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Please wait 60 seconds before requesting another OTP"
            );
        }

        // Generate a fresh OTP. The previous OTP becomes invalid.
        generateAndSendDeliveryOtp(order);

        return order;
    }


    // Verify delivery OTP (Delivery Partner)
    public Order verifyDeliveryOtp(
            String orderId,
            String username,
            String otp) {

        User partner = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        // Verify delivery partner role
        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can verify delivery OTP"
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

        // OTP can only be verified while the order is out for delivery
        if (!"OUT_FOR_DELIVERY".equals(order.getOrderStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "OTP can only be verified for out-for-delivery orders"
            );
        }

        if (Boolean.TRUE.equals(order.getDeliveryOtpVerified())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Delivery OTP has already been verified"
            );
        }

        if (otp == null || !otp.matches("\\d{6}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please enter a valid six-digit OTP"
            );
        }

        if (order.getDeliveryOtpHash() == null
                || order.getDeliveryOtpHash().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Delivery OTP is not available. Please request a new OTP"
            );
        }

        if (order.getDeliveryOtpExpiresAt() == null
                || LocalDateTime.now().isAfter(order.getDeliveryOtpExpiresAt())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Delivery OTP has expired"
            );
        }

        if (!passwordEncoder.matches(otp, order.getDeliveryOtpHash())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid delivery OTP"
            );
        }

        // Mark OTP as verified and remove the stored hash/expiry
        order.setDeliveryOtpVerified(true);
        order.setDeliveryOtpHash(null);
        order.setDeliveryOtpExpiresAt(null);

        Order savedOrder = orderRepository.save(order);

        // Notify customer tracking clients that OTP verification succeeded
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
    // Automatically release scheduled orders when their delivery time arrives
    @Scheduled(fixedDelay = 60000)
    public void releaseScheduledOrders() {

        LocalDateTime now = LocalDateTime.now();

        List<Order> orders = orderRepository.findAll();

        for (Order order : orders) {

            try {
                // Only process scheduled orders that are still pending
                if (!"SCHEDULED".equals(order.getDeliveryType())) {
                    continue;
                }

                if (!"PENDING".equals(order.getOrderStatus())) {
                    continue;
                }

                if (order.getScheduledDeliveryAt() == null) {
                    continue;
                }

                // Wait until the scheduled delivery time
                if (order.getScheduledDeliveryAt().isAfter(now)) {
                    continue;
                }

                // Release the order for admin processing
                recordStatusChange(order, "CONFIRMED");

                Order savedOrder = orderRepository.save(order);

                // Notify connected customer tracking clients
                publishOrderUpdate(savedOrder);

                System.out.println(
                        "Scheduled order released: " + savedOrder.getId()
                );

            } catch (Exception e) {
                System.err.println(
                        "Could not release scheduled order "
                                + order.getId() + ": " + e.getMessage()
                );
            }
        }
    }
}


