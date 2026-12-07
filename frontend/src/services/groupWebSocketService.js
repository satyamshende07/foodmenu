
import { Client } from "@stomp/stompjs";

const createGroupWebSocket = (groupCode, onCartUpdate) => {
    const token = localStorage.getItem("token");

    if (!token) {
        throw new Error("Authentication token not found");
    }

    const client = new Client({
        brokerURL: "ws://localhost:8080/ws",

        connectHeaders: {
            Authorization: `Bearer ${token}`,
        },

        reconnectDelay: 5000,

        onConnect: () => {
            console.log("Connected to CraveTogether WebSocket");

            client.subscribe(
                `/topic/groups/${groupCode.toUpperCase()}/cart`,
                (message) => {
                    const updatedCart = JSON.parse(message.body);
                    onCartUpdate(updatedCart);
                }
            );
        },

        onStompError: (frame) => {
            console.error("WebSocket error:", frame.headers["message"]);
        },

        onWebSocketError: (error) => {
            console.error("WebSocket connection error:", error);
        },
    });

    client.activate();

    return client;
};

export default createGroupWebSocket;
