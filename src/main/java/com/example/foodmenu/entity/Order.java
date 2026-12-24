
package com.example.foodmenu.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.List;
import java.util.ArrayList;

@Document(collection = "orders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Order {

    @Id
    private String id;

    private String userId;

    private String customerName;

    private String mobileNumber;

    private String address;

    private String deliveryPartnerId;

    private String deliveryPartnerName;

    // Delivery OTP verification
    @JsonIgnore
    private String deliveryOtpHash;

    @JsonIgnore
    private LocalDateTime deliveryOtpExpiresAt;

    private Boolean deliveryOtpVerified = false;

    // Delivery arrival and OTP resend tracking
    private Boolean deliveryCustomerReached = false;

    @JsonIgnore
    private LocalDateTime deliveryOtpLastSentAt;

    private String paymentMethod;

    private String paymentStatus = "PENDING";

    private List<OrderItem> items;

    private double totalAmount;

    private String orderStatus;

    private List<OrderStatusHistory> statusHistory = new ArrayList<>();

    private LocalDateTime orderDate;

    // Scheduled delivery details
    private String deliveryType = "NOW"; // NOW or SCHEDULED

    private LocalDateTime scheduledDeliveryAt;

    // Tracks whether the feedback invitation email was sent
    private Boolean feedbackEmailSent = false;
}

