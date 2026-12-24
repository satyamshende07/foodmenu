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
import com.example.foodmenu.dto.ForgotPasswordRequestDTO;
import com.example.foodmenu.dto.VerifyOtpRequestDTO;
import com.example.foodmenu.dto.ResetPasswordRequestDTO;
import com.example.foodmenu.service.PasswordResetService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;

    public AuthController(AuthService authService, PasswordResetService passwordResetService) {
        this.authService = authService;
        this.passwordResetService = passwordResetService;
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

    @PostMapping("/forgot-password")
    public ResponseEntity<String> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequestDTO request) {

        return ResponseEntity.ok(
                passwordResetService.forgotPassword(request)
        );
    }

    @PostMapping("/verify-reset-otp")
    public ResponseEntity<String> verifyResetOtp(
            @Valid @RequestBody VerifyOtpRequestDTO request) {

        return ResponseEntity.ok(
                passwordResetService.verifyOtp(request)
        );
    }

    @PostMapping("/reset-password")
    public ResponseEntity<String> resetPassword(
            @Valid @RequestBody ResetPasswordRequestDTO request) {

        return ResponseEntity.ok(
                passwordResetService.resetPassword(request)
        );
    }

}