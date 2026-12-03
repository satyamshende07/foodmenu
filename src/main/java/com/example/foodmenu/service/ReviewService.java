
package com.example.foodmenu.service;

import com.example.foodmenu.dto.ReviewRequestDTO;
import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.Review;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.ReviewRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    public ReviewService(
            ReviewRepository reviewRepository,
            OrderRepository orderRepository,
            UserRepository userRepository) {

        this.reviewRepository = reviewRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
    }

    // Add a review
    public Review addReview(
            ReviewRequestDTO request,
            String username) {

        // Find logged-in customer
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        // Validate rating
        if (request.getRating() < 1 ||
                request.getRating() > 5) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rating must be between 1 and 5"
            );
        }

        // Check delivered orders
        List<Order> deliveredOrders =
                orderRepository.findByUserIdAndOrderStatus(
                        user.getId(),
                        "DELIVERED"
                );

        // Check whether customer ordered this food
        boolean foodWasDelivered = deliveredOrders.stream()
                .filter(order -> order.getItems() != null)
                .anyMatch(order ->
                        order.getItems().stream()
                                .anyMatch(item ->
                                        request.getFoodId().equals(
                                                item.getFoodId()
                                        )
                                )
                );

        if (!foodWasDelivered) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can review only food from delivered orders"
            );
        }

        // Prevent duplicate reviews
        if (reviewRepository.existsByFoodIdAndUserId(
                request.getFoodId(),
                user.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already reviewed this food"
            );
        }

        // Create review
        Review review = new Review();

        review.setFoodId(request.getFoodId());
        review.setUserId(user.getId());
        review.setCustomerName(user.getUsername());
        review.setRating(request.getRating());
        review.setComment(request.getComment());
        review.setReviewDate(LocalDateTime.now());

        return reviewRepository.save(review);
    }

    // Get reviews for a particular food
    public List<Review> getReviewsByFoodId(String foodId) {
        return reviewRepository.findByFoodId(foodId);
    }

    // Get reviews written by a customer
    public List<Review> getReviewsByUserId(String userId) {
        return reviewRepository.findByUserId(userId);
    }

    // Calculate average rating
    public double getAverageRating(String foodId) {

        List<Review> reviews =
                reviewRepository.findByFoodId(foodId);

        if (reviews.isEmpty()) {
            return 0.0;
        }

        double totalRating = reviews.stream()
                .mapToInt(Review::getRating)
                .sum();

        return Math.round(
                (totalRating / reviews.size()) * 10.0
        ) / 10.0;
    }
    // Get reviews of logged-in customer
    public List<Review> getReviewsByUsername(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        return reviewRepository.findByUserId(user.getId());
    }
}
