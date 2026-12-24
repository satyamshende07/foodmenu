
  import { useEffect, useState } from "react";
  import { Client } from "@stomp/stompjs";
  import DeliveryTrackingMap from "../components/DeliveryTrackingMap";

  import {
    getUserProfile,
    updateUsername,
  } from "../services/authService";

  import api from "../services/api";
  import { trackOrder } from "../services/orderTrackingService";
  import { generateInvoice } from "../services/invoiceService";
import SupportCentre from "../components/SupportCentre";

  const orderStages = [
    "PENDING",
    "CONFIRMED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ];

  function MyProfile() {

    const [activeSection, setActiveSection] = useState("overview");
    const [orderFilter, setOrderFilter] = useState("ALL");

    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [orders, setOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(true);

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [supportOrderId, setSupportOrderId] = useState(null);
    const [trackingOrder, setTrackingOrder] = useState(null);
    const [deliveryLocations, setDeliveryLocations] = useState({});
    
    // Private delivery OTP notifications
    const [deliveryOtps, setDeliveryOtps] = useState({});

    // Order Tracking
    const [trackingLoading, setTrackingLoading] = useState(false);
    const [trackingError, setTrackingError] = useState("");

    // Edit Profile states
    const [isEditing, setIsEditing] = useState(false);
    const [newUsername, setNewUsername] = useState("");
    const [profileMessage, setProfileMessage] = useState("");
    const [profileError, setProfileError] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);

    // Change Password states
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [changingPassword, setChangingPassword] = useState(false);

    // Only active orders, or delivered/cancelled orders within 7 days,
    // can display the order-specific support action. The backend must
    // enforce the same rule when creating the conversation.
    const canReportOrderIssue = (order) => {
      if (!order) return false;

      const status = String(order.orderStatus || "").toUpperCase();
      const activeStatuses = [
        "PENDING",
        "PLACED",
        "CONFIRMED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
      ];

      if (activeStatuses.includes(status)) return true;
      if (!["DELIVERED", "CANCELLED"].includes(status)) return false;

      const historyEntry = (order.statusHistory || []).find(
        (entry) => String(entry.status || "").toUpperCase() === status
      );
      const terminalDate = historyEntry?.updatedAt || order.updatedAt;
      if (!terminalDate) return false;

      const terminalTime = new Date(terminalDate).getTime();
      if (Number.isNaN(terminalTime)) return false;

      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      const ageMs = Date.now() - terminalTime;
      return ageMs >= 0 && ageMs <= sevenDaysMs;
    };

    const handleReportOrderIssue = (order) => {
      setSupportOrderId(order.id || order._id);
      setSelectedOrder(null);
      setActiveSection("support");
    };

    const getOrderStageIndex = (status) => {
      return orderStages.indexOf(status);
    };
    // Get the timestamp for a particular order status
const getStageTimestamp = (order, status) => {
  const history = order.statusHistory || [];

  const historyEntry = history.find(
    (entry) => entry.status === status
  );

  // Fallback for older orders without status history
  if (!historyEntry && status === "PENDING") {
    return order.orderDate;
  }

  return historyEntry?.updatedAt || null;
};


const formatStageTime = (timestamp) => {
  if (!timestamp) {
    return null;
  }

  const utcTimestamp =
    typeof timestamp === "string" &&
    !timestamp.endsWith("Z") &&
    !timestamp.includes("+")
      ? `${timestamp}Z`
      : timestamp;

  return new Date(utcTimestamp).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).replace(",", " ·");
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



    // Get all order IDs for WebSocket subscriptions, including delivered orders.
    // Delivered orders remain subscribed so customers receive payment-status updates.
    const activeOrderIds = orders
      .map((order) => order.id)
      .filter(Boolean)
      .join(",");

    // Keep GPS location subscriptions limited to orders currently out for delivery.
    const outForDeliveryOrderIds = orders
    .filter(
      (order) => order.orderStatus === "OUT_FOR_DELIVERY"
    )
    .map((order) => order.id)
    .filter(Boolean)
    .join(",");

    // Real-time order tracking using WebSocket
    useEffect(() => {

      if (!activeOrderIds) {
        return;
      }

      const token = localStorage.getItem("token");

      if (!token) {
        return;
      }

      const subscriptions = [];

      const client = new Client({

        brokerURL: "ws://localhost:8080/ws",

        connectHeaders: {
          Authorization: `Bearer ${token}`,
        },

        reconnectDelay: 5000,

        onConnect: () => {

          console.log(
            "Connected to order tracking WebSocket"
          );

          // Remove previous subscriptions after reconnect
          subscriptions.forEach((subscription) => {
            subscription.unsubscribe();
          });

          subscriptions.length = 0;

          // Subscribe to each active order
          activeOrderIds.split(",").forEach((orderId) => {

            const subscription = client.subscribe(
              `/topic/orders/${orderId}`,
              (message) => {

                try {

                  const trackingUpdate = JSON.parse(message.body);

                  if (!trackingUpdate.orderId) {
                    return;
                  }

                  console.log(
                    "Live order update:",
                    trackingUpdate
                  );

                  // Update order history immediately
                  setOrders((previousOrders) =>
                    previousOrders.map((order) =>
                      order.id === trackingUpdate.orderId
                        ? {
                            ...order,
                            ...trackingUpdate,
                          }
                        : order
                    )
                  );

                  // Update order popup if it is open
                  setSelectedOrder((previousOrder) => {

                    if (
                      previousOrder?.id === trackingUpdate.orderId
                    ) {
                      return {
                        ...previousOrder,
                        ...trackingUpdate,
                      };
                    }

                    return previousOrder;
                  });

                } catch (error) {

                  console.error(
                    "Unable to process order update:",
                    error
                  );
                }
              }
            );

           subscriptions.push(subscription);

// Private OTP notification for this customer and order
const otpSubscription = client.subscribe(
  `/user/queue/orders/${orderId}/delivery-otp`,
  (message) => {
    try {
      const otpEvent = JSON.parse(message.body);

      if (!otpEvent.otp || !otpEvent.orderId) {
        return;
      }

      console.log("Private delivery OTP received:", otpEvent.orderId);

      setDeliveryOtps((previousOtps) => ({
        ...previousOtps,
        [otpEvent.orderId]: {
          otp: otpEvent.otp,
          expiresAt: otpEvent.expiresAt,
          message: otpEvent.message,
        },
      }));
    } catch (error) {
      console.error("Unable to process delivery OTP:", error);
    }
  }
);

subscriptions.push(otpSubscription);

});

          // Subscribe to live delivery location updates for orders out for delivery.
          outForDeliveryOrderIds
            .split(",")
            .filter(Boolean)
            .forEach((orderId) => {
              const locationSubscription = client.subscribe(
                `/topic/orders/${orderId}/location`,
                (message) => {
                  try {
                    const locationUpdate = JSON.parse(message.body);

                    if (
                      !Number.isFinite(Number(locationUpdate.latitude)) ||
                      !Number.isFinite(Number(locationUpdate.longitude))
                    ) {
                      return;
                    }

                    console.log("Live delivery location received:", orderId);

                    setDeliveryLocations((previousLocations) => ({
                      ...previousLocations,
                      [orderId]: {
                        ...locationUpdate,
                        latitude: Number(locationUpdate.latitude),
                        longitude: Number(locationUpdate.longitude),
                      },
                    }));

                    setTrackingOrder((previousOrder) =>
                      previousOrder?.id === orderId
                        ? {
                            ...previousOrder,
                            deliveryLocation: locationUpdate,
                          }
                        : previousOrder
                    );
                  } catch (error) {
                    console.error(
                      "Unable to process delivery location:",
                      error
                    );
                  }
                }
              );

              subscriptions.push(locationSubscription);
            });

   },

        onStompError: (frame) => {

          console.error(
            "WebSocket STOMP error:",
            frame.headers.message
          );
        },

        onWebSocketError: (error) => {

          console.error(
            "WebSocket connection error:",
            error
          );
        },

      });

      client.activate();

      // Cleanup WebSocket connection
      return () => {

        subscriptions.forEach((subscription) => {
          subscription.unsubscribe();
        });

        client.deactivate();
      };

    }, [activeOrderIds, outForDeliveryOrderIds]);

    // Close popup with Escape key
    useEffect(() => {

      if (selectedOrder === null && trackingOrder === null) {
        return;
      }

      const handleEscape = (event) => {

        if (event.key === "Escape") {

          event.preventDefault();
          event.stopPropagation();

          setSelectedOrder(null);
          setTrackingOrder(null);
        }
      };

      document.addEventListener(
        "keydown",
        handleEscape,
        true
      );

      return () => {

        document.removeEventListener(
          "keydown",
          handleEscape,
          true
        );
      };

    }, [selectedOrder, trackingOrder]);

    // Refresh tracking details manually
    

const handleTrackOrder = async (orderId) => {
  const existingOrder = orders.find(
    (order) => order.id === orderId
  );

  if (!existingOrder) {
    setTrackingError("Order not found.");
    return;
  }

  // Open the tracking popup immediately.
  setSelectedOrder(null);
  setTrackingOrder(existingOrder);
  setTrackingError("");
  setTrackingLoading(true);

  try {
    const trackingData = await trackOrder(orderId);

    const updatedOrder = {
      ...existingOrder,
      ...trackingData,
    };

    setOrders((previousOrders) =>
      previousOrders.map((order) =>
        order.id === orderId ? updatedOrder : order
      )
    );

    setTrackingOrder((previousOrder) =>
      previousOrder?.id === orderId
        ? { ...previousOrder, ...trackingData }
        : previousOrder
    );
  } catch (error) {
    console.error("Order tracking error:", error);

    setTrackingError(
      error.response?.data?.message ||
      error.message ||
      "Unable to refresh order tracking."
    );
  } finally {
    setTrackingLoading(false);
  }
};



    // Cancel order
    const handleCancelOrder = async (orderId) => {

      const confirmed = window.confirm(
        "Are you sure you want to cancel this order?"
      );

      if (!confirmed) {
        return;
      }

      try {

        await api.put(`/orders/${orderId}/cancel`);

        setOrders((previousOrders) =>
          previousOrders.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  orderStatus: "CANCELLED",
                }
              : order
          )
        );

        // Update selected order if its popup is open
        setSelectedOrder((previousOrder) =>
          previousOrder?.id === orderId
            ? {
                ...previousOrder,
                orderStatus: "CANCELLED",
              }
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

    // Update username
    const handleUpdateUsername = async (event) => {

      event.preventDefault();

      setProfileMessage("");
      setProfileError("");

      const trimmedUsername = newUsername.trim();

      if (!trimmedUsername) {
        setProfileError("Username cannot be empty.");
        return;
      }

      if (trimmedUsername === profile.username) {
        setProfileError("Please enter a different username.");
        return;
      }

      try {

        setSavingProfile(true);

        const response = await updateUsername(trimmedUsername);

        // Save the new JWT
        localStorage.setItem("token", response.token);

        // Update profile immediately
        setProfile(response.user);

        setNewUsername("");
        setIsEditing(false);

        setProfileMessage(
          "Username updated successfully!"
        );

      } catch (error) {

        console.error("Username update failed:", error);

        setProfileError(
          error.response?.data?.message ||
          "Unable to update username. Please try again."
        );

      } finally {
        setSavingProfile(false);
      }
    };

    // Change password
    const handleChangePassword = async (event) => {
      event.preventDefault();

      setPasswordMessage("");
      setPasswordError("");

      if (newPassword.length < 8) {
        setPasswordError("New password must contain at least 8 characters.");
        return;
      }

      if (newPassword !== confirmPassword) {
        setPasswordError("New password and confirmation do not match.");
        return;
      }

      try {
        setChangingPassword(true);

        const response = await api.put("/auth/change-password", {
          currentPassword,
          newPassword,
          confirmPassword,
        });

        setPasswordMessage(
          response.data || "Password changed successfully!"
        );

        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } catch (error) {
        console.error("Password change failed:", error);

        setPasswordError(
          error.response?.data?.message ||
          "Unable to change password. Please check your current password and try again."
        );
      } finally {
        setChangingPassword(false);
      }
    };

    // Loading state
    if (loading) {

      return (
        <div className="profile-status">

          <div className="profile-loader"></div>

          <p>Loading your profile...</p>

        </div>
      );
    }

    // Error state
    if (error) {
      return (
        <div className="profile-error">
          {error}
        </div>
      );
    }

    if (!profile) {

      return (
        <div className="profile-error">
          Profile not found.
        </div>
      );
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

    const filteredOrders = orders.filter((order) => {
      if (orderFilter === "ACTIVE") {
        return !["DELIVERED", "CANCELLED"].includes(order.orderStatus);
      }
      if (orderFilter === "DELIVERED") return order.orderStatus === "DELIVERED";
      if (orderFilter === "CANCELLED") return order.orderStatus === "CANCELLED";
      return true;
    });

    return (
      <div className="profile-page profile-dashboard">
        <div className="profile-dashboard-layout">
          <aside className="profile-sidebar">
            <div className="profile-sidebar-brand">
              <span className="profile-sidebar-logo">CC</span>
              <div><strong>Crave & Co.</strong><small>MY ACCOUNT</small></div>
            </div>

            <div className="profile-sidebar-account-intro">
              <span className="profile-eyebrow">YOUR ACCOUNT</span>
              <h1>My Account</h1>
              <p>Manage your Crave & Co. profile, security and orders.</p>
              <div className="profile-header-user">
                <span className="profile-avatar">{initials}</span>
                <div><strong>{profile.username}</strong><small>{profile.role}</small></div>
              </div>
            </div>

            <nav className="profile-sidebar-nav" aria-label="Account navigation">
              <button type="button" className={`profile-nav-link ${activeSection === "overview" ? "active" : ""}`} onClick={() => setActiveSection("overview")}><span>▦</span> Overview</button>
              <button type="button" className={`profile-nav-link ${activeSection === "details" ? "active" : ""}`} onClick={() => setActiveSection("details")}><span>◉</span> Profile Details</button>
              <button type="button" className={`profile-nav-link ${activeSection === "security" ? "active" : ""}`} onClick={() => setActiveSection("security")}><span>♧</span> Security</button>
              <button type="button" className={`profile-nav-link ${activeSection === "orders" ? "active" : ""}`} onClick={() => setActiveSection("orders")}><span>▤</span> My Orders <span className="profile-nav-count">{totalOrders}</span></button>
              <button
                type="button"
                className={`profile-nav-link ${activeSection === "support" ? "active" : ""}`}
                onClick={() => setActiveSection("support")}
              >
                <span>✦</span> Customer Support
              </button>
            </nav>
          </aside>

          <main className="profile-main">
            {activeSection === "overview" && (
              <section className="profile-content-section">
                <div className="profile-order-stats">
                  <div className="profile-stat-card"><span>📦</span><h3>{totalOrders}</h3><p>Total Orders</p></div>
                  <div className="profile-stat-card"><span>✅</span><h3>{deliveredOrders}</h3><p>Delivered</p></div>
                  <div className="profile-stat-card"><span>🚚</span><h3>{pendingOrders}</h3><p>In Progress</p></div>
                </div>
                <div className="profile-card profile-recent-orders"><div className="profile-section-heading"><div><span>RECENT ACTIVITY</span><h2>Recent Orders</h2><p>Your latest order updates in one place.</p></div><button type="button" className="profile-action-link" onClick={() => setActiveSection("orders")}>View all orders →</button></div>
                  {ordersLoading ? <p>Loading your orders...</p> : orders.length === 0 ? <p>You haven't placed any orders yet.</p> : orders.slice(0,3).map((order) => <div className="profile-recent-order-row" key={order.id}><div><strong>#{String(order.id).slice(-8)}</strong><small>{order.orderDate ? new Date(order.orderDate).toLocaleDateString("en-IN") : "Date unavailable"}</small></div><span className={`profile-order-status ${(order.orderStatus || "PENDING").toLowerCase()}`}>{order.orderStatus?.replaceAll("_", " ")}</span><strong>₹{order.totalAmount}</strong></div>)}
                </div>
              </section>
            )}

            {activeSection === "details" && (
              <section className="profile-content-section profile-card">
                <div className="profile-section-heading"><div><span>ACCOUNT</span><h2>Profile Details</h2><p>Manage your personal account information.</p></div></div>
          {/* Profile Information */}
          <div className="profile-top">

            <div className="profile-avatar">
              {initials}
            </div>

            <div className="profile-user-info">

              <h2>{profile.username}</h2>

              <button
                type="button"
                className="edit-profile-btn"
                onClick={() => {

                  setNewUsername(profile.username);
                  setIsEditing(true);

                  setProfileMessage("");
                  setProfileError("");

                }}
              >
                ✏️ Edit Profile
              </button>

            </div>

          </div>

          <div className="profile-divider"></div>

          {/* Success Message */}
          {profileMessage && (

            <div className="profile-success-message">
              {profileMessage}
            </div>

          )}

          {/* Edit Profile Form */}
          {isEditing && (

            <form
              className="edit-profile-form"
              onSubmit={handleUpdateUsername}
            >

              <h3>Edit Your Profile</h3>

              <label htmlFor="newUsername">
                Username
              </label>

              <input
                id="newUsername"
                type="text"
                value={newUsername}
                onChange={(event) =>
                  setNewUsername(event.target.value)
                }
                placeholder="Enter new username"
                required
              />

              {profileError && (

                <p className="profile-edit-error">
                  {profileError}
                </p>

              )}

              <div className="edit-profile-actions">

                <button
                  type="submit"
                  disabled={savingProfile}
                >

                  {savingProfile
                    ? "Saving..."
                    : "Save Changes"}

                </button>

                <button
                  type="button"
                  onClick={() => {

                    setIsEditing(false);
                    setNewUsername("");
                    setProfileError("");

                  }}
                >
                  Cancel
                </button>

              </div>

            </form>

          )}

          

          {/* Account Information */}
          <div className="profile-details-heading">

            <h3>Account Information</h3>

            <span>Personal details</span>

          </div>

          <div className="profile-detail">

            <div className="detail-icon">
              👤
            </div>

            <div>

              <span>Username</span>

              <strong>{profile.username}</strong>

            </div>

          </div>

          <div className="profile-detail">

            <div className="detail-icon">
              🛡️
            </div>

            <div>

              <span>Account Role</span>

              <strong>{profile.role}</strong>

            </div>

          </div>

          <div className="profile-detail">

            <div className="detail-icon">
              🆔
            </div>

            <div>

              <span>User ID</span>

              <strong className="profile-user-id">
                {profile.id}
              </strong>

            </div>

          </div>


              </section>
            )}

            {activeSection === "security" && (
              <section className="profile-content-section profile-card">
                <div className="profile-section-heading"><div><span>ACCOUNT SECURITY</span><h2>Change Password</h2><p>Choose a strong password to keep your account secure.</p></div></div>
{/* Change Password - visible only in Edit Profile mode */}
{true && (
  <section className="change-password-section">
    <div className="profile-details-heading">
      <h3>Change Password</h3>
      <span>Keep your account secure</span>
    </div>

    <form
      className="change-password-form"
      onSubmit={handleChangePassword}
    >
      <label htmlFor="currentPassword">Current Password</label>
      <input
        id="currentPassword"
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
        placeholder="Enter your current password"
        required
      />

      <label htmlFor="newPassword">New Password</label>
      <input
        id="newPassword"
        type="password"
        autoComplete="new-password"
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
        placeholder="Enter your new password (minimum 8 characters)"
        minLength={8}
        required
      />

      <label htmlFor="confirmPassword">Confirm New Password</label>
      <input
        id="confirmPassword"
        type="password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        placeholder="Re-enter your new password"
        minLength={8}
        required
      />

      {passwordError && (
        <p className="profile-edit-error" role="alert">
          {passwordError}
        </p>
      )}

      {passwordMessage && (
        <p className="profile-success-message" role="status">
          {passwordMessage}
        </p>
      )}

      <button type="submit" disabled={changingPassword}>
        {changingPassword ? "Changing Password..." : "Change Password"}
      </button>
    </form>
  </section>
)}



              </section>
            )}

            {activeSection === "orders" && (
              <section className="profile-content-section profile-card">
                <div className="profile-section-heading"><div><span>ORDER MANAGEMENT</span><h2>My Orders</h2><p>View order progress, delivery tracking and past purchases.</p></div><span className="profile-order-total">{ordersLoading ? "Loading..." : `${totalOrders} orders`}</span></div>
          {/* My Order History */}
          <div className="profile-order-history">

            <div className="order-history-heading">

              <h3>My Order History</h3>

              <span>
                {ordersLoading
                  ? "Loading..."
                  : `${totalOrders} ${
                      totalOrders === 1
                        ? "Order"
                        : "Orders"
                    }`}
              </span>

            </div>

            <div className="profile-order-filters" role="group" aria-label="Filter orders">
              {[
                ["ALL", "All orders"],
                ["ACTIVE", "Active"],
                ["DELIVERED", "Delivered"],
                ["CANCELLED", "Cancelled"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={orderFilter === value ? "active" : ""}
                  onClick={() => setOrderFilter(value)}
                  aria-pressed={orderFilter === value}
                >
                  {label}
                  {value === "ALL" ? ` (${totalOrders})` : ` (${orders.filter((order) => value === "ACTIVE" ? !["DELIVERED", "CANCELLED"].includes(order.orderStatus) : order.orderStatus === value).length})`}
                </button>
              ))}
            </div>

            {ordersLoading ? (

              <p>Loading your orders...</p>

            ) : orders.length === 0 ? (

              <p>You haven't placed any orders yet.</p>

            ) : filteredOrders.length === 0 ? (

              <p className="profile-empty-orders">No orders found in this category.</p>

            ) : (

              filteredOrders.map((order) => (

                <div
                  className="profile-order-card"
                  key={order.id}
                >

                  <div className="profile-order-top">

                    <div>

                      <span>Order ID</span>

                      <strong>{order.id}</strong>

                    </div>

                    <span
                      className={`profile-order-status ${
                        (
                          order.orderStatus || "PENDING"
                        ).toLowerCase()
                      }`}
                    >
                      {order.orderStatus?.replaceAll(
                        "_",
                        " "
                      )}
                    </span>

                  </div>

  
{/* Delivery Partner Assignment Notification */}
{order.deliveryPartnerId && order.deliveryPartnerName && (
  <div
    className="delivery-assignment-notice"
    aria-live="polite"
    style={{
      margin: "14px 0",
      padding: "15px",
      border: "1px solid #b89448",
      borderRadius: "10px",
      background: "rgba(184, 148, 72, 0.10)",
    }}
    
  >

    {/* Private Delivery OTP */}
{deliveryOtps[order.id] && order.orderStatus === "OUT_FOR_DELIVERY" && (
  <div
    className="delivery-otp-notice"
    role="status"
    style={{
      margin: "14px 0",
      padding: "16px",
      border: "1px solid #b89448",
      borderRadius: "10px",
      background: "rgba(184, 148, 72, 0.12)",
    }}
  >
    <strong>🔐 Your Delivery OTP</strong>

    <p style={{ margin: "8px 0" }}>
      Share this code with your delivery partner only when they arrive.
    </p>

    <div
      style={{
        fontSize: "28px",
        fontWeight: "bold",
        letterSpacing: "8px",
        color: "#b89448",
      }}
    >
      {deliveryOtps[order.id].otp}
    </div>

    <small>
      Valid until:{" "}
      {deliveryOtps[order.id].expiresAt
        ? new Date(deliveryOtps[order.id].expiresAt).toLocaleTimeString("en-IN")
        : "10 minutes after generation"}
    </small>
  </div>
)}
    <div style={{ fontWeight: "bold", marginBottom: "6px" }}>
      {order.orderStatus === "DELIVERED"
        ? "✅ Order Delivered!"
        : order.orderStatus === "OUT_FOR_DELIVERY"
        ? "🚴 Your Order Is On Its Way!"
        : "🚴 Delivery Partner Assigned!"}
    </div>

    <div>
      {order.orderStatus === "DELIVERED" ? (
        <>
          Your order was successfully delivered by{" "}
          <strong>{order.deliveryPartnerName}</strong>.
        </>
      ) : (
        <>
          Your order has been assigned to{" "}
          <strong>{order.deliveryPartnerName}</strong>.
        </>
      )}
    </div>

    <small style={{ opacity: 0.75 }}>
      {order.orderStatus === "DELIVERED"
        ? "Thank you for ordering with Crave & Co.!"
        : order.orderStatus === "OUT_FOR_DELIVERY"
        ? "Your delivery partner is bringing your order."
        : "Your delivery partner will deliver your order."}
    </small>
  </div>
)}

<div className="profile-payment-details">
  <p>
    <strong>Payment Method:</strong>{" "}
    {order.paymentMethod || "N/A"}
  </p>

  <p>
    <strong>Payment Status:</strong>{" "}
    {order.paymentStatus || "PENDING"}
  </p>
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

                          const currentIndex =
                            getOrderStageIndex(
                              order.orderStatus
                            );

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

                                {index < currentIndex
                                  ? "✓"
                                  : index + 1}

                              </div>

                              <div className="tracking-step-info">
  <span>
    {stage === "PENDING"
      ? "Order Placed"
      : stage === "CONFIRMED"
      ? "Order Confirmed"
      : stage.replaceAll("_", " ")}
  </span>

  {index <= currentIndex &&
    getStageTimestamp(order, stage) && (
      <small>
        {formatStageTime(
          getStageTimestamp(order, stage)
        )}
      </small>
    )}
</div>
                            </div>

                          );
                        })}

                      </div>

                    )}

                  </div>

                  {/* Live Delivery Tracking Map */}
  {order.orderStatus === "OUT_FOR_DELIVERY" && (
    <DeliveryTrackingMap
      location={deliveryLocations[order.id]}
    />
  )}

                  <div className="profile-order-bottom">

                    <div className="order-actions">

                      <button
                        type="button"
                        className="view-order-btn"
                        onClick={() =>
                          setSelectedOrder(order)
                        }
                      >
                        View Details
                      </button>

                      <button
                        type="button"
                        className="download-invoice-btn"
                        onClick={() =>
                          generateInvoice(order)
                        }
                      >
                        Download Invoice
                      </button>

                      <button
                        type="button"
                        className="track-order-btn"
                        onClick={() =>
                          handleTrackOrder(order.id)
                        }
                        disabled={trackingLoading}
                      >
                        {trackingLoading
                          ? "Refreshing..."
                          : "Track Order"}
                      </button>

                      {[
                        "PENDING",
                        "CONFIRMED",
                      ].includes(order.orderStatus) && (

                        <button
                          type="button"
                          className="cancel-order-btn"
                          onClick={() =>
                            handleCancelOrder(order.id)
                          }
                        >
                          Cancel Order
                        </button>

                      )}

                    </div>

                    {trackingError && (

                      <p className="tracking-error">
                        {trackingError}
                      </p>

                    )}

                    <div className="order-footer-info">

                      <span>
                        {order.orderDate
                          ? new Date(
                              order.orderDate
                            ).toLocaleString()
                          : "Date unavailable"}
                      </span>

                      <strong>
                        ₹{order.totalAmount}
                      </strong>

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

              </section>
            )}
            {activeSection === "support" && (
              <section className="profile-content-section profile-card">
                <SupportCentre orderId={supportOrderId} />
              </section>
            )}
          </main>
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
              onClick={(event) =>
                event.stopPropagation()
              }
            >

              {/* Modal Header */}
              <div className="order-modal-header">

                <div>

                  <span>CRAVE & CO.</span>

                  <h2 id="order-modal-title">
                    Order Details
                  </h2>

                </div>

                <button
                  type="button"
                  aria-label="Close order details"
                  onClick={() =>
                    setSelectedOrder(null)
                  }
                >
                  ×
                </button>

              </div>

              {/* Order Information */}
              <div className="order-modal-info">

                <div>

                  <span>Order ID</span>

                  <strong>
                    {selectedOrder.id}
                  </strong>

                </div>

                <div>

                  <span>Order Date</span>

                  <strong>
                    {selectedOrder.orderDate
                      ? new Date(
                          selectedOrder.orderDate
                        ).toLocaleString()
                      : "Date unavailable"}
                  </strong>

                </div>

                <div>

                  <span>Customer</span>

                  <strong>
                    {selectedOrder.customerName}
                  </strong>

                </div>

                <div>

                  <span>Mobile</span>

                  <strong>
                    {selectedOrder.mobileNumber}
                  </strong>

                </div>

                <div>

                  <span>Delivery Address</span>

                  <strong>
                    {selectedOrder.address}
                  </strong>

                </div>

                <div>

                  <span>Payment Method</span>

                  <strong>
                    {selectedOrder.paymentMethod || "N/A"}
                  </strong>

                </div>

                <div>

                  <span>Payment Status</span>

                  <strong>
                    {selectedOrder.paymentStatus || "PENDING"}
                  </strong>

                </div>

                <div>

                  <span>Order Status</span>

                  <strong>
                    {selectedOrder.orderStatus?.replaceAll(
                      "_",
                      " "
                    )}
                  </strong>

                </div>

                {selectedOrder.deliveryPartnerId && (
    <div>
      <span>Delivery Partner</span>

      <strong>
        🚴 {selectedOrder.deliveryPartnerName || "Assigned"}
      </strong>
    </div>
    
  )}





              </div>


              {/* Food Items */}
              <div className="order-modal-food">

                <h3>Items Ordered</h3>

                {selectedOrder.items?.map(
                  (item, index) => (

                    <div
                      className="order-modal-item"
                      key={index}
                    >

                      <div>

                        <strong>
                          {item.foodName}
                        </strong>

                        <span>
                          ₹{item.price} × {item.quantity}
                        </span>

                      </div>

                      <strong>
                        ₹{item.price * item.quantity}
                      </strong>

                    </div>

                  )
                )}

              </div>

              {/* Total Amount */}
              <div className="order-modal-total">

                <span>Total Amount</span>

                <strong>
                  ₹{selectedOrder.totalAmount}
                </strong>

              </div>

              {canReportOrderIssue(selectedOrder) && (
                <button
                  type="button"
                  className="order-modal-support-btn"
                  onClick={() => handleReportOrderIssue(selectedOrder)}
                >
                  Report an Issue
                </button>
              )}

              <button
                type="button"
                className="order-modal-close"
                onClick={() =>
                  setSelectedOrder(null)
                }
              >
                Close
              </button>

            </div>

          </div>

        )}

        {/* Separate Track Order Popup */}
        {trackingOrder && (
          <div
            className="order-modal-overlay"
            onClick={() => setTrackingOrder(null)}
          >
            <div
              className="order-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="tracking-modal-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="order-modal-header">
                <div>
                  <span>CRAVE & CO.</span>
                  <h2 id="tracking-modal-title">Track Your Order</h2>
                </div>

                <button
                  type="button"
                  aria-label="Close tracking"
                  onClick={() => setTrackingOrder(null)}
                >
                  ×
                </button>
              </div>

              <div className="order-modal-info">
                <div>
                  <span>Order ID</span>
                  <strong>{trackingOrder.id}</strong>
                </div>

                <div>
                  <span>Current Status</span>
                  <strong>
                    {trackingOrder.orderStatus?.replaceAll("_", " ")}
                  </strong>
                </div>

                <div>
                  <span>Payment Status</span>
                  <strong>
                    {trackingOrder.paymentStatus || "PENDING"}
                  </strong>
                </div>

                {trackingOrder.deliveryPartnerName && (
                  <div>
                    <span>Delivery Partner</span>
                    <strong>🚴 {trackingOrder.deliveryPartnerName}</strong>
                  </div>
                )}
              </div>

              <div className="order-modal-tracking">
                <h3>Order Progress</h3>

                {trackingOrder.orderStatus === "CANCELLED" ? (
                  <p>❌ This order has been cancelled.</p>
                ) : (
                  <div className="tracking-timeline">
                    {orderStages.map((stage, index) => {
                      const currentIndex = getOrderStageIndex(
                        trackingOrder.orderStatus
                      );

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

                          <div className="tracking-step-info">
  <span>
    {stage === "PENDING"
      ? "Order Placed"
      : stage === "CONFIRMED"
      ? "Order Confirmed"
      : stage.replaceAll("_", " ")}
  </span>

  {index <= currentIndex &&
    getStageTimestamp(trackingOrder, stage) && (
      <small>
        {formatStageTime(
          getStageTimestamp(trackingOrder, stage)
        )}
      </small>
    )}
</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {trackingOrder.orderStatus === "OUT_FOR_DELIVERY" && (
                  <DeliveryTrackingMap
                    location={deliveryLocations[trackingOrder.id]}
                  />
                )}

                {/* Private Delivery OTP in Tracking Popup */}
{deliveryOtps[trackingOrder.id] &&
  trackingOrder.orderStatus === "OUT_FOR_DELIVERY" && (
    <div
      className="delivery-otp-notice"
      role="status"
      style={{
        margin: "16px 0",
        padding: "18px",
        border: "1px solid #b89448",
        borderRadius: "10px",
        background: "rgba(184, 148, 72, 0.12)",
        textAlign: "center",
      }}
    >
      <h3>🔐 Your Delivery OTP</h3>

      <p>Share this OTP with your delivery partner when they arrive.</p>

      <strong
        style={{
          display: "block",
          fontSize: "32px",
          letterSpacing: "10px",
          color: "#b89448",
          margin: "12px 0",
        }}
      >
        {deliveryOtps[trackingOrder.id].otp}
      </strong>

      <small>
        Valid until:{" "}
        {deliveryOtps[trackingOrder.id].expiresAt
          ? new Date(
              deliveryOtps[trackingOrder.id].expiresAt
            ).toLocaleTimeString("en-IN")
          : "10 minutes after generation"}
      </small>
    </div>
  )}

                {trackingOrder.orderStatus === "DELIVERED" && (
                  <p>✅ Your order has been delivered successfully!</p>
                )}
              </div>

              <button
                type="button"
                className="order-modal-close"
                onClick={() => setTrackingOrder(null)}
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
