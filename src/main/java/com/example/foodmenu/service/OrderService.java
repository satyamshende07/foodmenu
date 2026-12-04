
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
}
