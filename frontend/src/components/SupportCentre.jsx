import { useEffect, useState, useCallback } from "react";
import { Client } from "@stomp/stompjs";

import {
    createSupportConversation,
    getMySupportConversations,
    getSupportMessages,
    sendSupportMessage
} from "../services/supportService";

import "./SupportCentre.css";

function SupportCentre() {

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

    const startNewChat = async () => {

        try {

            setError("");
            setMessagesLoading(true);
            setIsAiTyping(false);

            const response = await createSupportConversation();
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

            {/* ERROR */}

            {error && (

                <p
                    className="support-centre-error"
                    role="alert"
                >
                    {error}
                </p>

            )}

            <div className="support-centre-layout">

                {/* ==================================
                    CONVERSATION HISTORY
                ================================== */}

                <div className="support-history-panel">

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

                <div className="support-history-chat">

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

                            <div className="support-history-messages">

                                {messagesLoading ? (

                                    <p>Loading messages...</p>

                                ) : messages.length === 0 ? (

                                    <div className="support-chat-placeholder">

                                        <h3>Hello! 👋</h3>

                                        <p>
                                            How can we help you today?
                                        </p>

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
