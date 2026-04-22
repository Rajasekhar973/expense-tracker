package com.expense.service;

import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.logging.Level;
import java.util.logging.Logger;

import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;

import com.expense.entity.Budget;
import com.expense.entity.Transaction;
import com.expense.entity.User;
import com.expense.repository.BudgetRepository;
import com.expense.repository.TransactionRepository;

@Service
public class ExpenseAlertService {

    private static final Logger LOGGER = Logger.getLogger(ExpenseAlertService.class.getName());

    private final TransactionRepository transactionRepository;
    private final BudgetRepository budgetRepository;
    private final EmailService emailService;
    private final ZoneId defaultZoneId;

    public ExpenseAlertService(
            TransactionRepository transactionRepository,
            BudgetRepository budgetRepository,
            EmailService emailService,
            @org.springframework.beans.factory.annotation.Value("${app.expense-alert.zone:Asia/Kolkata}") String zone) {
        this.transactionRepository = transactionRepository;
        this.budgetRepository = budgetRepository;
        this.emailService = emailService;
        this.defaultZoneId = ZoneId.of(zone);
    }

    public void evaluateExpenseAlerts(User user, Transaction savedTransaction) {
        if (user.getEmail() == null || user.getEmail().isBlank()) {
            return;
        }

        if (!"expense".equalsIgnoreCase(savedTransaction.getType()) || savedTransaction.getDate() == null) {
            return;
        }

        ZoneId zoneId = resolveZone(user.getTimezone());
        YearMonth expenseMonth = YearMonth.from(savedTransaction.getDate().toInstant().atZone(zoneId).toLocalDate());
        Date monthStart = Date.from(expenseMonth.atDay(1).atStartOfDay(zoneId).toInstant());
        Date monthEnd = Date.from(expenseMonth.plusMonths(1).atDay(1).atStartOfDay(zoneId).minusNanos(1).toInstant());

        List<Transaction> currentMonthTransactions =
                transactionRepository.findAllByUserIdAndDateBetweenOrderByDateDesc(user.getId(), monthStart, monthEnd);
        sendCategoryBudgetAlertIfNeeded(user, savedTransaction, currentMonthTransactions, zoneId);
        sendOverallBalanceAlertIfNeeded(user, savedTransaction, currentMonthTransactions, zoneId);
        sendSuspiciousSpendingAlertIfNeeded(user, savedTransaction, currentMonthTransactions);
    }

    private void sendCategoryBudgetAlertIfNeeded(
            User user,
            Transaction savedTransaction,
            List<Transaction> currentMonthTransactions,
            ZoneId zoneId) {
        String category = normalize(savedTransaction.getCategory());
        if (category.isEmpty()) {
            return;
        }

        budgetRepository.findAllByUserIdOrderByCategoryAsc(user.getId()).stream()
                .filter(budget -> category.equalsIgnoreCase(normalize(budget.getCategory())))
                .findFirst()
                .ifPresent(budget -> {
                    double spent = currentMonthTransactions.stream()
                            .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                            .filter(transaction -> category.equalsIgnoreCase(normalize(transaction.getCategory())))
                            .mapToDouble(Transaction::getAmount)
                            .sum();

                    double budgetAmount = budget.getAmount() == null ? 0 : budget.getAmount();
                    if (budgetAmount <= 0) {
                        return;
                    }

                    double percentageUsed = (spent / budgetAmount) * 100;
                    if (percentageUsed < getCategoryThreshold(user)) {
                        return;
                    }

                    double previousSpent = spent - savedTransaction.getAmount();
                    double previousPercentage = (previousSpent / budgetAmount) * 100;
                    if (previousPercentage >= getCategoryThreshold(user)) {
                        return;
                    }

                    try {
                        emailService.sendCategoryBudgetAlert(user, category, spent, budgetAmount, percentageUsed);
                    } catch (MailException ex) {
                        LOGGER.log(Level.WARNING, "Failed to send category budget alert to " + user.getEmail(), ex);
                    }
                });
    }

    private void sendOverallBalanceAlertIfNeeded(
            User user,
            Transaction savedTransaction,
            List<Transaction> currentMonthTransactions,
            ZoneId zoneId) {
        YearMonth currentMonth = YearMonth.from(currentMonthTransactions.get(0).getDate().toInstant().atZone(zoneId).toLocalDate());
        Date previousEnd = Date.from(currentMonth.atDay(1).atStartOfDay(zoneId).minusNanos(1).toInstant());
        List<Transaction> previousTransactions =
                transactionRepository.findAllByUserIdAndDateBetweenOrderByDateDesc(user.getId(), new Date(0), previousEnd);

        double carryForward = previousTransactions.stream()
                .mapToDouble(transaction -> "income".equalsIgnoreCase(transaction.getType())
                        ? transaction.getAmount()
                        : -transaction.getAmount())
                .sum();

        double totalIncome = currentMonthTransactions.stream()
                .filter(transaction -> "income".equalsIgnoreCase(transaction.getType()))
                .mapToDouble(Transaction::getAmount)
                .sum();

        double totalExpense = currentMonthTransactions.stream()
                .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                .mapToDouble(Transaction::getAmount)
                .sum();

        double availableBalance = carryForward + totalIncome;
        if (availableBalance <= 0) {
            return;
        }

        double percentageUsed = (totalExpense / availableBalance) * 100;
        if (percentageUsed < getBalanceThreshold(user)) {
            return;
        }

        double previousExpense = totalExpense - savedTransaction.getAmount();
        double previousPercentage = (previousExpense / availableBalance) * 100;
        if (previousPercentage >= getBalanceThreshold(user)) {
            return;
        }

        try {
            emailService.sendOverallBalanceAlert(user, totalExpense, availableBalance, percentageUsed);
        } catch (MailException ex) {
            LOGGER.log(Level.WARNING, "Failed to send overall balance alert to " + user.getEmail(), ex);
        }
    }

    private void sendSuspiciousSpendingAlertIfNeeded(
            User user,
            Transaction savedTransaction,
            List<Transaction> currentMonthTransactions) {
        List<Transaction> categoryExpenses = currentMonthTransactions.stream()
                .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                .filter(transaction -> normalize(savedTransaction.getCategory())
                        .equalsIgnoreCase(normalize(transaction.getCategory())))
                .toList();

        if (savedTransaction.getAmount() == null || savedTransaction.getAmount() < getSuspiciousMinAmount(user)) {
            return;
        }

        double historicalAverage = categoryExpenses.stream()
                .filter(transaction -> transaction.getId() == null || !transaction.getId().equals(savedTransaction.getId()))
                .mapToDouble(Transaction::getAmount)
                .average()
                .orElse(0d);

        if (historicalAverage <= 0) {
            return;
        }

        if (savedTransaction.getAmount() < historicalAverage * getSuspiciousMultiplier(user)) {
            return;
        }

        try {
            emailService.sendSuspiciousSpendingAlert(
                    user,
                    normalize(savedTransaction.getCategory()).isEmpty() ? "Other" : normalize(savedTransaction.getCategory()),
                    savedTransaction.getAmount(),
                    historicalAverage);
        } catch (MailException ex) {
            LOGGER.log(Level.WARNING, "Failed to send suspicious spending alert to " + user.getEmail(), ex);
        }
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim();
    }

    private ZoneId resolveZone(String timezone) {
        try {
            return timezone == null || timezone.isBlank() ? defaultZoneId : ZoneId.of(timezone);
        } catch (Exception ex) {
            return defaultZoneId;
        }
    }

    private double getCategoryThreshold(User user) {
        return user.getCategoryAlertThreshold() == null ? 90.0 : user.getCategoryAlertThreshold();
    }

    private double getBalanceThreshold(User user) {
        return user.getBalanceAlertThreshold() == null ? 90.0 : user.getBalanceAlertThreshold();
    }

    private double getSuspiciousMultiplier(User user) {
        return user.getSuspiciousMultiplier() == null ? 2.5 : user.getSuspiciousMultiplier();
    }

    private double getSuspiciousMinAmount(User user) {
        return user.getSuspiciousMinAmount() == null ? 2000.0 : user.getSuspiciousMinAmount();
    }
}
