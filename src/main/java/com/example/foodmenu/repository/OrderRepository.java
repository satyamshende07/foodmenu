
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.Order;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface OrderRepository extends MongoRepository<Order, String> {

    // Find orders belonging to a customer
    List<Order> findByUserId(String userId);

    // Find orders assigned to a delivery partner
    List<Order> findByDeliveryPartnerId(String deliveryPartnerId);

    // Find customer orders filtered by order status
    List<Order> findByUserIdAndOrderStatus(
            String userId,
            String orderStatus
    );
}
