
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("dashboard");
  const [users, setUsers] = useState([]);
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [foods, setFoods] = useState([]);
  // Food Management States
const [showFoodForm, setShowFoodForm] = useState(false);
const [editingFoodId, setEditingFoodId] = useState(null);
const [savingFood, setSavingFood] = useState(false);
const [selectedFoodCategory, setSelectedFoodCategory] = useState("");
const [selectedFoodType, setSelectedFoodType] = useState("");

const [foodData, setFoodData] = useState({
  name: "",
  price: "",
  category: "",
  foodType: "",
  preparationTime: ""
});
  const [orders, setOrders] = useState([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderDeliveryFilter, setOrderDeliveryFilter] = useState("ALL");
  const [feedback, setFeedback] = useState([]);
  const [deliveryPartnerRatings, setDeliveryPartnerRatings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [reservations, setReservations] = useState([]);

  // Customer Support States
  const [waitingSupportConversations, setWaitingSupportConversations] = useState([]);
  const [assignedSupportConversations, setAssignedSupportConversations] = useState([]);
  const [selectedSupportConversation, setSelectedSupportConversation] = useState(null);
  const [supportMessages, setSupportMessages] = useState([]);
  const [supportReply, setSupportReply] = useState("");
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportActionLoading, setSupportActionLoading] = useState(false);
  const [supportError, setSupportError] = useState("");
  const [supportSearch, setSupportSearch] = useState("");
  const [supportStatusFilter, setSupportStatusFilter] = useState("ALL");

  // Delivery Partner States
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [showPartnerForm, setShowPartnerForm] = useState(false);

  const [partnerData, setPartnerData] = useState({
    username: "",
    email: "",
    password: "",
  });

  const [creatingPartner, setCreatingPartner] = useState(false);
  const [assigningOrder, setAssigningOrder] = useState({});

  // Support Agent Management States
  const [supportAgents, setSupportAgents] = useState([]);
  const [showSupportAgentForm, setShowSupportAgentForm] = useState(false);
  const [supportAgentData, setSupportAgentData] = useState({
    username: "",
    email: "",
    password: "",
  });
  const [creatingSupportAgent, setCreatingSupportAgent] = useState(false);
  const [showAssignAgentForm, setShowAssignAgentForm] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [assigningSupportAgent, setAssigningSupportAgent] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Rejection Modal States
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [selectedReservationId, setSelectedReservationId] = useState(null);

  const [rejectionReason, setRejectionReason] = useState("");
  const [suggestedDate, setSuggestedDate] = useState("");
  const [suggestedTime, setSuggestedTime] = useState("");

 
// Fetch all dashboard data
const fetchAdminData = async () => {
  try {
    const [
      usersResponse,
      foodsResponse,
      ordersResponse,
      feedbackResponse,
      complaintsResponse,
      reservationsResponse,
      partnersResponse,
      ratingsResponse,
    ] = await Promise.all([
      api.get("/users"),
      api.get("/all-food"),
      api.get("/orders"),
      api.get("/feedback"),
      api.get("/complaints"),
      api.get("/reservations"),
      api.get("/admin/delivery-partners"),
      api.get("/delivery-partner-ratings"),
    ]);

    setUsers(usersResponse.data || []);
    setSupportAgents(
      (usersResponse.data || []).filter(
        (user) => user.role?.toUpperCase() === "SUPPORT_AGENT"
      )
    );
    setFoods(foodsResponse.data.data || []);
    setOrders(ordersResponse.data);
    setFeedback(feedbackResponse.data);
    setComplaints(complaintsResponse.data);
    setReservations(reservationsResponse.data);
    setDeliveryPartners(partnersResponse.data || []);
    setDeliveryPartnerRatings(ratingsResponse.data || []);

  } catch (error) {
    console.error("Failed to fetch admin data:", error);
    setError("Unable to load dashboard data.");
  } finally {
    setLoading(false);
  }
};

useEffect(() => {
  fetchAdminData();
}, []);

// Reset Food Form
const resetFoodForm = () => {
  setFoodData({
    name: "",
    price: "",
    category: "",
    foodType: "",
    preparationTime: ""
  });

  setEditingFoodId(null);
  setShowFoodForm(false);
};

// Handle Food Input Changes
const handleFoodInputChange = (e) => {
  const { name, value } = e.target;

  setFoodData((prev) => ({
    ...prev,
    [name]: value
  }));
};

// Edit Existing Food
const handleEditFood = (food) => {
  setFoodData({
    name: food.name || "",
    price: food.price ?? "",
    category: food.category || "",
    foodType: food.foodType || "",
    preparationTime: food.preparationTime ?? ""
  });

  setEditingFoodId(food.id);
  setShowFoodForm(true);
};

// Add or Update Food
const handleFoodSubmit = async (e) => {
  e.preventDefault();

  try {
    setSavingFood(true);

    const payload = {
      name: foodData.name.trim(),
      price: Number(foodData.price),
      category: foodData.category,
      foodType: foodData.foodType,
      preparationTime: Number(foodData.preparationTime)
    };

    if (editingFoodId) {
      await api.put(`/update-food/${editingFoodId}`, payload);
      alert("Food updated successfully!");
    } else {
      await api.post("/add-food", payload);
      alert("Food added successfully!");
    }

    await fetchAdminData();
    resetFoodForm();

  } catch (error) {
    console.error("Food save error:", error);

    alert(
      error.response?.data?.message ||
      "Unable to save food. Please try again."
    );
  } finally {
    setSavingFood(false);
  }
};


  // Create Delivery Partner
  const handleCreatePartner = async (event) => {
    event.preventDefault();

    try {
      setCreatingPartner(true);

      const response = await api.post(
        "/admin/delivery-partners",
        partnerData
      );

      // Add newly created partner to the list
      setDeliveryPartners((previousPartners) => [
        ...previousPartners,
        response.data,
      ]);

      alert("Delivery partner created successfully!");

      setPartnerData({
        username: "",
        email: "",
        password: "",
      });

      setShowPartnerForm(false);

    } catch (error) {
      console.error("Failed to create delivery partner:", error);

      alert(
        error.response?.data?.message ||
        "Unable to create delivery partner."
      );
    } finally {
      setCreatingPartner(false);
    }
  };

  // Create a new Support Agent account
  const handleCreateSupportAgent = async (event) => {
    event.preventDefault();

    try {
      setCreatingSupportAgent(true);

      const response = await api.post("/users/support-agents", {
        username: supportAgentData.username.trim(),
        email: supportAgentData.email.trim(),
        password: supportAgentData.password,
      });

      setSupportAgents((previousAgents) => [
        ...previousAgents,
        response.data,
      ]);
      setUsers((previousUsers) => [...previousUsers, response.data]);

      alert("Support agent created successfully!");
      setSupportAgentData({ username: "", email: "", password: "" });
      setShowSupportAgentForm(false);
    } catch (error) {
      console.error("Error creating support agent:", error);
      alert(
        error.response?.data?.message ||
        "Unable to create support agent. Please try again."
      );
    } finally {
      setCreatingSupportAgent(false);
    }
  };

  // Promote an existing user to Support Agent
  const handleAssignExistingSupportAgent = async (event) => {
    event.preventDefault();

    if (!selectedUserId) {
      alert("Please select a user first.");
      return;
    }

    try {
      setAssigningSupportAgent(true);

      const response = await api.put(
        `/users/${encodeURIComponent(selectedUserId)}/role`,
        { role: "SUPPORT_AGENT" }
      );

      const updatedAgent = response.data;

      setUsers((previousUsers) =>
        previousUsers.map((user) =>
          user.id === updatedAgent.id ? updatedAgent : user
        )
      );
      setSupportAgents((previousAgents) => [
        ...previousAgents.filter((agent) => agent.id !== updatedAgent.id),
        updatedAgent,
      ]);

      setSelectedUserId("");
      setShowAssignAgentForm(false);
      alert("Existing user assigned as a support agent successfully!");
    } catch (error) {
      console.error("Failed to assign existing support agent:", error);
      alert(
        error.response?.data?.message ||
        "Unable to assign this user as a support agent. Please try again."
      );
    } finally {
      setAssigningSupportAgent(false);
    }
  };

  // Assign Delivery Partner to Order
  const handleAssignDeliveryPartner = async (orderId, deliveryPartnerId) => {
    if (!deliveryPartnerId) return;

    try {
      setAssigningOrder((previous) => ({
        ...previous,
        [orderId]: true,
      }));

      const response = await api.put(
        `/orders/${orderId}/assign-delivery-partner?deliveryPartnerId=${encodeURIComponent(deliveryPartnerId)}`
      );

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId
            ? response.data
            : order
        )
      );

      alert("Delivery partner assigned successfully!");

    } catch (error) {
      console.error("Failed to assign delivery partner:", error);

      alert(
        error.response?.data?.message ||
        "Unable to assign delivery partner."
      );
    } finally {
      setAssigningOrder((previous) => ({
        ...previous,
        [orderId]: false,
      }));
    }
  };

  // ==========================================
  // CUSTOMER SUPPORT MANAGEMENT
  // ==========================================

  const fetchSupportData = async () => {
    try {
      setSupportError("");
      const [queueResponse, assignedResponse] = await Promise.all([
        api.get("/support/agent/queue"),
        api.get("/support/agent/conversations/my"),
      ]);

      setWaitingSupportConversations(queueResponse.data || []);
      setAssignedSupportConversations(assignedResponse.data || []);
    } catch (error) {
      console.error("Failed to fetch support conversations:", error);
      setSupportError(
        error.response?.data?.message ||
        "Unable to load customer support conversations."
      );
    }
  };

  useEffect(() => {
    if (activeSection !== "support") return undefined;

    setSupportLoading(true);
    fetchSupportData().finally(() => setSupportLoading(false));

    // Refresh the queue periodically while the support section is open.
    const intervalId = window.setInterval(() => {
      fetchSupportData();
    }, 10000);

    return () => window.clearInterval(intervalId);
  }, [activeSection]);

  const handleSelectSupportConversation = async (conversation) => {
    setSelectedSupportConversation(conversation);
    setSupportMessages([]);
    setSupportError("");

    try {
      const response = await api.get(
        `/support/conversations/${conversation.id}/messages`
      );
      setSupportMessages(response.data || []);
    } catch (error) {
      console.error("Failed to load support messages:", error);
      setSupportError(
        error.response?.data?.message ||
        "Unable to load conversation messages."
      );
    }
  };

  const handleAcceptSupportConversation = async (conversation) => {
    try {
      setSupportActionLoading(true);
      const response = await api.put(
        `/support/agent/conversations/${conversation.id}/accept`
      );

      await fetchSupportData();
      await handleSelectSupportConversation(response.data);
    } catch (error) {
      console.error("Failed to accept support conversation:", error);
      alert(
        error.response?.data?.message ||
        "Unable to accept this conversation. It may already have been accepted."
      );
      await fetchSupportData();
    } finally {
      setSupportActionLoading(false);
    }
  };

  const handleSendSupportReply = async (event) => {
    event.preventDefault();

    if (!selectedSupportConversation || !supportReply.trim()) return;

    try {
      setSupportActionLoading(true);
      const response = await api.post(
        `/support/agent/conversations/${selectedSupportConversation.id}/messages`,
        { message: supportReply.trim() }
      );

      setSupportMessages((previous) => [...previous, response.data]);
      setSupportReply("");
      await fetchSupportData();
    } catch (error) {
      console.error("Failed to send support reply:", error);
      alert(
        error.response?.data?.message ||
        "Unable to send your reply. Please try again."
      );
    } finally {
      setSupportActionLoading(false);
    }
  };

  const handleResolveSupportConversation = async () => {
    if (!selectedSupportConversation) return;

    const confirmed = window.confirm(
      "Are you sure you want to resolve this support conversation?"
    );
    if (!confirmed) return;

    try {
      setSupportActionLoading(true);
      const response = await api.put(
        `/support/agent/conversations/${selectedSupportConversation.id}/resolve`
      );

      setSelectedSupportConversation(response.data);
      await handleSelectSupportConversation(response.data);
      await fetchSupportData();
      alert("Support conversation resolved successfully.");
    } catch (error) {
      console.error("Failed to resolve support conversation:", error);
      alert(
        error.response?.data?.message ||
        "Unable to resolve this conversation."
      );
    } finally {
      setSupportActionLoading(false);
    }
  };

  const getSupportCustomerName = (customerId) => {
    const customer = users.find((user) => user.id === customerId);
    return customer?.username || customerId || "Customer";
  };

  // Search and filter the support conversations currently loaded for the admin.
  const matchesSupportSearchAndStatus = (conversation) => {
    const search = supportSearch.trim().toLowerCase();
    const customerName = getSupportCustomerName(conversation.customerId);

    const matchesSearch =
      !search ||
      customerName.toLowerCase().includes(search) ||
      String(conversation.customerId || "").toLowerCase().includes(search) ||
      String(conversation.id || "").toLowerCase().includes(search) ||
      String(conversation.orderId || "").toLowerCase().includes(search) ||
      String(conversation.status || "").toLowerCase().includes(search);

    const matchesStatus =
      supportStatusFilter === "ALL" ||
      (supportStatusFilter === "WAITING" &&
        conversation.status === "WAITING_FOR_AGENT") ||
      (supportStatusFilter === "ACTIVE" &&
        conversation.status === "AGENT_ACTIVE") ||
      (supportStatusFilter === "RESOLVED" &&
        conversation.status === "RESOLVED");

    return matchesSearch && matchesStatus;
  };

  const filteredWaitingSupportConversations =
    waitingSupportConversations.filter(matchesSupportSearchAndStatus);

  const filteredAssignedSupportConversations =
    assignedSupportConversations.filter(matchesSupportSearchAndStatus);

  const formatSupportMessageTime = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // Update Complaint Status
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

  // Update Order Status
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

  // Update Reservation Status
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
      console.error(
        "Failed to update reservation status:",
        error.response?.data || error
      );

      alert(
        error.response?.data?.message ||
        "Unable to update reservation status. Please try again."
      );
    }
  };

  // Submit Reservation Rejection Details
  const handleRejectionSubmit = async (event) => {
    event.preventDefault();

    if (!rejectionReason.trim()) {
      alert("Please enter a reason for rejection.");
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
          reservation.id === selectedReservationId
            ? response.data
            : reservation
        )
      );

      setShowRejectionModal(false);
      setSelectedReservationId(null);
      setRejectionReason("");
      setSuggestedDate("");
      setSuggestedTime("");

      alert(
        "Reservation rejected successfully. Customer notification will be sent if email is configured."
      );

    } catch (error) {
      console.error(
        "Failed to reject reservation:",
        error.response?.data || error
      );

      alert(
        error.response?.data?.message ||
        "Unable to reject reservation. Please try again."
      );
    }
  };

  // Cancel Reservation Rejection
  const handleRejectionCancel = () => {
    setShowRejectionModal(false);
    setSelectedReservationId(null);
    setRejectionReason("");
    setSuggestedDate("");
    setSuggestedTime("");
  };

  // Calculate average rating and total reviews for each delivery partner
const getPartnerRatingSummary = (partnerId) => {
  const partnerRatings = deliveryPartnerRatings.filter(
    (rating) => rating.deliveryPartnerId === partnerId
  );

  const totalReviews = partnerRatings.length;

  const averageRating =
    totalReviews > 0
      ? partnerRatings.reduce(
          (total, rating) => total + Number(rating.rating || 0),
          0
        ) / totalReviews
      : 0;

  return {
    averageRating: averageRating.toFixed(1),
    totalReviews,
  };
};

  // Role-wise User Management filters (case-insensitive for API consistency).
  const userRoleTabs = [
    { value: "ALL", label: "All Users" },
    { value: "USER", label: "Customers" },
    { value: "DELIVERY_PARTNER", label: "Delivery Partners" },
    { value: "SUPPORT_AGENT", label: "Support Agents" },
    { value: "ADMIN", label: "Admins" },
  ];

  const getUserRoleCount = (role) =>
    role === "ALL"
      ? users.length
      : users.filter((user) => String(user.role || "").toUpperCase() === role).length;

  const filteredUsers =
    userRoleFilter === "ALL"
      ? users
      : users.filter(
          (user) => String(user.role || "").toUpperCase() === userRoleFilter
        );

  // Order Management search, delivery filter, and status groups
  const orderSearchResults = orders.filter((order) => {
    const search = orderSearch.trim().toLowerCase();
    const matchesSearch =
      !search ||
      String(order.id || "").toLowerCase().includes(search) ||
      String(order.customerName || "").toLowerCase().includes(search) ||
      String(order.mobileNumber || "").toLowerCase().includes(search);

    const deliveryType = String(order.deliveryType || "NOW").toUpperCase();
    const matchesDeliveryType =
      orderDeliveryFilter === "ALL" || deliveryType === orderDeliveryFilter;

    return matchesSearch && matchesDeliveryType;
  });

  const getOrdersByStatus = (statuses) =>
    orderSearchResults.filter((order) =>
      statuses.includes(String(order.orderStatus || "PENDING").toUpperCase())
    );

  const pendingOrders = getOrdersByStatus(["PENDING"]);
  const preparingOrders = getOrdersByStatus(["CONFIRMED", "PREPARING"]);
  const outForDeliveryOrders = getOrdersByStatus(["OUT_FOR_DELIVERY"]);
  const completedOrders = getOrdersByStatus(["DELIVERED"]);
  const cancelledOrders = getOrdersByStatus(["CANCELLED"]);

  if (loading) {
    return <h2>Loading dashboard...</h2>;
  }

  if (error) {
    return <p>{error}</p>;
  }

  return (
    <div className="admin-dashboard admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <span className="admin-brand-icon">🍽️</span>
          <div><h2>CRAVE &amp; CO.</h2><p>Admin Panel</p></div>
        </div>
        <button
          type="button"
          className="admin-back-home-button"
          onClick={() => navigate("/")}
          aria-label="Back to home page"
        >
          <span aria-hidden="true">←</span> Back to Home
        </button>
        <p className="admin-nav-heading">MAIN MENU</p>
        <nav className="admin-navigation" aria-label="Admin sections">
          {[
            { id: "dashboard", label: "Dashboard", icon: "▦" },
            { id: "food", label: "Food Management", icon: "🍴" },
            { id: "orders", label: "Order Management", icon: "🛍️" },
            { id: "users", label: "User Management", icon: "👥" },
            { id: "partners", label: "Delivery Partners", icon: "🛵" },
            { id: "support-agents", label: "Support Agents", icon: "🎧" },
            { id: "reservations", label: "Reservations", icon: "📅" },
            { id: "feedback", label: "Food Feedback", icon: "💬" },
            { id: "delivery-ratings", label: "Delivery Partner Ratings", icon: "⭐" },
            { id: "support", label: "Customer Support", icon: "🎧" },
            { id: "complaints", label: "Complaints", icon: "⚠️" },
          ].map((item) => (
            <button key={item.id} type="button"
              className={`admin-nav-item ${activeSection === item.id ? "active" : ""}`}
              onClick={() => setActiveSection(item.id)}
              aria-current={activeSection === item.id ? "page" : undefined}>
              <span className="admin-nav-icon">{item.icon}</span><span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-footer"><span>Crave &amp; Co.</span><small>Management System</small></div>
      </aside>
      <main className="admin-main-content">
        <header className="admin-page-header">
          <div><h1>Admin Dashboard</h1><p>Welcome to Crave &amp; Co. Administration</p></div>
        </header>

      {activeSection === "dashboard" && (
        <>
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
          <h3>Waiting Support Chats</h3>
          <h2>{waitingSupportConversations.length}</h2>
        </div>

        <div className="admin-card">
          <h3>Total Reservations</h3>
          <h2>{reservations.length}</h2>
        </div>

      </div>


        </>
      )}

      {activeSection === "food" && (
        <>
{/* Food Management */}
<style>{`
  .food-list-heading, .food-category-heading, .food-type-heading {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
  }
  .food-list-heading { margin: 24px 0 18px; }
  .food-list-heading h3, .food-category-heading h3, .food-type-heading h4 { margin: 0; }
  .food-list-heading h3 { color: #f3eee7; }
  .food-list-heading p { margin: 5px 0 0; color: #aaa29a; font-size: 13px; }
  .food-total-count, .food-category-heading span, .food-type-heading span {
    color: #e8c987; background: #382f2a; border: 1px solid #5b4938;
    border-radius: 20px; padding: 5px 11px; font-size: 12px;
    font-weight: 600; white-space: nowrap;
  }
  .food-category-tabs, .food-type-tabs { display: flex; gap: 10px; overflow-x: auto; padding: 5px 2px 13px;
    scrollbar-width: thin; }
  .food-category-tabs { border-bottom: 1px solid #493d35; margin-bottom: 18px; }
  .food-category-tab, .food-type-tab { flex: 0 0 auto; border: 1px solid #5b4938; border-radius: 9px;
    background: #211d1b; color: #d8cfc4; padding: 10px 16px; cursor: pointer; font-weight: 600; }
  .food-category-tab.active, .food-type-tab.active { background: #873044; border-color: #a64a5e; color: #fff; }
  .food-category-tab span, .food-type-tab span { margin-left: 8px; color: #e8c987; font-size: 12px; }
  .food-category-panel { border: 1px solid #51443a; border-radius: 12px; padding: 18px;
    margin: 12px 0; background: #211d1b; color: #f3eee7; }
  .food-category-heading { padding-bottom: 13px; border-bottom: 1px solid #493d35; }
  .food-category-heading h3 { color: #e8c987; }
  .food-type-heading { margin-bottom: 9px; }
  .food-type-heading h4 { color: #f3eee7; font-size: 14px; }
  .food-empty-state { padding: 18px; color: #d0c6bb; background: #211d1b;
    border: 1px solid #51443a; border-radius: 10px; }
  @media (max-width: 640px) {
    .food-category-panel { padding: 12px; }
    .food-category-tab, .food-type-tab { padding: 9px 12px; }
    .food-table-wrapper { overflow-x: auto; }
    .food-table-wrapper table { min-width: 520px; }
  }
`}</style>
<div className="admin-section">
  <div className="section-header">
    <h2>Food Management</h2>

    <button
      type="button"
      onClick={() => {
        if (showFoodForm) {
          resetFoodForm();
        } else {
          setShowFoodForm(true);
        }
      }}
    >
      {showFoodForm ? "Close Form" : "Add Food"}
    </button>
  </div>

  {showFoodForm && (
    <form onSubmit={handleFoodSubmit} className="food-form">
      <h3>{editingFoodId ? "Edit Food" : "Add New Food"}</h3>

      <input
        type="text"
        name="name"
        placeholder="Food Name"
        value={foodData.name}
        onChange={handleFoodInputChange}
        required
      />

      <input
        type="number"
        name="price"
        placeholder="Price"
        value={foodData.price}
        onChange={handleFoodInputChange}
        min="0.01"
        step="0.01"
        required
      />

      <input
        type="text"
        name="category"
        placeholder="Category (e.g. Indian)"
        value={foodData.category}
        onChange={handleFoodInputChange}
        required
      />

      <input
        type="text"
        name="foodType"
        placeholder="Food Type (e.g. VEG)"
        value={foodData.foodType}
        onChange={handleFoodInputChange}
        required
      />

      <input
        type="number"
        name="preparationTime"
        placeholder="Preparation Time (minutes)"
        value={foodData.preparationTime}
        onChange={handleFoodInputChange}
        min="1"
        step="1"
        required
      />

      <button type="submit" disabled={savingFood}>
        {savingFood
          ? "Saving..."
          : editingFoodId
            ? "Update Food"
            : "Save Food"}
      </button>

      <button type="button" onClick={resetFoodForm}>
        Cancel
      </button>
    </form>
  )}

  <div className="food-management-list">
    <div className="food-list-heading">
      <div>
        <h3>Food Items by Category</h3>
        <p>Browse each category and its Vegetarian / Non-Vegetarian food groups.</p>
      </div>
      <span className="food-total-count">{foods.length} Items</span>
    </div>

    {foods.length === 0 ? (
      <p className="food-empty-state">No food items available. Add your first food item above.</p>
    ) : (() => {
      const categoryGroups = foods.reduce((groups, food) => {
        const category = String(food.category || "Uncategorized").trim() || "Uncategorized";
        const foodType = String(food.foodType || "Other").trim() || "Other";
        if (!groups[category]) groups[category] = {};
        if (!groups[category][foodType]) groups[category][foodType] = [];
        groups[category][foodType].push(food);
        return groups;
      }, {});
      const categories = Object.entries(categoryGroups).sort(([a], [b]) => a.localeCompare(b));
      const activeCategory = categories.find(([category]) => category === selectedFoodCategory) || categories[0];
      const [categoryName, typeGroups] = activeCategory;
      const typeEntries = Object.entries(typeGroups).sort(([a], [b]) => a.localeCompare(b));
      const activeType = typeEntries.find(([type]) => type === selectedFoodType) || typeEntries[0];
      const [typeName, activeItems] = activeType;
      const categoryCount = Object.values(typeGroups).reduce((total, items) => total + items.length, 0);

      return (
        <div className="food-category-browser">
          <nav className="food-category-tabs" aria-label="Food categories">
            {categories.map(([category, groups]) => {
              const count = Object.values(groups).reduce((total, items) => total + items.length, 0);
              const isActive = category === categoryName;
              return (
                <button
                  type="button"
                  key={category}
                  className={`food-category-tab ${isActive ? "active" : ""}`}
                  onClick={() => {
                    setSelectedFoodCategory(category);
                    setSelectedFoodType("");
                  }}
                >
                  {category}<span>{count}</span>
                </button>
              );
            })}
          </nav>

          <section className="food-category-panel">
            <div className="food-category-heading">
              <h3>{categoryName}</h3>
              <span>{categoryCount} {categoryCount === 1 ? "item" : "items"}</span>
            </div>

            <nav className="food-type-tabs" aria-label={`${categoryName} food types`}>
              {typeEntries.map(([foodType, items]) => (
                <button
                  type="button"
                  key={foodType}
                  className={`food-type-tab ${foodType === typeName ? "active" : ""}`}
                  onClick={() => setSelectedFoodType(foodType)}
                >
                  {foodType}<span>{items.length}</span>
                </button>
              ))}
            </nav>

            <div className="food-table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Food Name</th>
                    <th>Price</th>
                    <th>Preparation Time</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {activeItems
                    .slice()
                    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
                    .map((food) => (
                      <tr key={food.id}>
                        <td>{food.name}</td>
                        <td>₹{food.price}</td>
                        <td>{food.preparationTime ? `${food.preparationTime} min` : "Not set"}</td>
                        <td>
                          <button type="button" onClick={() => handleEditFood(food)}>Edit</button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      );
    })()}

  </div>
</div>


        </>
      )}

      {activeSection === "partners" && (
        <>
      {/* Delivery Partner Management */}
      <div className="admin-section delivery-partner-management">

        <h2>Delivery Partner Management</h2>

        <button
          type="button"
          className="add-delivery-partner-btn"
          onClick={() => setShowPartnerForm(!showPartnerForm)}
        >
          {showPartnerForm ? "Cancel" : "+ Add Delivery Partner"}
        </button>

        {/* Create Partner Form */}
        {showPartnerForm && (
          <form
            onSubmit={handleCreatePartner}
            className="delivery-partner-form"
          >

            <h3>Create Delivery Partner Account</h3>

            <label>Username</label>

            <input
              type="text"
              placeholder="Enter username"
              value={partnerData.username}
              onChange={(event) =>
                setPartnerData({
                  ...partnerData,
                  username: event.target.value,
                })
              }
              required
            />

            <label>Email</label>

            <input
              type="email"
              placeholder="Enter email"
              value={partnerData.email}
              onChange={(event) =>
                setPartnerData({
                  ...partnerData,
                  email: event.target.value,
                })
              }
              required
            />

            <label>Password</label>

            <input
              type="password"
              placeholder="Enter password"
              value={partnerData.password}
              onChange={(event) =>
                setPartnerData({
                  ...partnerData,
                  password: event.target.value,
                })
              }
              required
            />

            <button
              type="submit"
              disabled={creatingPartner}
            >
              {creatingPartner ? "Creating..." : "Create Partner"}
            </button>

          </form>
        )}

        {/* Registered Delivery Partners */}
        <div className="registered-partners">

          <h2>Registered Delivery Partners</h2>

          {deliveryPartners.length === 0 ? (
            <p>No delivery partners registered yet.</p>
          ) : (
            <div className="delivery-partner-table-wrap">

              <table className="delivery-partner-table">

                <thead>
  <tr>
    <th>Partner ID</th>
    <th>Username</th>
    <th>Role</th>
    <th>Average Rating</th>
    <th>Total Reviews</th>
  </tr>
</thead>
<tbody>
  {deliveryPartners.map((partner) => {
    const { averageRating, totalReviews } =
      getPartnerRatingSummary(partner.id);

    return (
      <tr key={partner.id}>
        <td>{partner.id}</td>

        <td>{partner.username}</td>

        <td>
          <span className="delivery-partner-role">
            {partner.role}
          </span>
        </td>

        <td>
          {totalReviews > 0 ? `⭐ ${averageRating} / 5` : "No ratings"}
        </td>

        <td>{totalReviews}</td>
      </tr>
    );
  })}
</tbody>

              </table>

            </div>
          )}

        </div>

      </div>

        </>
      )}

      {activeSection === "orders" && (
        <div className="admin-section order-management-section">
          <div className="order-management-heading">
            <div>
              <h2>Order Management</h2>
              <p>Manage, track and organize customer orders.</p>
            </div>
            <button
              type="button"
              className="refresh-orders-button"
              onClick={fetchAdminData}
            >
              ↻ Refresh Orders
            </button>
          </div>

          {/* Order Summary */}
          <div className="order-summary-cards">
            <div className="order-summary-card">
              <span>Total Orders</span>
              <h3>{orders.length}</h3>
            </div>
            <div className="order-summary-card pending-summary">
              <span>Pending</span>
              <h3>{orders.filter((order) => (order.orderStatus || "PENDING").toUpperCase() === "PENDING").length}</h3>
            </div>
            <div className="order-summary-card preparing-summary">
              <span>Confirmed / Preparing</span>
              <h3>{orders.filter((order) => ["CONFIRMED", "PREPARING"].includes((order.orderStatus || "").toUpperCase())).length}</h3>
            </div>
            <div className="order-summary-card delivery-summary">
              <span>Out for Delivery</span>
              <h3>{orders.filter((order) => (order.orderStatus || "").toUpperCase() === "OUT_FOR_DELIVERY").length}</h3>
            </div>
            <div className="order-summary-card completed-summary">
              <span>Delivered</span>
              <h3>{orders.filter((order) => (order.orderStatus || "").toUpperCase() === "DELIVERED").length}</h3>
            </div>
          </div>

          {/* Search and Delivery Filter */}
          <div className="order-filter-toolbar">
            <input
              type="search"
              placeholder="Search by order ID, customer name or mobile..."
              value={orderSearch}
              onChange={(event) => setOrderSearch(event.target.value)}
              aria-label="Search orders"
            />
            <select
              value={orderDeliveryFilter}
              onChange={(event) => setOrderDeliveryFilter(event.target.value)}
              aria-label="Filter orders by delivery type"
            >
              <option value="ALL">All Delivery Types</option>
              <option value="NOW">Deliver Now</option>
              <option value="SCHEDULED">Scheduled Delivery</option>
            </select>
          </div>

          {/* Orders grouped by their current status */}
          {[
            {
              title: "Pending Orders",
              description: "Orders waiting for admin processing.",
              orders: pendingOrders,
              className: "pending-order-group",
              icon: "🕒",
            },
            {
              title: "Confirmed & Preparing",
              description: "Orders accepted and being prepared.",
              orders: preparingOrders,
              className: "preparing-order-group",
              icon: "🍳",
            },
            {
              title: "Out for Delivery",
              description: "Orders currently with delivery partners.",
              orders: outForDeliveryOrders,
              className: "delivery-order-group",
              icon: "🛵",
            },
            {
              title: "Completed Orders",
              description: "Successfully delivered orders.",
              orders: completedOrders,
              className: "completed-order-group",
              icon: "✅",
            },
            {
              title: "Cancelled Orders",
              description: "Orders cancelled by customers or administration.",
              orders: cancelledOrders,
              className: "cancelled-order-group",
              icon: "❌",
            },
          ].map((group) => (
            <details
              key={group.title}
              className={`order-group ${group.className}`}
              open={group.title === "Pending Orders"}
            >
              <summary className="order-group-header">
                <div>
                  <h3>
                    {group.icon} {group.title}
                    <span className="order-group-count">{group.orders.length}</span>
                  </h3>
                  <p>{group.description}</p>
                </div>
                <span className="order-group-arrow">⌄</span>
              </summary>

              <div className="admin-table-scroll">
                {group.orders.length === 0 ? (
                  <p className="empty-orders-message">No orders in this section.</p>
                ) : (
                  <table className="managed-orders-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Food Items</th>
                        <th>Amount</th>
                        <th>Payment</th>
                        <th>Delivery Details</th>
                        <th>Order Date</th>
                        <th>Status</th>
                        <th>Delivery Partner</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.orders.map((order) => {
                        const isScheduled = String(order.deliveryType || "NOW").toUpperCase() === "SCHEDULED";
                        const scheduledTime = order.scheduledDeliveryAt
  ? new Date(order.scheduledDeliveryAt).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  : "Not specified";
                        const scheduledTimeReached =
                          !isScheduled ||
                          (order.scheduledDeliveryAt &&
                            new Date(order.scheduledDeliveryAt).getTime() <= Date.now());

                        return (
                          <tr key={order.id}>
                            <td><strong>{order.id}</strong></td>
                            <td>
                              <strong>{order.customerName}</strong>
                              <br />
                              <small>{order.mobileNumber}</small>
                            </td>
                            <td>
                              {order.items?.map((item, index) => (
                                <div key={`${order.id}-${index}`}>
                                  {item.foodName} × {item.quantity}
                                </div>
                              ))}
                            </td>
                            <td><strong>₹{order.totalAmount}</strong></td>
                            <td>
                              {order.paymentMethod || "N/A"}
                              <br />
                              <small>{order.paymentStatus || "PENDING"}</small>
                            </td>
                            <td>
                              <span className={`delivery-type-label ${isScheduled ? "scheduled-label" : "now-label"}`}>
                                {isScheduled ? "Scheduled" : "Deliver Now"}
                              </span>
                              {isScheduled && (
                                <small className="scheduled-order-time">{scheduledTime}</small>
                              )}
                            </td>
                            <td>
  {order.orderDate
    ? new Date(order.orderDate).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "N/A"}
</td>
                            <td>
                              <select
                                className={`order-status ${(order.orderStatus || "PENDING").toLowerCase()}`}
                                value={order.orderStatus || "PENDING"}
                                onChange={(event) => handleOrderStatusChange(order.id, event.target.value)}
                              >
                                <option value="PENDING">Pending</option>
                                <option value="CONFIRMED">Confirmed</option>
                                <option value="PREPARING">Preparing</option>
                                <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                                <option value="DELIVERED">Delivered</option>
                                <option value="CANCELLED">Cancelled</option>
                              </select>
                            </td>
                            <td className="partner-assignment-cell">
                              <select
                                className="delivery-partner-select"
                                value={order.deliveryPartnerId || ""}
                                disabled={
                                  Boolean(assigningOrder[order.id]) ||
                                  deliveryPartners.length === 0 ||
                                  !scheduledTimeReached ||
                                  ["DELIVERED", "CANCELLED"].includes((order.orderStatus || "").toUpperCase())
                                }
                                onChange={(event) => handleAssignDeliveryPartner(order.id, event.target.value)}
                              >
                                <option value="">Select Partner</option>
                                {deliveryPartners.map((partner) => (
                                  <option key={partner.id} value={partner.id}>
                                    {partner.username}
                                  </option>
                                ))}
                              </select>
                              {isScheduled && !scheduledTimeReached && (
                                <small className="scheduled-order-time">Available at scheduled time</small>
                              )}
                              {assigningOrder[order.id] && <small>Assigning...</small>}
                              {order.deliveryPartnerName && (
                                <small className="assigned-partner-name">
                                  Assigned: {order.deliveryPartnerName}
                                </small>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </details>
          ))}

          {orderSearchResults.length === 0 && (
            <p className="empty-orders-message">
              No orders match your search or selected delivery filter.
            </p>
          )}
        </div>
      )}

      {activeSection === "feedback" && (
        <>
      {/* Customer Feedback */}
      <div className="admin-section">

        <h2>Customer Feedback</h2>

        {feedback.length === 0 ? (
          <p>No feedback available.</p>
        ) : (
          <div className="admin-table-scroll">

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

          </div>
        )}

      </div>

        </>
      )}

      {activeSection === "delivery-ratings" && (
        <>
          <div className="admin-section">
            <h2>Delivery Partner Ratings</h2>

            {deliveryPartnerRatings.length === 0 ? (
              <p>No delivery partner ratings available.</p>
            ) : (
              <div className="admin-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Delivery Partner</th>
                      <th>Partner ID</th>
                      <th>Customer ID</th>
                      <th>Order ID</th>
                      <th>Rating</th>
                      <th>Message</th>
                      <th>Submitted At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryPartnerRatings.map((item) => (
                      <tr key={item.id}>
                        <td>{item.deliveryPartnerName || "N/A"}</td>
                        <td>{item.deliveryPartnerId || "N/A"}</td>
                        <td>{item.userId || "N/A"}</td>
                        <td>{item.orderId || "N/A"}</td>
                        <td>{item.rating} / 5</td>
                        <td>{item.message || "No message"}</td>
                        <td>
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleString("en-IN")
                            : "N/A"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeSection === "users" && (
        <>
          <div className="admin-section">
            <h2>User Management</h2>

            <div
              className="user-role-tabs"
              role="tablist"
              aria-label="Filter users by role"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "10px",
                margin: "20px 0",
              }}
            >
              {userRoleTabs.map((tab) => {
                const isActive = userRoleFilter === tab.value;

                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setUserRoleFilter(tab.value)}
                    style={{
                      padding: "10px 16px",
                      borderRadius: "10px",
                      border: isActive
                        ? "1px solid #d9ad62"
                        : "1px solid #514333",
                      background: isActive ? "#6b4b2d" : "#29211c",
                      color: isActive ? "#fff1d2" : "#e5d5bd",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {tab.label} ({getUserRoleCount(tab.value)})
                  </button>
                );
              })}
            </div>

            {users.length === 0 ? (
              <p>No users available.</p>
            ) : filteredUsers.length === 0 ? (
              <p>No accounts found for this role.</p>
            ) : (
              <div className="admin-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>User ID</th>
                      <th>Username</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((user) => {
                      const role = String(user.role || "UNKNOWN").toUpperCase();

                      return (
                        <tr key={user.id}>
                          <td>{user.id}</td>
                          <td>{user.username || "N/A"}</td>
                          <td>
                            <span className={`user-role ${role.toLowerCase()}`}>
                              {role}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeSection === "reservations" && (
        <>
      {/* Reservation Management */}
      <div className="admin-section">

        <h2>Table Reservation Management</h2>

        {reservations.length === 0 ? (
          <p>No reservations available.</p>
        ) : (
          <div className="admin-table-scroll">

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
                    <td>
                      {formatReservationDate(reservation.reservationDate)}
                    </td>
                    <td>
                      {formatReservationTime(reservation.reservationTime)}
                    </td>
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

          </div>
        )}

      </div>

        </>
      )}

      {/* Rejection Details Modal */}
      {showRejectionModal && (
        <div className="rejection-modal-overlay">

          <div
            className="rejection-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rejection-modal-title"
          >

            <h2 id="rejection-modal-title">
              Reject Reservation
            </h2>

            <p>
              Enter a reason and, if possible, suggest another reservation slot.
            </p>

            <form onSubmit={handleRejectionSubmit}>

              <div className="rejection-form-group">

                <label htmlFor="rejectionReason">
                  Reason for rejection *
                </label>

                <textarea
                  id="rejectionReason"
                  value={rejectionReason}
                  onChange={(event) =>
                    setRejectionReason(event.target.value)
                  }
                  placeholder="e.g. No tables available at the requested time"
                  rows="3"
                  required
                />

              </div>

              <div className="rejection-form-group">

                <label htmlFor="suggestedDate">
                  Alternative date (optional)
                </label>

                <input
                  id="suggestedDate"
                  type="date"
                  value={suggestedDate}
                  onChange={(event) =>
                    setSuggestedDate(event.target.value)
                  }
                />

              </div>

              <div className="rejection-form-group">

                <label htmlFor="suggestedTime">
                  Alternative time (optional)
                </label>

                <input
                  id="suggestedTime"
                  type="time"
                  value={suggestedTime}
                  onChange={(event) =>
                    setSuggestedTime(event.target.value)
                  }
                />

              </div>

              <div className="rejection-modal-actions">

                <button
                  type="button"
                  onClick={handleRejectionCancel}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!rejectionReason.trim()}
                >
                  Confirm Rejection
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {activeSection === "support-agents" && (
        <div className="admin-section support-agent-management">
          <div className="section-header">
            <div>
              <h2>Support Agent Management</h2>
              <p>Create a new support account or assign an existing user.</p>
            </div>
            <div className="support-agent-actions">
              <button
                type="button"
                className="add-delivery-partner-btn"
                onClick={() => {
                  setShowSupportAgentForm((previous) => !previous);
                  setShowAssignAgentForm(false);
                }}
              >
                {showSupportAgentForm ? "Cancel" : "+ Add Support Agent"}
              </button>
              <button
                type="button"
                className="add-delivery-partner-btn"
                onClick={() => {
                  setShowAssignAgentForm((previous) => !previous);
                  setShowSupportAgentForm(false);
                }}
              >
                {showAssignAgentForm ? "Cancel" : "Assign Existing User"}
              </button>
            </div>
          </div>

          {showSupportAgentForm && (
            <form
              onSubmit={handleCreateSupportAgent}
              className="delivery-partner-form"
            >
              <h3>Create Support Agent Account</h3>
              <label>Username</label>
              <input
                type="text"
                placeholder="Enter username"
                value={supportAgentData.username}
                onChange={(event) =>
                  setSupportAgentData({
                    ...supportAgentData,
                    username: event.target.value,
                  })
                }
                required
              />

              <label>Email</label>
              <input
                type="email"
                placeholder="Enter email address"
                value={supportAgentData.email}
                onChange={(event) =>
                  setSupportAgentData({
                    ...supportAgentData,
                    email: event.target.value,
                  })
                }
                required
              />

              <label>Password</label>
              <input
                type="password"
                placeholder="Enter password"
                value={supportAgentData.password}
                onChange={(event) =>
                  setSupportAgentData({
                    ...supportAgentData,
                    password: event.target.value,
                  })
                }
                required
              />

              <button type="submit" disabled={creatingSupportAgent}>
                {creatingSupportAgent ? "Creating..." : "Create Support Agent"}
              </button>
            </form>
          )}

          {showAssignAgentForm && (
            <form
              onSubmit={handleAssignExistingSupportAgent}
              className="delivery-partner-form"
            >
              <h3>Assign an Existing User</h3>
              <label htmlFor="existing-support-user">Select User</label>
              <select
                id="existing-support-user"
                value={selectedUserId}
                onChange={(event) => setSelectedUserId(event.target.value)}
                required
              >
                <option value="">-- Select a user --</option>
                {users
                  .filter((user) => user.role?.toUpperCase() === "USER")
                  .map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.username} ({user.id})
                    </option>
                  ))}
              </select>

              {users.filter((user) => user.role?.toUpperCase() === "USER").length === 0 && (
                <p>No eligible existing users are available.</p>
              )}

              <button
                type="submit"
                disabled={
                  assigningSupportAgent ||
                  !selectedUserId ||
                  !users.some((user) => user.id === selectedUserId && user.role?.toUpperCase() === "USER")
                }
              >
                {assigningSupportAgent ? "Assigning..." : "Assign as Support Agent"}
              </button>
            </form>
          )}

          <div className="registered-partners">
            <h3>Registered Support Agents</h3>
            {supportAgents.length === 0 ? (
              <p>No support agents created yet.</p>
            ) : (
              <div className="delivery-partner-table-wrap">
                <table className="delivery-partner-table">
                  <thead>
                    <tr>
                      <th>Agent ID</th>
                      <th>Username</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supportAgents.map((agent) => (
                      <tr key={agent.id}>
                        <td>{agent.id}</td>
                        <td>{agent.username}</td>
                        <td><span className="status-badge">{agent.role}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === "support" && (
        <div className="admin-section admin-support-section">
          <div className="section-header">
            <div>
              <h2>Customer Support</h2>
              <p>Manage AI-escalated conversations and assist customers.</p>
            </div>
            <button type="button" onClick={fetchSupportData} disabled={supportLoading}>
              {supportLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {supportError && <p className="support-error">{supportError}</p>}

          <div className="support-summary">
            <div className="admin-card">
              <h3>Waiting for Staff</h3>
              <h2>{waitingSupportConversations.length}</h2>
            </div>
            <div className="admin-card">
              <h3>Assigned to Me</h3>
              <h2>{assignedSupportConversations.filter((item) => item.status === "AGENT_ACTIVE").length}</h2>
            </div>
          </div>

          <div className="support-workspace support-workspace-horizontal">
            <section className="support-filter-toolbar" aria-label="Conversation search and filters">
              <div className="support-filter-toolbar-heading">
                <div>
                  <h3>Search &amp; Filter Conversations</h3>
                  <p>Find conversations by customer, conversation ID, order or status.</p>
                </div>
                <button
                  type="button"
                  className="support-clear-filters"
                  onClick={() => {
                    setSupportSearch("");
                    setSupportStatusFilter("ALL");
                  }}
                >
                  Clear filters
                </button>
              </div>

              <div className="support-filter-toolbar-controls">
                <input
                  id="admin-support-search"
                  type="search"
                  className="admin-support-search"
                  placeholder="Search customer, conversation ID, order ID..."
                  value={supportSearch}
                  onChange={(event) => setSupportSearch(event.target.value)}
                  aria-label="Search support conversations"
                />
                <div
                  className="admin-support-filters"
                  role="group"
                  aria-label="Filter support conversations by status"
                >
                  {[
                    { value: "ALL", label: "All" },
                    { value: "WAITING", label: "Waiting" },
                    { value: "ACTIVE", label: "Active" },
                    { value: "RESOLVED", label: "Resolved" },
                  ].map((filter) => (
                    <button
                      key={filter.value}
                      type="button"
                      className={supportStatusFilter === filter.value ? "active" : ""}
                      onClick={() => setSupportStatusFilter(filter.value)}
                      aria-pressed={supportStatusFilter === filter.value}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <div className="support-conversation-columns">
              <section className="support-conversation-list support-queue-list">
                <div className="support-list-heading">
                  <h3>Waiting Queue</h3>
                  <span>{filteredWaitingSupportConversations.length}</span>
                </div>
                {waitingSupportConversations.length === 0 ? (
                  <p className="support-list-empty">No conversations waiting.</p>
                ) : filteredWaitingSupportConversations.length === 0 ? (
                  <p className="support-list-empty">No waiting conversations match your search or filter.</p>
                ) : (
                  filteredWaitingSupportConversations.map((conversation) => (
                    <div className="support-conversation-item" key={conversation.id}>
                      <div>
                        <strong>{getSupportCustomerName(conversation.customerId)}</strong>
                        <small>Order: {conversation.orderId || "General enquiry"}</small>
                        <small>Status: {conversation.status}</small>
                      </div>
                      <button
                        type="button"
                        disabled={supportActionLoading}
                        onClick={() => handleAcceptSupportConversation(conversation)}
                      >
                        Accept
                      </button>
                    </div>
                  ))
                )}
              </section>

              <section className="support-conversation-list support-assigned-list">
                <div className="support-list-heading">
                  <h3>My Conversations</h3>
                  <span>{filteredAssignedSupportConversations.length}</span>
                </div>
                {assignedSupportConversations.length === 0 ? (
                  <p className="support-list-empty">No conversations assigned to you.</p>
                ) : filteredAssignedSupportConversations.length === 0 ? (
                  <p className="support-list-empty">No assigned conversations match your search or filter.</p>
                ) : (
                  filteredAssignedSupportConversations.map((conversation) => (
                    <button
                      type="button"
                      className={`support-conversation-item support-conversation-select ${selectedSupportConversation?.id === conversation.id ? "selected" : ""}`}
                      key={conversation.id}
                      onClick={() => handleSelectSupportConversation(conversation)}
                    >
                      <span>
                        <strong>{getSupportCustomerName(conversation.customerId)}</strong>
                        <small>Order: {conversation.orderId || "General enquiry"}</small>
                        <small>Status: {conversation.status}</small>
                      </span>
                      <span>Open</span>
                    </button>
                  ))
                )}
              </section>
            </div>

            <div className="support-chat-panel support-chat-panel-horizontal">
              {!selectedSupportConversation ? (
                <div className="support-empty-chat">
                  <h3>Select a conversation</h3>
                  <p>Accept a waiting conversation or open one assigned to you.</p>
                </div>
              ) : (
                <>
                  <div className="support-chat-header">
                    <div>
                      <h3>{getSupportCustomerName(selectedSupportConversation.customerId)}</h3>
                      <small>
                        Conversation: {selectedSupportConversation.id}
                        {" · "}{selectedSupportConversation.status}
                      </small>
                    </div>
                    {selectedSupportConversation.status === "AGENT_ACTIVE" && (
                      <button
                        type="button"
                        disabled={supportActionLoading}
                        onClick={handleResolveSupportConversation}
                      >
                        Resolve Conversation
                      </button>
                    )}
                  </div>

                  <div className="support-chat-messages">
                    {supportMessages.length === 0 ? (
                      <p>No messages in this conversation.</p>
                    ) : (
                      supportMessages.map((message) => (
                        <div
                          key={message.id}
                          className={`support-message support-message-${(message.senderType || "system").toLowerCase()}`}
                        >
                          <strong>
                            {message.senderType === "CUSTOMER"
                              ? "Customer"
                              : message.senderType === "AI"
                                ? "AI Assistant"
                                : message.messageType === "SYSTEM"
                                  ? "System"
                                  : "Support"}
                          </strong>
                          <p>{message.message}</p>
                          <small>{formatSupportMessageTime(message.createdAt)}</small>
                        </div>
                      ))
                    )}
                  </div>

                  {selectedSupportConversation.status === "AGENT_ACTIVE" ? (
                    <form className="support-reply-form" onSubmit={handleSendSupportReply}>
                      <textarea
                        value={supportReply}
                        onChange={(event) => setSupportReply(event.target.value)}
                        placeholder="Type your reply to the customer..."
                        rows="3"
                        required
                      />
                      <button
                        type="submit"
                        disabled={supportActionLoading || !supportReply.trim()}
                      >
                        {supportActionLoading ? "Sending..." : "Send Reply"}
                      </button>
                    </form>
                  ) : (
                    <p className="support-closed-notice">
                      This conversation is {selectedSupportConversation.status?.toLowerCase() || "not active"}.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSection === "complaints" && (
        <>
      {/* Customer Complaints */}
      <div className="admin-section">

        <h2>Customer Complaints</h2>

        {complaints.length === 0 ? (
          <p>No complaints available.</p>
        ) : (
          <div className="admin-table-scroll">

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

          </div>
        )}

      </div>

        </>
      )}

      </main>
    </div>
  );
}

export default AdminDashboard;
