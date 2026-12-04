
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.GroupCart;
import com.example.foodmenu.service.GroupCartService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/dining-groups/{groupCode}/cart")
public class GroupCartController {

    private final GroupCartService groupCartService;

    public GroupCartController(GroupCartService groupCartService) {
        this.groupCartService = groupCartService;
    }

    // Add food to shared group cart
    @PostMapping("/add/{foodId}")
    @ResponseStatus(HttpStatus.CREATED)
    public GroupCart addFoodToGroup(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            @RequestParam(defaultValue = "1") int quantity,
            Authentication authentication) {

        return groupCartService.addFoodToGroup(
                groupCode,
                foodId,
                quantity,
                authentication.getName()
        );
    }

    // Get shared group cart
    @GetMapping
    public GroupCart getGroupCart(
            @PathVariable String groupCode,
            Authentication authentication) {

        return groupCartService.getGroupCart(
                groupCode,
                authentication.getName()
        );
    }

    // Update food quantity
    @PutMapping("/update/{foodId}")
    public GroupCart updateQuantity(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            @RequestParam int quantity,
            Authentication authentication) {

        return groupCartService.updateQuantity(
                groupCode,
                foodId,
                quantity,
                authentication.getName()
        );
    }

    // Remove food from cart
    @DeleteMapping("/remove/{foodId}")
    public GroupCart removeFood(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            Authentication authentication) {

        return groupCartService.removeFood(
                groupCode,
                foodId,
                authentication.getName()
        );
    }
}
