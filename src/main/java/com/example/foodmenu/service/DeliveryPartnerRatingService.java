
package com.example.foodmenu.service;

import com.example.foodmenu.entity.DeliveryPartnerRating;
import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.User;

import com.example.foodmenu.repository.DeliveryPartnerRatingRepository;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class DeliveryPartnerRatingService {

    private final DeliveryPartnerRatingRepository ratingRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    public DeliveryPartnerRatingService(
            DeliveryPartnerRatingRepository ratingRepository,
            OrderRepository orderRepository,
            UserRepository userRepository) {

        this.ratingRepository = ratingRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
    }

    // Submit a rating for a delivery partner
    public DeliveryPartnerRating addRating(
            DeliveryPartnerRating rating,
            String username) {

        // Find logged-in customer
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        // Validate order ID
        if (rating.getOrderId() == null
                || rating.getOrderId().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order ID is required"
            );
        }

        // Find order
        Order order = orderRepository.findById(rating.getOrderId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify order ownership
        if (!user.getId().equals(order.getUserId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot rate another customer's order"
            );
        }

        // Rating is allowed only after delivery
        if (!"DELIVERED".equals(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You can rate the delivery partner only after delivery"
            );
        }

        // Verify delivery partner assignment
        if (order.getDeliveryPartnerId() == null
                || order.getDeliveryPartnerId().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "No delivery partner is assigned to this order"
            );
        }

        // Prevent duplicate rating
        if (ratingRepository.existsByOrderId(order.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Delivery partner rating already submitted for this order"
            );
        }

        // Validate rating
        if (rating.getRating() < 1
                || rating.getRating() > 5) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rating must be between 1 and 5"
            );
        }

        // Set trusted values from backend
        rating.setId(null);
        rating.setOrderId(order.getId());
        rating.setUserId(user.getId());
        rating.setDeliveryPartnerId(order.getDeliveryPartnerId());
        rating.setDeliveryPartnerName(order.getDeliveryPartnerName());
        rating.setCreatedAt(LocalDateTime.now());

        return ratingRepository.save(rating);
    }

    // Get all delivery partner ratings (Admin)
    public List<DeliveryPartnerRating> getAllRatings() {

        return ratingRepository.findAll();
    }

    // Get ratings submitted by a particular customer
    public List<DeliveryPartnerRating> getMyRatings(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        return ratingRepository.findAllByUserId(user.getId());
    }

    // Get ratings received by the logged-in delivery partner
    public List<DeliveryPartnerRating> getMyReceivedRatings(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        // Ensure only delivery partners can access this method
        if (!"DELIVERY_PARTNER".equals(user.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can view received ratings"
            );
        }

        return ratingRepository.findAllByDeliveryPartnerId(user.getId());
    }
}
