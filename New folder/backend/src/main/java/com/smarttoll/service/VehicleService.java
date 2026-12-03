package com.smarttoll.service;

import com.smarttoll.error.NotFoundException;
import com.smarttoll.model.Requests.VehicleRequest;
import com.smarttoll.model.Vehicle;
import com.smarttoll.repository.VehicleRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.time.LocalDate;

@Service
public class VehicleService {
    private final VehicleRepository repository;

    public VehicleService(VehicleRepository repository) {
        this.repository = repository;
    }

    public List<Vehicle> findAll(String query) {
        return repository.findAll(query == null ? "" : query);
    }

    @Transactional
    public Vehicle create(VehicleRequest request) {
        String number = normalize(request.vehicleNo());
        repository.insert(number, request.ownerName().trim(), request.phone().trim());
        return repository.findByNumber(number).orElseThrow();
    }

    @Transactional
    public Vehicle update(String number, VehicleRequest request) {
        String normalized = normalize(number);
        if (!repository.exists(normalized)) throw new NotFoundException("Vehicle not found.");
        if (!normalized.equals(normalize(request.vehicleNo()))) {
            throw new IllegalArgumentException("Vehicle registration number cannot be changed.");
        }
        repository.update(normalized, request.ownerName().trim(), request.phone().trim());
        return repository.findByNumber(normalized).orElseThrow();
    }

    @Transactional
    public void delete(String number) {
        if (repository.delete(normalize(number)) == 0) throw new NotFoundException("Vehicle not found.");
    }

    public Vehicle requireVehicle(String vehicleNo) {
        return repository.findByNumber(normalize(vehicleNo))
                .orElseThrow(() -> new NotFoundException("Register this vehicle before issuing a pass."));
    }

    public long count() {
        return repository.count();
    }

    public long registeredThisMonth() {
        return repository.countCreatedSince(LocalDate.now().withDayOfMonth(1));
    }

    public List<java.util.Map<String, Object>> monthlyRegistrations() {
        return repository.monthlyRegistrations();
    }

    private String normalize(String value) {
        return value.trim().replaceAll("\\s+", "").toUpperCase();
    }
}
