
import { useState, useEffect, useRef } from "react";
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

    const messagesEndRef = useRef(null);

    // Extract data from either a direct response or API wrapper
    const extractData = (response) => {
        return response?.data ?? response;
    };

    // Create conversation and load messages
    const initializeChat = async () => {

        if (conversationId) {
            return;
        }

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

            setMessages(Array.isArray(messageData) ? messageData : []);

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

    // Initialize chat when opened
    useEffect(() => {

        if (isOpen && !conversationId) {
            initializeChat();
        }

    }, [isOpen, conversationId]);

    // Scroll to latest message
    useEffect(() => {

        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth"
        });

    }, [messages]);

    // Send customer message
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

            await sendSupportMessage(conversationId, trimmedMessage);

            // Fetch customer and AI messages after backend processing
            const response = await getSupportMessages(conversationId);

            const messageData = extractData(response);

            setMessages(
                Array.isArray(messageData) ? messageData : []
            );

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

    return (
        <div className="support-chat-container">

            {/* Floating Support Button */}
          <button
    className="support-floating-button"
    onClick={() => setIsOpen(!isOpen)}
    aria-label="Customer Support"
>
    {isOpen ? (
        "✕"
    ) : (
        <svg viewBox="0 0 64 64" className="support-logo">
            <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="M9 40h43c-1 9-9 14-21 14S11 49 9 40Z"/>
                <path d="M15 36c0-10 7-18 16-18s16 8 16 18"/>
                <path d="M28 13a3 3 0 1 1 6 0"/>
                <path d="M50 12v8m-4-4h8"/>
                <path d="M8 22v6m-3-3h6"/>
            </g>
        </svg>
    )}
</button>

            {/* Chat Window */}
            {isOpen && (

                <div className="support-chat-window">

                    {/* Header */}
                    <div className="support-chat-header">

                        <div>
                            <h3>Crave & Co. Support</h3>
                            <span>We're here to help you!</span>
                        </div>

                        <button
                            onClick={() => setIsOpen(false)}
                            aria-label="Close chat"
                        >
                            ✕
                        </button>

                    </div>

                    {/* Messages */}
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

                        {messages.map((msg) => (

                            <div
                                key={msg.id || msg._id}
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
                                            : "Support Agent"}
                                </span>

                                <p>{msg.message}</p>

                            </div>

                        ))}

                        {sending && (
                            <div className="support-typing">
                                AI is preparing a response...
                            </div>
                        )}

                        <div ref={messagesEndRef} />

                    </div>

                    {/* Error */}
                    {error && (
                        <div className="support-error">
                            {error}
                        </div>
                    )}

                    {/* Message Input */}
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
