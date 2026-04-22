package com.expense.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import com.expense.entity.User;

@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final String fromAddress;

    public EmailService(JavaMailSender mailSender, @Value("${app.mail.from}") String fromAddress) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
    }

    public void sendWelcomeEmail(User user) {
        sendMail(
                user.getEmail(),
                "Welcome to Expense Tracker",
                "Hi " + user.getName() + ",\n\n"
                        + "Welcome to Expense Tracker.\n"
                        + "Your account has been created successfully with this email address: "
                        + user.getEmail() + "\n\n"
                        + "You can now log in and start tracking your expenses.\n\n"
                        + "Regards,\nExpense Tracker Team");
    }

    public void sendPasswordResetOtp(User user, String otp, int expiryMinutes) {
        sendMail(
                user.getEmail(),
                "Expense Tracker Password Reset OTP",
                "Hi " + user.getName() + ",\n\n"
                        + "We received a request to reset your Expense Tracker password.\n"
                        + "Use this OTP to continue: " + otp + "\n"
                        + "This OTP will expire in " + expiryMinutes + " minutes.\n\n"
                        + "If you did not request a password reset, you can ignore this email.\n\n"
                        + "Regards,\nExpense Tracker Team");
    }

    public void sendDailyExpenseReminder(User user) {
        sendMail(
                user.getEmail(),
                "Reminder: Add today's expenses",
                "Hi " + user.getName() + ",\n\n"
                        + "It's 6:00 PM and we noticed that you haven't added any expense entry for today yet.\n"
                        + "Please open Expense Tracker and record your expenses so your daily and monthly insights stay accurate.\n\n"
                        + "Regards,\nExpense Tracker Team");
    }

    public void sendCategoryBudgetAlert(User user, String category, double spent, double budget, double percentageUsed) {
        sendMail(
                user.getEmail(),
                "Budget Alert: " + category + " is almost used",
                "Hi " + user.getName() + ",\n\n"
                        + "You have used " + String.format("%.2f", percentageUsed) + "% of your budget for " + category + ".\n"
                        + "Budget: Rs. " + String.format("%.2f", budget) + "\n"
                        + "Spent: Rs. " + String.format("%.2f", spent) + "\n\n"
                        + "Please review your spending in this category.\n\n"
                        + "Regards,\nExpense Tracker Team");
    }

    public void sendOverallBalanceAlert(User user, double spent, double availableBalance, double percentageUsed) {
        sendMail(
                user.getEmail(),
                "Alert: Overall balance usage reached 90%",
                "Hi " + user.getName() + ",\n\n"
                        + "Your overall spending has reached " + String.format("%.2f", percentageUsed)
                        + "% of your available balance for the current month.\n"
                        + "Available balance reference: Rs. " + String.format("%.2f", availableBalance) + "\n"
                        + "Current month expense: Rs. " + String.format("%.2f", spent) + "\n\n"
                        + "Please check your cash flow and upcoming expenses.\n\n"
                        + "Regards,\nExpense Tracker Team");
    }

    public void sendSuspiciousSpendingAlert(User user, String category, double amount, double usualExpense) {
        sendMail(
                user.getEmail(),
                "Alert: Unusually high spending detected",
                "Hi " + user.getName() + ",\n\n"
                        + "We noticed a higher-than-usual expense entry.\n"
                        + "Category: " + category + "\n"
                        + "Current expense: Rs. " + String.format("%.2f", amount) + "\n"
                        + "Typical single expense reference: Rs. " + String.format("%.2f", usualExpense) + "\n\n"
                        + "If this spending is expected, you can ignore this email. Otherwise, please review the transaction.\n\n"
                        + "Regards,\nExpense Tracker Team");
    }

    private void sendMail(String to, String subject, String body) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        mailSender.send(message);
    }
}
