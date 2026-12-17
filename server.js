
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const aiRoutes = require("./routes/ai.js");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));

// API routes
app.use("/api", aiRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    app: "VoiceNote AI",
    message: "Server is running successfully."
  });
});

// Homepage fallback
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found."
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err);

  res.status(500).json({
    error: "Internal server error."
  });
});

// Start server
app.listen(PORT, () => {
  console.log("-----------------------------------");
  console.log("VoiceNote AI is running!");
  console.log(`Local URL: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log("-----------------------------------");
});


