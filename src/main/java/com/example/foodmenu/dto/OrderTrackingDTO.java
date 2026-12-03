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
public class OrderTrackingDTO {

    private String orderId;

    private String orderStatus;

    private LocalDateTime orderDate;

    private double totalAmount;
}
