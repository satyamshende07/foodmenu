
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Reservation;
import com.example.foodmenu.repository.ReservationRepository;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final EmailService emailService;

    private static final Logger logger =
            LoggerFactory.getLogger(ReservationService.class);

    public ReservationService(
            ReservationRepository reservationRepository,
            EmailService emailService) {

        this.reservationRepository = reservationRepository;
        this.emailService = emailService;
    }

    // Create a new reservation
    public Reservation createReservation(Reservation reservation) {

        reservation.setStatus("PENDING");
        reservation.setPaymentStatus("UNPAID");
        if (reservation.getReservationFee() == null) {
            reservation.setReservationFee(0.0);
        }

        return reservationRepository.save(reservation);
    }

    // Get all reservations
    public List<Reservation> getAllReservations() {
        return reservationRepository.findAll();
    }

    // Update reservation status and send email
    public Reservation updateReservationStatus(
            String id,
            String status,
            String rejectionReason,
            LocalDate suggestedDate,
            LocalTime suggestedTime) {

        if (status == null || status.isBlank()) {
            throw new RuntimeException("Reservation status is required");
        }

        String updatedStatus = status.toUpperCase();

        if (!List.of("PENDING", "CONFIRMED", "REJECTED", "COMPLETED")
                .contains(updatedStatus)) {
            throw new RuntimeException("Invalid reservation status");
        }

        Reservation reservation = reservationRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Reservation not found"));

        reservation.setStatus(updatedStatus);

        if (updatedStatus.equals("CONFIRMED")) {

            reservation.setNotificationMessage(
                    "Your table reservation at Crave & Co. has been confirmed! " +
                            "Please complete the reservation payment."
            );

            reservation.setRejectionReason(null);
            reservation.setSuggestedDate(null);
            reservation.setSuggestedTime(null);

        } else if (updatedStatus.equals("REJECTED")) {

            if (rejectionReason == null || rejectionReason.isBlank()) {
                throw new RuntimeException(
                        "Please provide a reason for rejecting the reservation"
                );
            }

            reservation.setRejectionReason(rejectionReason);
            reservation.setSuggestedDate(suggestedDate);
            reservation.setSuggestedTime(suggestedTime);

            String message =
                    "Unfortunately, your reservation could not be accepted. " +
                            "Reason: " + rejectionReason;

            if (suggestedDate != null && suggestedTime != null) {
                message += " We can offer you an alternative slot on "
                        + suggestedDate + " at " + suggestedTime + ".";
            }

            reservation.setNotificationMessage(message);

        } else if (updatedStatus.equals("COMPLETED")) {

            reservation.setNotificationMessage(
                    "Thank you for visiting Crave & Co.! " +
                            "We hope to see you again."
            );
        }

        // Save reservation first
        Reservation savedReservation =
                reservationRepository.save(reservation);

        // Send email after successfully saving the reservation
        sendReservationEmail(savedReservation);

        return savedReservation;
    }

    // Prepare and send reservation emails
    private void sendReservationEmail(Reservation reservation) {

        if (reservation.getEmail() == null ||
                reservation.getEmail().isBlank()) {

            logger.warn("No customer email found for reservation: {}",
                    reservation.getId());
            return;
        }

        String subject;
        String body;

        switch (reservation.getStatus()) {

            case "CONFIRMED":

                subject = "Your Table Reservation is Confirmed - Crave & Co.";

                body = "Hello " + reservation.getCustomerName() + ",\n\n"
                        + "Great news! Your table reservation has been confirmed.\n\n"
                        + "Reservation ID: " + reservation.getId() + "\n"
                        + "Date: " + reservation.getReservationDate() + "\n"
                        + "Time: " + reservation.getReservationTime() + "\n"
                        + "Guests: " + reservation.getGuests() + "\n\n"
                        + "Please complete your reservation payment.\n\n"
                        + "Thank you for choosing Crave & Co.!";

                break;

            case "REJECTED":

                subject = "Reservation Update - Crave & Co.";

                body = "Hello " + reservation.getCustomerName() + ",\n\n"
                        + "Unfortunately, we could not accept your reservation.\n\n"
                        + "Reason: " + reservation.getRejectionReason() + "\n\n";

                if (reservation.getSuggestedDate() != null &&
                        reservation.getSuggestedTime() != null) {

                    body += "We would like to offer you an alternative slot:\n"
                            + "Date: " + reservation.getSuggestedDate() + "\n"
                            + "Time: " + reservation.getSuggestedTime() + "\n\n";
                }

                body += "Please contact Crave & Co. if you would like to "
                        + "discuss another available slot.\n\n"
                        + "Thank you for understanding.";

                break;

            case "COMPLETED":

                subject = "Thank You for Visiting Crave & Co.!";

                body = "Hello " + reservation.getCustomerName() + ",\n\n"
                        + "Thank you for dining with Crave & Co.!\n"
                        + "We hope you enjoyed your experience.\n\n"
                        + "We look forward to welcoming you again.";

                break;

            default:
                return;
        }

        try {
            emailService.sendEmail(
                    reservation.getEmail(),
                    subject,
                    body
            );

            logger.info("Reservation email sent for ID: {}",
                    reservation.getId());

        } catch (MailException exception) {

            logger.error("Unable to send reservation email for ID: {}",
                    reservation.getId(), exception);
        }
    }

    // Customer reservation lookup
    public Reservation getReservationForCustomer(
            String id,
            String mobileNumber) {

        Reservation reservation = reservationRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Reservation not found"));

        if (mobileNumber == null ||
                !mobileNumber.equals(reservation.getMobileNumber())) {

            throw new RuntimeException("Reservation not found");
        }

        return reservation;
    }
}
