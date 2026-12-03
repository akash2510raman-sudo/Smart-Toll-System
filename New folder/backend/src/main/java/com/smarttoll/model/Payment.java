package com.smarttoll.model;

import java.math.BigDecimal;
import java.time.LocalDate;

public record Payment(String paymentId, String passId, String vehicleNo, String ownerName,
                     BigDecimal amount, LocalDate paymentDate, String status) {}
