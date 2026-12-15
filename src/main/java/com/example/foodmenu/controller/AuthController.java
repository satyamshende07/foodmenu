package com.example.foodmenu.controller;

import com.example.foodmenu.dto.RegisterRequestDTO;
import com.example.foodmenu.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import com.example.foodmenu.dto.LoginRequestDTO;
import com.example.foodmenu.dto.LoginResponseDTO;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import com.example.foodmenu.dto.UserProfileDTO;
import com.example.foodmenu.dto.UpdateUsernameRequestDTO;
import com.example.foodmenu.dto.UpdateUsernameResponseDTO;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import com.example.foodmenu.dto.ChangePasswordRequestDTO;


@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public String register(@RequestBody RegisterRequestDTO request) {

        authService.register(request);

        return "User registered successfully";
    }
    @PostMapping("/login")
    public LoginResponseDTO login(@RequestBody LoginRequestDTO request) {

        return authService.login(request);
    }
    @GetMapping("/profile")
    public UserProfileDTO getProfile(Authentication authentication) {
        return authService.getUserProfile(authentication.getName());
    }

    @PutMapping("/update-username")
    public ResponseEntity<UpdateUsernameResponseDTO> updateUsername(
            Authentication authentication,
            @RequestBody UpdateUsernameRequestDTO request) {

        UpdateUsernameResponseDTO response =
                authService.updateUsername(
                        authentication.getName(),
                        request
                );

        return ResponseEntity.ok(response);
    }

    @PutMapping("/change-password")
    public ResponseEntity<String> changePassword(
            Authentication authentication,
            @RequestBody ChangePasswordRequestDTO request) {

        authService.changePassword(
                authentication.getName(),
                request
        );

        return ResponseEntity.ok("Password changed successfully");
    }

}