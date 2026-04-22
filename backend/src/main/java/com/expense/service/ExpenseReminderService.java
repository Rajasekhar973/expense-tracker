package com.expense.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Date;
import java.util.List;
import java.util.logging.Level;
import java.util.logging.Logger;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.expense.entity.User;
import com.expense.repository.TransactionRepository;
import com.expense.repository.UserRepository;

@Service
public class ExpenseReminderService {

    private static final Logger LOGGER = Logger.getLogger(ExpenseReminderService.class.getName());

    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final EmailService emailService;
    private final ZoneId defaultReminderZone;

    public ExpenseReminderService(
            UserRepository userRepository,
            TransactionRepository transactionRepository,
            EmailService emailService,
            @Value("${app.expense-reminder.zone:Asia/Kolkata}") String reminderZone) {
        this.userRepository = userRepository;
        this.transactionRepository = transactionRepository;
        this.emailService = emailService;
        this.defaultReminderZone = ZoneId.of(reminderZone);
    }

    @Scheduled(cron = "${app.expense-reminder.cron:0 * * * * *}", zone = "${app.expense-reminder.zone:Asia/Kolkata}")
    public void sendMissingExpenseReminders() {
        List<User> users = userRepository.findAll();
        for (User user : users) {
            if (user.getEmail() == null || user.getEmail().isBlank()) {
                continue;
            }

            if (Boolean.FALSE.equals(user.getReminderEnabled())) {
                continue;
            }

            ZoneId zone = resolveZone(user.getTimezone());
            LocalDateTime now = LocalDateTime.now(zone);
            LocalTime reminderTime = LocalTime.of(
                    user.getReminderHour() == null ? 18 : user.getReminderHour(),
                    user.getReminderMinute() == null ? 0 : user.getReminderMinute());

            if (now.getHour() != reminderTime.getHour() || now.getMinute() != reminderTime.getMinute()) {
                continue;
            }

            LocalDate today = now.toLocalDate();
            if (today.equals(user.getLastExpenseReminderSentOn())) {
                continue;
            }

            Date dayStart = Date.from(today.atStartOfDay(zone).toInstant());
            Date dayEnd = Date.from(today.plusDays(1).atStartOfDay(zone).minusNanos(1).toInstant());

            boolean hasExpenseForToday = transactionRepository.existsByUserIdAndTypeIgnoreCaseAndDateBetween(
                    user.getId(),
                    "expense",
                    dayStart,
                    dayEnd);

            if (hasExpenseForToday) {
                continue;
            }

            try {
                emailService.sendDailyExpenseReminder(user);
                user.setLastExpenseReminderSentOn(today);
                userRepository.save(user);
            } catch (MailException ex) {
                LOGGER.log(Level.WARNING, "Failed to send daily expense reminder to " + user.getEmail(), ex);
            }
        }
    }

    private ZoneId resolveZone(String timezone) {
        try {
            return timezone == null || timezone.isBlank() ? defaultReminderZone : ZoneId.of(timezone);
        } catch (Exception ex) {
            return defaultReminderZone;
        }
    }
}
