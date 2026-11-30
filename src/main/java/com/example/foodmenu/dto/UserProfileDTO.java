package com.example.foodmenu.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class UserProfileDTO {

    private String id;
    private String username;
    private String role;
}