import { useCallback, useEffect, useState } from "react";
import { Client } from "@stomp/stompjs";
import api from "../services/api";
import "./SupportAgentDashboard.css";

function SupportAgentDashboard() {
  const [waitingConversations, setWaitingConversations] = useState([]);
  const [assignedConversations, setAssignedConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [connectionStatus, setConnectionStatus] = useState("CONNECTING");
  const [supportAvailable, setSupportAvailable] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityUpdating, setAvailabilityUpdating] = useState(false);
  const [conversationDetails, setConversationDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [customerNames, setCustomerNames] = useState({});
  const [conversationSearch, setConversationSearch] = useState("");
  const [conversationStatusFilter, setConversationStatusFilter] = useState("ALL");

  // ==========================================
  // NORMALIZE CONVERSATION
  // ==========================================

  const normalizeConversation = (conversation) => ({
    ...conversation,
    id: conversation.id || conversation._id
  });

  // ==========================================
  // PREVENT DUPLICATE MESSAGES
  // ==========================================

  const mergeMessages = (previous, incoming) => {
    const combined = [...previous];

    incoming.forEach((message) => {
      const id = message.id || message._id;

      if (id) {
        const exists = combined.some(
          (item) => (item.id || item._id) === id
        );

        if (!exists) {
          combined.push(message);
        }
      } else {
        combined.push(message);
      }
    });

    return combined.sort(
      (a, b) =>
        new Date(a.createdAt || 0) -
        new Date(b.createdAt || 0)
    );
  };

  // ==========================================
  // DATE FORMAT
  // ==========================================

  const formatDate = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "";
    }

    return parsedDate.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  // ==========================================
  // FETCH CONVERSATIONS
  // ==========================================

  const fetchConversations = useCallback(async () => {
    try {
      setError("");

      const [queueResponse, assignedResponse] = await Promise.all([
        api.get("/support/agent/queue"),
        api.get("/support/agent/conversations/my")
      ]);

      const waiting = (queueResponse.data || []).map(
        normalizeConversation
      );

      const assigned = (assignedResponse.data || []).map(
        normalizeConversation
      );

      setWaitingConversations(waiting);
      setAssignedConversations(assigned);

      // Keep selected conversation status updated.
      setSelectedConversation((previous) => {
        if (!previous) return previous;

        const updated = assigned.find(
          (item) => item.id === previous.id
        );

        return updated ? { ...previous, ...updated } : previous;
      });

    } catch (err) {
      console.error("Error fetching conversations:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load support conversations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // ==========================================
  // ==========================================
  // LOAD CUSTOMER NAMES FOR ASSIGNED CONVERSATIONS
  // ==========================================

  useEffect(() => {
    let active = true;

    const loadAssignedCustomerNames = async () => {
      if (assignedConversations.length === 0) {
        setCustomerNames({});
        return;
      }

      const results = await Promise.all(
        assignedConversations.map(async (conversation) => {
          try {
            const response = await api.get(
              `/support/agent/conversations/${conversation.id}/details`
            );
            const details = response.data?.data ?? response.data;

            return [
              conversation.id,
              details?.username || conversation.customerId || "Customer"
            ];
          } catch (err) {
            console.error(
              `Unable to load customer name for conversation ${conversation.id}:`,
              err
            );
            return [
              conversation.id,
              conversation.customerId || "Customer"
            ];
          }
        })
      );

      if (active) {
        setCustomerNames(Object.fromEntries(results));
      }
    };

    loadAssignedCustomerNames();

    return () => {
      active = false;
    };
  }, [assignedConversations]);

  // LOAD SAVED SUPPORT AGENT AVAILABILITY
  // ==========================================

  useEffect(() => {
    let active = true;

    const fetchSupportAvailability = async () => {
      try {
        const response = await api.get(
          "/users/support-agents/availability"
        );

        if (active) {
          setSupportAvailable(response.data === true);
        }
      } catch (err) {
        console.error("Error fetching support availability:", err);

        if (active) {
          setError(
            err.response?.data?.message ||
            "Unable to load your Online/Offline status."
          );
        }
      } finally {
        if (active) {
          setAvailabilityLoading(false);
        }
      }
    };

    fetchSupportAvailability();

    return () => {
      active = false;
    };
  }, []);

  // ==========================================
  // UPDATE SUPPORT AGENT AVAILABILITY
  // ==========================================

  const handleAvailabilityToggle = async () => {
    if (availabilityUpdating || availabilityLoading) return;

    const nextAvailability = !supportAvailable;

    try {
      setAvailabilityUpdating(true);
      setError("");

      const response = await api.put(
        "/users/support-agents/availability",
        null,
        { params: { available: nextAvailability } }
      );

      const savedAvailability = typeof response.data === "boolean"
        ? response.data
        : nextAvailability;

      setSupportAvailable(savedAvailability);

      // Going Online may cause one waiting conversation to be assigned.
      if (savedAvailability) {
        await fetchConversations();
      }
    } catch (err) {
      console.error("Error updating support availability:", err);

      setError(
        err.response?.data?.message ||
        "Unable to update your availability. Please try again."
      );
    } finally {
      setAvailabilityUpdating(false);
    }
  };

  // ==========================================
  // AUTOMATIC QUEUE REFRESH FALLBACK
  // ==========================================

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchConversations();
    }, 10000);

    return () => window.clearInterval(intervalId);
  }, [fetchConversations]);

  // ==========================================
  // FETCH CUSTOMER AND ORDER DETAILS
  // ==========================================

  const fetchConversationDetails = async (conversationId) => {
    try {
      setDetailsLoading(true);
      setConversationDetails(null);

      const response = await api.get(
        `/support/agent/conversations/${conversationId}/details`
      );

      const data = response.data?.data ?? response.data;
      setConversationDetails(data);
    } catch (err) {
      console.error("Error fetching conversation details:", err);
      setConversationDetails(null);
      setError(
        err.response?.data?.message ||
        "Unable to load customer and order details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  // ==========================================
  // FETCH CONVERSATION MESSAGES
  // ==========================================

  const fetchMessages = async (conversation) => {
    const normalizedConversation = normalizeConversation(conversation);

    try {
      setSelectedConversation(normalizedConversation);
      setMessages([]);
      setConversationDetails(null);
      setMessagesLoading(true);
      setError("");
      fetchConversationDetails(normalizedConversation.id);

      const response = await api.get(
        `/support/conversations/${normalizedConversation.id}/messages`
      );

      const data = response.data?.data ?? response.data;

      setMessages(Array.isArray(data) ? data : []);

    } catch (err) {
      console.error("Error fetching messages:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load conversation messages."
      );
    } finally {
      setMessagesLoading(false);
    }
  };

  // ==========================================
  // REAL-TIME WEBSOCKET CONNECTION
  // ==========================================

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      setConnectionStatus("DISCONNECTED");
      setError("Please log in again to use support.");
      return undefined;
    }

    const apiUrl =
      import.meta.env.VITE_API_URL ||
      "http://localhost:8080";

    const brokerURL = apiUrl
      .replace(/^http:/, "ws:")
      .replace(/^https:/, "wss:")
      .replace(/\/+$/, "") + "/ws";

    let active = true;

    const client = new Client({
      brokerURL,

      connectHeaders: {
        Authorization: `Bearer ${token}`
      },

      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      onConnect: () => {
        if (!active) return;

        console.log("Support Agent WebSocket connected");
        setConnectionStatus("CONNECTED");

        // Subscribe to this authenticated agent's private queue.
        client.subscribe("/user/queue/support", (frame) => {
          try {
            const incomingMessage = JSON.parse(frame.body);

            const conversationId = incomingMessage.conversationId;

            if (!conversationId) {
              console.warn(
                "Support event has no conversation ID:",
                incomingMessage
              );

              fetchConversations();
              return;
            }

            // Refresh queue and assigned conversations.
            fetchConversations();

            // Add message only when its conversation is selected.
            setSelectedConversation((current) => {
              if (current?.id === conversationId) {
                setMessages((previous) =>
                  mergeMessages(previous, [incomingMessage])
                );
              }

              return current;
            });

          } catch (err) {
            console.error(
              "Unable to process support WebSocket event:",
              err
            );
          }
        });
      },

      onDisconnect: () => {
        if (active) {
          setConnectionStatus("DISCONNECTED");
        }
      },

      onWebSocketClose: () => {
        if (active) {
          setConnectionStatus("RECONNECTING");
        }
      },

      onWebSocketError: (err) => {
        console.error("Support WebSocket error:", err);
      },

      onStompError: (frame) => {
        console.error(
          "Support STOMP error:",
          frame.headers?.message
        );
      }
    });

    setConnectionStatus("CONNECTING");
    client.activate();

    return () => {
      active = false;
      client.deactivate();
    };
  }, [fetchConversations]);

  // ==========================================
  // ACCEPT CONVERSATION
  // ==========================================

  const handleAcceptConversation = async (conversationId) => {
    try {
      setUpdating(true);
      setError("");

      const response = await api.put(
        `/support/agent/conversations/${conversationId}/accept`
      );

      await fetchConversations();

      const conversation = normalizeConversation(response.data?.data ?? response.data);

      await fetchMessages(conversation);

    } catch (err) {
      console.error("Error accepting conversation:", err);

      setError(
        err.response?.data?.message ||
        "Unable to accept this conversation."
      );
    } finally {
      setUpdating(false);
    }
  };

  // ==========================================
  // SEND AGENT MESSAGE
  // ==========================================

  const handleSendMessage = async (event) => {
    event.preventDefault();

    const trimmedMessage = newMessage.trim();

    if (!trimmedMessage || !selectedConversation || sending) {
      return;
    }

    try {
      setSending(true);
      setError("");

      const response = await api.post(
        `/support/agent/conversations/${selectedConversation.id}/messages`,
        {
          message: trimmedMessage
        }
      );

      const sentMessage = response.data?.data ?? response.data;

      setMessages((previousMessages) =>
        mergeMessages(previousMessages, [sentMessage])
      );

      setNewMessage("");

      await fetchConversations();

    } catch (err) {
      console.error("Error sending message:", err);

      setError(
        err.response?.data?.message ||
        "Unable to send your message."
      );
    } finally {
      setSending(false);
    }
  };

  // ==========================================
  // RESOLVE CONVERSATION
  // ==========================================

  const handleResolveConversation = async () => {
    if (!selectedConversation) return;

    const confirmed = window.confirm(
      "Are you sure you want to resolve this conversation?"
    );

    if (!confirmed) return;

    try {
      setUpdating(true);
      setError("");

      await api.put(
        `/support/agent/conversations/${selectedConversation.id}/resolve`
      );

      setSelectedConversation(null);
      setMessages([]);
      setConversationDetails(null);

      await fetchConversations();

    } catch (err) {
      console.error("Error resolving conversation:", err);

      setError(
        err.response?.data?.message ||
        "Unable to resolve conversation."
      );
    } finally {
      setUpdating(false);
    }
  };

  const normalizedSearch = conversationSearch.trim().toLowerCase();

  const filteredAssignedConversations = assignedConversations.filter((conversation) => {
    const customerName =
      customerNames[conversation.id] ||
      conversation.customerId ||
      "";

    const matchesSearch =
      customerName.toLowerCase().includes(normalizedSearch) ||
      String(conversation.customerId || "").toLowerCase().includes(normalizedSearch) ||
      String(conversation.id || "").toLowerCase().includes(normalizedSearch) ||
      String(conversation.orderId || "").toLowerCase().includes(normalizedSearch) ||
      String(conversation.status || "").toLowerCase().includes(normalizedSearch);

    const matchesStatus =
      conversationStatusFilter === "ALL" ||
      (conversationStatusFilter === "ACTIVE" &&
        conversation.status === "AGENT_ACTIVE") ||
      (conversationStatusFilter === "RESOLVED" &&
        conversation.status === "RESOLVED");

    return matchesSearch && matchesStatus;
  });

  const isSelectedActive =
    selectedConversation?.status === "AGENT_ACTIVE";

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (loading) {
    return (
      <div className="support-agent-loading">
        Loading support dashboard...
      </div>
    );
  }

  // ==========================================
  // DASHBOARD UI
  // ==========================================

  return (
    <div className="support-agent-dashboard">

      <header className="support-agent-header">
        <div>
          <h1>Support Agent Dashboard</h1>
          <p>Manage customer conversations at Crave & Co.</p>

          <span
            className={`support-connection-status ${
              connectionStatus.toLowerCase()
            }`}
          >
            <span></span>
            {connectionStatus === "CONNECTED"
              ? "Live connection"
              : connectionStatus === "RECONNECTING"
                ? "Reconnecting..."
                : connectionStatus === "CONNECTING"
                  ? "Connecting..."
                  : "Offline"}
          </span>
        </div>

        <div className="support-agent-header-actions">
          <div className={`support-availability-control ${supportAvailable ? "is-online" : "is-offline"}`}>
            <div className="support-availability-copy">
              <span className="support-availability-label">Agent status</span>
              <strong>{availabilityLoading ? "Loading..." : supportAvailable ? "Online" : "Offline"}</strong>
            </div>

            <button
              type="button"
              className={`support-availability-toggle ${supportAvailable ? "online" : "offline"}`}
              onClick={handleAvailabilityToggle}
              disabled={availabilityLoading || availabilityUpdating}
              aria-pressed={supportAvailable}
              aria-label={supportAvailable ? "Switch to Offline" : "Switch to Online"}
            >
              {availabilityUpdating
                ? "Updating..."
                : supportAvailable
                  ? "Go Offline"
                  : "Go Online"}
            </button>
          </div>

          <button
            type="button"
            className="support-refresh-button"
            onClick={fetchConversations}
          >
            ↻ Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="support-error">
          {error}
        </div>
      )}

      <div className="support-agent-stats">

        <div className="support-stat-card">
          <span>Waiting Conversations</span>
          <h2>{waitingConversations.length}</h2>
        </div>

        <div className="support-stat-card">
          <span>My Assigned Conversations</span>
          <h2>{assignedConversations.length}</h2>
        </div>

      </div>

      <section className="support-agent-search-toolbar" aria-label="Search and filter conversations">
        <div className="support-agent-search-heading">
          <h2>Search &amp; Filter Conversations</h2>
          <p>Find assigned conversations by customer, order, status or conversation ID.</p>
        </div>

        <input
          type="search"
          className="support-conversation-search"
          placeholder="Search customer, order, status or conversation ID..."
          value={conversationSearch}
          onChange={(event) => setConversationSearch(event.target.value)}
          aria-label="Search assigned conversations"
        />

        <div className="support-conversation-filters" role="group" aria-label="Filter conversations by status">
          <button
            type="button"
            className={conversationStatusFilter === "ALL" ? "active" : ""}
            onClick={() => setConversationStatusFilter("ALL")}
            aria-pressed={conversationStatusFilter === "ALL"}
          >
            All
          </button>
          <button
            type="button"
            className={conversationStatusFilter === "ACTIVE" ? "active" : ""}
            onClick={() => setConversationStatusFilter("ACTIVE")}
            aria-pressed={conversationStatusFilter === "ACTIVE"}
          >
            Active
          </button>
          <button
            type="button"
            className={conversationStatusFilter === "RESOLVED" ? "active" : ""}
            onClick={() => setConversationStatusFilter("RESOLVED")}
            aria-pressed={conversationStatusFilter === "RESOLVED"}
          >
            Resolved
          </button>
        </div>
      </section>

      <div className="support-agent-layout">

        <div className="support-conversation-sidebar support-conversation-lists">

          {/* WAITING QUEUE */}

          <section className="support-conversation-section">
            <h2>Waiting Queue</h2>

            {waitingConversations.length === 0 ? (
              <p className="support-empty">
                No conversations waiting.
              </p>
            ) : (
              waitingConversations.map((conversation) => (
                <div
                  className="support-conversation-card"
                  key={conversation.id}
                >
                  <div>
                    <strong>
                      Customer: {conversation.customerId}
                    </strong>

                    <p>
                      Order: {conversation.orderId || "Not specified"}
                    </p>

                    <small>
                      {formatDate(conversation.createdAt)}
                    </small>
                  </div>

                  <button
                    type="button"
                    disabled={updating}
                    onClick={() =>
                      handleAcceptConversation(conversation.id)
                    }
                  >
                    {updating ? "Please wait..." : "Accept"}
                  </button>
                </div>
              ))
            )}
          </section>

          {/* ASSIGNED CONVERSATIONS */}

          <section className="support-conversation-section">
            <h2>My Conversations</h2>

            {assignedConversations.length === 0 ? (
              <p className="support-empty">
                You have no assigned conversations.
              </p>
            ) : filteredAssignedConversations.length === 0 ? (
              <p className="support-empty">
                No conversations match your search.
              </p>
            ) : (
              filteredAssignedConversations.map((conversation) => (
                <button
                  type="button"
                  className={`support-assigned-card ${
                    selectedConversation?.id === conversation.id
                      ? "selected"
                      : ""
                  }`}
                  key={conversation.id}
                  onClick={() => fetchMessages(conversation)}
                >
                  <strong>
                    Customer: {customerNames[conversation.id] || conversation.customerId}
                  </strong>

                  <span>
                    Order: {conversation.orderId || "Not specified"}
                  </span>

                  <span className="support-status">
                    {conversation.status}
                  </span>
                </button>
              ))
            )}
          </section>

        </div>

        {/* CHAT PANEL */}

        <main className="support-chat-panel">

          {!selectedConversation ? (
            <div className="support-no-selection">
              <div>💬</div>
              <h2>Select a Conversation</h2>

              <p>
                Accept a waiting conversation or select one of your
                assigned conversations to start helping the customer.
              </p>
            </div>
          ) : (
            <>

              <div className="support-chat-header">
                <div>
                  <h2>
                    Customer: {
                      conversationDetails?.conversationId === selectedConversation.id
                        ? conversationDetails.username || selectedConversation.customerId
                        : customerNames[selectedConversation.id] || selectedConversation.customerId
                    }
                  </h2>

                  <p>
                    Conversation ID: {selectedConversation.id}
                  </p>

                  <span className="support-status">
                    {selectedConversation.status}
                  </span>
                </div>

                {isSelectedActive && (
                  <button
                    type="button"
                    className="support-resolve-button"
                    disabled={updating}
                    onClick={handleResolveConversation}
                  >
                    {updating ? "Please wait..." : "Resolve"}
                  </button>
                )}
              </div>

              {/* CUSTOMER AND ORDER DETAILS */}
              <section className="support-details-panel">
                <div className="support-details-heading">
                  <h3>Customer & Order Details</h3>
                  <span>Private conversation information</span>
                </div>

                {detailsLoading ? (
                  <p className="support-empty">Loading customer and order details...</p>
                ) : conversationDetails ? (
                  <div className="support-details-grid">
                    <div className="support-details-card">
                      <h4>Customer Information</h4>
                      <p><strong>Username:</strong> {conversationDetails.username || "Not available"}</p>
                      <p><strong>Email:</strong> {conversationDetails.email || "Not available"}</p>
                      <p><strong>Name:</strong> {conversationDetails.customerName || "Not available"}</p>
                      <p><strong>Mobile:</strong> {conversationDetails.mobileNumber || "Not available"}</p>
                    </div>

                    <div className="support-details-card">
                      <h4>Order Information</h4>
                      {conversationDetails.orderId ? (
                        <>
                          <p><strong>Order ID:</strong> {conversationDetails.orderId}</p>
                          <p><strong>Status:</strong> {conversationDetails.orderStatus || "Not available"}</p>
                          <p><strong>Payment:</strong> {conversationDetails.paymentMethod || "Not available"} ({conversationDetails.paymentStatus || "Not available"})</p>
                          <p><strong>Total:</strong> ₹{Number(conversationDetails.totalAmount || 0).toFixed(2)}</p>
                          <p><strong>Order date:</strong> {formatDate(conversationDetails.orderDate) || "Not available"}</p>
                          <p><strong>Address:</strong> {conversationDetails.address || "Not available"}</p>

                          <div className="support-order-items">
                            <strong>Items</strong>
                            {Array.isArray(conversationDetails.items) && conversationDetails.items.length > 0 ? (
                              conversationDetails.items.map((item, index) => (
                                <div className="support-order-item" key={item.foodId || `${item.foodName}-${index}`}>
                                  <span>{item.foodName} × {item.quantity}</span>
                                  <span>₹{(Number(item.price || 0) * Number(item.quantity || 0)).toFixed(2)}</span>
                                </div>
                              ))
                            ) : (
                              <p>No item details available.</p>
                            )}
                          </div>
                        </>
                      ) : (
                        <p>This conversation is not linked to an order.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="support-empty">Customer and order details are unavailable.</p>
                )}
              </section>

              <div className="support-messages">

                {messagesLoading ? (
                  <p className="support-empty">
                    Loading messages...
                  </p>
                ) : messages.length === 0 ? (
                  <p className="support-empty">
                    No messages in this conversation.
                  </p>
                ) : (
                  messages.map((message, index) => (
                    <div
                      key={
                        message.id ||
                        message._id ||
                        `${message.createdAt}-${index}`
                      }
                      className={`support-message ${
                        message.senderType === "AGENT"
                          ? "agent-message"
                          : message.senderType === "AI"
                            ? "ai-message"
                            : message.senderType === "SYSTEM"
                              ? "system-message"
                              : "customer-message"
                      }`}
                    >
                      <div className="support-message-content">
                        <strong>{message.senderType}</strong>

                        <p>{message.message}</p>

                        <small>
                          {formatDate(message.createdAt)}
                        </small>
                      </div>
                    </div>
                  ))
                )}

              </div>

              {isSelectedActive ? (
                <form
                  className="support-message-form"
                  onSubmit={handleSendMessage}
                >
                  <input
                    type="text"
                    placeholder="Type your reply..."
                    value={newMessage}
                    onChange={(event) =>
                      setNewMessage(event.target.value)
                    }
                    disabled={sending}
                  />

                  <button
                    type="submit"
                    disabled={sending || !newMessage.trim()}
                  >
                    {sending ? "Sending..." : "Send"}
                  </button>
                </form>
              ) : (
                <div className="support-conversation-closed">
                  This conversation is not currently active.
                </div>
              )}

            </>
          )}

        </main>

      </div>
    </div>
  );
}

export default SupportAgentDashboard;