
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.Feedback;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface FeedbackRepository extends MongoRepository<Feedback, String> {

    // Check whether feedback already exists for an order
    boolean existsByOrderId(String orderId);

    // Find feedback associated with an order
    Optional<Feedback> findByOrderId(String orderId);

    // Find all feedback submitted by a customer
    List<Feedback> findAllByUserId(String userId);

}
