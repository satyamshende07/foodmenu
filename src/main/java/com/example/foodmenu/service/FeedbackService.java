
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Feedback;
import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.User;

import com.example.foodmenu.repository.FeedbackRepository;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    public FeedbackService(
            FeedbackRepository feedbackRepository,
            OrderRepository orderRepository,
            UserRepository userRepository) {

        this.feedbackRepository = feedbackRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
    }

    // Submit feedback for a delivered order
    public Feedback addFeedback(
            Feedback feedback,
            String username) {

        // Find logged-in customer
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        // Validate order ID
        if (feedback.getOrderId() == null
                || feedback.getOrderId().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order ID is required"
            );
        }

        // Find order
        Order order = orderRepository.findById(feedback.getOrderId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify order ownership
        if (!user.getId().equals(order.getUserId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot submit feedback for another user's order"
            );
        }

        // Feedback is allowed only after delivery
        if (!"DELIVERED".equals(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Feedback can only be submitted after delivery"
            );
        }

        // Prevent duplicate feedback
        if (feedbackRepository.existsByOrderId(order.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Feedback has already been submitted for this order"
            );
        }

        // Validate rating
        if (feedback.getRating() < 1
                || feedback.getRating() > 5) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rating must be between 1 and 5"
            );
        }

        // Validate review message
        if (feedback.getMessage() == null
                || feedback.getMessage().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Feedback message cannot be empty"
            );
        }

        // Set trusted values from backend
        feedback.setId(null);
        feedback.setOrderId(order.getId());
        feedback.setUserId(user.getId());
        feedback.setCreatedAt(LocalDateTime.now());

        return feedbackRepository.save(feedback);
    }

    // Get all feedback (Admin)
    public List<Feedback> getAllFeedback() {

        return feedbackRepository.findAll();
    }

    // Get feedback submitted by a particular customer
    public List<Feedback> getMyFeedback(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        return feedbackRepository.findAllByUserId(user.getId());
    }
}
