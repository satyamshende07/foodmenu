
package com.example.foodmenu.controller;

import com.example.foodmenu.dto.UserProfileDTO;
import com.example.foodmenu.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.example.foodmenu.dto.CreateDeliveryPartnerRequestDTO;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public List<UserProfileDTO> getAllUsers() {
        return userService.getAllUsers();
    }

    // Get logged-in delivery partner availability
    @GetMapping("/availability")
    public boolean getAvailability(Authentication authentication) {

        String username = authentication.getName();

        return userService.getAvailability(username);
    }

    // Update logged-in delivery partner availability
    @PutMapping("/availability")
    public boolean updateAvailability(
            @RequestParam boolean available,
            Authentication authentication) {

        String username = authentication.getName();

        return userService.updateAvailability(username, available);
    }

    // Get logged-in support agent availability
    @GetMapping("/support-agents/availability")
    public boolean getSupportAvailability(Authentication authentication) {

        return userService.getSupportAvailability(
                authentication.getName()
        );
    }

    // Update logged-in support agent availability
    @PutMapping("/support-agents/availability")
    public boolean updateSupportAvailability(
            @RequestParam boolean available,
            Authentication authentication
    ) {

        return userService.updateSupportAvailability(
                authentication.getName(),
                available
        );
    }


    // Create Support Agent (Admin only)
    @PostMapping("/support-agents")
    public ResponseEntity<UserProfileDTO> createSupportAgent(
            @RequestBody CreateDeliveryPartnerRequestDTO request
    ) {

        UserProfileDTO agent =
                userService.createSupportAgent(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(agent);
    }

    @PutMapping("/{userId}/role")
    public ResponseEntity<UserProfileDTO> assignSupportAgent(
            @PathVariable String userId,
            Authentication authentication
    ) {
        UserProfileDTO updatedUser =
                userService.assignSupportAgent(userId);

        return ResponseEntity.ok(updatedUser);
    }
}
