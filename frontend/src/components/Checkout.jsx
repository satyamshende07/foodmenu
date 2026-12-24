
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function Checkout({ cart, onBack, onOrderSuccess }) {
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressLoading, setAddressLoading] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState("COD");

  const [deliveryType, setDeliveryType] = useState("NOW");
  const [scheduledDeliveryAt, setScheduledDeliveryAt] = useState("");

  // Custom date/time picker states
  const [showDateTimePicker, setShowDateTimePicker] = useState(false);
  const [draftDate, setDraftDate] = useState("");
  const [draftTime, setDraftTime] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

  // Get today's date in local timezone
  const getTodayDate = () => {
    const date = new Date();
    const offset = date.getTimezoneOffset();

    return new Date(date.getTime() - offset * 60000)
      .toISOString()
      .slice(0, 10);
  };

  // Get minimum allowed date and time
  const getMinimumDateTime = () => {
    const minimumDate = new Date(Date.now() + 60 * 60 * 1000);
    const offset = minimumDate.getTimezoneOffset();

    return new Date(minimumDate.getTime() - offset * 60000)
      .toISOString()
      .slice(0, 16);
  };

  // Fetch saved addresses
  useEffect(() => {
    const fetchAddresses = async () => {
      try {
        const response = await api.get("/addresses");
        const savedAddresses = response.data;

        setAddresses(savedAddresses);

        const defaultAddress = savedAddresses.find(
          (address) => address.defaultAddress
        );

        if (defaultAddress) {
          setSelectedAddressId(defaultAddress.id);
        } else if (savedAddresses.length > 0) {
          setSelectedAddressId(savedAddresses[0].id);
        }
      } catch (error) {
        console.error("Failed to fetch addresses:", error);
        setErrorMessage("Unable to load your saved addresses.");
      } finally {
        setAddressLoading(false);
      }
    };

    fetchAddresses();
  }, []);

  // Calculate total price
  const totalPrice = cart.reduce(
    (total, food) => total + food.price * food.quantity,
    0
  );

  // Get selected address
  const selectedAddress = addresses.find(
    (address) => address.id === selectedAddressId
  );

  // Handle delivery type change
  const handleDeliveryTypeChange = (type) => {
    setDeliveryType(type);
    setErrorMessage("");

    if (type === "NOW") {
      setScheduledDeliveryAt("");
      setShowDateTimePicker(false);
    }
  };

  // Open custom date/time picker
  const openDateTimePicker = () => {
    if (scheduledDeliveryAt) {
      const [date, time] = scheduledDeliveryAt.split("T");

      setDraftDate(date);
      setDraftTime(time);
    } else {
      setDraftDate("");
      setDraftTime("");
    }

    setErrorMessage("");
    setShowDateTimePicker(true);
  };

  // Confirm date and time
  const confirmDateTime = () => {
    if (!draftDate || !draftTime) {
      setErrorMessage("Please select both date and time.");
      return;
    }

    const selectedDateTime = new Date(`${draftDate}T${draftTime}`);
    const minimumDateTime = new Date(Date.now() + 60 * 60 * 1000);

    if (
      Number.isNaN(selectedDateTime.getTime()) ||
      selectedDateTime < minimumDateTime
    ) {
      setErrorMessage(
        "Please select a delivery time at least one hour in advance."
      );
      return;
    }

    setScheduledDeliveryAt(`${draftDate}T${draftTime}`);
    setShowDateTimePicker(false);
    setErrorMessage("");
  };

  // Place order
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!selectedAddress) {
      setErrorMessage("Please select a delivery address.");
      return;
    }

    if (deliveryType === "SCHEDULED") {
      if (!scheduledDeliveryAt) {
        setErrorMessage("Please select a delivery date and time.");
        return;
      }

      const selectedTime = new Date(scheduledDeliveryAt);
      const minimumTime = new Date(Date.now() + 60 * 60 * 1000);

      if (
        Number.isNaN(selectedTime.getTime()) ||
        selectedTime < minimumTime
      ) {
        setErrorMessage(
          "Please schedule delivery at least one hour in advance."
        );
        return;
      }
    }

    setLoading(true);
    setErrorMessage("");

    const orderData = {
      customerName: selectedAddress.fullName,
      mobileNumber: selectedAddress.mobileNumber,

      address: [
        selectedAddress.houseNumber,
        selectedAddress.street,
        selectedAddress.landmark,
        selectedAddress.city,
        selectedAddress.state,
        selectedAddress.pincode,
      ]
        .filter(Boolean)
        .join(", "),

      paymentMethod,
      deliveryType,

      scheduledDeliveryAt:
        deliveryType === "SCHEDULED"
          ? scheduledDeliveryAt
          : null,

      items: cart.map((food) => ({
        foodId: food.id,
        foodName: food.name,
        price: food.price,
        quantity: food.quantity,
      })),

      totalAmount: totalPrice,
    };

    try {
      const response = await api.post("/orders/place", orderData);

      setPlacedOrder(response.data);

      if (onOrderSuccess) {
        onOrderSuccess();
      }
    } catch (error) {
      console.error("Order placement failed:", error);

      setErrorMessage(
        error.response?.data?.message ||
          "Unable to place your order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Order confirmation
  if (placedOrder) {
    return (
      <section className="checkout-page">
        <div className="order-confirmation">
          <div className="success-icon">✓</div>

          <h2>Order Placed Successfully!</h2>

          <p>Thank you for ordering with Crave & Co.</p>

          <div className="confirmation-details">
            <p>
              <strong>Order ID:</strong> {placedOrder.id}
            </p>

            <p>
              <strong>Order Status:</strong>{" "}
              {placedOrder.orderStatus}
            </p>

            <p>
              <strong>Payment Method:</strong>{" "}
              {placedOrder.paymentMethod}
            </p>

            <p>
              <strong>Delivery Type:</strong>{" "}
              {placedOrder.deliveryType === "SCHEDULED"
                ? "Scheduled Delivery"
                : "Deliver Now"}
            </p>

            {placedOrder.deliveryType === "SCHEDULED" &&
              placedOrder.scheduledDeliveryAt && (
                <p>
                  <strong>Scheduled Delivery:</strong>{" "}
                  {new Date(
                    placedOrder.scheduledDeliveryAt
                  ).toLocaleString()}
                </p>
              )}

            <p>
              <strong>Total Amount:</strong>{" "}
              ₹{placedOrder.totalAmount}
            </p>
          </div>

          <button type="button" onClick={onBack}>
            Continue Ordering
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="checkout-page">
      <h2>Checkout</h2>

      {/* Order Summary */}
      <div className="checkout-summary">
        <h3>Order Summary</h3>

        {cart.map((food) => (
          <div className="checkout-item" key={food.id}>
            <span>
              {food.name} × {food.quantity}
            </span>

            <span>₹{food.price * food.quantity}</span>
          </div>
        ))}

        <h3>Total Amount: ₹{totalPrice}</h3>
      </div>

      {/* Delivery Address */}
      <div className="delivery-form">
        <h3>Delivery Address</h3>

        {addressLoading ? (
          <p>Loading your saved addresses...</p>
        ) : addresses.length === 0 ? (
          <div>
            <p>You haven't saved any delivery addresses yet.</p>

            <button
              type="button"
              onClick={() => navigate("/my-addresses")}
            >
              + Add Delivery Address
            </button>
          </div>
        ) : (
          <>
            <label htmlFor="savedAddress">
              Select Delivery Address
            </label>

            <select
              id="savedAddress"
              value={selectedAddressId}
              onChange={(event) =>
                setSelectedAddressId(event.target.value)
              }
              required
            >
              {addresses.map((address) => (
                <option key={address.id} value={address.id}>
                  {address.label} - {address.fullName}
                  {address.defaultAddress ? " (Default)" : ""}
                </option>
              ))}
            </select>

            {selectedAddress && (
              <div className="selected-address">
                <h4>
                  {selectedAddress.label}
                  {selectedAddress.defaultAddress && " (Default)"}
                </h4>

                <p>{selectedAddress.fullName}</p>
                <p>{selectedAddress.mobileNumber}</p>

                <p>
                  {selectedAddress.houseNumber},{" "}
                  {selectedAddress.street}
                </p>

                {selectedAddress.landmark && (
                  <p>{selectedAddress.landmark}</p>
                )}

                <p>
                  {selectedAddress.city},{" "}
                  {selectedAddress.state} -{" "}
                  {selectedAddress.pincode}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate("/my-addresses")}
            >
              Manage Addresses
            </button>
          </>
        )}
      </div>

      {/* Delivery Preference */}
      <div className="delivery-form">
        <h3>Delivery Preference</h3>

        <div className="delivery-options">
          <label className="delivery-option">
            <input
              type="radio"
              name="deliveryType"
              value="NOW"
              checked={deliveryType === "NOW"}
              onChange={() => handleDeliveryTypeChange("NOW")}
            />

            <span>Deliver Now</span>
          </label>

          <label className="delivery-option">
            <input
              type="radio"
              name="deliveryType"
              value="SCHEDULED"
              checked={deliveryType === "SCHEDULED"}
              onChange={() =>
                handleDeliveryTypeChange("SCHEDULED")
              }
            />

            <span>Schedule Delivery</span>
          </label>
        </div>

        {deliveryType === "SCHEDULED" && (
          <div className="scheduled-delivery-section">
            <label>Select Delivery Date and Time</label>

            <button
              type="button"
              className="datetime-select-button"
              onClick={openDateTimePicker}
            >
              <span>
                {scheduledDeliveryAt
                  ? new Date(
                      scheduledDeliveryAt
                    ).toLocaleString()
                  : "Choose date and time"}
              </span>

              <span>📅</span>
            </button>

            <p className="schedule-note">
              Please schedule your delivery at least one hour
              in advance.
            </p>

            {showDateTimePicker && (
              <div className="datetime-modal-overlay">
                <div
                  className="datetime-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="datetime-modal-title"
                >
                  <h3 id="datetime-modal-title">
                    Schedule Your Delivery
                  </h3>

                  <p>
                    Choose when you would like your food delivered.
                  </p>

                  <label htmlFor="deliveryDate">
                    Select Date
                  </label>

                  <input
                    id="deliveryDate"
                    type="date"
                    min={getTodayDate()}
                    value={draftDate}
                    onChange={(event) =>
                      setDraftDate(event.target.value)
                    }
                  />

                  <label htmlFor="deliveryTime">
                    Select Time
                  </label>

                  <input
                    id="deliveryTime"
                    type="time"
                    value={draftTime}
                    onChange={(event) =>
                      setDraftTime(event.target.value)
                    }
                  />

                  <div className="datetime-modal-actions">
                    <button
                      type="button"
                      className="datetime-cancel-button"
                      onClick={() =>
                        setShowDateTimePicker(false)
                      }
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      className="datetime-ok-button"
                      onClick={confirmDateTime}
                    >
                      OK
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Payment and Order Form */}
      <form className="delivery-form" onSubmit={handleSubmit}>
        <h3>Payment Details</h3>

        <label>Payment Method</label>

        <select
          value={paymentMethod}
          onChange={(event) =>
            setPaymentMethod(event.target.value)
          }
        >
          <option value="COD">Cash on Delivery</option>
        </select>

        {errorMessage && (
          <p className="error-message">{errorMessage}</p>
        )}

        <button
          type="submit"
          disabled={
            loading ||
            cart.length === 0 ||
            addressLoading ||
            !selectedAddress
          }
        >
          {loading ? "Placing Order..." : "Place Order"}
        </button>

        <button
          type="button"
          onClick={onBack}
          disabled={loading}
        >
          Back to Cart
        </button>
      </form>
    </section>
  );
}

export default Checkout;
