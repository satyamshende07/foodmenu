
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.Feedback;
import com.example.foodmenu.service.FeedbackService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/feedback")
@CrossOrigin(origins = "http://localhost:5173")
public class FeedbackController {

    private final FeedbackService feedbackService;

    public FeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    // Submit feedback for a delivered order
    @PostMapping
    public ResponseEntity<Feedback> addFeedback(
            @RequestBody Feedback feedback,
            Authentication authentication) {

        Feedback savedFeedback = feedbackService.addFeedback(
                feedback,
                authentication.getName()
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(savedFeedback);
    }

    // Get all feedback (Admin)
    @GetMapping
    public ResponseEntity<List<Feedback>> getAllFeedback() {

        return ResponseEntity.ok(
                feedbackService.getAllFeedback()
        );
    }

    // Get feedback submitted by logged-in customer
    @GetMapping("/my-feedback")
    public ResponseEntity<List<Feedback>> getMyFeedback(
            Authentication authentication) {

        return ResponseEntity.ok(
                feedbackService.getMyFeedback(
                        authentication.getName()
                )
        );
    }
}
