
package com.example.foodmenu.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DeliveryOtpEvent {

    private String orderId;

    private String otp;

    private LocalDateTime expiresAt;

    private String message;
}
