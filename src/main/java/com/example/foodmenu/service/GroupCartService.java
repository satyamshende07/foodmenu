
package com.example.foodmenu.service;

import com.example.foodmenu.entity.DiningGroup;
import com.example.foodmenu.entity.Food;
import com.example.foodmenu.entity.GroupCart;
import com.example.foodmenu.entity.User;

import com.example.foodmenu.repository.DiningGroupRepository;
import com.example.foodmenu.repository.FoodRepository;
import com.example.foodmenu.repository.GroupCartRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Iterator;

@Service
public class GroupCartService {

    private final GroupCartRepository groupCartRepository;
    private final DiningGroupRepository diningGroupRepository;
    private final FoodRepository foodRepository;
    private final UserRepository userRepository;

    public GroupCartService(
            GroupCartRepository groupCartRepository,
            DiningGroupRepository diningGroupRepository,
            FoodRepository foodRepository,
            UserRepository userRepository) {

        this.groupCartRepository = groupCartRepository;
        this.diningGroupRepository = diningGroupRepository;
        this.foodRepository = foodRepository;
        this.userRepository = userRepository;
    }

    // Add food to shared group cart
    public GroupCart addFoodToGroup(
            String groupCode,
            String foodId,
            int quantity,
            String username) {

        if (quantity <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Quantity must be greater than zero"
            );
        }

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);
        validateMembership(group, user);
        validateGroupOpen(group);

        Food food = foodRepository.findById(foodId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Food item not found"
                ));

        String normalizedCode = groupCode.toUpperCase();

        GroupCart cart = groupCartRepository
                .findByGroupCode(normalizedCode)
                .orElseGet(() -> {
                    GroupCart newCart = new GroupCart();
                    newCart.setGroupCode(normalizedCode);
                    newCart.setItems(new ArrayList<>());
                    newCart.setTotalAmount(0);
                    return newCart;
                });

        // Find an item added by this same member
        GroupCart.GroupCartItem existingItem = cart.getItems()
                .stream()
                .filter(item ->
                        item.getFoodId().equals(foodId)
                                && item.getAddedByUserId().equals(user.getId())
                )
                .findFirst()
                .orElse(null);

        if (existingItem != null) {
            existingItem.setQuantity(
                    existingItem.getQuantity() + quantity
            );
        } else {
            GroupCart.GroupCartItem newItem =
                    new GroupCart.GroupCartItem(
                            food.getId(),
                            food.getName(),
                            food.getPrice(),
                            quantity,
                            user.getId(),
                            user.getUsername()
                    );

            cart.getItems().add(newItem);
        }

        return saveCart(cart);
    }

    // Get shared group cart
    public GroupCart getGroupCart(
            String groupCode,
            String username) {

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);
        validateMembership(group, user);

        String normalizedCode = groupCode.toUpperCase();

        return groupCartRepository
                .findByGroupCode(normalizedCode)
                .orElseGet(() -> {
                    GroupCart emptyCart = new GroupCart();
                    emptyCart.setGroupCode(normalizedCode);
                    emptyCart.setItems(new ArrayList<>());
                    emptyCart.setTotalAmount(0);
                    emptyCart.setUpdatedAt(LocalDateTime.now());
                    return emptyCart;
                });
    }

    // Update quantity of a food item added by the logged-in member
    public GroupCart updateQuantity(
            String groupCode,
            String foodId,
            int quantity,
            String username) {

        if (quantity <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Quantity must be greater than zero"
            );
        }

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);
        validateMembership(group, user);
        validateGroupOpen(group);

        GroupCart cart = findCart(groupCode);

        GroupCart.GroupCartItem item = cart.getItems()
                .stream()
                .filter(cartItem ->
                        cartItem.getFoodId().equals(foodId)
                                && cartItem.getAddedByUserId().equals(user.getId())
                )
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Your food item was not found in the group cart"
                ));

        item.setQuantity(quantity);

        return saveCart(cart);
    }

    // Remove a food item added by the logged-in member
    public GroupCart removeFood(
            String groupCode,
            String foodId,
            String username) {

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);
        validateMembership(group, user);
        validateGroupOpen(group);

        GroupCart cart = findCart(groupCode);

        boolean removed = cart.getItems().removeIf(item ->
                item.getFoodId().equals(foodId)
                        && item.getAddedByUserId().equals(user.getId())
        );

        if (!removed) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Your food item was not found in the group cart"
            );
        }

        return saveCart(cart);
    }

    // Find logged-in user
    private User findUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    // Find dining group
    private DiningGroup findGroup(String groupCode) {
        return diningGroupRepository
                .findByGroupCode(groupCode.toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Dining group not found"
                ));
    }

    // Find existing group cart
    private GroupCart findCart(String groupCode) {
        return groupCartRepository
                .findByGroupCode(groupCode.toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Group cart not found"
                ));
    }

    // Check group membership
    private void validateMembership(DiningGroup group, User user) {
        boolean isMember = group.getMembers().stream()
                .anyMatch(member ->
                        member.getUserId().equals(user.getId())
                );

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a member of this group"
            );
        }
    }

    // Check whether group is open
    private void validateGroupOpen(DiningGroup group) {
        if (!"OPEN".equals(group.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This dining group is closed"
            );
        }
    }

    // Recalculate and save cart
    private GroupCart saveCart(GroupCart cart) {

        double totalAmount = cart.getItems()
                .stream()
                .mapToDouble(item ->
                        item.getPrice() * item.getQuantity()
                )
                .sum();

        cart.setTotalAmount(totalAmount);
        cart.setUpdatedAt(LocalDateTime.now());

        return groupCartRepository.save(cart);
    }
}
