
package com.example.foodmenu.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "delivery_partner_ratings")
public class DeliveryPartnerRating {

    @Id
    private String id;

    // Order associated with this rating
    private String orderId;

    // Customer who submitted the rating
    private String userId;

    // Delivery partner being rated
    private String deliveryPartnerId;

    private String deliveryPartnerName;

    // Rating between 1 and 5
    private int rating;

    // Optional review message
    private String message;

    // Rating submission date
    private LocalDateTime createdAt;
}
