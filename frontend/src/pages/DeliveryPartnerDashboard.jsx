
import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import "./DeliveryPartnerDashboard.css";

function DeliveryPartnerDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrder, setUpdatingOrder] = useState({});
  const [trackingOrders, setTrackingOrders] = useState({});

  // Stores browser GPS watch IDs for each order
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

  useEffect(() => {
    fetchAssignedOrders();

    // Stop all GPS watches when dashboard is unmounted
    return () => {
      Object.values(watchIds.current).forEach((watchId) => {
        navigator.geolocation.clearWatch(watchId);
      });
    };
  }, []);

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

      // Stop tracking after successful delivery
      if (newStatus === "DELIVERED") {
        stopTracking(orderId);
      }

      alert(
        newStatus === "DELIVERED"
          ? "Order marked as delivered!"
          : "Order marked out for delivery!"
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

  if (loading) {
    return (
      <div className="delivery-dashboard">
        <h2>Loading your orders...</h2>
      </div>
    );
  }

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
      <h1>Delivery Partner Dashboard</h1>

      <p>Welcome to Crave & Co. Delivery Team</p>

      <div className="admin-section">
        <h2>My Assigned Orders ({orders.length})</h2>

        <button onClick={fetchAssignedOrders}>
          Refresh Orders
        </button>

        {orders.length === 0 ? (
          <p>No orders have been assigned to you yet.</p>
        ) : (
          <div className="delivery-orders">

            {orders.map((order) => (
              <div className="admin-card" key={order.id}>

                <h3>Order #{order.id}</h3>

                <p>
                  <strong>Customer:</strong>{" "}
                  {order.customerName}
                </p>

                <p>
                  <strong>Mobile:</strong>{" "}
                  {order.mobileNumber}
                </p>

                <p>
                  <strong>Delivery Address:</strong>{" "}
                  {order.address || "N/A"}
                </p>

                <p>
                  <strong>Food Items:</strong>
                </p>

                {order.items?.map((item, index) => (
                  <p key={index}>
                    {item.foodName} × {item.quantity}
                  </p>
                ))}

                <p>
                  <strong>Total Amount:</strong>{" "}
                  ₹{order.totalAmount}
                </p>

                <p>
                  <strong>Payment Method:</strong>{" "}
                  {order.paymentMethod || "N/A"}
                </p>

                <p>
                  <strong>Payment Status:</strong>{" "}
                  {order.paymentStatus || "PENDING"}
                </p>

                <p>
                  <strong>Order Status:</strong>{" "}
                  {order.orderStatus}
                </p>

                {order.orderDate && (
                  <p>
                    <strong>Order Date:</strong>{" "}
                    {new Date(order.orderDate).toLocaleString()}
                  </p>
                )}

                {order.orderStatus === "PREPARING" && (
                  <button
                    disabled={updatingOrder[order.id]}
                    onClick={() =>
                      handleDeliveryStatus(
                        order.id,
                        "OUT_FOR_DELIVERY"
                      )
                    }
                  >
                    {updatingOrder[order.id]
                      ? "Updating..."
                      : "Out for Delivery"}
                  </button>
                )}

                {order.orderStatus === "OUT_FOR_DELIVERY" && (
                  <>
                    <div className="tracking-controls">

                      {!trackingOrders[order.id] ? (
                        <button
                          onClick={() =>
                            startTracking(order.id)
                          }
                        >
                          Start Live Tracking
                        </button>
                      ) : (
                        <button
                          onClick={() =>
                            stopTracking(order.id)
                          }
                        >
                          Stop Live Tracking
                        </button>
                      )}

                      <p>
                        Tracking Status:{" "}
                        {trackingOrders[order.id]
                          ? "GPS tracking active"
                          : "Not tracking"}
                      </p>

                    </div>

                    <button
                      disabled={updatingOrder[order.id]}
                      onClick={() =>
                        handleDeliveryStatus(
                          order.id,
                          "DELIVERED"
                        )
                      }
                    >
                      {updatingOrder[order.id]
                        ? "Updating..."
                        : "Mark as Delivered"}
                    </button>
                  </>
                )}

                {order.orderStatus === "DELIVERED" && (
                  <p>Order successfully delivered!</p>
                )}

                {/* Mark COD payment as paid */}
                {order.paymentMethod === "COD" &&
                  order.paymentStatus !== "PAID" &&
                  ["OUT_FOR_DELIVERY", "DELIVERED"].includes(
                    order.orderStatus
                  ) && (
                    <button
                      disabled={updatingOrder[order.id]}
                      onClick={() =>
                        handleMarkAsPaid(order.id)
                      }
                    >
                      {updatingOrder[order.id]
                        ? "Updating Payment..."
                        : "Mark as Paid"}
                    </button>
                  )}

                {order.paymentStatus === "PAID" && (
                  <p>
                    <strong>Payment:</strong> Paid successfully
                  </p>
                )}

              </div>
            ))}

          </div>
        )}
      </div>
    </div>
  );
}

export default DeliveryPartnerDashboard;
