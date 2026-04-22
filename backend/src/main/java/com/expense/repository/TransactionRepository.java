package com.expense.repository;

import java.util.Date;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.expense.entity.Transaction;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

	List<Transaction> findAllByUserIdOrderByDateDesc(Long userId);

	List<Transaction> findAllByUserIdAndDateBetweenOrderByDateDesc(Long userId, Date start, Date end);

	boolean existsByUserIdAndTypeIgnoreCaseAndDateBetween(Long userId, String type, Date start, Date end);

	Optional<Transaction> findByIdAndUserId(Long id, Long userId);
}
