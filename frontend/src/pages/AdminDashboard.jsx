
import { useEffect, useState } from "react";
import api from "../services/api";

const formatReservationDate = (date) => {
  if (!date) return "N/A";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatReservationTime = (time) => {
  if (!time) return "N/A";

  const [hours, minutes] = time.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [foods, setFoods] = useState([]);
  const [orders, setOrders] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [reservations, setReservations] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Rejection modal state
const [showRejectionModal, setShowRejectionModal] = useState(false);
const [selectedReservationId, setSelectedReservationId] = useState(null);

const [rejectionReason, setRejectionReason] = useState("");
const [suggestedDate, setSuggestedDate] = useState("");
const [suggestedTime, setSuggestedTime] = useState("");

  // Fetch all admin dashboard data
  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const [
          usersResponse,
          foodsResponse,
          ordersResponse,
          feedbackResponse,
          complaintsResponse,
          reservationsResponse,
        ] = await Promise.all([
          api.get("/users"),
          api.get("/all-food"),
          api.get("/orders"),
          api.get("/feedback"),
          api.get("/complaints"),
          api.get("/reservations"),
        ]);

        setUsers(usersResponse.data);
        setFoods(foodsResponse.data.data || []);
        setOrders(ordersResponse.data);
        setFeedback(feedbackResponse.data);
        setComplaints(complaintsResponse.data);
        setReservations(reservationsResponse.data);
      } catch (error) {
        console.error("Failed to fetch admin data:", error);
        setError("Unable to load dashboard data.");
      } finally {
        setLoading(false);
      }
    };

    fetchAdminData();
  }, []);

  // Update complaint status
  const handleStatusChange = async (id, newStatus) => {
    try {
      await api.put(
        `/complaints/${id}/status?status=${newStatus}`
      );

      setComplaints((previousComplaints) =>
        previousComplaints.map((item) =>
          item.id === id
            ? { ...item, status: newStatus }
            : item
        )
      );
    } catch (error) {
      console.error("Failed to update complaint status:", error);
      alert("Unable to update complaint status. Please try again.");
    }
  };

  // Update order status
  const handleOrderStatusChange = async (id, newStatus) => {
    try {
      await api.put(
        `/orders/${id}/status?status=${newStatus}`
      );

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === id
            ? { ...order, orderStatus: newStatus }
            : order
        )
      );
    } catch (error) {
      console.error("Failed to update order status:", error);
      alert("Unable to update order status. Please try again.");
    }
  };

  // Open the rejection modal or update other reservation statuses
  const handleReservationStatusChange = async (id, newStatus) => {
    if (newStatus === "REJECTED") {
      setSelectedReservationId(id);
      setRejectionReason("");
      setSuggestedDate("");
      setSuggestedTime("");
      setShowRejectionModal(true);
      return;
    }

    try {
      const params = new URLSearchParams();
      params.append("status", newStatus);

      const response = await api.put(
        `/reservations/${id}/status?${params.toString()}`
      );

      setReservations((previousReservations) =>
        previousReservations.map((reservation) =>
          reservation.id === id ? response.data : reservation
        )
      );

      alert("Reservation status updated successfully.");
    } catch (error) {
      console.error("Failed to update reservation status:", error.response?.data || error);
      alert(
        error.response?.data?.message ||
        "Unable to update reservation status. Please try again."
      );
    }
  };

  // Submit rejection details from the modal
  const handleRejectionSubmit = async (event) => {
    event.preventDefault();

    if (!rejectionReason.trim()) {
      alert("Please enter a rejection reason.");
      return;
    }

    try {
      const params = new URLSearchParams();
      params.append("status", "REJECTED");
      params.append("rejectionReason", rejectionReason.trim());

      if (suggestedDate) {
        params.append("suggestedDate", suggestedDate);
      }

      if (suggestedTime) {
        params.append("suggestedTime", `${suggestedTime}:00`);
      }

      const response = await api.put(
        `/reservations/${selectedReservationId}/status?${params.toString()}`
      );

      setReservations((previousReservations) =>
        previousReservations.map((reservation) =>
          reservation.id === selectedReservationId ? response.data : reservation
        )
      );

      setShowRejectionModal(false);
      setSelectedReservationId(null);
      setRejectionReason("");
      setSuggestedDate("");
      setSuggestedTime("");

      alert("Reservation rejected successfully. Customer notification will be sent if email is configured.");
    } catch (error) {
      console.error("Failed to reject reservation:", error.response?.data || error);
      alert(
        error.response?.data?.message ||
        "Unable to reject reservation. Please try again."
      );
    }
  };

  const handleRejectionCancel = () => {
    setShowRejectionModal(false);
    setSelectedReservationId(null);
    setRejectionReason("");
    setSuggestedDate("");
    setSuggestedTime("");
  };

  if (loading) {
    return <h2>Loading dashboard...</h2>;
  }

  if (error) {
    return <p>{error}</p>;
  }

  return (
    <div className="admin-dashboard">

      <h1>Admin Dashboard</h1>
      <p>Welcome to Crave & Co. Administration</p>

      {/* Dashboard Statistics */}
      <div className="admin-stats">

        <div className="admin-card">
          <h3>Total Users</h3>
          <h2>{users.length}</h2>
        </div>

        <div className="admin-card">
          <h3>Total Food Items</h3>
          <h2>{foods.length}</h2>
        </div>

        <div className="admin-card">
          <h3>Total Orders</h3>
          <h2>{orders.length}</h2>
        </div>

        <div className="admin-card">
          <h3>Total Feedback</h3>
          <h2>{feedback.length}</h2>
        </div>

        <div className="admin-card">
          <h3>Total Complaints</h3>
          <h2>{complaints.length}</h2>
        </div>

        <div className="admin-card">
          <h3>Total Reservations</h3>
          <h2>{reservations.length}</h2>
        </div>

      </div>

      {/* Customer Feedback */}
      <div className="admin-section">
        <h2>Customer Feedback</h2>

        {feedback.length === 0 ? (
          <p>No feedback available.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Rating</th>
                <th>Message</th>
                <th>Submitted At</th>
              </tr>
            </thead>

            <tbody>
              {feedback.map((item) => (
                <tr key={item.id}>
                  <td>{item.rating} / 5</td>
                  <td>{item.message}</td>
                  <td>
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString()
                      : "N/A"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* User Management */}
      <div className="admin-section">
        <h2>User Management</h2>

        {users.length === 0 ? (
          <p>No users available.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>User ID</th>
                <th>Username</th>
                <th>Role</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.id}</td>
                  <td>{user.username}</td>
                  <td>
                    <span className={`user-role ${user.role.toLowerCase()}`}>
                      {user.role}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Management */}
      <div className="admin-section">
        <h2>Order Management</h2>

        {orders.length === 0 ? (
          <p>No orders available.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Food Items</th>
                <th>Total Amount</th>
                <th>Payment</th>
                <th>Order Date</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.id}</td>

                  <td>
                    <strong>{order.customerName}</strong>
                    <br />
                    {order.mobileNumber}
                  </td>

                  <td>
                    {order.items?.map((item, index) => (
                      <div key={index}>
                        {item.foodName} × {item.quantity}
                      </div>
                    ))}
                  </td>

                  <td>₹{order.totalAmount}</td>
                  <td>{order.paymentMethod}</td>

                  <td>
                    {order.orderDate
                      ? new Date(order.orderDate).toLocaleString()
                      : "N/A"}
                  </td>

                  <td>
                    <select
                      className={`order-status ${(order.orderStatus || "PENDING").toLowerCase()}`}
                      value={order.orderStatus || "PENDING"}
                      onChange={(event) =>
                        handleOrderStatusChange(
                          order.id,
                          event.target.value
                        )
                      }
                    >
                      <option value="PENDING">Pending</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="PREPARING">Preparing</option>
                      <option value="OUT_FOR_DELIVERY">
                        Out for Delivery
                      </option>
                      <option value="DELIVERED">Delivered</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Reservation Management */}
      <div className="admin-section">
        <h2>Table Reservation Management</h2>

        {reservations.length === 0 ? (
          <p>No reservations available.</p>
        ) : (
          <table className="reservation-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Mobile Number</th>
                <th>Date</th>
                <th>Time</th>
                <th>Guests</th>
                <th>Special Request</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {reservations.map((reservation) => (
                <tr key={reservation.id}>
                  <td>{reservation.customerName}</td>
                  <td>{reservation.mobileNumber}</td>
                  <td>{formatReservationDate(reservation.reservationDate)}</td>
                  <td>{formatReservationTime(reservation.reservationTime)}</td>
                  <td>{reservation.guests}</td>
                  <td>{reservation.specialRequest || "None"}</td>

                  <td>
                    <select
                      className={`status-select ${(reservation.status || "PENDING").toLowerCase()}`}
                      value={reservation.status || "PENDING"}
                      onChange={(event) =>
                        handleReservationStatusChange(
                          reservation.id,
                          event.target.value
                        )
                      }
                    >
                      <option value="PENDING">Pending</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="REJECTED">Rejected</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Rejection Details Modal */}
      {showRejectionModal && (
        <div className="rejection-modal-overlay">
          <div
            className="rejection-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rejection-modal-title"
          >
            <h2 id="rejection-modal-title">Reject Reservation</h2>
            <p>Enter a reason and, if possible, suggest another reservation slot.</p>

            <form onSubmit={handleRejectionSubmit}>
              <div className="rejection-form-group">
                <label htmlFor="rejectionReason">Reason for rejection *</label>
                <textarea
                  id="rejectionReason"
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  placeholder="e.g. No tables available at the requested time"
                  rows="3"
                  required
                />
              </div>

              <div className="rejection-form-group">
                <label htmlFor="suggestedDate">Alternative date (optional)</label>
                <input
                  id="suggestedDate"
                  type="date"
                  value={suggestedDate}
                  onChange={(event) => setSuggestedDate(event.target.value)}
                />
              </div>

              <div className="rejection-form-group">
                <label htmlFor="suggestedTime">Alternative time (optional)</label>
                <input
                  id="suggestedTime"
                  type="time"
                  value={suggestedTime}
                  onChange={(event) => setSuggestedTime(event.target.value)}
                />
              </div>

              <div className="rejection-modal-actions">
                <button type="button" onClick={handleRejectionCancel}>
                  Cancel
                </button>
                <button type="submit" disabled={!rejectionReason.trim()}>
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Complaints */}
      <div className="admin-section">
        <h2>Customer Complaints</h2>

        {complaints.length === 0 ? (
          <p>No complaints available.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Category</th>
                <th>Message</th>
                <th>Status</th>
                <th>Submitted At</th>
              </tr>
            </thead>

            <tbody>
              {complaints.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.email}</td>
                  <td>{item.category}</td>
                  <td>{item.message}</td>

                  <td>
                    <select
                      className={`status-select ${(item.status || "PENDING").toLowerCase()}`}
                      value={item.status || "PENDING"}
                      onChange={(event) =>
                        handleStatusChange(item.id, event.target.value)
                      }
                    >
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="RESOLVED">Resolved</option>
                    </select>
                  </td>

                  <td>
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString()
                      : "N/A"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

    </div>
  );
}

export default AdminDashboard;
