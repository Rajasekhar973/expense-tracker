package com.expense.controller;

import java.time.ZoneId;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.expense.entity.User;
import com.expense.repository.UserRepository;

@RestController
@RequestMapping("/users/settings")
@CrossOrigin(origins = "*")
public class UserSettingsController {

    private final UserRepository userRepository;

    public UserSettingsController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<?> getSettings(@RequestParam Long userId) {
        User user = userRepository.findById(userId).orElseThrow();
        return ResponseEntity.ok(buildSettingsResponse(user));
    }

    @PutMapping
    public ResponseEntity<?> updateSettings(@RequestParam Long userId, @RequestBody Map<String, Object> payload) {
        User user = userRepository.findById(userId).orElseThrow();

        String currency = asTrimmedString(payload.get("currency"));
        if (!currency.isEmpty()) {
            user.setCurrency(currency.toUpperCase());
        }

        String timezone = asTrimmedString(payload.get("timezone"));
        if (!timezone.isEmpty()) {
            ZoneId.of(timezone);
            user.setTimezone(timezone);
        }

        Boolean reminderEnabled = asBoolean(payload.get("reminderEnabled"));
        if (reminderEnabled != null) {
            user.setReminderEnabled(reminderEnabled);
        }

        Integer reminderHour = asInteger(payload.get("reminderHour"));
        if (reminderHour != null && reminderHour >= 0 && reminderHour <= 23) {
            user.setReminderHour(reminderHour);
        }

        Integer reminderMinute = asInteger(payload.get("reminderMinute"));
        if (reminderMinute != null && reminderMinute >= 0 && reminderMinute <= 59) {
            user.setReminderMinute(reminderMinute);
        }

        Double categoryAlertThreshold = asDouble(payload.get("categoryAlertThreshold"));
        if (categoryAlertThreshold != null && categoryAlertThreshold > 0) {
            user.setCategoryAlertThreshold(categoryAlertThreshold);
        }

        Double balanceAlertThreshold = asDouble(payload.get("balanceAlertThreshold"));
        if (balanceAlertThreshold != null && balanceAlertThreshold > 0) {
            user.setBalanceAlertThreshold(balanceAlertThreshold);
        }

        Double suspiciousMultiplier = asDouble(payload.get("suspiciousMultiplier"));
        if (suspiciousMultiplier != null && suspiciousMultiplier > 0) {
            user.setSuspiciousMultiplier(suspiciousMultiplier);
        }

        Double suspiciousMinAmount = asDouble(payload.get("suspiciousMinAmount"));
        if (suspiciousMinAmount != null && suspiciousMinAmount >= 0) {
            user.setSuspiciousMinAmount(suspiciousMinAmount);
        }

        userRepository.save(user);
        return ResponseEntity.ok(buildSettingsResponse(user));
    }

    private Map<String, Object> buildSettingsResponse(User user) {
        return Map.of(
                "currency", user.getCurrency(),
                "timezone", user.getTimezone(),
                "reminderEnabled", user.getReminderEnabled(),
                "reminderHour", user.getReminderHour(),
                "reminderMinute", user.getReminderMinute(),
                "categoryAlertThreshold", user.getCategoryAlertThreshold(),
                "balanceAlertThreshold", user.getBalanceAlertThreshold(),
                "suspiciousMultiplier", user.getSuspiciousMultiplier(),
                "suspiciousMinAmount", user.getSuspiciousMinAmount());
    }

    private String asTrimmedString(Object value) {
        return value == null ? "" : value.toString().trim();
    }

    private Integer asInteger(Object value) {
        if (value == null) {
            return null;
        }

        if (value instanceof Number number) {
            return number.intValue();
        }

        try {
            return Integer.parseInt(value.toString().trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private Double asDouble(Object value) {
        if (value == null) {
            return null;
        }

        if (value instanceof Number number) {
            return number.doubleValue();
        }

        try {
            return Double.parseDouble(value.toString().trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private Boolean asBoolean(Object value) {
        if (value instanceof Boolean bool) {
            return bool;
        }

        if (value == null) {
            return null;
        }

        return Boolean.parseBoolean(value.toString().trim());
    }
}
