
package com.example.foodmenu.controller;

import com.example.foodmenu.dto.DeliveryLocationDTO;
import com.example.foodmenu.entity.DeliveryLocation;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.service.DeliveryLocationService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/delivery")
public class DeliveryLocationController {

    private final DeliveryLocationService deliveryLocationService;
    private final UserRepository userRepository;

    public DeliveryLocationController(
            DeliveryLocationService deliveryLocationService,
            UserRepository userRepository) {

        this.deliveryLocationService = deliveryLocationService;
        this.userRepository = userRepository;
    }

    @PostMapping("/orders/{orderId}/location")
    public ResponseEntity<DeliveryLocation> updateLocation(
            @PathVariable String orderId,
            @RequestBody DeliveryLocationDTO dto) {

        // 1. Get authenticated user
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        String username = authentication.getName();

        // 2. Find user from MongoDB
        User user = userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new RuntimeException("User not found"));

        // 3. Check delivery partner role
        if (!"DELIVERY_PARTNER".equalsIgnoreCase(user.getRole())) {
            return ResponseEntity.status(403).build();
        }

        // 4. Ensure URL order ID matches DTO order ID
        if (!orderId.equals(dto.getOrderId())) {
            return ResponseEntity.badRequest().build();
        }

        // 5. Update location through service
        DeliveryLocation location =
                deliveryLocationService.updateLocation(
                        dto,
                        user.getId()
                );

        return ResponseEntity.ok(location);
    }
}
