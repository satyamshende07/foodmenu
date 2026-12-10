
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.DeliveryLocation;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface DeliveryLocationRepository
        extends MongoRepository<DeliveryLocation, String> {

    Optional<DeliveryLocation> findByOrderId(String orderId);

}

