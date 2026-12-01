
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Reservation;
import com.example.foodmenu.repository.ReservationRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ReservationService {

    private final ReservationRepository reservationRepository;

    public ReservationService(ReservationRepository reservationRepository) {
        this.reservationRepository = reservationRepository;
    }

    // Create a new reservation
    public Reservation createReservation(Reservation reservation) {

        reservation.setStatus("PENDING");

        return reservationRepository.save(reservation);
    }

    // Get all reservations
    public List<Reservation> getAllReservations() {
        return reservationRepository.findAll();
    }
}
