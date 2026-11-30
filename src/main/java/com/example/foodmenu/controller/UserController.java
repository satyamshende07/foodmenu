
package com.example.foodmenu.controller;

import com.example.foodmenu.dto.UserProfileDTO;
import com.example.foodmenu.service.UserService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public List<UserProfileDTO> getAllUsers() {
        return userService.getAllUsers();
    }
}
