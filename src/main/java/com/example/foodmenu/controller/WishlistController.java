package com.example.foodmenu.controller;

import com.example.foodmenu.entity.Wishlist;
import com.example.foodmenu.service.WishlistService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/wishlist")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(WishlistService wishlistService) {
        this.wishlistService = wishlistService;
    }

    // Get logged-in user's wishlist
    @GetMapping
    public Wishlist getWishlist(Authentication authentication) {

        return wishlistService.getWishlist(
                authentication.getName()
        );
    }

    // Add food to wishlist
    @PostMapping("/{foodId}")
    public Wishlist addToWishlist(
            @PathVariable String foodId,
            Authentication authentication) {

        return wishlistService.addToWishlist(
                authentication.getName(),
                foodId
        );
    }

    // Remove food from wishlist
    @DeleteMapping("/{foodId}")
    public Wishlist removeFromWishlist(
            @PathVariable String foodId,
            Authentication authentication) {

        return wishlistService.removeFromWishlist(
                authentication.getName(),
                foodId
        );
    }
}