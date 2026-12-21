
import api from "./api";

// Create a new customer support conversation
export const createSupportConversation = async (orderId = null) => {
    const response = await api.post("/support/conversations", {
        orderId
    });

    return response.data;
};

// Get customer's support conversations
export const getMySupportConversations = async () => {
    const response = await api.get("/support/conversations/my");

    return response.data;
};

// Get messages of a conversation
export const getSupportMessages = async (conversationId) => {
    const response = await api.get(
        `/support/conversations/${conversationId}/messages`
    );

    return response.data;
};

// Send a customer message
export const sendSupportMessage = async (conversationId, message) => {
    const response = await api.post(
        `/support/conversations/${conversationId}/messages`,
        { message }
    );

    return response.data;
};
