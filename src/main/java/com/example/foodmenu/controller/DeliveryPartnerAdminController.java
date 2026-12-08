
package com.example.foodmenu.controller;

import com.example.foodmenu.dto.CreateDeliveryPartnerRequestDTO;
import com.example.foodmenu.dto.UserProfileDTO;
import com.example.foodmenu.service.AuthService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin/delivery-partners")
public class DeliveryPartnerAdminController {

    private final AuthService authService;

    public DeliveryPartnerAdminController(AuthService authService) {
        this.authService = authService;
    }

    // Create Delivery Partner
    @PostMapping
    public ResponseEntity<UserProfileDTO> createDeliveryPartner(
            @RequestBody CreateDeliveryPartnerRequestDTO request) {

        UserProfileDTO response =
                authService.createDeliveryPartner(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // Get All Delivery Partners
    @GetMapping
    public ResponseEntity<List<UserProfileDTO>> getAllDeliveryPartners() {

        List<UserProfileDTO> partners =
                authService.getAllDeliveryPartners();

        return ResponseEntity.ok(partners);
    }


}
