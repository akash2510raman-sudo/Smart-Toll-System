package com.smarttoll.controller;

import com.smarttoll.model.Requests.VehicleRequest;
import com.smarttoll.model.Vehicle;
import com.smarttoll.service.VehicleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {
    private final VehicleService service;

    public VehicleController(VehicleService service) {
        this.service = service;
    }

    @GetMapping
    public List<Vehicle> all(@RequestParam(defaultValue = "") String search) {
        return service.findAll(search);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Vehicle create(@Valid @RequestBody VehicleRequest request) {
        return service.create(request);
    }

    @PutMapping("/{vehicleNo}")
    public Vehicle update(@PathVariable String vehicleNo, @Valid @RequestBody VehicleRequest request) {
        return service.update(vehicleNo, request);
    }

    @DeleteMapping("/{vehicleNo}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String vehicleNo) {
        service.delete(vehicleNo);
    }
}
