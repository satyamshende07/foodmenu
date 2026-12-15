
package com.example.foodmenu.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class FoodResponseDTO {

    private String id;

    private String name;

    private double price;

    private String category;

    private String foodType;

    private Integer preparationTime;
}
