
import { useState } from "react";
import api from "../services/api";

function MyReservations() {
  const [reservationId, setReservationId] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError("");
    setReservation(null);

    try {
      const response = await api.get(
        `/reservations/${reservationId}/lookup`,
        {
          params: { mobileNumber },
        }
      );

      setReservation(response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Reservation not found. Please check your details."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="my-reservations-section">
      <div className="my-reservations-container">
        <p className="section-tag">YOUR BOOKING</p>
        <h2>My Reservations</h2>

        <p>
          Enter your reservation ID and mobile number to
          check your booking status.
        </p>

        <form onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Reservation ID"
            value={reservationId}
            onChange={(e) => setReservationId(e.target.value)}
            required
          />

          <input
            type="tel"
            placeholder="10-digit mobile number"
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            pattern="[0-9]{10}"
            maxLength="10"
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? "Checking..." : "Check Reservation"}
          </button>
        </form>

        {error && <p className="reservation-message error">{error}</p>}

        {reservation && (
         
<div className="reservation-result">
  <h3>Reservation Details</h3>

  <p><strong>Name:</strong> {reservation.customerName}</p>
  <p><strong>Date:</strong> {reservation.reservationDate}</p>
  <p><strong>Time:</strong> {reservation.reservationTime}</p>
  <p><strong>Guests:</strong> {reservation.guests}</p>

  <p>
    <strong>Status:</strong>{" "}
    <span className={`reservation-status ${reservation.status?.toLowerCase()}`}>
      {reservation.status}
    </span>
  </p>

  {reservation.status === "REJECTED" && (
    <div className="reservation-rejection">
      <h4>Reservation Update</h4>
      <p><strong>Reason:</strong> {reservation.rejectionReason}</p>

      {reservation.suggestedDate && reservation.suggestedTime && (
        <div className="reservation-alternative">
          <strong>Alternative Slot Offered</strong>
          <p>Date: {reservation.suggestedDate}</p>
          <p>Time: {reservation.suggestedTime}</p>
        </div>
      )}
    </div>
  )}

  {reservation.status === "CONFIRMED" && (
    <div className="reservation-notification">
      <h4>Booking Confirmed!</h4>
      <p>{reservation.notificationMessage}</p>
    </div>
  )}

  <p>
    <strong>Payment:</strong>{" "}
    {reservation.paymentStatus || "UNPAID"}
  </p>
</div>

        )}
      </div>
    </section>
  );
}

export default MyReservations;
