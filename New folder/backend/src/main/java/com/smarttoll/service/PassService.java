package com.smarttoll.service;

import com.smarttoll.error.NotFoundException;
import com.smarttoll.model.Requests.PassRequest;
import com.smarttoll.model.TollPass;
import com.smarttoll.repository.PassRepository;
import com.smarttoll.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class PassService {
    private final PassRepository passes;
    private final PaymentRepository payments;
    private final VehicleService vehicles;

    public PassService(PassRepository passes, PaymentRepository payments, VehicleService vehicles) {
        this.passes = passes;
        this.payments = payments;
        this.vehicles = vehicles;
    }

    public List<TollPass> findAll(String query) {
        return passes.findAll(query == null ? "" : query);
    }

    @Transactional
    public TollPass issue(PassRequest request) {
        String vehicleNo = request.vehicleNo().trim().replaceAll("\\s+", "").toUpperCase();
        vehicles.requireVehicle(vehicleNo);
        LocalDate today = LocalDate.now();
        TollPass existing = passes.findLatestForVehicle(vehicleNo).orElse(null);
        LocalDate start = existing != null && !existing.endDate().isBefore(today)
                ? existing.endDate().plusDays(1) : today;
        return createPass(vehicleNo, start, request.amount());
    }

    @Transactional
    public TollPass renew(String passId, java.math.BigDecimal amount) {
        TollPass existing = passes.findById(passId).orElseThrow(() -> new NotFoundException("Pass not found."));
        LocalDate today = LocalDate.now();
        LocalDate start = existing.endDate().isBefore(today) ? today : existing.endDate().plusDays(1);
        return createPass(existing.vehicleNo(), start, amount);
    }

    private TollPass createPass(String vehicleNo, LocalDate start, java.math.BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) throw new IllegalArgumentException("Pass amount must be greater than zero.");
        String uniqueToken = UUID.randomUUID().toString().replace("-", "").toUpperCase();
        String passId = "PASS-" + uniqueToken;
        String paymentId = "PAY-" + uniqueToken;
        passes.insert(passId, vehicleNo, start, start.plusMonths(1).minusDays(1), amount);
        payments.insert(paymentId, passId, amount, LocalDate.now(), "SUCCESS");
        return passes.findById(passId).orElseThrow();
    }

    @Transactional(readOnly = true)
    public TollPass verify(String vehicleNo) {
        return passes.findLatestForVehicle(vehicleNo.trim().replaceAll("\\s+", "").toUpperCase())
                .orElseThrow(() -> new NotFoundException("No pass found for this vehicle."));
    }

    public List<TollPass> findExpiring() {
        return passes.findExpiring(LocalDate.now(), LocalDate.now().plusDays(7));
    }

    public List<TollPass> recent() {
        return passes.findRecent(5);
    }

    public long count() { return passes.count(); }
    public long activeCount() { return passes.countByStatus("ACTIVE"); }
    public long expiredCount() { return passes.countByStatus("EXPIRED"); }
    public long expiringCount() { return passes.countByStatus("EXPIRING SOON"); }
    public long createdThisMonth() { return passes.countCreatedSince(LocalDate.now().withDayOfMonth(1)); }
}
