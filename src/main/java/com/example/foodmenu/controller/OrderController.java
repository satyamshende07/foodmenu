
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.example.foodmenu.dto.OrderTrackingDTO;
import com.example.foodmenu.dto.VerifyDeliveryOtpRequest;
import jakarta.validation.Valid;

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

    // Get orders assigned to logged-in delivery partner
    @GetMapping("/delivery-partner/my-orders")
    public List<Order> getMyAssignedOrders(
            Authentication authentication) {

        return orderService.getMyAssignedOrders(
                authentication.getName()
        );
    }

    // Update delivery status (Delivery Partner)
    @PutMapping("/{id}/delivery-status")
    public Order updateDeliveryStatus(
            @PathVariable String id,
            @RequestParam String status,
            Authentication authentication) {

        return orderService.updateDeliveryStatus(
                id,
                authentication.getName(),
                status
        );
    }

    // Mark COD order as paid (Delivery Partner)
    @PutMapping("/{id}/mark-paid")
    public Order markOrderAsPaid(
            @PathVariable String id,
            Authentication authentication) {

        return orderService.markOrderAsPaid(
                id,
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

    // Assign delivery partner to an order (Admin)
    @PutMapping("/{id}/assign-delivery-partner")
    public Order assignDeliveryPartner(
            @PathVariable String id,
            @RequestParam String deliveryPartnerId) {

        return orderService.assignDeliveryPartner(
                id,
                deliveryPartnerId
        );
    }

    // Mark that the delivery partner has reached the customer
    @PostMapping("/{id}/reached-customer")
    public Order reachedCustomer(
            @PathVariable String id,
            Authentication authentication) {

        return orderService.reachedCustomer(
                id,
                authentication.getName()
        );
    }

    // Resend delivery OTP
    @PostMapping("/{id}/resend-delivery-otp")
    public Order resendDeliveryOtp(
            @PathVariable String id,
            Authentication authentication) {

        return orderService.resendDeliveryOtp(
                id,
                authentication.getName()
        );
    }
    // Verify delivery OTP (Delivery Partner)
    @PostMapping("/{id}/verify-delivery-otp")
    public Order verifyDeliveryOtp(
            @PathVariable String id,
            @Valid @RequestBody VerifyDeliveryOtpRequest request,
            Authentication authentication) {

        return orderService.verifyDeliveryOtp(
                id,
                authentication.getName(),
                request.getOtp()
        );
    }
}
