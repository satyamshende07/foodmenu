
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function Checkout({ cart, onBack, onOrderSuccess }) {
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressLoading, setAddressLoading] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState("COD");

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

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

  const totalPrice = cart.reduce(
    (total, food) => total + food.price * food.quantity,
    0
  );

  const selectedAddress = addresses.find(
    (address) => address.id === selectedAddressId
  );

  // Place order
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!selectedAddress) {
      setErrorMessage("Please select a delivery address.");
      return;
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
              <strong>Order Status:</strong> {placedOrder.orderStatus}
            </p>

            <p>
              <strong>Payment Method:</strong> {placedOrder.paymentMethod}
            </p>

            <p>
              <strong>Total Amount:</strong> ₹{placedOrder.totalAmount}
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
            <label htmlFor="savedAddress">Select Delivery Address</label>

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

      {/* Payment and Order Form */}
      <form className="delivery-form" onSubmit={handleSubmit}>
        <h3>Payment Details</h3>

        <label>Payment Method</label>

        <select
          value={paymentMethod}
          onChange={(event) => setPaymentMethod(event.target.value)}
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
