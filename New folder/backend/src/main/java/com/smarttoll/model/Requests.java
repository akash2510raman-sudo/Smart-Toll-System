package com.smarttoll.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;

import java.math.BigDecimal;

public final class Requests {
    private Requests() {}

    public record VehicleRequest(
            @NotBlank @Pattern(regexp = "^[A-Za-z0-9 -]{6,15}$", message = "Enter a valid vehicle registration number")
            String vehicleNo,
            @NotBlank @Size(max = 100) String ownerName,
            @NotBlank @Pattern(regexp = "^[6-9][0-9]{9}$", message = "Enter a valid 10-digit Indian phone number")
            String phone) {}

    public record PassRequest(
            @NotBlank @Pattern(regexp = "^[A-Za-z0-9 -]{6,15}$", message = "Enter a valid vehicle registration number")
            String vehicleNo,
            @DecimalMin(value = "1.00") @Digits(integer = 8, fraction = 2) BigDecimal amount) {}

    public record RenewalRequest(
            @DecimalMin(value = "1.00") @Digits(integer = 8, fraction = 2) BigDecimal amount) {}
}
