
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.DeliveryPartnerRating;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface DeliveryPartnerRatingRepository
        extends MongoRepository<DeliveryPartnerRating, String> {

    // Prevent duplicate delivery partner ratings for an order
    boolean existsByOrderId(String orderId);

    // Find all ratings submitted by a customer
    List<DeliveryPartnerRating> findAllByUserId(String userId);

    // Find all ratings received by a delivery partner
    List<DeliveryPartnerRating> findAllByDeliveryPartnerId(
            String deliveryPartnerId
    );
}
