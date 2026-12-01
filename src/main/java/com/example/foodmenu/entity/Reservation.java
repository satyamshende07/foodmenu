
package com.example.foodmenu.entity;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;
import java.time.LocalTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "reservations")
public class Reservation {

    @Id
    private String id;

    private String customerName;
    private String mobileNumber;
    private String email;

    private LocalDate reservationDate;
    private LocalTime reservationTime;

    private int guests;
    private String specialRequest;

    private String status;

    // Customer notification details
    private String notificationMessage;
    private String rejectionReason;

    // Alternative reservation suggestion
    private LocalDate suggestedDate;
    private LocalTime suggestedTime;

    // Payment details
    private Double reservationFee;
    private String paymentStatus;
}
