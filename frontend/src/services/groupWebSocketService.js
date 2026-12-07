
import { Client } from "@stomp/stompjs";

const createGroupWebSocket = (
    groupCode,
    onCartUpdate,
    onVotesUpdate
) => {
    const token = localStorage.getItem("token");

    if (!token) {
        throw new Error("Authentication token not found");
    }

    const normalizedGroupCode = groupCode.toUpperCase();

    const client = new Client({
        brokerURL: "ws://localhost:8080/ws",

        connectHeaders: {
            Authorization: `Bearer ${token}`,
        },

        reconnectDelay: 5000,

        onConnect: () => {
            console.log("Connected to CraveTogether WebSocket");

            // Subscribe to shared cart updates
            client.subscribe(
                `/topic/groups/${normalizedGroupCode}/cart`,
                (message) => {
                    const updatedCart = JSON.parse(message.body);

                    if (onCartUpdate) {
                        onCartUpdate(updatedCart);
                    }
                }
            );

            // Subscribe to food voting updates
            client.subscribe(
                `/topic/groups/${normalizedGroupCode}/votes`,
                (message) => {
                    const updatedVotes = JSON.parse(message.body);

                    if (onVotesUpdate) {
                        onVotesUpdate(updatedVotes);
                    }
                }
            );

            console.log("Subscribed to cart and voting updates");
        },

        onStompError: (frame) => {
            console.error(
                "WebSocket error:",
                frame.headers["message"]
            );
        },

        onWebSocketError: (error) => {
            console.error("WebSocket connection error:", error);
        },
    });

    client.activate();

    return client;
};

export default createGroupWebSocket;
