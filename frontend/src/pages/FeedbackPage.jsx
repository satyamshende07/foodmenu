
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../services/api";
import "./FeedbackPage.css";

function FeedbackPage() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");

  // Food feedback state
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  // Delivery partner rating state
  const [partnerRating, setPartnerRating] = useState(0);
  const [partnerMessage, setPartnerMessage] = useState("");
  const [partnerSubmitting, setPartnerSubmitting] = useState(false);
  const [partnerSuccess, setPartnerSuccess] = useState(false);
  const [partnerError, setPartnerError] = useState("");

  const getRatingLabel = (value) => {
    switch (value) {
      case 1: return "Poor";
      case 2: return "Fair";
      case 3: return "Good";
      case 4: return "Very Good";
      case 5: return "Excellent!";
      default: return "Select your rating";
    }
  };

  // Submit food feedback
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!orderId) {
      setError("Order ID is missing.");
      return;
    }

    if (!localStorage.getItem("token")) {
      setError("Please log in before submitting feedback.");
      return;
    }

    if (rating < 1 || rating > 5) {
      setError("Please select a rating from 1 to 5 stars.");
      return;
    }

    if (!message.trim()) {
      setError("Please write your feedback.");
      return;
    }

    try {
      setSubmitting(true);

      await api.post("/feedback", {
        orderId,
        rating,
        message: message.trim()
      });

      setSuccess(true);
      setRating(0);
      setMessage("");

    } catch (err) {
      console.error("Food feedback submission failed:", err);

      if (err.response?.status === 409) {
        setError("You have already submitted food feedback for this order.");
      } else {
        setError(
          err.response?.data?.message ||
          "Unable to submit feedback. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Submit delivery partner rating
  const handlePartnerSubmit = async (event) => {
    event.preventDefault();
    setPartnerError("");

    if (!orderId) {
      setPartnerError("Order ID is missing.");
      return;
    }

    if (!localStorage.getItem("token")) {
      setPartnerError("Please log in before submitting your rating.");
      return;
    }

    if (partnerRating < 1 || partnerRating > 5) {
      setPartnerError("Please select a rating from 1 to 5 stars.");
      return;
    }

    try {
      setPartnerSubmitting(true);

      await api.post("/delivery-partner-ratings", {
        orderId,
        rating: partnerRating,
        message: partnerMessage.trim()
      });

      setPartnerSuccess(true);
      setPartnerRating(0);
      setPartnerMessage("");

    } catch (err) {
      console.error("Delivery partner rating failed:", err);

      if (err.response?.status === 409) {
        setPartnerError(
          "You have already rated the delivery partner for this order."
        );
      } else {
        setPartnerError(
          err.response?.data?.message ||
          "Unable to submit delivery partner rating. Please try again."
        );
      }
    } finally {
      setPartnerSubmitting(false);
    }
  };

  return (
    <div className="customer-feedback-page">
      <div className="customer-feedback-card">

        <div className="feedback-brand">
          CRAVE <span>&</span> CO.
        </div>

        <div className="feedback-heading">
          <span>WE VALUE YOUR EXPERIENCE</span>

          <h1>How Was Your Order?</h1>

          <p>
            Share your experience and help us improve
            our food and delivery service.
          </p>
        </div>

        {orderId ? (
          <div className="feedback-order-id">
            <span>Order ID</span>
            <strong>{orderId}</strong>
          </div>
        ) : (
          <p className="feedback-error">
            Order ID is missing. Please use the link
            provided in your delivery email.
          </p>
        )}

        {/* FOOD FEEDBACK */}
        <section className="feedback-rating-section">
          <h2>Food Feedback</h2>
          <p>How would you rate the food?</p>

          {success ? (
            <div className="feedback-success">
              <div className="feedback-success-icon">✓</div>
              <h3>Food Feedback Submitted!</h3>
              <p>Thank you for sharing your food experience.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="feedback-stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={
                      star <= rating
                        ? "feedback-star active"
                        : "feedback-star"
                    }
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} out of 5`}
                    aria-pressed={rating === star}
                  >
                    ★
                  </button>
                ))}
              </div>

              <p>{getRatingLabel(rating)}</p>

              <div className="feedback-message-section">
                <label htmlFor="feedbackMessage">
                  Tell us about the food
                </label>

                <textarea
                  id="feedbackMessage"
                  rows="4"
                  maxLength="1000"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="How was the taste, quality and presentation?"
                  required
                />

                <small>{message.length}/1000 characters</small>
              </div>

              {error && (
                <div className="feedback-error">{error}</div>
              )}

              <button
                type="submit"
                className="feedback-submit-button"
                disabled={submitting || !orderId}
              >
                {submitting ? "Submitting..." : "Submit Food Feedback"}
              </button>
            </form>
          )}
        </section>

        <hr />

        {/* DELIVERY PARTNER RATING */}
        <section className="feedback-rating-section">
          <h2>Delivery Partner Rating</h2>
          <p>How was your delivery experience?</p>

          {partnerSuccess ? (
            <div className="feedback-success">
              <div className="feedback-success-icon">✓</div>
              <h3>Delivery Partner Rating Submitted!</h3>
              <p>Thank you for appreciating our delivery service.</p>
            </div>
          ) : (
            <form onSubmit={handlePartnerSubmit}>
              <div className="feedback-stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={
                      star <= partnerRating
                        ? "feedback-star active"
                        : "feedback-star"
                    }
                    onClick={() => setPartnerRating(star)}
                    aria-label={`Rate ${star} out of 5`}
                    aria-pressed={partnerRating === star}
                  >
                    ★
                  </button>
                ))}
              </div>

              <p>{getRatingLabel(partnerRating)}</p>

              <div className="feedback-message-section">
                <label htmlFor="partnerMessage">
                  Delivery experience (optional)
                </label>

                <textarea
                  id="partnerMessage"
                  rows="4"
                  maxLength="1000"
                  value={partnerMessage}
                  onChange={(event) =>
                    setPartnerMessage(event.target.value)
                  }
                  placeholder="Was the delivery partner polite and punctual?"
                />

                <small>{partnerMessage.length}/1000 characters</small>
              </div>

              {partnerError && (
                <div className="feedback-error">{partnerError}</div>
              )}

              <button
                type="submit"
                className="feedback-submit-button"
                disabled={partnerSubmitting || !orderId}
              >
                {partnerSubmitting
                  ? "Submitting..."
                  : "Submit Delivery Partner Rating"}
              </button>
            </form>
          )}
        </section>

        <Link to="/" className="feedback-home-button">
          Back to Home
        </Link>

      </div>
    </div>
  );
}

export default FeedbackPage;
