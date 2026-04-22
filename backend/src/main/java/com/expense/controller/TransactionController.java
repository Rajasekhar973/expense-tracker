package com.expense.controller;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PathVariable;

import com.expense.entity.Transaction;
import com.expense.entity.User;
import com.expense.repository.TransactionRepository;
import com.expense.repository.UserRepository;
import com.expense.service.ExpenseAlertService;

@RestController
@RequestMapping("/transactions")
public class TransactionController {

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ExpenseAlertService expenseAlertService;

    @GetMapping
    public List<Transaction> getTransactions(@RequestParam Long userId) {
        return transactionRepository.findAllByUserIdOrderByDateDesc(userId);
    }

    @PostMapping
    public Transaction addTransaction(@RequestParam Long userId, @RequestBody Transaction t) {
        User user = userRepository.findById(userId).orElseThrow();
        t.setUser(user);
        Transaction savedTransaction = transactionRepository.save(t);
        expenseAlertService.evaluateExpenseAlerts(user, savedTransaction);
        return savedTransaction;
    }

    @PutMapping("/{transactionId}")
    public ResponseEntity<?> updateTransaction(
            @PathVariable Long transactionId,
            @RequestParam Long userId,
            @RequestBody Transaction payload) {
        Transaction existing = transactionRepository.findByIdAndUserId(transactionId, userId).orElseThrow();
        existing.setAmount(payload.getAmount());
        existing.setType(payload.getType());
        existing.setCategory(payload.getCategory());
        existing.setSource(payload.getSource());
        existing.setDescription(payload.getDescription());
        existing.setDate(payload.getDate());
        Transaction savedTransaction = transactionRepository.save(existing);
        return ResponseEntity.ok(savedTransaction);
    }

    @DeleteMapping("/{transactionId}")
    public ResponseEntity<?> deleteTransaction(@PathVariable Long transactionId, @RequestParam Long userId) {
        Transaction existing = transactionRepository.findByIdAndUserId(transactionId, userId).orElseThrow();
        transactionRepository.delete(existing);
        return ResponseEntity.ok(Map.of("deleted", true, "id", transactionId));
    }
}
