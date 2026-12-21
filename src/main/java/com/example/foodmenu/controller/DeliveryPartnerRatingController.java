
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.DeliveryPartnerRating;
import com.example.foodmenu.service.DeliveryPartnerRatingService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/delivery-partner-ratings")
@CrossOrigin(origins = "http://localhost:5173")
public class DeliveryPartnerRatingController {

    private final DeliveryPartnerRatingService ratingService;

    public DeliveryPartnerRatingController(
            DeliveryPartnerRatingService ratingService) {

        this.ratingService = ratingService;
    }

    // Submit a delivery partner rating
    @PostMapping
    public ResponseEntity<DeliveryPartnerRating> addRating(
            @RequestBody DeliveryPartnerRating rating,
            Authentication authentication) {

        DeliveryPartnerRating savedRating = ratingService.addRating(
                rating,
                authentication.getName()
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(savedRating);
    }

    // Get all delivery partner ratings (Admin)
    @GetMapping
    public ResponseEntity<List<DeliveryPartnerRating>> getAllRatings() {

        return ResponseEntity.ok(
                ratingService.getAllRatings()
        );
    }

    // Get ratings submitted by logged-in customer
    @GetMapping("/my-ratings")
    public ResponseEntity<List<DeliveryPartnerRating>> getMyRatings(
            Authentication authentication) {

        return ResponseEntity.ok(
                ratingService.getMyRatings(
                        authentication.getName()
                )
        );
    }

    // Get ratings received by the logged-in delivery partner
    @GetMapping("/received-ratings")
    public ResponseEntity<List<DeliveryPartnerRating>> getMyReceivedRatings(
            Authentication authentication) {

        return ResponseEntity.ok(
                ratingService.getMyReceivedRatings(
                        authentication.getName()
                )
        );
    }
}
