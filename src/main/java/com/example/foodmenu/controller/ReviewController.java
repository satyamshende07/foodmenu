
package com.example.foodmenu.controller;

import com.example.foodmenu.dto.ReviewRequestDTO;
import com.example.foodmenu.entity.Review;
import com.example.foodmenu.service.ReviewService;

import jakarta.validation.Valid;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    // Add review by logged-in customer
    @PostMapping
    public Review addReview(
            @Valid @RequestBody ReviewRequestDTO request,
            Authentication authentication) {

        return reviewService.addReview(
                request,
                authentication.getName()
        );
    }

    // Get reviews for a food item
    @GetMapping("/food/{foodId}")
    public List<Review> getReviewsByFoodId(
            @PathVariable String foodId) {

        return reviewService.getReviewsByFoodId(foodId);
    }

    // Get average rating
    @GetMapping("/food/{foodId}/average")
    public double getAverageRating(
            @PathVariable String foodId) {

        return reviewService.getAverageRating(foodId);
    }

    // Get reviews of logged-in customer
    @GetMapping("/my-reviews")
    public List<Review> getMyReviews(
            Authentication authentication) {

        return reviewService.getReviewsByUsername(
                authentication.getName()
        );
    }
}
