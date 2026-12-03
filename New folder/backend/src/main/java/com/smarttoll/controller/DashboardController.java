package com.smarttoll.controller;

import com.smarttoll.service.PassService;
import com.smarttoll.service.PaymentService;
import com.smarttoll.service.VehicleService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final VehicleService vehicles;
    private final PassService passes;
    private final PaymentService payments;

    public DashboardController(VehicleService vehicles, PassService passes, PaymentService payments) {
        this.vehicles = vehicles;
        this.passes = passes;
        this.payments = payments;
    }

    @GetMapping
    public Map<String, Object> summary() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totalVehicles", vehicles.count());
        result.put("totalPasses", passes.count());
        result.put("activePasses", passes.activeCount());
        result.put("expiredPasses", passes.expiredCount());
        result.put("expiringSoon", passes.expiringCount());
        result.put("totalCollected", payments.totalCollected());
        result.put("paymentsCount", payments.count());
        result.put("registrationsThisMonth", vehicles.registeredThisMonth());
        result.put("recentVehicles", vehicles.findAll("").stream().limit(5).toList());
        result.put("monthlyRegistrations", vehicles.monthlyRegistrations());
        result.put("recentPayments", payments.recent());
        result.put("upcomingRenewals", passes.findExpiring());
        result.put("monthlyCollections", payments.monthlyTotals());
        return result;
    }
}
