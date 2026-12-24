
package com.example.foodmenu.dto;

import jakarta.validation.constraints.NotBlank;

public record ForgotPasswordRequestDTO(
        @NotBlank(message = "Username is required")
        String username
) {}
