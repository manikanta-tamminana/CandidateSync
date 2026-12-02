require("dotenv").config();

const http = require("http");

const connectDB = require("./config/db");
const createApp = require("./app");
const { initializeSocket } = require("./config/socket");

const app = createApp();

const PORT = process.env.PORT || 5001;

const startServer = async () => {
  try {
    await connectDB();

    // Create one HTTP server
    const httpServer = http.createServer(app);

    // Attach Socket.IO
    initializeSocket(httpServer);

    // Start listening
    httpServer.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log("Socket.IO initialized successfully");
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
