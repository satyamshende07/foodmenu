
import { useEffect, useState } from "react";
import api from "../services/api";
import "./DeliveryPartnerDashboard.css";

function DeliveryPartnerDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrder, setUpdatingOrder] = useState({});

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
  }, []);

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
                  <strong>Payment:</strong>{" "}
                  {order.paymentMethod}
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
                )}

                {order.orderStatus === "DELIVERED" && (
                  <p>Order successfully delivered!</p>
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
