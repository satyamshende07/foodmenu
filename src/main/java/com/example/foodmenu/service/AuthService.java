
package com.example.foodmenu.service;

import com.example.foodmenu.dto.RegisterRequestDTO;
import com.example.foodmenu.dto.LoginRequestDTO;
import com.example.foodmenu.dto.LoginResponseDTO;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.security.JwtService;
import com.example.foodmenu.dto.UpdateUsernameRequestDTO;
import com.example.foodmenu.dto.UpdateUsernameResponseDTO;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.example.foodmenu.dto.UserProfileDTO;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;

    }

    // User Registration
    public void register(RegisterRequestDTO request) {

        if (userRepository.existsByUsername(request.getUsername())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Username already exists"
            );
        }

        User user = new User();

        user.setUsername(request.getUsername());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole("USER");

        userRepository.save(user);
    }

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
    public UserProfileDTO getUserProfile(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));

        return new UserProfileDTO(
                user.getId(),
                user.getUsername(),
                user.getRole()
        );
    }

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

        String newToken = jwtService.generateToken(updatedUser.getUsername());

        UserProfileDTO profile = new UserProfileDTO(
                updatedUser.getId(),
                updatedUser.getUsername(),
                updatedUser.getRole()
        );

        return new UpdateUsernameResponseDTO(profile, newToken);
    }

}
