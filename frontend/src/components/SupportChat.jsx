import { useState, useEffect, useRef } from "react";
import { Client } from "@stomp/stompjs";

import {
    createSupportConversation,
    getSupportMessages,
    sendSupportMessage
} from "../services/supportService";

import "./SupportChat.css";

function SupportChat() {

    const [isOpen, setIsOpen] = useState(false);
    const [conversationId, setConversationId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [connectionStatus, setConnectionStatus] = useState("DISCONNECTED");

    const messagesEndRef = useRef(null);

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
    // CREATE CONVERSATION
    // ==========================================

    const initializeChat = async () => {

        if (conversationId) return;

        try {
            setLoading(true);
            setError("");

            const response = await createSupportConversation();
            const conversation = extractData(response);

            const id = conversation?.id || conversation?._id;

            if (!id) {
                throw new Error("Conversation ID was not received.");
            }

            setConversationId(id);

            const messagesResponse = await getSupportMessages(id);
            const messageData = extractData(messagesResponse);

            setMessages(
                Array.isArray(messageData) ? messageData : []
            );

        } catch (err) {
            console.error("Support chat error:", err);

            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to start support chat."
            );
        } finally {
            setLoading(false);
        }
    };

    // ==========================================
    // INITIALIZE WHEN CHAT OPENS
    // ==========================================

    useEffect(() => {
        if (isOpen && !conversationId) {
            initializeChat();
        }
    }, [isOpen, conversationId]);

    // ==========================================
    // REAL-TIME WEBSOCKET CONNECTION
    // ==========================================

    useEffect(() => {

        if (!conversationId) {
            setConnectionStatus("DISCONNECTED");
            return undefined;
        }

        const token = localStorage.getItem("token");

        if (!token) {
            setConnectionStatus("DISCONNECTED");
            setError("Please log in again to use customer support.");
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

                console.log("Floating Support WebSocket connected");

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

                            setMessages((previous) =>
                                mergeMessages(previous, [incomingMessage])
                            );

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

    }, [conversationId]);

    // ==========================================
    // SCROLL TO LATEST MESSAGE
    // ==========================================

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth"
        });
    }, [messages]);

    // ==========================================
    // SEND CUSTOMER MESSAGE
    // ==========================================

    const handleSendMessage = async (e) => {

        e.preventDefault();

        const trimmedMessage = message.trim();

        if (!trimmedMessage || !conversationId || sending) {
            return;
        }

        try {
            setSending(true);
            setError("");
            setMessage("");

            await sendSupportMessage(
                conversationId,
                trimmedMessage
            );

            // Fetch persisted messages as an immediate fallback.
            // AI responses arriving later are received through WebSocket.

            const response = await getSupportMessages(conversationId);
            const messageData = extractData(response);

            if (Array.isArray(messageData)) {
                setMessages((previous) =>
                    mergeMessages(previous, messageData)
                );
            }

        } catch (err) {
            console.error("Sending support message failed:", err);

            setMessage(trimmedMessage);

            setError(
                err.response?.data?.message ||
                "Unable to send message. Please try again."
            );

        } finally {
            setSending(false);
        }
    };

    // ==========================================
    // UI
    // ==========================================

    return (
        <div className="support-chat-container">

            {/* FLOATING BUTTON */}

            <button
                className="support-floating-button"
                onClick={() => setIsOpen(!isOpen)}
                aria-label="Customer Support"
            >
                {isOpen ? (
                    "✕"
                ) : (
                    <svg
                        viewBox="0 0 64 64"
                        className="support-logo"
                    >
                        <g
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M9 40h43c-1 9-9 14-21 14S11 49 9 40Z" />
                            <path d="M15 36c0-10 7-18 16-18s16 8 16 18" />
                            <path d="M28 13a3 3 0 1 1 6 0" />
                            <path d="M50 12v8m-4-4h8" />
                            <path d="M8 22v6m-3-3h6" />
                        </g>
                    </svg>
                )}
            </button>

            {/* CHAT WINDOW */}

            {isOpen && (

                <div className="support-chat-window">

                    {/* HEADER */}

                    <div className="support-chat-header">

                        <div>
                            <h3>Crave & Co. Support</h3>

                            <span>We're here to help you!</span>

                            {conversationId && (
                                <small
                                    style={{
                                        display: "block",
                                        marginTop: "5px"
                                    }}
                                >
                                    {connectionStatus === "CONNECTED"
                                        ? "● Live"
                                        : connectionStatus === "RECONNECTING"
                                            ? "● Reconnecting..."
                                            : connectionStatus === "CONNECTING"
                                                ? "● Connecting..."
                                                : "● Offline"}
                                </small>
                            )}
                        </div>

                        <button
                            onClick={() => setIsOpen(false)}
                            aria-label="Close chat"
                        >
                            ✕
                        </button>

                    </div>

                    {/* MESSAGES */}

                    <div className="support-chat-messages">

                        {loading && (
                            <p className="support-loading">
                                Starting your conversation...
                            </p>
                        )}

                        {!loading && messages.length === 0 && !error && (
                            <div className="support-welcome">
                                <h4>Hello! 👋</h4>

                                <p>
                                    Welcome to Crave & Co. How can we
                                    help you today?
                                </p>
                            </div>
                        )}

                        {messages.map((msg, index) => (

                            <div
                                key={
                                    msg.id ||
                                    msg._id ||
                                    `${msg.createdAt}-${index}`
                                }
                                className={`support-message ${
                                    msg.senderType === "CUSTOMER"
                                        ? "customer-message"
                                        : "other-message"
                                }`}
                            >

                                <span className="support-sender">
                                    {msg.senderType === "CUSTOMER"
                                        ? "You"
                                        : msg.senderType === "AI"
                                            ? "AI Assistant"
                                            : msg.senderType === "AGENT"
                                                ? "Support Agent"
                                                : "Support"}
                                </span>

                                <p>{msg.message}</p>

                            </div>

                        ))}

                        {sending && (
                            <div className="support-typing">
                                Sending your message...
                            </div>
                        )}

                        <div ref={messagesEndRef} />

                    </div>

                    {/* ERROR */}

                    {error && (
                        <div className="support-error">
                            {error}
                        </div>
                    )}

                    {/* INPUT */}

                    <form
                        className="support-chat-input"
                        onSubmit={handleSendMessage}
                    >

                        <input
                            type="text"
                            placeholder="Type your message..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            disabled={loading || sending || !conversationId}
                            maxLength={2000}
                        />

                        <button
                            type="submit"
                            disabled={
                                loading ||
                                sending ||
                                !conversationId ||
                                !message.trim()
                            }
                        >
                            {sending ? "..." : "Send"}
                        </button>

                    </form>

                </div>

            )}

        </div>
    );
}

export default SupportChat;