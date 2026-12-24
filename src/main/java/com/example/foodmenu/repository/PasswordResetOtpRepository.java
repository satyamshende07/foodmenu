
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.PasswordResetOtp;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface PasswordResetOtpRepository
        extends MongoRepository<PasswordResetOtp, String> {

    Optional<PasswordResetOtp> findByEmail(String email);
    Optional<PasswordResetOtp> findByResetTokenHash(String resetTokenHash);

    void deleteByEmail(String email);
}
