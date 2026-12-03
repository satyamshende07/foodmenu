
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.Review;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface ReviewRepository extends MongoRepository<Review, String> {

    List<Review> findByFoodId(String foodId);

    List<Review> findByUserId(String userId);

    boolean existsByFoodIdAndUserId(String foodId, String userId);
}
