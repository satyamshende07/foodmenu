package com.example.foodmenu.service;

import com.example.foodmenu.entity.User;
import com.example.foodmenu.entity.Wishlist;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.repository.WishlistRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;

@Service
public class WishlistService {

    private final WishlistRepository wishlistRepository;
    private final UserRepository userRepository;

    public WishlistService(
            WishlistRepository wishlistRepository,
            UserRepository userRepository) {

        this.wishlistRepository = wishlistRepository;
        this.userRepository = userRepository;
    }

    // Find the MongoDB user using username
    private User getUser(String username) {

        return userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new RuntimeException("User not found"));
    }

    // Get user's wishlist or create a new one
    public Wishlist getWishlist(String username) {

        User user = getUser(username);

        return wishlistRepository.findByUserId(user.getId())
                .orElseGet(() -> {

                    Wishlist wishlist = new Wishlist();

                    wishlist.setUserId(user.getId());
                    wishlist.setFoodIds(new ArrayList<>());
                    wishlist.setUpdatedAt(LocalDateTime.now());

                    return wishlistRepository.save(wishlist);
                });
    }

    // Add food to wishlist
    public Wishlist addToWishlist(String username, String foodId) {

        Wishlist wishlist = getWishlist(username);

        if (!wishlist.getFoodIds().contains(foodId)) {
            wishlist.getFoodIds().add(foodId);
            wishlist.setUpdatedAt(LocalDateTime.now());
        }

        return wishlistRepository.save(wishlist);
    }

    // Remove food from wishlist
    public Wishlist removeFromWishlist(String username, String foodId) {

        Wishlist wishlist = getWishlist(username);

        wishlist.getFoodIds().remove(foodId);
        wishlist.setUpdatedAt(LocalDateTime.now());

        return wishlistRepository.save(wishlist);
    }
}