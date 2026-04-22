package com.expense.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonManagedReference;

import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(nullable = false, length = 100)
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private String password;

    @Column(length = 6)
    @JsonIgnore
    private String passwordResetOtp;

    @JsonIgnore
    private LocalDateTime passwordResetOtpExpiresAt;

    @Column(nullable = false)
    private String currency = "INR";

    @Column(nullable = false)
    private String timezone = "Asia/Kolkata";

    @Column(nullable = false)
    private Boolean reminderEnabled = true;

    @Column(nullable = false)
    private Integer reminderHour = 18;

    @Column(nullable = false)
    private Integer reminderMinute = 0;

    @Column(nullable = false)
    private Double categoryAlertThreshold = 90.0;

    @Column(nullable = false)
    private Double balanceAlertThreshold = 90.0;

    @Column(nullable = false)
    private Double suspiciousMultiplier = 2.5;

    @Column(nullable = false)
    private Double suspiciousMinAmount = 2000.0;

    private LocalDate lastExpenseReminderSentOn;

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL)
    @JsonManagedReference
    private List<Transaction> transactions;
    // getters and setters

    public Long getId() {
        return id;
    }

    public List<Transaction> getTransactions() {
		return transactions;
	}

	public void setTransactions(List<Transaction> transactions) {
		this.transactions = transactions;
	}

	public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getPasswordResetOtp() {
        return passwordResetOtp;
    }

    public void setPasswordResetOtp(String passwordResetOtp) {
        this.passwordResetOtp = passwordResetOtp;
    }

    public LocalDateTime getPasswordResetOtpExpiresAt() {
        return passwordResetOtpExpiresAt;
    }

    public void setPasswordResetOtpExpiresAt(LocalDateTime passwordResetOtpExpiresAt) {
        this.passwordResetOtpExpiresAt = passwordResetOtpExpiresAt;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getTimezone() {
        return timezone;
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }

    public Boolean getReminderEnabled() {
        return reminderEnabled;
    }

    public void setReminderEnabled(Boolean reminderEnabled) {
        this.reminderEnabled = reminderEnabled;
    }

    public Integer getReminderHour() {
        return reminderHour;
    }

    public void setReminderHour(Integer reminderHour) {
        this.reminderHour = reminderHour;
    }

    public Integer getReminderMinute() {
        return reminderMinute;
    }

    public void setReminderMinute(Integer reminderMinute) {
        this.reminderMinute = reminderMinute;
    }

    public Double getCategoryAlertThreshold() {
        return categoryAlertThreshold;
    }

    public void setCategoryAlertThreshold(Double categoryAlertThreshold) {
        this.categoryAlertThreshold = categoryAlertThreshold;
    }

    public Double getBalanceAlertThreshold() {
        return balanceAlertThreshold;
    }

    public void setBalanceAlertThreshold(Double balanceAlertThreshold) {
        this.balanceAlertThreshold = balanceAlertThreshold;
    }

    public Double getSuspiciousMultiplier() {
        return suspiciousMultiplier;
    }

    public void setSuspiciousMultiplier(Double suspiciousMultiplier) {
        this.suspiciousMultiplier = suspiciousMultiplier;
    }

    public Double getSuspiciousMinAmount() {
        return suspiciousMinAmount;
    }

    public void setSuspiciousMinAmount(Double suspiciousMinAmount) {
        this.suspiciousMinAmount = suspiciousMinAmount;
    }

    public LocalDate getLastExpenseReminderSentOn() {
        return lastExpenseReminderSentOn;
    }

    public void setLastExpenseReminderSentOn(LocalDate lastExpenseReminderSentOn) {
        this.lastExpenseReminderSentOn = lastExpenseReminderSentOn;
    }
}
