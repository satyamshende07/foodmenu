import { useEffect, useState, useCallback, useRef } from "react";
import { Client } from "@stomp/stompjs";

import {
    createSupportConversation,
    getMySupportConversations,
    getSupportMessages,
    sendSupportMessage
} from "../services/supportService";

import "./SupportCentre.css";

function SupportCentre({ orderId = null }) {

    const [conversations, setConversations] = useState([]);
    const [selectedConversation, setSelectedConversation] = useState(null);
    const [messages, setMessages] = useState([]);
    const [message, setMessage] = useState("");

    const [loading, setLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const [connectionStatus, setConnectionStatus] = useState("CONNECTING");
    const [isAiTyping, setIsAiTyping] = useState(false);
    const handledOrderIdRef = useRef(null);

    // ==========================================
    // EXTRACT API DATA
    // ==========================================

    const extractData = (response) => {

        let data = response?.data ?? response;

        if (
            data &&
            !Array.isArray(data) &&
            Object.prototype.hasOwnProperty.call(data, "data")
        ) {
            data = data.data;
        }

        return data;
    };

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

        incoming.forEach((msg) => {

            const id = msg.id || msg._id;

            if (id) {

                const exists = combined.some(
                    (item) => (item.id || item._id) === id
                );

                if (!exists) {
                    combined.push(msg);
                }

            } else {
                combined.push(msg);
            }

        });

        return combined.sort(
            (a, b) =>
                new Date(a.createdAt || 0) -
                new Date(b.createdAt || 0)
        );
    };

    // ==========================================
    // LOAD CONVERSATIONS
    // ==========================================

    const loadConversations = useCallback(async () => {

        try {

            const response = await getMySupportConversations();
            const data = extractData(response);

            const updatedConversations = Array.isArray(data)
                ? data.map(normalizeConversation)
                : [];

            setConversations(updatedConversations);

            setSelectedConversation((previous) => {

                if (!previous) return previous;

                const updated = updatedConversations.find(
                    (item) => item.id === previous.id
                );

                return updated
                    ? { ...previous, ...updated }
                    : previous;
            });

        } catch (err) {

            console.error("Unable to load conversations:", err);

        } finally {
            setLoading(false);
        }

    }, []);

    useEffect(() => {

        loadConversations();

    }, [loadConversations]);

    // ==========================================
    // OPEN EXISTING CONVERSATION
    // ==========================================

    const openConversation = async (conversation) => {

        const normalizedConversation = normalizeConversation(conversation);

        setSelectedConversation(normalizedConversation);

        setMessages([]);
        setMessagesLoading(true);
        setIsAiTyping(false);
        setError("");

        try {

            const response = await getSupportMessages(
                normalizedConversation.id
            );

            const data = extractData(response);

            setMessages(
                Array.isArray(data) ? data : []
            );

        } catch (err) {

            console.error("Unable to load messages:", err);

            setError("Unable to load conversation messages.");

        } finally {
            setMessagesLoading(false);
        }
    };

    // ==========================================
    // START NEW CHAT
    // ==========================================

    const startNewChat = async (requestedOrderId = null) => {

        try {

            setError("");
            setMessagesLoading(true);
            setIsAiTyping(false);

            const response = await createSupportConversation(requestedOrderId);
            const conversation = extractData(response);

            const id = conversation?.id || conversation?._id;

            if (!id) {
                throw new Error("Conversation ID was not received.");
            }

            const newConversation = {
                ...conversation,
                id,
                status: conversation.status || "AI_ACTIVE",
                supportMode: conversation.supportMode || "AI"
            };

            setConversations((previous) => [
                newConversation,
                ...previous
            ]);

            setSelectedConversation(newConversation);
            setMessages([]);

        } catch (err) {

            console.error("Unable to start conversation:", err);

            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to start a new conversation."
            );

        } finally {
            setMessagesLoading(false);
        }
    };

    // Automatically open a conversation linked to an order when
    // MyProfile launches SupportCentre from the Report an Issue button.
    useEffect(() => {
        if (!orderId || handledOrderIdRef.current === orderId) return;

        handledOrderIdRef.current = orderId;
        startNewChat(orderId);
    }, [orderId]);

    // ==========================================
    // REFRESH SELECTED CONVERSATION STATUS
    // ==========================================

    useEffect(() => {

        if (!selectedConversation?.id) return;

        const interval = setInterval(() => {
            loadConversations();
        }, 5000);

        return () => clearInterval(interval);

    }, [selectedConversation?.id, loadConversations]);

    // ==========================================
    // REAL-TIME WEBSOCKET CONNECTION
    // ==========================================

    useEffect(() => {

        if (!selectedConversation?.id) {
            setConnectionStatus("DISCONNECTED");
            return;
        }

        const conversationId = selectedConversation.id;

        const token = localStorage.getItem("token");

        if (!token) {
            setConnectionStatus("DISCONNECTED");
            setError("Please log in again to use customer support.");
            return;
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

                console.log("Support WebSocket connected");

                setConnectionStatus("CONNECTED");

                client.subscribe(
                    "/user/queue/support",
                    (frame) => {

                        try {

                            const incomingMessage = JSON.parse(frame.body);

                            if (
                                incomingMessage.conversationId !== conversationId
                            ) {
                                return;
                            }

                            // Stop AI typing indicator
                            if (
                                incomingMessage.senderType === "AI" ||
                                incomingMessage.senderType === "AGENT" ||
                                incomingMessage.messageType === "SYSTEM"
                            ) {
                                setIsAiTyping(false);
                            }

                            // Add incoming message
                            setMessages((previous) =>
                                mergeMessages(
                                    previous,
                                    [incomingMessage]
                                )
                            );

                            // Refresh conversation status
                            // This detects automatic human escalation.
                            loadConversations();

                        } catch (err) {

                            console.error(
                                "Unable to process support message:",
                                err
                            );

                        }
                    }
                );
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

    }, [selectedConversation?.id, loadConversations]);

    // ==========================================
    // SEND CUSTOMER MESSAGE
    // ==========================================

    const handleSendMessage = async (event) => {

        event.preventDefault();

        const trimmedMessage = message.trim();

        if (
            !trimmedMessage ||
            !selectedConversation ||
            sending
        ) {
            return;
        }

        const shouldShowTyping =
            selectedConversation.status === "AI_ACTIVE" &&
            selectedConversation.supportMode === "AI";

        try {

            setSending(true);
            setError("");
            setMessage("");

            if (shouldShowTyping) {
                setIsAiTyping(true);
            }

            await sendSupportMessage(
                selectedConversation.id,
                trimmedMessage
            );

            // Fetch persisted messages as fallback.
            // WebSocket messages are deduplicated.

            const response = await getSupportMessages(
                selectedConversation.id
            );

            const data = extractData(response);

            if (Array.isArray(data)) {

                setMessages((previous) =>
                    mergeMessages(previous, data)
                );

            }

            await loadConversations();

        } catch (err) {

            console.error("Unable to send message:", err);

            setMessage(trimmedMessage);
            setIsAiTyping(false);

            setError(
                err.response?.data?.message ||
                "Unable to send your message."
            );

        } finally {

            setSending(false);

        }
    };

    // ==========================================
    // SEND A QUICK ORDER-ISSUE SUGGESTION
    // ==========================================

    const handleQuickIssue = async (issue) => {

        if (!selectedConversation?.id || sending || messagesLoading) {
            return;
        }

        const quickMessage = issue === "Something else"
            ? "I have another issue with this order. Can you help me?"
            : `I need help with this order: ${issue}.`;

        const shouldShowTyping =
            selectedConversation.status === "AI_ACTIVE" &&
            selectedConversation.supportMode === "AI";

        try {
            setSending(true);
            setError("");

            if (shouldShowTyping) {
                setIsAiTyping(true);
            }

            await sendSupportMessage(
                selectedConversation.id,
                quickMessage
            );

            const response = await getSupportMessages(
                selectedConversation.id
            );

            const data = extractData(response);

            if (Array.isArray(data)) {
                setMessages((previous) => mergeMessages(previous, data));
            }

            await loadConversations();

        } catch (err) {
            console.error("Unable to send quick issue:", err);
            setIsAiTyping(false);
            setError(
                err.response?.data?.message ||
                "Unable to send your selected issue."
            );
        } finally {
            setSending(false);
        }
    };

    // ==========================================
    // INDIAN DATE AND TIME FORMAT
    // ==========================================

    const formatDate = (date) => {

        if (!date) return "Date unavailable";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date unavailable";
        }

        return parsedDate.toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short"
        });

    };

    // ==========================================
    // SUPPORT STATUS DISPLAY
    // ==========================================

    const getSupportStatusMessage = () => {

        if (!selectedConversation) return null;

        switch (selectedConversation.status) {

            case "AI_ACTIVE":
                return {
                    type: "ai",
                    title: "AI Assistant is active",
                    description: "Our AI assistant is ready to help you."
                };

            case "WAITING_FOR_AGENT":
                return {
                    type: "waiting",
                    title: "Connecting you to a support representative",
                    description:
                        "Your request has been forwarded to our support team. Please wait while an agent becomes available."
                };

            case "AGENT_ACTIVE":
                return {
                    type: "agent",
                    title: "Human support agent connected",
                    description:
                        "A customer support representative has joined your conversation and will assist you."
                };

            case "RESOLVED":
                return {
                    type: "resolved",
                    title: "Conversation resolved",
                    description: "Your support conversation has been resolved."
                };

            case "CLOSED":
                return {
                    type: "closed",
                    title: "Conversation closed",
                    description: "This support conversation is closed."
                };

            default:
                return null;
        }
    };

    const supportStatus = getSupportStatusMessage();

    const quickIssues = [
        "My order hasn't arrived",
        "I received the wrong food",
        "Some items are missing",
        "Food quality or packaging issue",
        "Payment problem",
        "Delivery partner issue",
        "I want to cancel my order",
        "Something else"
    ];

    // Follow-up suggestions appear after the AI responds in an active AI chat.
    const followUpSuggestions = [
        "Track my delivery",
        "My order is delayed",
        "The delivery partner isn't responding",
        "I received the wrong order",
        "I want to talk to a human customer support representative"
    ];

    const lastMessage = messages[messages.length - 1];
    const showFollowUpSuggestions =
        selectedConversation?.status === "AI_ACTIVE" &&
        selectedConversation?.supportMode === "AI" &&
        !isAiTyping &&
        !messagesLoading &&
        String(lastMessage?.senderType || "").toUpperCase() === "AI";

    // ==========================================
    // UI
    // ==========================================

    return (

        <section className="support-centre">

            {/* HEADER */}

            <div className="support-centre-heading">

                <div>

                    <span className="support-eyebrow">
                        WE ARE HERE TO HELP
                    </span>

                    <h2>Customer Support</h2>

                    <p>
                        Your conversations with Crave & Co. support,
                        all in one place.
                    </p>

                </div>

                <button
                    type="button"
                    className="support-new-chat-btn"
                    onClick={startNewChat}
                    disabled={messagesLoading}
                >
                    + Start New Chat
                </button>

            </div>

            <style>{`
                .support-order-context {
                    display: flex;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 7px;
                    margin-top: 9px;
                    font-size: 12px;
                }
                .support-order-context > span:first-child {
                    color: rgba(255, 255, 255, 0.68);
                }
                .support-order-context strong {
                    max-width: min(320px, 55vw);
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    color: #f2d18a;
                    font-weight: 600;
                }
                .support-order-status {
                    padding: 4px 8px;
                    border: 1px solid rgba(201, 154, 69, 0.45);
                    border-radius: 20px;
                    color: #f2d18a;
                    text-transform: capitalize;
                }
                @media (max-width: 760px) {
                    .support-centre-layout {
                        grid-template-columns: minmax(0, 1fr) !important;
                        height: auto !important;
                        max-height: none !important;
                        min-height: 0 !important;
                        overflow: visible !important;
                    }
                    .support-history-panel {
                        max-height: 220px !important;
                        height: 220px !important;
                    }
                    .support-history-chat {
                        height: min(620px, 70vh) !important;
                        min-height: 420px !important;
                    }
                }
            `}</style>

            {/* ERROR */}

            {error && (

                <p
                    className="support-centre-error"
                    role="alert"
                >
                    {error}
                </p>

            )}

            <div
                className="support-centre-layout"
                style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(250px, 320px) minmax(0, 1fr)",
                    gap: "18px",
                    height: "min(680px, calc(100vh - 260px))",
                    minHeight: "480px",
                    maxHeight: "680px",
                    overflow: "hidden",
                    alignItems: "stretch"
                }}
            >

                {/* ==================================
                    CONVERSATION HISTORY
                ================================== */}

                <div
                    className="support-history-panel"
                    style={{
                        height: "100%",
                        minHeight: 0,
                        maxHeight: "100%",
                        overflowY: "auto",
                        overflowX: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px"
                    }}
                >

                    <h3>Previous Conversations</h3>

                    {loading ? (

                        <p>Loading conversations...</p>

                    ) : conversations.length === 0 ? (

                        <div className="support-empty">

                            <span>✦</span>

                            <p>No conversations yet.</p>

                            <small>
                                Start a chat whenever you need assistance.
                            </small>

                        </div>

                    ) : (

                        conversations.map((conversation) => (

                            <button
                                type="button"
                                key={conversation.id}
                                className={`support-history-item ${
                                    selectedConversation?.id === conversation.id
                                        ? "selected"
                                        : ""
                                }`}
                                onClick={() =>
                                    openConversation(conversation)
                                }
                            >

                                <div className="support-history-top">

                                    <strong>
                                        Support Conversation
                                    </strong>

                                    <span
                                        className={`support-status ${
                                            (conversation.status || "AI_ACTIVE")
                                                .toLowerCase()
                                        }`}
                                    >
                                        {(conversation.status || "AI_ACTIVE")
                                            .replaceAll("_", " ")}
                                    </span>

                                </div>

                                <small>
                                    {formatDate(conversation.updatedAt)}
                                </small>

                            </button>

                        ))

                    )}

                </div>

                {/* ==================================
                    CHAT WINDOW
                ================================== */}

                <div
                    className="support-history-chat"
                    style={{
                        height: "100%",
                        minHeight: 0,
                        maxHeight: "100%",
                        display: "flex",
                        flexDirection: "column",
                        overflow: "hidden"
                    }}
                >

                    {!selectedConversation ? (

                        <div className="support-chat-placeholder">

                            <span>✦</span>

                            <h3>Your Support Conversations</h3>

                            <p>
                                Select a previous conversation or start
                                a new chat to get assistance.
                            </p>

                        </div>

                    ) : (

                        <>

                            {/* CHAT HEADER */}

                            <div className="support-history-chat-header">

                                <div>

                                    <h3>Crave & Co. Support</h3>

                                    <small>
                                        {selectedConversation.status?.replaceAll(
                                            "_",
                                            " "
                                        )}
                                    </small>

                                    {selectedConversation.orderId && (
                                        <div className="support-order-context">
                                            <span>Order ID</span>
                                            <strong title={selectedConversation.orderId}>
                                                {selectedConversation.orderId}
                                            </strong>
                                            {selectedConversation.orderStatus && (
                                                <span className={`support-order-status ${
                                                    String(selectedConversation.orderStatus).toLowerCase().replaceAll("_", "-")
                                                }`}>
                                                    {String(selectedConversation.orderStatus).replaceAll("_", " ")}
                                                </span>
                                            )}
                                        </div>
                                    )}

                                </div>

                                <span
                                    className={`support-connection-status ${
                                        connectionStatus.toLowerCase()
                                    }`}
                                    title={`WebSocket: ${connectionStatus}`}
                                >

                                    <span></span>

                                    {connectionStatus === "CONNECTED"
                                        ? "Live"
                                        : connectionStatus === "RECONNECTING"
                                            ? "Reconnecting..."
                                            : connectionStatus === "CONNECTING"
                                                ? "Connecting..."
                                                : "Offline"}

                                </span>

                            </div>

                            {/* ==================================
                                AI / HUMAN SUPPORT STATUS
                            ================================== */}

                            {supportStatus && (

                                <div
                                    className={`support-status-banner ${supportStatus.type}`}
                                    role="status"
                                    aria-live="polite"
                                >

                                    <div className="support-status-banner-icon">

                                        {supportStatus.type === "waiting"
                                            ? "⏳"
                                            : supportStatus.type === "agent"
                                                ? "👨‍💼"
                                                : supportStatus.type === "ai"
                                                    ? "🤖"
                                                    : "✓"}

                                    </div>

                                    <div>

                                        <strong>
                                            {supportStatus.title}
                                        </strong>

                                        <p>
                                            {supportStatus.description}
                                        </p>

                                    </div>

                                </div>

                            )}

                            {/* MESSAGES */}

                            <div
                                className="support-history-messages"
                                style={{
                                    flex: "1 1 auto",
                                    minHeight: 0,
                                    overflowY: "auto",
                                    overflowX: "hidden",
                                    overscrollBehavior: "contain"
                                }}
                            >

                                {messagesLoading ? (

                                    <p>Loading messages...</p>

                                ) : messages.length === 0 ? (

                                    <div className="support-chat-placeholder">

                                        <h3>Hello! 👋</h3>

                                        <p>
                                            {selectedConversation.orderId
                                                ? "I'm here to help with your order. What issue are you experiencing?"
                                                : "How can we help you today?"}
                                        </p>

                                        {selectedConversation.orderId && (
                                            <div style={{
                                                width: "100%",
                                                maxWidth: "620px",
                                                margin: "18px auto 0",
                                                textAlign: "left"
                                            }}>
                                                <strong style={{
                                                    display: "block",
                                                    marginBottom: "12px"
                                                }}>
                                                    Choose an issue to get started
                                                </strong>

                                                <div style={{
                                                    display: "grid",
                                                    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                                                    gap: "10px"
                                                }}>
                                                    {quickIssues.map((issue) => (
                                                        <button
                                                            key={issue}
                                                            type="button"
                                                            onClick={() => handleQuickIssue(issue)}
                                                            disabled={sending || messagesLoading}
                                                            style={{
                                                                padding: "12px 14px",
                                                                border: "1px solid rgba(201, 154, 69, 0.55)",
                                                                borderRadius: "10px",
                                                                background: "rgba(201, 154, 69, 0.09)",
                                                                color: "inherit",
                                                                textAlign: "left",
                                                                cursor: sending ? "wait" : "pointer",
                                                                opacity: sending ? 0.6 : 1
                                                            }}
                                                        >
                                                            {issue} <span aria-hidden="true">›</span>
                                                        </button>
                                                    ))}
                                                </div>

                                                <small style={{
                                                    display: "block",
                                                    marginTop: "12px",
                                                    opacity: 0.75
                                                }}>
                                                    Or describe your issue in the message box below.
                                                </small>
                                            </div>
                                        )}

                                    </div>

                                ) : (

                                    messages.map((msg, index) => (

                                        <div
                                            key={
                                                msg.id ||
                                                msg._id ||
                                                `${msg.createdAt}-${index}`
                                            }
                                            className={`support-history-message ${
                                                String(msg.messageType || "").toUpperCase() === "SYSTEM"
                                                    ? "system"
                                                    : String(msg.senderType || "").toUpperCase() === "CUSTOMER"
                                                        ? "customer"
                                                        : String(msg.senderType || "").toUpperCase() === "AI"
                                                            ? "ai"
                                                            : String(msg.senderType || "").toUpperCase() === "AGENT"
                                                                ? "agent"
                                                                : "support"
                                            }`}
                                        >

                                            <small>
                                                {String(msg.messageType || "").toUpperCase() === "SYSTEM"
                                                    ? "System"
                                                    : String(msg.senderType || "").toUpperCase() === "CUSTOMER"
                                                        ? "You"
                                                        : String(msg.senderType || "").toUpperCase() === "AI"
                                                            ? "AI Assistant"
                                                            : "Support Agent"}
                                            </small>

                                            <p>{msg.message}</p>

                                            <time>
                                                {formatDate(msg.createdAt)}
                                            </time>

                                        </div>

                                    ))

                                )}

                                {/* CONTEXTUAL FOLLOW-UP SUGGESTIONS */}
                                {showFollowUpSuggestions && (
                                    <div
                                        className="support-follow-up-suggestions"
                                        aria-label="Suggested replies"
                                        style={{
                                            width: "100%",
                                            maxWidth: "620px",
                                            margin: "4px auto 18px",
                                            padding: "0 4px"
                                        }}
                                    >
                                        <strong
                                            style={{
                                                display: "block",
                                                marginBottom: "10px",
                                                fontSize: "0.9rem"
                                            }}
                                        >
                                            You can also ask:
                                        </strong>

                                        <div
                                            style={{
                                                display: "flex",
                                                flexWrap: "wrap",
                                                gap: "8px"
                                            }}
                                        >
                                            {followUpSuggestions.map((suggestion) => (
                                                <button
                                                    key={suggestion}
                                                    type="button"
                                                    onClick={() => handleQuickIssue(suggestion)}
                                                    disabled={sending || messagesLoading}
                                                    style={{
                                                        padding: "9px 12px",
                                                        border: "1px solid rgba(201, 154, 69, 0.6)",
                                                        borderRadius: "18px",
                                                        background: "rgba(201, 154, 69, 0.10)",
                                                        color: "inherit",
                                                        cursor: sending ? "wait" : "pointer",
                                                        opacity: sending ? 0.6 : 1,
                                                        fontSize: "0.85rem"
                                                    }}
                                                >
                                                    {suggestion} ›
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* AI TYPING INDICATOR */}

                                {isAiTyping && (

                                    <div className="support-typing-indicator">

                                        <span></span>
                                        <span></span>
                                        <span></span>

                                        <small>
                                            AI Assistant is typing...
                                        </small>

                                    </div>

                                )}

                            </div>

                            {/* MESSAGE INPUT */}

                            {!["RESOLVED", "CLOSED"].includes(
                                selectedConversation.status
                            ) && (

                                <form
                                    className="support-history-input"
                                    onSubmit={handleSendMessage}
                                    style={{
                                        flex: "0 0 auto",
                                        position: "relative",
                                        width: "100%",
                                        boxSizing: "border-box"
                                    }}
                                >

                                    <input
                                        value={message}
                                        onChange={(event) =>
                                            setMessage(event.target.value)
                                        }
                                        placeholder={
                                            selectedConversation.status === "WAITING_FOR_AGENT"
                                                ? "Send a message while waiting..."
                                                : selectedConversation.status === "AGENT_ACTIVE"
                                                    ? "Message your support agent..."
                                                    : "Write your message..."
                                        }
                                        maxLength={2000}
                                        disabled={
                                            sending ||
                                            messagesLoading
                                        }
                                    />

                                    <button
                                        type="submit"
                                        disabled={
                                            sending ||
                                            !message.trim() ||
                                            messagesLoading
                                        }
                                    >

                                        {sending
                                            ? "Sending..."
                                            : "Send"}

                                    </button>

                                </form>

                            )}

                            {/* CLOSED MESSAGE */}

                            {["RESOLVED", "CLOSED"].includes(
                                selectedConversation.status
                            ) && (

                                <p className="support-closed-message">

                                    This conversation is closed.
                                    Start a new chat if you need more help.

                                </p>

                            )}

                        </>

                    )}

                </div>

            </div>

        </section>

    );

}

export default SupportCentre;
