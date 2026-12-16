
package com.example.foodmenu.service;

import com.example.foodmenu.dto.UserProfileDTO;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public List<UserProfileDTO> getAllUsers() {
        return userRepository.findAll()
                .stream()
                .map(user -> new UserProfileDTO(
                        user.getId(),
                        user.getUsername(),
                        user.getRole()
                ))
                .toList();
    }

    // Get delivery partner availability
    public boolean getAvailability(String username) {

        User partner = getDeliveryPartner(username);

        return Boolean.TRUE.equals(partner.getIsAvailable());
    }

    // Update delivery partner availability
    public boolean updateAvailability(String username, boolean available) {

        User partner = getDeliveryPartner(username);

        partner.setIsAvailable(available);

        userRepository.save(partner);

        return Boolean.TRUE.equals(partner.getIsAvailable());
    }

    // Find and validate delivery partner
    private User getDeliveryPartner(String username) {

        User partner = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Delivery partner not found"
                ));

        if (!"DELIVERY_PARTNER".equals(partner.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only delivery partners can update availability"
            );
        }

        return partner;
    }
}
