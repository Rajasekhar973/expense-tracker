package com.expense.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.expense.dto.BudgetRequest;
import com.expense.entity.Budget;
import com.expense.entity.User;
import com.expense.repository.BudgetRepository;
import com.expense.repository.UserRepository;

@RestController
@RequestMapping("/budgets")
@CrossOrigin(origins = "*")
public class BudgetController {

    @Autowired
    private BudgetRepository budgetRepository;

    @Autowired
    private UserRepository userRepository;

    @GetMapping
    public List<Budget> getBudgets(@RequestParam Long userId) {
        return budgetRepository.findAllByUserIdOrderByCategoryAsc(userId);
    }

    @PostMapping("/bulk")
    public ResponseEntity<?> saveBudgets(@RequestParam Long userId, @RequestBody List<BudgetRequest> requests) {
        User user = userRepository.findById(userId).orElseThrow();

        for (BudgetRequest request : requests) {
            if (request.getCategory() == null || request.getCategory().isBlank()) {
                continue;
            }

            Double amount = request.getAmount();
            if (amount == null || amount <= 0) {
                budgetRepository.findByUserIdAndCategory(userId, request.getCategory())
                        .ifPresent(budgetRepository::delete);
                continue;
            }

            Budget budget = budgetRepository.findByUserIdAndCategory(userId, request.getCategory())
                    .orElseGet(Budget::new);
            budget.setUser(user);
            budget.setCategory(request.getCategory());
            budget.setAmount(amount);
            budgetRepository.save(budget);
        }

        return ResponseEntity.ok(budgetRepository.findAllByUserIdOrderByCategoryAsc(userId));
    }
}
