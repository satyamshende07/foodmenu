
import { useEffect, useState } from "react";
import { getUserProfile } from "../services/authService";
import api from "../services/api";

const orderStages = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

function MyProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const getOrderStageIndex = (status) => {
    return orderStages.indexOf(status);
  };

  // Fetch profile and orders
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await getUserProfile();
        setProfile(data);
      } catch (error) {
        console.error("Failed to fetch profile:", error);
        setError("Unable to load profile. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    const fetchOrders = async () => {
      try {
        const response = await api.get("/orders/my-orders");
        setOrders(response.data);
      } catch (error) {
        console.error("Failed to fetch orders:", error);
      } finally {
        setOrdersLoading(false);
      }
    };

    fetchProfile();
    fetchOrders();
  }, []);

  // Close popup with Escape key
  useEffect(() => {
    if (selectedOrder === null) return;

    const handleEscape = (event) => {
      if (event.key === "Escape" || event.key === "Esc") {
        event.preventDefault();
        event.stopPropagation();
        setSelectedOrder(null);
      }
    };

    document.addEventListener("keydown", handleEscape, true);

    return () => {
      document.removeEventListener("keydown", handleEscape, true);
    };
  }, [selectedOrder]);

  // Cancel order
  const handleCancelOrder = async (orderId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this order?"
    );

    if (!confirmed) return;

    try {
      await api.put(`/orders/${orderId}/cancel`);

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId
            ? { ...order, orderStatus: "CANCELLED" }
            : order
        )
      );

      // Update selected order if its popup is open
      setSelectedOrder((previousOrder) =>
        previousOrder?.id === orderId
          ? { ...previousOrder, orderStatus: "CANCELLED" }
          : previousOrder
      );

      alert("Order cancelled successfully!");
    } catch (error) {
      console.error("Order cancellation failed:", error);

      alert(
        error.response?.data?.message ||
        "Unable to cancel this order."
      );
    }
  };

  if (loading) {
    return (
      <div className="profile-status">
        <div className="profile-loader"></div>
        <p>Loading your profile...</p>
      </div>
    );
  }

  if (error) {
    return <div className="profile-error">{error}</div>;
  }

  if (!profile) {
    return <div className="profile-error">Profile not found.</div>;
  }

  const initials = profile.username
    ? profile.username.slice(0, 2).toUpperCase()
    : "CC";

  // Order statistics
  const totalOrders = orders.length;

  const deliveredOrders = orders.filter(
    (order) => order.orderStatus === "DELIVERED"
  ).length;

  const pendingOrders = orders.filter(
    (order) =>
      [
        "PENDING",
        "CONFIRMED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
      ].includes(order.orderStatus)
  ).length;

  return (
    <div className="profile-page">

      <div className="profile-header">
        <span className="profile-eyebrow">YOUR ACCOUNT</span>
        <h1>My Profile</h1>
        <p>Manage your Crave & Co. account details.</p>
      </div>

      <div className="profile-card">

        {/* Order Statistics */}
        <div className="profile-order-stats">

          <div className="profile-stat-card">
            <span>📦</span>
            <h3>{totalOrders}</h3>
            <p>Total Orders</p>
          </div>

          <div className="profile-stat-card">
            <span>✅</span>
            <h3>{deliveredOrders}</h3>
            <p>Delivered</p>
          </div>

          <div className="profile-stat-card">
            <span>🚚</span>
            <h3>{pendingOrders}</h3>
            <p>In Progress</p>
          </div>

        </div>

        {/* Profile Information */}
        <div className="profile-top">
          <div className="profile-avatar">{initials}</div>

          <div className="profile-user-info">
            <h2>{profile.username}</h2>
            <span className="profile-role">
              {profile.role}
            </span>
          </div>
        </div>

        <div className="profile-divider"></div>

        <div className="profile-details-heading">
          <h3>Account Information</h3>
          <span>Personal details</span>
        </div>

        <div className="profile-detail">
          <div className="detail-icon">👤</div>
          <div>
            <span>Username</span>
            <strong>{profile.username}</strong>
          </div>
        </div>

        <div className="profile-detail">
          <div className="detail-icon">🛡️</div>
          <div>
            <span>Account Role</span>
            <strong>{profile.role}</strong>
          </div>
        </div>

        <div className="profile-detail">
          <div className="detail-icon">🆔</div>
          <div>
            <span>User ID</span>
            <strong className="profile-user-id">
              {profile.id}
            </strong>
          </div>
        </div>

        {/* My Order History */}
        <div className="profile-order-history">

          <div className="order-history-heading">
            <h3>My Order History</h3>
            <span>
              {ordersLoading ? "Loading..." : `${totalOrders} Orders`}
            </span>
          </div>

          {ordersLoading ? (
            <p>Loading your orders...</p>
          ) : orders.length === 0 ? (
            <p>You haven't placed any orders yet.</p>
          ) : (
            orders.map((order) => (
              <div className="profile-order-card" key={order.id}>

                <div className="profile-order-top">
                  <div>
                    <span>Order ID</span>
                    <strong>{order.id}</strong>
                  </div>

                  <span
                    className={`profile-order-status ${
                      (order.orderStatus || "PENDING").toLowerCase()
                    }`}
                  >
                    {order.orderStatus?.replaceAll("_", " ")}
                  </span>
                </div>

                <div className="profile-order-items">
                  {order.items?.map((item, index) => (
                    <div key={index}>
                      <span>
                        {item.foodName} × {item.quantity}
                      </span>
                      <span>
                        ₹{item.price * item.quantity}
                      </span>
                    </div>
                  ))}
               </div>

{/* Order Tracking Timeline */}
<div className="order-tracking">

  {order.orderStatus === "CANCELLED" ? (
    <div className="tracking-cancelled">
      ❌ Order Cancelled
    </div>
  ) : (
    <div className="tracking-timeline">
      {orderStages.map((stage, index) => {
        const currentIndex = getOrderStageIndex(order.orderStatus);

        return (
          <div
            key={stage}
            className={`tracking-step ${
              index < currentIndex
                ? "completed"
                : index === currentIndex
                ? "active"
                : ""
            }`}
          >
            <div className="tracking-circle">
              {index < currentIndex ? "✓" : index + 1}
            </div>

            <span>
              {stage.replaceAll("_", " ")}
            </span>
          </div>
        );
      })}
    </div>
  )}

</div>

<div className="profile-order-bottom">
                  <div className="order-actions">
                    <button
                      type="button"
                      className="view-order-btn"
                      onClick={() => setSelectedOrder(order)}
                    >
                      View Details
                    </button>

                    {["PENDING", "CONFIRMED"].includes(order.orderStatus) && (
                      <button
                        type="button"
                        className="cancel-order-btn"
                        onClick={() => handleCancelOrder(order.id)}
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>

                  <div className="order-footer-info">
                    <span>
                      {order.orderDate
                        ? new Date(order.orderDate).toLocaleString()
                        : "Date unavailable"}
                    </span>

                    <strong>₹{order.totalAmount}</strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="profile-footer">
          <span className="profile-status-dot"></span>
          Account information loaded successfully
        </div>

      </div>

      {/* Order Details Popup */}
      {selectedOrder && (
        <div
          className="order-modal-overlay"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-modal-title"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="order-modal-header">
              <h2 id="order-modal-title">Order Details</h2>

              <button
                type="button"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
              >
                ×
              </button>
            </div>

            <p>
              <strong>Order ID:</strong> {selectedOrder.id}
            </p>

            <p>
              <strong>Customer:</strong> {selectedOrder.customerName}
            </p>

            <p>
              <strong>Mobile:</strong> {selectedOrder.mobileNumber}
            </p>

            <p>
              <strong>Delivery Address:</strong> {selectedOrder.address}
            </p>

            <p>
              <strong>Payment Method:</strong> {selectedOrder.paymentMethod}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              {selectedOrder.orderStatus?.replaceAll("_", " ")}
            </p>

            <h3>Food Items</h3>

            {selectedOrder.items?.map((item, index) => (
              <div className="order-modal-item" key={index}>
                <span>
                  {item.foodName} × {item.quantity}
                </span>

                <strong>
                  ₹{item.price * item.quantity}
                </strong>
              </div>
            ))}

            <div className="order-modal-total">
              Total Amount: ₹{selectedOrder.totalAmount}
            </div>

            <button
              type="button"
              className="order-modal-close"
              onClick={() => setSelectedOrder(null)}
            >
              Close
            </button>

          </div>
        </div>
      )}

    </div>
  );
}

export default MyProfile;
