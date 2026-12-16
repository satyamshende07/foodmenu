
package com.example.foodmenu.controller;

import com.example.foodmenu.dto.UserProfileDTO;
import com.example.foodmenu.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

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
}
