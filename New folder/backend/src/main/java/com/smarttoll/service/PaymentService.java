package com.smarttoll.service;

import com.smarttoll.model.Payment;
import com.smarttoll.repository.PaymentRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class PaymentService {
    private final PaymentRepository repository;

    public PaymentService(PaymentRepository repository) {
        this.repository = repository;
    }

    public List<Payment> findAll(String vehicle, String status, LocalDate from, LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new IllegalArgumentException("Start date must not be after end date.");
        }
        return repository.findAll(vehicle == null ? "" : vehicle, status, from, to);
    }

    public List<Payment> recent() { return repository.findRecent(5); }
    public java.math.BigDecimal totalCollected() { return repository.totalCollected(); }
    public List<java.util.Map<String, Object>> monthlyTotals() { return repository.monthlyTotals(); }
    public long count() { return repository.count(); }
}
