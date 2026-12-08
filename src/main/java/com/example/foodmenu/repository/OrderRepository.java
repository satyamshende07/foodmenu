
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.Order;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface OrderRepository extends MongoRepository<Order, String> {

    List<Order> findByUserIdAndOrderStatus(
            String userId,
            String orderStatus
    );

    List<Order> findByUserId(String userId);

    List<Order> findByDeliveryPartnerId(String deliveryPartnerId);

}
