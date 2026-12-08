
package com.example.foodmenu.service;

import com.example.foodmenu.dto.RegisterRequestDTO;
import com.example.foodmenu.dto.LoginRequestDTO;
import com.example.foodmenu.dto.LoginResponseDTO;
import com.example.foodmenu.dto.UpdateUsernameRequestDTO;
import com.example.foodmenu.dto.UpdateUsernameResponseDTO;
import com.example.foodmenu.dto.CreateDeliveryPartnerRequestDTO;
import com.example.foodmenu.dto.UserProfileDTO;

import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.security.JwtService;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // User Registration
    public void register(RegisterRequestDTO request) {

        String username = request.getUsername() == null
                ? ""
                : request.getUsername().trim();

        String email = request.getEmail() == null
                ? ""
                : request.getEmail().trim().toLowerCase();

        String password = request.getPassword();

        // Validate username
        if (username.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Username cannot be empty"
            );
        }

        // Validate email
        if (email.isBlank() ||
                !email.matches("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please enter a valid email address"
            );
        }

        // Validate password
        if (password == null || password.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Password cannot be empty"
            );
        }

        // Check duplicate username
        if (userRepository.existsByUsername(username)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username already exists"
            );
        }

        // Check duplicate email
        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email already registered"
            );
        }

        User user = new User();

        user.setUsername(username);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole("USER");

        userRepository.save(user);
    }

    // User Login
    public LoginResponseDTO login(LoginRequestDTO request) {

        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Invalid username or password"
                ));

        if (!passwordEncoder.matches(
                request.getPassword(),
                user.getPassword())) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid username or password"
            );
        }

        String token = jwtService.generateToken(user.getUsername());

        return new LoginResponseDTO(token, user.getRole());
    }

    // Get User Profile
    public UserProfileDTO getUserProfile(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));

        return new UserProfileDTO(
                user.getId(),
                user.getUsername(),
                user.getRole()
        );
    }

    // Update Username
    public UpdateUsernameResponseDTO updateUsername(
            String currentUsername,
            UpdateUsernameRequestDTO request) {

        String newUsername = request.getUsername() == null
                ? ""
                : request.getUsername().trim();

        if (newUsername.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Username cannot be empty"
            );
        }

        User user = userRepository.findByUsername(currentUsername)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        if (!currentUsername.equals(newUsername)
                && userRepository.existsByUsername(newUsername)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username already exists"
            );
        }

        user.setUsername(newUsername);

        User updatedUser = userRepository.save(user);

        String newToken =
                jwtService.generateToken(updatedUser.getUsername());

        UserProfileDTO profile = new UserProfileDTO(
                updatedUser.getId(),
                updatedUser.getUsername(),
                updatedUser.getRole()
        );

        return new UpdateUsernameResponseDTO(profile, newToken);
    }

    // Create Delivery Partner (Admin)
    public UserProfileDTO createDeliveryPartner(
            CreateDeliveryPartnerRequestDTO request) {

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

        User user = new User();

        user.setUsername(username);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole("DELIVERY_PARTNER");

        User savedUser = userRepository.save(user);

        return new UserProfileDTO(
                savedUser.getId(),
                savedUser.getUsername(),
                savedUser.getRole()
        );
    }

    // Get All Delivery Partners (Admin)
    public List<UserProfileDTO> getAllDeliveryPartners() {

        return userRepository.findAll()
                .stream()
                .filter(user ->
                        "DELIVERY_PARTNER".equals(user.getRole()))
                .map(user -> new UserProfileDTO(
                        user.getId(),
                        user.getUsername(),
                        user.getRole()
                ))
                .collect(Collectors.toList());
    }
}
