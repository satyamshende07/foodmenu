
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.Reservation;
import com.example.foodmenu.service.ReservationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;
import java.time.LocalDate;
import java.time.LocalTime;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@RestController
@RequestMapping("/reservations")
@CrossOrigin(origins = "http://localhost:5173")
public class ReservationController {

    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    // Create a new reservation
    @PostMapping
    public ResponseEntity<Reservation> createReservation(
            @RequestBody Reservation reservation) {

        Reservation savedReservation =
                reservationService.createReservation(reservation);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(savedReservation);
    }

    // Get all reservations
    @GetMapping
    public ResponseEntity<List<Reservation>> getAllReservations() {

        return ResponseEntity.ok(
                reservationService.getAllReservations()
        );
    }

    // Update reservation status (Admin)
    @PutMapping("/{id}/status")
    public ResponseEntity<Reservation> updateReservationStatus(
            @PathVariable String id,
            @RequestParam String status,
            @RequestParam(required = false) String rejectionReason,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate suggestedDate,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.TIME)
            LocalTime suggestedTime) {

        Reservation updatedReservation =
                reservationService.updateReservationStatus(
                        id,
                        status,
                        rejectionReason,
                        suggestedDate,
                        suggestedTime
                );

        return ResponseEntity.ok(updatedReservation);
    }

    // Customer reservation lookup
    @GetMapping("/{id}/lookup")
    public ResponseEntity<Reservation> getReservationForCustomer(
            @PathVariable String id,
            @RequestParam String mobileNumber) {

        Reservation reservation =
                reservationService.getReservationForCustomer(
                        id, mobileNumber
                );

        return ResponseEntity.ok(reservation);
    }

}
