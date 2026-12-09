
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../services/api";
import "./FeedbackPage.css";

function FeedbackPage() {

  const [searchParams] = useSearchParams();

  const orderId = searchParams.get("orderId");

  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {

    event.preventDefault();

    setError("");

    if (!orderId) {
      setError("Order ID is missing.");
      return;
    }

    if (!localStorage.getItem("token")) {
      setError("Please log in before submitting feedback. Reopen your feedback email after logging in.");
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

      console.error("Feedback submission failed:", err);

      if (err.response?.status === 409) {
        setError("You have already submitted feedback for this order.");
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

  return (

    <div className="customer-feedback-page">

      <div className="customer-feedback-card">

        <div className="feedback-brand">
          CRAVE <span>&</span> CO.
        </div>

        {success ? (

          <div className="feedback-success">

            <div className="feedback-success-icon">
              ✓
            </div>

            <h1>Thank You!</h1>

            <p>
              Your feedback has been submitted successfully.
              We appreciate you choosing Crave & Co.
            </p>

            <Link to="/" className="feedback-home-button">
              Back to Home
            </Link>

          </div>

        ) : (

          <>

            <div className="feedback-heading">

              <span>WE VALUE YOUR EXPERIENCE</span>

              <h1>How Was Your Order?</h1>

              <p>
                Your feedback helps us improve our food
                and delivery experience.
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

            <form onSubmit={handleSubmit}>

              <div className="feedback-rating-section">

                <h3>Rate Your Experience</h3>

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

                <p>
                  {rating === 0
                    ? "Select your rating"
                    : rating === 1
                    ? "Poor"
                    : rating === 2
                    ? "Fair"
                    : rating === 3
                    ? "Good"
                    : rating === 4
                    ? "Very Good"
                    : "Excellent!"}
                </p>

              </div>

              <div className="feedback-message-section">

                <label htmlFor="feedbackMessage">
                  Tell us about your experience
                </label>

                <textarea
                  id="feedbackMessage"
                  rows="5"
                  maxLength="1000"
                  value={message}
                  onChange={(event) =>
                    setMessage(event.target.value)
                  }
                  placeholder="How was the food? How was the delivery? Share your experience..."
                  required
                />

                <small>
                  {message.length}/1000 characters
                </small>

              </div>

              {error && (
                <div className="feedback-error">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="feedback-submit-button"
                disabled={submitting || !orderId}
              >
                {submitting
                  ? "Submitting..."
                  : "Submit Feedback"}
              </button>

            </form>

          </>

        )}

      </div>

    </div>
  );
}

export default FeedbackPage;
