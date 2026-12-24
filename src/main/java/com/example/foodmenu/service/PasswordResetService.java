
package com.example.foodmenu.service;

import com.example.foodmenu.dto.ForgotPasswordRequestDTO;
import com.example.foodmenu.dto.ResetPasswordRequestDTO;
import com.example.foodmenu.dto.VerifyOtpRequestDTO;
import com.example.foodmenu.entity.PasswordResetOtp;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.PasswordResetOtpRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;

@Service
public class PasswordResetService {

    private static final int OTP_EXPIRY_MINUTES = 5;
    private static final int RESET_TOKEN_EXPIRY_MINUTES = 10;
    private static final int MAX_ATTEMPTS = 5;
    private static final int RESEND_COOLDOWN_SECONDS = 60;

    private static final String GENERIC_MESSAGE =
            "If an account exists with this username, a verification code has been sent.";

    private final UserRepository userRepository;
    private final PasswordResetOtpRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final JavaMailSender mailSender;

    private final SecureRandom secureRandom = new SecureRandom();

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetOtpRepository otpRepository,
            PasswordEncoder passwordEncoder,
            JavaMailSender mailSender) {

        this.userRepository = userRepository;
        this.otpRepository = otpRepository;
        this.passwordEncoder = passwordEncoder;
        this.mailSender = mailSender;
    }

    // STEP 1: Find user by username and send OTP to registered email
    public synchronized String forgotPassword(ForgotPasswordRequestDTO request) {

        String username = request.username().trim();

        User user = userRepository.findByUsername(username).orElse(null);

        // Do not reveal whether the username exists.
        if (user == null || user.getEmail() == null
                || user.getEmail().isBlank()) {
            return GENERIC_MESSAGE;
        }

        String email = normalizeEmail(user.getEmail());
        LocalDateTime now = LocalDateTime.now();

        PasswordResetOtp resetRecord =
                otpRepository.findByEmail(email)
                        .orElse(new PasswordResetOtp());

        // Prevent repeated OTP requests.
        if (resetRecord.getLastSentAt() != null
                && resetRecord.getLastSentAt()
                .plusSeconds(RESEND_COOLDOWN_SECONDS)
                .isAfter(now)) {

            return GENERIC_MESSAGE;
        }

        String otp = generateOtp();

        resetRecord.setEmail(email);
        resetRecord.setOtpHash(passwordEncoder.encode(otp));
        resetRecord.setOtpExpiry(now.plusMinutes(OTP_EXPIRY_MINUTES));
        resetRecord.setVerificationAttempts(0);
        resetRecord.setLastSentAt(now);
        resetRecord.setVerified(false);
        resetRecord.setResetTokenHash(null);
        resetRecord.setResetTokenExpiry(null);
        resetRecord.setCreatedAt(now);

        // Send email before saving the new OTP.
        sendOtpEmail(email, otp);

        otpRepository.save(resetRecord);

        return GENERIC_MESSAGE;
    }

    // STEP 2: Verify OTP using username
    public String verifyOtp(VerifyOtpRequestDTO request) {

        String username = request.username().trim();

        User user = userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new IllegalArgumentException("Invalid or expired OTP"));

        String email = normalizeEmail(user.getEmail());

        PasswordResetOtp resetRecord =
                otpRepository.findByEmail(email)
                        .orElseThrow(() ->
                                new IllegalArgumentException("Invalid or expired OTP"));

        LocalDateTime now = LocalDateTime.now();

        if (resetRecord.isVerified()
                || resetRecord.getOtpHash() == null
                || resetRecord.getOtpExpiry() == null
                || !resetRecord.getOtpExpiry().isAfter(now)
                || resetRecord.getVerificationAttempts() >= MAX_ATTEMPTS) {

            throw new IllegalArgumentException("Invalid or expired OTP");
        }

        resetRecord.setVerificationAttempts(
                resetRecord.getVerificationAttempts() + 1
        );

        if (!passwordEncoder.matches(
                request.otp(), resetRecord.getOtpHash())) {

            if (resetRecord.getVerificationAttempts() >= MAX_ATTEMPTS) {
                resetRecord.setOtpExpiry(now);
            }

            otpRepository.save(resetRecord);

            throw new IllegalArgumentException("Invalid or expired OTP");
        }

        // Generate a secure temporary reset token.
        String resetToken = generateResetToken();

        resetRecord.setVerified(true);
        resetRecord.setOtpHash(null);
        resetRecord.setOtpExpiry(now);
        resetRecord.setResetTokenHash(sha256(resetToken));
        resetRecord.setResetTokenExpiry(
                now.plusMinutes(RESET_TOKEN_EXPIRY_MINUTES)
        );

        otpRepository.save(resetRecord);

        return resetToken;
    }

    // STEP 3: Reset password
    public String resetPassword(ResetPasswordRequestDTO request) {

        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new IllegalArgumentException(
                    "New password and confirm password do not match"
            );
        }

        if (request.newPassword().length() < 8) {
            throw new IllegalArgumentException(
                    "Password must be at least 8 characters"
            );
        }

        String tokenHash = sha256(request.resetToken());

        PasswordResetOtp resetRecord =
                otpRepository.findByResetTokenHash(tokenHash)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Invalid or expired reset token"));

        LocalDateTime now = LocalDateTime.now();

        if (!resetRecord.isVerified()
                || resetRecord.getResetTokenExpiry() == null
                || !resetRecord.getResetTokenExpiry().isAfter(now)) {

            throw new IllegalArgumentException(
                    "Invalid or expired reset token"
            );
        }

        User user = userRepository.findByEmail(resetRecord.getEmail())
                .orElseThrow(() ->
                        new IllegalArgumentException("Account not found"));

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        // Delete record to prevent token reuse.
        otpRepository.delete(resetRecord);

        return "Password reset successfully";
    }

    private String generateOtp() {
        int number = secureRandom.nextInt(1_000_000);
        return String.format("%06d", number);
    }

    private String generateResetToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);
    }

    private String sha256(String value) {
        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    value.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "Unable to generate secure token hash",
                    exception
            );
        }
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private void sendOtpEmail(String email, String otp) {

        SimpleMailMessage message = new SimpleMailMessage();

        message.setTo(email);
        message.setSubject("Crave & Co. - Password Reset Verification");

        message.setText(
                "Hello,\n\n"
                        + "We received a request to reset your Crave & Co. account password.\n\n"
                        + "Your verification code is: " + otp + "\n\n"
                        + "This code expires in 5 minutes.\n"
                        + "If you did not request this, please ignore this email.\n\n"
                        + "Regards,\n"
                        + "Crave & Co. Team"
        );

        mailSender.send(message);
    }
}
