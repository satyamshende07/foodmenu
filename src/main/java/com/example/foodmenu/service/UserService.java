
package com.example.foodmenu.service;

import com.example.foodmenu.dto.UserProfileDTO;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.example.foodmenu.dto.CreateDeliveryPartnerRequestDTO;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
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

    // Create Support Agent (Admin)
    public UserProfileDTO createSupportAgent(
            CreateDeliveryPartnerRequestDTO request
    ) {

        String username = request.getUsername() == null
                ? ""
                : request.getUsername().trim();

        String email = request.getEmail() == null
                ? ""
                : request.getEmail().trim().toLowerCase();

        String password = request.getPassword();

        if (username.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Username cannot be empty"
            );
        }

        if (email.isBlank() ||
                !email.matches("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please enter a valid email address"
            );
        }

        if (password == null || password.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Password cannot be empty"
            );
        }

        if (userRepository.existsByUsername(username)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username already exists"
            );
        }

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email already registered"
            );
        }

        User agent = new User();

        agent.setUsername(username);
        agent.setEmail(email);
        agent.setPassword(passwordEncoder.encode(password));
        agent.setRole("SUPPORT_AGENT");

        User savedAgent = userRepository.save(agent);

        return new UserProfileDTO(
                savedAgent.getId(),
                savedAgent.getUsername(),
                savedAgent.getRole()
        );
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
