
package com.example.foodmenu.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class SupportConversationDetailsDTO {

    private String conversationId;
    private String conversationStatus;
    private String supportMode;

    // Customer details
    private String customerId;
    private String username;
    private String email;
    private String customerName;
    private String mobileNumber;

    // Order details
    private String orderId;
    private String address;
    private String paymentMethod;
    private String paymentStatus;
    private double totalAmount;
    private String orderStatus;
    private LocalDateTime orderDate;

    private List<OrderItemDTO> items;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OrderItemDTO {

        private String foodId;
        private String foodName;
        private double price;
        private int quantity;
    }
}
