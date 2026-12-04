
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.Address;
import com.example.foodmenu.service.AddressService;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/addresses")
public class AddressController {

    private final AddressService addressService;

    public AddressController(AddressService addressService) {
        this.addressService = addressService;
    }

    // Get all addresses of logged-in user
    @GetMapping
    public List<Address> getMyAddresses(
            Authentication authentication) {

        return addressService.getMyAddresses(
                authentication.getName()
        );
    }

    // Add new address
    @PostMapping
    public Address addAddress(
            @RequestBody Address address,
            Authentication authentication) {

        return addressService.addAddress(
                address,
                authentication.getName()
        );
    }

    // Update existing address
    @PutMapping("/{id}")
    public Address updateAddress(
            @PathVariable String id,
            @RequestBody Address address,
            Authentication authentication) {

        return addressService.updateAddress(
                id,
                address,
                authentication.getName()
        );
    }

    // Set default address
    @PutMapping("/{id}/default")
    public Address setDefaultAddress(
            @PathVariable String id,
            Authentication authentication) {

        return addressService.setDefaultAddress(
                id,
                authentication.getName()
        );
    }

    // Delete address
    @DeleteMapping("/{id}")
    public String deleteAddress(
            @PathVariable String id,
            Authentication authentication) {

        addressService.deleteAddress(
                id,
                authentication.getName()
        );

        return "Address deleted successfully";
    }
}
