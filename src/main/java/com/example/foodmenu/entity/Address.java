
package com.example.foodmenu.entity;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "addresses")
public class Address {

    @Id
    private String id;

    private String userId;

    private String label;

    private String fullName;

    private String mobileNumber;

    private String houseNumber;

    private String street;

    private String landmark;

    private String city;

    private String state;

    private String pincode;

    private boolean defaultAddress;
}
