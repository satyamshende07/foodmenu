
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.example.foodmenu.dto.OrderTrackingDTO;

import java.util.List;

@RestController
@RequestMapping("/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    // Place new order
    @PostMapping("/place")
    @ResponseStatus(HttpStatus.CREATED)
    public Order placeOrder(
            @RequestBody Order order,
            Authentication authentication) {

        return orderService.placeOrder(
                order,
                authentication.getName()
        );
    }

    // Get all orders (admin)
    @GetMapping
    public List<Order> getAllOrders() {
        return orderService.getAllOrders();
    }


    // Get orders of logged-in customer
    @GetMapping("/my-orders")
    public List<Order> getMyOrders(Authentication authentication) {

        return orderService.getMyOrders(
                authentication.getName()
        );
    }

    // Track a specific order
    @GetMapping("/{id}/track")
    public OrderTrackingDTO trackOrder(
            @PathVariable String id,
            Authentication authentication) {

        return orderService.trackOrder(
                id,
                authentication.getName()
        );
    }


    // Cancel customer's own order
    @PutMapping("/{id}/cancel")
    public Order cancelOrder(
            @PathVariable String id,
            Authentication authentication) {

        return orderService.cancelOrder(
                id,
                authentication.getName()
        );
    }



    // Update order status (admin)
    @PutMapping("/{id}/status")
    public Order updateOrderStatus(
            @PathVariable String id,
            @RequestParam String status) {

        return orderService.updateOrderStatus(id, status);
    }
}
