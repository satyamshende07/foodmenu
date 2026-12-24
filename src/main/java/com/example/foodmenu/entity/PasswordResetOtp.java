
package com.example.foodmenu.entity;

import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@Document(collection = "password_reset_otps")
public class PasswordResetOtp {

    @Id
    private String id;

    private String email;

    private String otpHash;

    private LocalDateTime otpExpiry;

    private int verificationAttempts;

    private LocalDateTime lastSentAt;

    private boolean verified;

    private String resetTokenHash;

    private LocalDateTime resetTokenExpiry;

    private LocalDateTime createdAt;
}
