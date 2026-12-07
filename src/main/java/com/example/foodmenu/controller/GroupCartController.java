
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.GroupCart;
import com.example.foodmenu.service.GroupCartService;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/dining-groups/{groupCode}/cart")
public class GroupCartController {

    private final GroupCartService groupCartService;
    private final SimpMessagingTemplate messagingTemplate;

    public GroupCartController(
            GroupCartService groupCartService,
            SimpMessagingTemplate messagingTemplate) {

        this.groupCartService = groupCartService;
        this.messagingTemplate = messagingTemplate;
    }

    // Add food and broadcast updated cart
    @PostMapping("/add/{foodId}")
    @ResponseStatus(HttpStatus.CREATED)
    public GroupCart addFoodToGroup(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            @RequestParam(defaultValue = "1") int quantity,
            Authentication authentication) {

        GroupCart updatedCart = groupCartService.addFoodToGroup(
                groupCode,
                foodId,
                quantity,
                authentication.getName()
        );

        broadcastCart(groupCode, updatedCart);

        return updatedCart;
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

    // Update quantity and broadcast updated cart
    @PutMapping("/update/{foodId}")
    public GroupCart updateQuantity(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            @RequestParam int quantity,
            Authentication authentication) {

        GroupCart updatedCart = groupCartService.updateQuantity(
                groupCode,
                foodId,
                quantity,
                authentication.getName()
        );

        broadcastCart(groupCode, updatedCart);

        return updatedCart;
    }

    // Remove food and broadcast updated cart
    @DeleteMapping("/remove/{foodId}")
    public GroupCart removeFood(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            Authentication authentication) {

        GroupCart updatedCart = groupCartService.removeFood(
                groupCode,
                foodId,
                authentication.getName()
        );

        broadcastCart(groupCode, updatedCart);

        return updatedCart;
    }

    // Broadcast updated cart to all group members
    private void broadcastCart(String groupCode, GroupCart updatedCart) {

        String destination =
                "/topic/groups/" + groupCode.toUpperCase() + "/cart";

        messagingTemplate.convertAndSend(destination, updatedCart);
    }
}
