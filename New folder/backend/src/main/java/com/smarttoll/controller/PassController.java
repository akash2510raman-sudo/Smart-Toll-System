package com.smarttoll.controller;

import com.smarttoll.model.Requests.PassRequest;
import com.smarttoll.model.Requests.RenewalRequest;
import com.smarttoll.model.TollPass;
import com.smarttoll.service.PassService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Validated
@RestController
@RequestMapping("/api")
public class PassController {
    private final PassService service;

    public PassController(PassService service) {
        this.service = service;
    }

    @GetMapping("/passes")
    public List<TollPass> all(@RequestParam(defaultValue = "") String search) {
        return service.findAll(search);
    }

    @PostMapping("/passes")
    @ResponseStatus(HttpStatus.CREATED)
    public TollPass issue(@Valid @RequestBody PassRequest request) {
        return service.issue(request);
    }

    @PostMapping("/passes/{passId}/renew")
    @ResponseStatus(HttpStatus.CREATED)
    public TollPass renew(@PathVariable String passId, @Valid @RequestBody RenewalRequest request) {
        return service.renew(passId, request.amount());
    }

    @GetMapping("/passes/verify")
    public TollPass verify(@RequestParam String vehicleNo) {
        return service.verify(vehicleNo);
    }

    @GetMapping("/renewals")
    public List<TollPass> renewals() {
        return service.findExpiring();
    }
}
