
import { useEffect, useRef } from "react";
import { createSocketConnection } from "../utils/socket";
import { notifyAuthExpired } from "../services/api";

const SocketListener = ({ token, onStatusUpdate }) => {
    const socketRef = useRef(null);

    useEffect(() => {
        if (!token) return;

        const socket = createSocketConnection(token);
        socketRef.current = socket;

        socket.on("connect", () => {
            console.log("Connected to Socket.IO:", socket.id);
        });

        socket.on("candidate:status-updated", (data) => {
            console.log("Candidate status updated:", data);
            onStatusUpdate?.(data);
        });

        socket.on("connect_error", (error) => {
            console.error("Socket connection error:", error.message);
            if (error.message === "Invalid or expired token") notifyAuthExpired();
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [token, onStatusUpdate]);

    return null;
};

export default SocketListener;
