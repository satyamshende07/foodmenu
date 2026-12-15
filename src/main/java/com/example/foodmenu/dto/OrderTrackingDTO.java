
package com.example.foodmenu.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import com.example.foodmenu.entity.OrderStatusHistory;
import java.util.List;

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

    // Delivery partner information
    private String deliveryPartnerId;

    private String deliveryPartnerName;

    private boolean deliveryPartnerAssigned;

    // Payment information
    private String paymentStatus;

    // Order status timeline
    private List<OrderStatusHistory> statusHistory;

    // Preserve the existing four-argument constructor
    public OrderTrackingDTO(
            String orderId,
            String orderStatus,
            LocalDateTime orderDate,
            double totalAmount) {

        this.orderId = orderId;
        this.orderStatus = orderStatus;
        this.orderDate = orderDate;
        this.totalAmount = totalAmount;
    }
}
