
package com.example.foodmenu.service;

import com.example.foodmenu.dto.DeliveryLocationDTO;
import com.example.foodmenu.entity.DeliveryLocation;
import com.example.foodmenu.entity.Order;
import com.example.foodmenu.repository.DeliveryLocationRepository;
import com.example.foodmenu.repository.OrderRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
public class DeliveryLocationService {

    private final DeliveryLocationRepository deliveryLocationRepository;
    private final OrderRepository orderRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public DeliveryLocationService(
            DeliveryLocationRepository deliveryLocationRepository,
            OrderRepository orderRepository,
            SimpMessagingTemplate messagingTemplate) {

        this.deliveryLocationRepository = deliveryLocationRepository;
        this.orderRepository = orderRepository;
        this.messagingTemplate = messagingTemplate;
    }

    public DeliveryLocation updateLocation(
            DeliveryLocationDTO dto,
            String deliveryPartnerId) {

        // 1. Validate GPS coordinates
        if (!Double.isFinite(dto.getLatitude())
                || !Double.isFinite(dto.getLongitude())
                || dto.getLatitude() < -90
                || dto.getLatitude() > 90
                || dto.getLongitude() < -180
                || dto.getLongitude() > 180) {

            throw new IllegalArgumentException("Invalid GPS coordinates");
        }

        // 2. Find the order
        Order order = orderRepository.findById(dto.getOrderId())
                .orElseThrow(() ->
                        new RuntimeException("Order not found"));

        // 3. Check delivery partner assignment
        if (!deliveryPartnerId.equals(order.getDeliveryPartnerId())) {
            throw new RuntimeException(
                    "You are not assigned to this order");
        }

        // 4. Check order status
        if (!"OUT_FOR_DELIVERY".equalsIgnoreCase(order.getOrderStatus())) {
            throw new IllegalStateException(
                    "Order is not out for delivery");
        }

        // 5. Find existing location or create a new one
        DeliveryLocation location =
                deliveryLocationRepository
                        .findByOrderId(dto.getOrderId())
                        .orElseGet(DeliveryLocation::new);

        // 6. Update location details
        location.setOrderId(dto.getOrderId());
        location.setDeliveryPartnerId(deliveryPartnerId);
        location.setLatitude(dto.getLatitude());
        location.setLongitude(dto.getLongitude());
        location.setUpdatedAt(LocalDateTime.now());

        // Step 1: Save the latest location in MongoDB
        DeliveryLocation savedLocation =
                deliveryLocationRepository.save(location);

// Step 2: Broadcast the saved location to WebSocket subscribers
        messagingTemplate.convertAndSend(
                "/topic/orders/" + dto.getOrderId() + "/location",
                savedLocation
        );

// Step 3: Return the saved location
        return savedLocation;
    }
}
