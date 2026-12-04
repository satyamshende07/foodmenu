
import FoodList from "../components/FoodList";
import Login from "../components/Login";
import Register from "../components/Register";
import heroFood from "../assets/hero-food.png";
import { useState } from "react";
import api from "../services/api";

function Home({
  isLoggedIn,
  setIsLoggedIn,
  setUserRole,
  cart,
  setCart,
  showRegister,
  setShowRegister,
}) {
  const [reservationLoading, setReservationLoading] = useState(false);
  const [reservationMessage, setReservationMessage] = useState("");
  const [reservationMessageType, setReservationMessageType] = useState("");

  // Control reservation form visibility
  const [showReservation, setShowReservation] = useState(false);

  // Handle table reservation
  const handleReservation = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    const reservationData = {
      customerName: formData.get("customerName"),
      mobileNumber: formData.get("mobileNumber"),
      email: formData.get("email"),
      reservationDate: formData.get("reservationDate"),
      reservationTime: `${formData.get("reservationTime")}:00`,
      guests: Number(formData.get("guests")),
      specialRequest: formData.get("specialRequest"),
    };

    setReservationLoading(true);
    setReservationMessage("");
    setReservationMessageType("");

    try {
      const response = await api.post(
        "/reservations",
        reservationData
      );

      setReservationMessage(
        `Reservation submitted successfully! ID: ${response.data.id}`
      );

      setReservationMessageType("success");
      form.reset();

    } catch (error) {
      console.error("Reservation failed:", error);

      setReservationMessage(
        error.response?.data?.message ||
        "Unable to submit your reservation. Please try again."
      );

      setReservationMessageType("error");

    } finally {
      setReservationLoading(false);
    }
  };

  return (
    <>
      {/* Hero Section */}
      <section className="hero" id="home">
        <div className="hero-content">
          <p className="hero-tagline">
            WELCOME TO Crave & Co.
          </p>

          <h2>
            It's Not Just
            <br />
            Food, It's An
            <br />
            Experience.
          </h2>

          <p className="hero-description">
            Discover delicious flavours and enjoy
            every bite with us.
          </p>

          <div className="hero-buttons">
            <a href="#menu" className="primary-button">
              View Menu
            </a>

            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setShowReservation(true);

                setTimeout(() => {
                  document.getElementById("reservation")?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }, 0);
              }}
            >
              Book A Table
            </button>
          </div>
        </div>

        <div className="hero-image">
          <img
            src={heroFood}
            alt="Crave and Co signature food bowl"
          />
        </div>
      </section>

      {/* Table Reservation */}
      {showReservation && (
        <section
          className="reservation-section"
          id="reservation"
        >
          <div className="reservation-container">

            {/* Close Reservation Button */}
            <button
              type="button"
              className="reservation-close-btn"
              onClick={() => setShowReservation(false)}
              aria-label="Close reservation form"
              title="Close"
            >
              ×
            </button>

            <p className="section-tag">DINE WITH US</p>

            <h2>Reserve Your Table</h2>

            <p className="reservation-description">
              Join us for a memorable dining experience at Crave & Co.
            </p>

            <form
              className="reservation-form"
              onSubmit={handleReservation}
            >

              <div className="reservation-input-group">
                <label htmlFor="customerName">Full Name</label>
                <input
                  type="text"
                  id="customerName"
                  name="customerName"
                  placeholder="Enter your name"
                  required
                />
              </div>

              <div className="reservation-input-group">
                <label htmlFor="mobileNumber">Mobile Number</label>
                <input
                  type="tel"
                  id="mobileNumber"
                  name="mobileNumber"
                  placeholder="Enter mobile number"
                  pattern="[0-9]{10}"
                  maxLength="10"
                  required
                />
              </div>

              <div className="reservation-input-group">
                <label htmlFor="email">Email Address</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  placeholder="Enter your email address"
                  required
                />
              </div>

              <div className="reservation-input-group">
                <label htmlFor="reservationDate">
                  Reservation Date
                </label>
                <input
                  type="date"
                  id="reservationDate"
                  name="reservationDate"
                  min={new Date().toLocaleDateString("en-CA")}
                  required
                />
              </div>

              <div className="reservation-input-group">
                <label htmlFor="reservationTime">
                  Preferred Time
                </label>
                <select
                  id="reservationTime"
                  name="reservationTime"
                  required
                  defaultValue=""
                >
                  <option value="" disabled>Select time</option>
                  <option value="12:00">12:00 PM</option>
                  <option value="13:00">1:00 PM</option>
                  <option value="14:00">2:00 PM</option>
                  <option value="18:00">6:00 PM</option>
                  <option value="19:00">7:00 PM</option>
                  <option value="20:00">8:00 PM</option>
                  <option value="21:00">9:00 PM</option>
                </select>
              </div>

              <div className="reservation-input-group">
                <label htmlFor="guests">Number of Guests</label>
                <select
                  id="guests"
                  name="guests"
                  defaultValue="2"
                  required
                >
                  <option value="1">1 Guest</option>
                  <option value="2">2 Guests</option>
                  <option value="3">3 Guests</option>
                  <option value="4">4 Guests</option>
                  <option value="5">5 Guests</option>
                  <option value="6">6 Guests</option>
                  <option value="7">7 Guests</option>
                  <option value="8">8 Guests</option>
                </select>
              </div>

              <div className="reservation-input-group">
                <label htmlFor="specialRequest">
                  Special Requests
                </label>
                <textarea
                  id="specialRequest"
                  name="specialRequest"
                  placeholder="Any special requests? (Optional)"
                  rows="3"
                />
              </div>

              {reservationMessage && (
                <div
                  className={`reservation-message ${reservationMessageType}`}
                  role="alert"
                >
                  {reservationMessage}
                </div>
              )}

              <button
                type="submit"
                className="reservation-submit-btn"
                disabled={reservationLoading}
              >
                {reservationLoading
                  ? "Submitting Reservation..."
                  : "Reserve Now"}
              </button>

            </form>
          </div>
        </section>
      )}

      {/* Popular Dishes */}
      <section className="menu-section" id="menu">
        <p className="section-tag">OUR SPECIALITIES</p>
        <h2>Popular Dishes</h2>

        <FoodList
          cart={cart}
          setCart={setCart}
          limit={4}
        />

        <div className="view-full-menu">
          <a href="/menu" className="view-menu-button">
            View Full Menu →
          </a>
        </div>
      </section>

      {/* Login and Registration */}
      {!isLoggedIn && (
        <section className="login-section" id="login">
          <div className="auth-container">
            <div className="auth-tabs">
              <button
                className={!showRegister ? "active" : ""}
                onClick={() => setShowRegister(false)}
              >
                Login
              </button>

              <button
                className={showRegister ? "active" : ""}
                onClick={() => setShowRegister(true)}
              >
                Register
              </button>
            </div>

            {showRegister ? (
              <Register
                onRegisterSuccess={() => setShowRegister(false)}
              />
            ) : (
              <Login
                onLoginSuccess={() => {
                  setIsLoggedIn(true);
                  setUserRole(
                    localStorage.getItem("role")?.toUpperCase()
                  );
                }}
              />
            )}
          </div>
        </section>
      )}

      {/* Why Choose Crave & Co. */}
      <section className="why-choose-section">
        <p className="section-tag">
          THE CRAVE & CO. EXPERIENCE
        </p>

        <h2>Why Choose Crave & Co.?</h2>

        <p className="why-choose-description">
          We believe great food is more than just a meal.
          It's about quality, passion and unforgettable flavours.
        </p>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">✦</div>
            <h3>Fresh Ingredients</h3>
            <p>
              We use quality ingredients to bring freshness
              and flavour to every dish.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">♨</div>
            <h3>Expert Preparation</h3>
            <p>
              Every dish is prepared with care, passion
              and attention to detail.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">♡</div>
            <h3>Made With Love</h3>
            <p>
              We want every meal to give you a memorable
              and satisfying experience.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer>
        <h2>Crave & Co.</h2>
        <p>Good Food. Great Experience.</p>
        <p>© 2026 Crave & Co. All rights reserved.</p>
      </footer>
    </>
  );
}

export default Home;
