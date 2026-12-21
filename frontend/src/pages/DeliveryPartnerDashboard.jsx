
import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import "./DeliveryPartnerDashboard.css";

function DeliveryPartnerDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrder, setUpdatingOrder] = useState({});
  const [trackingOrders, setTrackingOrders] = useState({});
  const [deliveryOtps, setDeliveryOtps] = useState({});
  const [activeTab, setActiveTab] = useState("active");
  const [isAvailable, setIsAvailable] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityUpdating, setAvailabilityUpdating] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [myRatings, setMyRatings] = useState([]);
const [ratingsLoading, setRatingsLoading] = useState(true);
const [ratingsError, setRatingsError] = useState("");

  const watchIds = useRef({});

  // Fetch orders assigned to the logged-in delivery partner
  const fetchAssignedOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        "/orders/delivery-partner/my-orders"
      );

      setOrders(response.data);
    } catch (error) {
      console.error("Failed to fetch assigned orders:", error);

      setError(
        error.response?.data?.message ||
        "Unable to load your assigned orders."
      );
    } finally {
      setLoading(false);
    }
  };

  // Fetch the logged-in delivery partner's saved Online/Offline status
  const fetchAvailability = async () => {
    try {
      setAvailabilityLoading(true);
      setAvailabilityError("");

      const response = await api.get("/users/availability");
      setIsAvailable(response.data === true);
    } catch (error) {
      console.error("Failed to fetch availability:", error);
      setAvailabilityError(
        error.response?.data?.message ||
        "Unable to load your duty status. Please try again."
      );
    } finally {
      setAvailabilityLoading(false);
    }
  };

  // Fetch ratings received by the logged-in delivery partner
const fetchMyReceivedRatings = async () => {
  try {
    setRatingsLoading(true);
    setRatingsError("");

    const response = await api.get(
      "/delivery-partner-ratings/received-ratings"
    );

    setMyRatings(response.data || []);
  } catch (error) {
    console.error("Failed to fetch delivery partner ratings:", error);

    setRatingsError(
      error.response?.data?.message ||
      "Unable to load your customer ratings."
    );
  } finally {
    setRatingsLoading(false);
  }
};

  // Switch Online/Offline and persist the status in MongoDB
  const handleAvailabilityToggle = async () => {
    const nextAvailability = !isAvailable;

    try {
      setAvailabilityUpdating(true);
      setAvailabilityError("");

      const response = await api.put(
        `/users/availability?available=${nextAvailability}`
      );

      setIsAvailable(response.data === true);
    } catch (error) {
      console.error("Failed to update availability:", error);
      setAvailabilityError(
        error.response?.data?.message ||
        "Unable to update your duty status. Please try again."
      );
    } finally {
      setAvailabilityUpdating(false);
    }
  };

  useEffect(() => {
  fetchAvailability();
    fetchMyReceivedRatings();

  return () => {
    Object.values(watchIds.current).forEach((watchId) => {
      navigator.geolocation.clearWatch(watchId);
    });
  };
}, []);

useEffect(() => {
  if (availabilityLoading) return;

  // Fetch orders in both online and offline modes
  fetchAssignedOrders();

  if (!isAvailable) {
    // Offline partners should see only past orders
    setActiveTab("past");
    setTrackingOrders({});
    setDeliveryOtps({});

    // Stop all active GPS tracking
    Object.values(watchIds.current).forEach((watchId) => {
      navigator.geolocation.clearWatch(watchId);
    });

    watchIds.current = {};
  } else {
    // Online partners can see active and past orders
    setActiveTab("active");
  }
}, [isAvailable, availabilityLoading]);

  // Start live GPS tracking for an order
  const startTracking = (orderId) => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    if (watchIds.current[orderId] !== undefined) {
      return;
    }

    setTrackingOrders((previous) => ({
      ...previous,
      [orderId]: true,
    }));

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        console.log("Current GPS location:", {
          latitude,
          longitude,
        });

        try {
          await api.post(
            `/api/delivery/orders/${orderId}/location`,
            {
              orderId,
              latitude,
              longitude,
            }
          );

          console.log("Location sent successfully!");
        } catch (error) {
          console.error(
            "Failed to send delivery location:",
            error
          );
        }
      },

      (error) => {
        console.error("GPS error:", error);

        alert(
          "Unable to access your location. Please allow location permission."
        );

        stopTracking(orderId);
      },

      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );

    watchIds.current[orderId] = watchId;
  };

  // Stop GPS tracking for an order
  const stopTracking = (orderId) => {
    const watchId = watchIds.current[orderId];

    if (watchId !== undefined) {
      navigator.geolocation.clearWatch(watchId);
      delete watchIds.current[orderId];
    }

    setTrackingOrders((previous) => ({
      ...previous,
      [orderId]: false,
    }));

    console.log("GPS tracking stopped for order:", orderId);
  };

  // Update delivery status
  const handleDeliveryStatus = async (orderId, newStatus) => {
    try {
      setUpdatingOrder((previous) => ({
        ...previous,
        [orderId]: true,
      }));

      const response = await api.put(
        `/orders/${orderId}/delivery-status?status=${newStatus}`
      );

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId ? response.data : order
        )
      );

      if (newStatus === "DELIVERED") {
        stopTracking(orderId);
      }

      alert(
        newStatus === "DELIVERED"
          ? "Order marked as delivered!"
          : "Order marked out for delivery! Live delivery tracking can now begin. OTP will be generated when you reach the customer."
      );
    } catch (error) {
      console.error("Failed to update delivery status:", error);

      alert(
        error.response?.data?.message ||
        "Unable to update delivery status."
      );
    } finally {
      setUpdatingOrder((previous) => ({
        ...previous,
        [orderId]: false,
      }));
    }
  };

  // Generate an OTP only after the delivery partner reaches the customer.
  const handleReachedCustomer = async (orderId) => {
    const confirmed = window.confirm(
      "Have you reached the customer? This will generate and send a delivery OTP."
    );
    if (!confirmed) return;

    try {
      setUpdatingOrder((previous) => ({ ...previous, [orderId]: true }));
      const response = await api.post(`/orders/${orderId}/reached-customer`);
      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId ? response.data : order
        )
      );
      alert("Customer reached. A new delivery OTP has been sent to the customer.");
    } catch (error) {
      console.error("Failed to generate delivery OTP:", error);
      alert(
        error.response?.data?.message ||
        "Unable to generate the delivery OTP. Please try again."
      );
    } finally {
      setUpdatingOrder((previous) => ({ ...previous, [orderId]: false }));
    }
  };

  // The backend enforces the 60-second cooldown and invalidates the old OTP.
  const handleResendDeliveryOtp = async (orderId) => {
    try {
      setUpdatingOrder((previous) => ({ ...previous, [orderId]: true }));
      const response = await api.post(`/orders/${orderId}/resend-delivery-otp`);
      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId ? response.data : order
        )
      );
      alert("A new delivery OTP has been sent. The previous OTP is no longer valid.");
    } catch (error) {
      console.error("Failed to resend delivery OTP:", error);
      alert(
        error.response?.data?.message ||
        "Unable to resend the OTP. Please wait before trying again."
      );
    } finally {
      setUpdatingOrder((previous) => ({ ...previous, [orderId]: false }));
    }
  };

  // Handle OTP input
  const handleOtpChange = (orderId, value) => {
    const numericValue = value.replace(/\D/g, "").slice(0, 6);

    setDeliveryOtps((previous) => ({
      ...previous,
      [orderId]: numericValue,
    }));
  };

  // Verify delivery OTP
  const handleVerifyDeliveryOtp = async (orderId) => {
    const otp = deliveryOtps[orderId] || "";

    if (!/^[0-9]{6}$/.test(otp)) {
      alert("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      setUpdatingOrder((previous) => ({
        ...previous,
        [orderId]: true,
      }));

      const response = await api.post(
        `/orders/${orderId}/verify-delivery-otp`,
        { otp }
      );

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId ? response.data : order
        )
      );

      setDeliveryOtps((previous) => ({
        ...previous,
        [orderId]: "",
      }));

      alert("Delivery OTP verified successfully! You can now mark the order as delivered.");
    } catch (error) {
      console.error("OTP verification failed:", error);

      alert(
        error.response?.data?.message ||
        "Invalid or expired OTP. Please try again."
      );
    } finally {
      setUpdatingOrder((previous) => ({
        ...previous,
        [orderId]: false,
      }));
    }
  };

  // Mark Cash on Delivery order as paid
  const handleMarkAsPaid = async (orderId) => {
    const confirmed = window.confirm(
      "Have you collected the cash from the customer? Confirm this payment as PAID."
    );

    if (!confirmed) {
      return;
    }

    try {
      setUpdatingOrder((previous) => ({
        ...previous,
        [orderId]: true,
      }));

      const response = await api.put(
        `/orders/${orderId}/mark-paid`
      );

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId ? response.data : order
        )
      );

      alert("Payment successfully marked as PAID!");
    } catch (error) {
      console.error("Failed to mark payment as paid:", error);

      alert(
        error.response?.data?.message ||
        "Unable to update payment status."
      );
    } finally {
      setUpdatingOrder((previous) => ({
        ...previous,
        [orderId]: false,
      }));
    }
  };

  const activeOrders = orders.filter((order) =>
    ["PREPARING", "OUT_FOR_DELIVERY"].includes(order.orderStatus)
  );

  const pastOrders = orders.filter((order) =>
    ["DELIVERED", "CANCELLED"].includes(order.orderStatus)
  );

  const visibleOrders =
    activeTab === "active" ? activeOrders : pastOrders;

  if (loading) {
    return (
      <div className="delivery-dashboard">
        <h2>Loading your orders...</h2>
      </div>
    );
  }

  const totalReviews = myRatings.length;
  const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => {
  const count = myRatings.filter(
    (item) => Number(item.rating) === star
  ).length;

  const percentage =
    totalReviews > 0
      ? (count / totalReviews) * 100
      : 0;

  return {
    star,
    count,
    percentage,
  };
});

const averageRating =
  totalReviews > 0
    ? (
        myRatings.reduce(
          (total, item) => total + Number(item.rating || 0),
          0
        ) / totalReviews
      ).toFixed(1)
    : "0.0";

  if (error) {
    return (
      <div className="delivery-dashboard">
        <h2>Delivery Partner Dashboard</h2>
        <p>{error}</p>

        <button onClick={fetchAssignedOrders}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="delivery-dashboard">
      <div className="delivery-dashboard-header">
        <div>
          <h1>Delivery Dashboard</h1>
          <p>Manage your assigned deliveries with Crave &amp; Co.</p>
        </div>
        <div className="delivery-header-actions">
          <div className={`delivery-availability-card ${isAvailable ? "online" : "offline"}`}>
            <span className="delivery-availability-dot" />

            <div className="delivery-availability-info">
              <strong>
                {availabilityLoading
                  ? "Checking duty..."
                  : isAvailable
                    ? "Online"
                    : "Offline"}
              </strong>

              <span>
                {isAvailable
                  ? "Available for new orders"
                  : "Not available for new orders"}
              </span>
            </div>

            <button
              className="delivery-availability-button"
              type="button"
              onClick={handleAvailabilityToggle}
              disabled={
                availabilityLoading ||
                availabilityUpdating ||
                Boolean(availabilityError)
              }
              aria-pressed={isAvailable}
            >
              {availabilityUpdating
                ? "Updating..."
                : isAvailable
                  ? "Go Offline"
                  : "Go Online"}
            </button>
          </div>

          <button
            className="delivery-refresh-button"
            type="button"
            onClick={fetchAssignedOrders}
            disabled={loading}
          >
            Refresh Orders
          </button>
        </div>
      </div>
      {availabilityError && (
        <div role="alert" style={{ margin: "10px 0", color: "#b91c1c", fontSize: "14px" }}>
          {availabilityError} {" "}
          <button type="button" onClick={fetchAvailability} disabled={availabilityLoading}>
            Retry
          </button>
        </div>
      )}

      {/* Delivery Partner Performance */}
<section className="delivery-performance-section">
  <div className="delivery-section-heading">
    <div>
      <h2>My Performance</h2>
      <p>See how customers rate your delivery service.</p>
    </div>

    <button
      type="button"
      className="delivery-refresh-button"
      onClick={fetchMyReceivedRatings}
      disabled={ratingsLoading}
    >
      {ratingsLoading ? "Loading..." : "Refresh Ratings"}
    </button>
  </div>

  {ratingsError && (
    <p className="delivery-rating-error">{ratingsError}</p>
  )}

  <div className="delivery-performance-grid">
    <div className="delivery-performance-card">
      <span>Average Rating</span>
      <strong>⭐ {averageRating} / 5</strong>
    </div>

    <div className="delivery-performance-card">
      <span>Total Reviews</span>
      <strong>{totalReviews}</strong>
    </div>
  </div>

  <div className="delivery-rating-breakdown">
  <h3>Rating Breakdown</h3>

  {ratingBreakdown.map((item) => (
    <div className="delivery-rating-row" key={item.star}>
      <span className="delivery-rating-star">
        {item.star} ⭐
      </span>

      <div className="delivery-rating-bar">
        <div
          className="delivery-rating-fill"
          style={{ width: `${item.percentage}%` }}
        />
      </div>

      <span className="delivery-rating-count">
        {item.count}
      </span>
    </div>
  ))}
</div>

  <div className="delivery-reviews-container">
    <h3>Customer Reviews</h3>

    {ratingsLoading ? (
      <p>Loading customer reviews...</p>
    ) : myRatings.length === 0 ? (
      <p>No customer reviews yet. Complete deliveries to receive ratings!</p>
    ) : (
      myRatings.map((item) => (
        <div className="delivery-review-card" key={item.id}>
          <div className="delivery-review-header">
            <strong>⭐ {item.rating} / 5</strong>
            <span>
              {item.createdAt
                ? new Date(item.createdAt).toLocaleDateString("en-IN")
                : "N/A"}
            </span>
          </div>

          <p>{item.message || "No written review provided."}</p>

          <small>Order ID: {item.orderId}</small>
        </div>
      ))
    )}
  </div>
</section>

      <div className="delivery-summary-grid">
        <div className="delivery-summary-card">
          <span className="delivery-summary-label">Total Assigned</span>
          <strong>{orders.length}</strong>
          <span className="delivery-summary-note">All assigned orders</span>
        </div>
        <div className="delivery-summary-card">
          <span className="delivery-summary-label">Active Orders</span>
          <strong>{activeOrders.length}</strong>
          <span className="delivery-summary-note">Need your attention</span>
        </div>
        <div className="delivery-summary-card">
          <span className="delivery-summary-label">Completed Orders</span>
          <strong>{pastOrders.filter((order) => order.orderStatus === "DELIVERED").length}</strong>
          <span className="delivery-summary-note">Successfully delivered</span>
        </div>
      </div>

      <section className="delivery-orders-section">
        <div className="delivery-section-heading">
          <div>
            <h2>My Orders</h2>
            <p>Switch between your current deliveries and order history.</p>
          </div>
        </div>

        <div className="delivery-order-tabs" role="tablist" aria-label="Order categories">
  {isAvailable && (
    <button
      className={`delivery-order-tab ${activeTab === "active" ? "active" : ""}`}
      onClick={() => setActiveTab("active")}
    >
      Active Orders <span>{activeOrders.length}</span>
    </button>
  )}

  <button
    className={`delivery-order-tab ${activeTab === "past" ? "active" : ""}`}
    onClick={() => setActiveTab("past")}
  >
    Past Orders <span>{pastOrders.length}</span>
  </button>
</div>

        {visibleOrders.length === 0 ? (
          <div className="delivery-empty-state">
            <h3>{activeTab === "active" ? "No active orders" : "No past orders yet"}</h3>
            <p>
              {activeTab === "active"
                ? "New assigned deliveries will appear here."
                : "Your completed and cancelled deliveries will appear here."}
            </p>
          </div>
        ) : (
          <div className="delivery-orders">
            {visibleOrders.map((order) => (
              <div className="admin-card delivery-order-card" key={order.id}>
                <div className="delivery-order-card-header">
                  <div>
                    <span className="delivery-card-eyebrow">ORDER</span>
                    <h3>#{order.id}</h3>
                  </div>
                  <span
                    className={`delivery-status-badge ${String(order.orderStatus || "").toLowerCase().replaceAll("_", "-")}`}
                  >
                    {String(order.orderStatus || "").replaceAll("_", " ")}
                  </span>
                </div>

                <div className="delivery-order-details">
                  <div className="delivery-detail-group">
                    <span className="delivery-detail-label">Customer</span>
                    <p>{order.customerName || "N/A"}</p>
                  </div>
                  <div className="delivery-detail-group">
                    <span className="delivery-detail-label">Mobile</span>
                    <p>{order.mobileNumber || "N/A"}</p>
                  </div>
                  <div className="delivery-detail-group delivery-address-detail">
                    <span className="delivery-detail-label">Delivery Address</span>
                    <p>{order.address || "N/A"}</p>
                  </div>
                </div>

                <div className="delivery-food-section">
                  <span className="delivery-detail-label">Food Items</span>
                  {order.items?.map((item, index) => (
                    <p className="delivery-food-item" key={index}>
                      <span>{item.foodName} × {item.quantity}</span>
                    </p>
                  ))}
                </div>

                <div className="delivery-payment-summary">
                  <div>
                    <span className="delivery-detail-label">Order Total</span>
                    <strong>₹{order.totalAmount}</strong>
                  </div>
                  <div>
                    <span className="delivery-detail-label">Payment Method</span>
                    <strong>{order.paymentMethod || "N/A"}</strong>
                  </div>
                  <div>
                    <span className="delivery-detail-label">Payment Status</span>
                    <strong>{order.paymentStatus || "PENDING"}</strong>
                  </div>
                </div>

                {order.orderDate && (
                  <p className="delivery-order-date">
                    Order Date: {new Date(order.orderDate).toLocaleString()}
                  </p>
                )}

                {activeTab === "active" && (
                  <div className="delivery-actions">
                    {order.orderStatus === "PREPARING" && (
                      <button
                        className="delivery-primary-action"
                        disabled={updatingOrder[order.id]}
                        onClick={() =>
                          handleDeliveryStatus(order.id, "OUT_FOR_DELIVERY")
                        }
                      >
                        {updatingOrder[order.id] ? "Updating..." : "Out for Delivery"}
                      </button>
                    )}

                    {order.orderStatus === "OUT_FOR_DELIVERY" && (
                      <>
                        <div className="tracking-controls">
                          <div className="delivery-action-heading">
                            <strong>Live GPS Tracking</strong>
                            <span className={`delivery-tracking-state ${trackingOrders[order.id] ? "is-active" : ""}`}>
                              {trackingOrders[order.id] ? "Tracking active" : "Not tracking"}
                            </span>
                          </div>
                          {!trackingOrders[order.id] ? (
                            <button
                              type="button"
                              onClick={() => startTracking(order.id)}
                            >
                              Start Live Tracking
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => stopTracking(order.id)}
                            >
                              Stop Live Tracking
                            </button>
                          )}
                        </div>

                        {!order.deliveryCustomerReached ? (
                          <div className="delivery-otp-section">
                            <h4>Customer Arrival Confirmation</h4>
                            <p>
                              Generate the delivery OTP only after you have physically reached the customer.
                              The customer will receive it by email and in their Crave &amp; Co. account.
                            </p>
                            <button
                              className="delivery-primary-action"
                              type="button"
                              disabled={updatingOrder[order.id]}
                              onClick={() => handleReachedCustomer(order.id)}
                            >
                              {updatingOrder[order.id] ? "Sending OTP..." : "Reached Customer"}
                            </button>
                          </div>
                        ) : order.deliveryOtpVerified === true ? (
                          <div className="delivery-otp-verified">
                            <strong>OTP Verified</strong>
                            <span>Delivery verification successful.</span>
                          </div>
                        ) : (
                          <div className="delivery-otp-section">
                            <h4>Delivery OTP Verification</h4>
                            <p>
                              Ask the customer for the six-digit OTP shown in their Crave &amp; Co. account
                              or sent to their registered email.
                            </p>
                            <div className="delivery-otp-controls">
                              <input
                                className="delivery-otp-input"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                maxLength={6}
                                placeholder="Enter 6-digit OTP"
                                value={deliveryOtps[order.id] || ""}
                                onChange={(e) =>
                                  handleOtpChange(order.id, e.target.value)
                                }
                                disabled={updatingOrder[order.id]}
                              />
                              <button
                                className="delivery-otp-button"
                                type="button"
                                disabled={
                                  updatingOrder[order.id] ||
                                  (deliveryOtps[order.id] || "").length !== 6
                                }
                                onClick={() => handleVerifyDeliveryOtp(order.id)}
                              >
                                {updatingOrder[order.id] ? "Verifying..." : "Verify OTP"}
                              </button>
                            </div>
                            <button
                              className="delivery-secondary-action"
                              type="button"
                              disabled={updatingOrder[order.id]}
                              onClick={() => handleResendDeliveryOtp(order.id)}
                            >
                              {updatingOrder[order.id] ? "Sending..." : "Resend OTP"}
                            </button>
                            <p className="delivery-order-date">
                              Resending creates a new OTP and invalidates the previous one.
                              A 60-second cooldown is enforced by the server.
                            </p>
                          </div>
                        )}

                        <div className="delivery-final-actions">
                          <button
                            className="delivery-primary-action"
                            disabled={
                              updatingOrder[order.id] ||
                              order.deliveryOtpVerified !== true
                            }
                            onClick={() =>
                              handleDeliveryStatus(order.id, "DELIVERED")
                            }
                          >
                            {updatingOrder[order.id] ? "Updating..." : "Mark as Delivered"}
                          </button>

                          {order.paymentMethod === "COD" &&
                            order.paymentStatus !== "PAID" && (
                              <button
                                className="delivery-secondary-action"
                                disabled={updatingOrder[order.id]}
                                onClick={() => handleMarkAsPaid(order.id)}
                              >
                                {updatingOrder[order.id] ? "Updating Payment..." : "Mark as Paid"}
                              </button>
                            )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {order.orderStatus === "DELIVERED" && (
                  <div className="delivery-completed-note">
                    <strong>Order successfully delivered</strong>
                    {order.paymentStatus === "PAID" && <span>Payment completed</span>}
                  </div>
                )}

                {order.orderStatus === "CANCELLED" && (
                  <div className="delivery-cancelled-note">
                    This order was cancelled.
                  </div>
                )}

                {order.paymentMethod === "COD" &&
                  order.paymentStatus !== "PAID" &&
                  order.orderStatus === "DELIVERED" && (
                    <button
                      className="delivery-secondary-action"
                      disabled={updatingOrder[order.id]}
                      onClick={() => handleMarkAsPaid(order.id)}
                    >
                      {updatingOrder[order.id] ? "Updating Payment..." : "Mark as Paid"}
                    </button>
                  )}

                {order.paymentStatus === "PAID" && (
                  <p className="delivery-paid-note">Payment: Paid successfully</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default DeliveryPartnerDashboard;
