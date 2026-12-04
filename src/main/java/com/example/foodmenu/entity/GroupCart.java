
package com.example.foodmenu.entity;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "group_carts")
public class GroupCart {

    @Id
    private String id;

    private String groupCode;

    private List<GroupCartItem> items = new ArrayList<>();

    private double totalAmount;

    private LocalDateTime updatedAt;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GroupCartItem {

        private String foodId;

        private String foodName;

        private double price;

        private int quantity;

        private String addedByUserId;

        private String addedByUsername;
    }
}
