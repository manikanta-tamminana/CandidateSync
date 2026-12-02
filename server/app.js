const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./routes/authRoutes");
const candidateRoutes = require("./routes/candidateRoutes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:5173",
  "http://localhost:5177",
  "http://localhost:5178",
  "http://localhost:5179",
  "http://localhost:5180",
  "http://localhost:5182",
].filter(Boolean);

const createApp = () => {
  const app = express();

  // Needed so rate limiting sees the real client IP behind Render's proxy.
  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) =>
        !origin || allowedOrigins.includes(origin)
          ? callback(null, true)
          : callback(new Error("Not allowed by CORS")),
    }),
  );
  app.use(express.json({ limit: "10kb" }));

  // Brute-force / abuse protection for credential endpoints.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT) || 50,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Too many attempts. Please try again later." },
  });

  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth/register", authLimiter);

  app.use("/api/candidates", candidateRoutes);
  app.use("/api/auth", authRoutes);

  app.get("/api/health", (req, res) => {
    res.status(200).json({ success: true, message: "CandidateSync API is running" });
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
