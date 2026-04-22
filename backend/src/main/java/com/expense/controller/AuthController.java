package com.expense.controller;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.logging.Level;
import java.util.logging.Logger;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.MailException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import com.expense.dto.ForgotPasswordRequest;
import com.expense.dto.ResetPasswordRequest;
import com.expense.entity.User;
import com.expense.repository.UserRepository;
import com.expense.service.EmailService;

@RestController
@RequestMapping("/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private static final Logger LOGGER = Logger.getLogger(AuthController.class.getName());

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private EmailService emailService;

    @Value("${app.password-reset.otp-expiry-minutes}")
    private int otpExpiryMinutes;

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody User user) {
        String normalizedEmail = normalizeEmail(user.getEmail());
        if (normalizedEmail == null) {
            return ResponseEntity.badRequest().body("Email is required");
        }

        user.setEmail(normalizedEmail);
        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            return ResponseEntity.badRequest().body("Email already exists");
        }

        if (user.getPassword() == null || user.getPassword().isBlank()) {
            return ResponseEntity.badRequest().body("Password is required");
        }

        saveUserWithEncodedPassword(user);
        try {
            emailService.sendWelcomeEmail(user);
        } catch (MailException ex) {
            LOGGER.log(Level.WARNING, "Welcome email could not be sent for " + user.getEmail(), ex);
            return ResponseEntity.ok("Registration successful");
        }
        return ResponseEntity.ok("Registration successful");
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> payload) {
        String normalizedEmail = normalizeEmail(payload.get("email"));
        Optional<User> optUser = normalizedEmail == null
                ? Optional.empty()
                : userRepository.findByEmail(normalizedEmail);

        if (optUser.isPresent()) {
            User user = optUser.get();
            String rawPassword = payload.get("password");
            String storedPassword = user.getPassword();

            if (rawPassword == null || storedPassword == null) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid credentials");
            }

            if (isBcryptHash(storedPassword) && passwordEncoder.matches(rawPassword, storedPassword)) {
                return ResponseEntity.ok(buildUserResponse(user));
            }

            // Upgrade older plain-text records after a successful legacy login.
            if (!isBcryptHash(storedPassword) && storedPassword.equals(rawPassword)) {
                user.setPassword(rawPassword);
                saveUserWithEncodedPassword(user);
                return ResponseEntity.ok(buildUserResponse(user));
            }
        }

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid credentials");
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody ForgotPasswordRequest request) {
        String email = normalizeEmail(request.getEmail());
        if (email == null) {
            return ResponseEntity.badRequest().body("Email is required");
        }

        Optional<User> optUser = userRepository.findByEmail(email);
        if (optUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("No account found for this email");
        }

        User user = optUser.get();
        String otp = generateOtp();
        user.setPasswordResetOtp(otp);
        user.setPasswordResetOtpExpiresAt(LocalDateTime.now().plusMinutes(otpExpiryMinutes));
        userRepository.save(user);

        try {
            emailService.sendPasswordResetOtp(user, otp, otpExpiryMinutes);
            return ResponseEntity.ok("OTP sent to your email");
        } catch (MailException ex) {
            clearPasswordResetOtp(user);
            userRepository.save(user);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("Unable to send OTP email right now");
        }
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody ResetPasswordRequest request) {
        String email = normalizeEmail(request.getEmail());
        if (email == null || isBlank(request.getOtp()) || isBlank(request.getPassword())
                || isBlank(request.getConfirmPassword())) {
            return ResponseEntity.badRequest().body("Email, OTP, password and confirm password are required");
        }

        if (!request.getPassword().equals(request.getConfirmPassword())) {
            return ResponseEntity.badRequest().body("Passwords do not match");
        }

        if (request.getPassword().length() < 6) {
            return ResponseEntity.badRequest().body("Password should be at least 6 characters long");
        }

        Optional<User> optUser = userRepository.findByEmail(email);
        if (optUser.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("No account found for this email");
        }

        User user = optUser.get();
        if (isBlank(user.getPasswordResetOtp()) || user.getPasswordResetOtpExpiresAt() == null) {
            return ResponseEntity.badRequest().body("Please request a new OTP");
        }

        if (user.getPasswordResetOtpExpiresAt().isBefore(LocalDateTime.now())) {
            clearPasswordResetOtp(user);
            userRepository.save(user);
            return ResponseEntity.badRequest().body("OTP has expired. Please request a new one");
        }

        if (!user.getPasswordResetOtp().equals(request.getOtp().trim())) {
            return ResponseEntity.badRequest().body("Invalid OTP");
        }

        user.setPassword(request.getPassword());
        clearPasswordResetOtp(user);
        saveUserWithEncodedPassword(user);
        return ResponseEntity.ok("Password reset successful");
    }

    private Map<String, Object> buildUserResponse(User user) {
        return Map.of(
                "id", user.getId(),
                "name", user.getName(),
                "email", user.getEmail());
    }

    private boolean isBcryptHash(String value) {
        return value.startsWith("$2a$") || value.startsWith("$2b$") || value.startsWith("$2y$");
    }

    private void saveUserWithEncodedPassword(User user) {
        String password = user.getPassword();
        if (password != null && !isBcryptHash(password)) {
            user.setPassword(passwordEncoder.encode(password));
        }
        userRepository.save(user);
    }

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            return null;
        }
        return email.trim().toLowerCase();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private String generateOtp() {
        return String.valueOf(ThreadLocalRandom.current().nextInt(100000, 1000000));
    }

    private void clearPasswordResetOtp(User user) {
        user.setPasswordResetOtp(null);
        user.setPasswordResetOtpExpiresAt(null);
    }
}
