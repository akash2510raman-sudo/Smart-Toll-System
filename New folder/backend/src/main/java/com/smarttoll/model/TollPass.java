package com.smarttoll.model;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TollPass(String passId, String vehicleNo, String ownerName, LocalDate startDate,
                       LocalDate endDate, BigDecimal amount, String status, long daysRemaining) {}
