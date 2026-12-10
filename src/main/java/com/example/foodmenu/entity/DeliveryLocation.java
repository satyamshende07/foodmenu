
package com.example.foodmenu.entity;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Document(collection = "delivery_locations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DeliveryLocation {

    @Id
    private String id;

    private String orderId;

    private String deliveryPartnerId;

    private double latitude;

    private double longitude;

    private LocalDateTime updatedAt;
}
