import dotenv from "dotenv";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import mongoose from "mongoose";
import { Server } from "socket.io";
import connectDatabase from "./config/db.js";
import { setSocketServer } from "./config/socket.js";
import { UPLOADS_DIRECTORY } from "./config/uploads.js";
import complaintRoutes from "./routes/complaintRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import {
  createSocketHandlers,
  dashboardStats,
} from "./controllers/complaintController.js";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";

const backendDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(backendDirectory, ".env") });

const app = express();
const clientOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use((request, response, next) => {
  const origin = request.get("origin");
  if (origin && !clientOrigins.includes(origin)) {
    response.status(403).json({ error: "This origin is not allowed." });
    return;
  }
  if (origin) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
    response.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  if (request.method === "OPTIONS") {
    response.status(204).end();
    return;
  }
  next();
});
app.use(express.json({ limit: "1mb" }));
app.use(
  "/uploads",
  express.static(UPLOADS_DIRECTORY, {
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  }),
);

app.get("/", async (_request, response) => {
  try {
    const stats = await dashboardStats();
    response.json({ status: "ok", database: "connected", service: "Smart Public Reporting API", stats });
  } catch (error) {
    console.error("Health check failed:", error?.name || "UnknownError");
    response.status(503).json({ status: "unavailable", database: "unavailable" });
  }
});

app.use("/api/complaints", complaintRoutes);
app.use("/api/admin", adminRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: clientOrigins,
    methods: ["GET", "POST"],
  },
});
setSocketServer(io);
createSocketHandlers(io);

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);

  const forceExit = setTimeout(() => {
    console.error("Graceful shutdown timed out.");
    process.exit(1);
  }, 10000);
  forceExit.unref();

  try {
    await new Promise((resolve, reject) => {
      io.close((error) => (error ? reject(error) : resolve()));
    });
    await new Promise((resolve, reject) => {
      if (!httpServer.listening) {
        resolve();
        return;
      }
      httpServer.close((error) => (error ? reject(error) : resolve()));
    });
    await mongoose.disconnect();
    clearTimeout(forceExit);
    console.log("Server shut down cleanly.");
    process.exitCode = 0;
  } catch (error) {
    console.error("Graceful shutdown failed:", error?.name || "UnknownError");
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await connectDatabase();
  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, () => {
      httpServer.removeListener("error", reject);
      resolve();
    });
  });
  console.log(`API server listening on port ${port}.`);
} catch (error) {
  setSocketServer(null);
  io.close();
  await mongoose.disconnect();
  for (const signal of ["SIGINT", "SIGTERM"]) process.removeAllListeners(signal);
  console.error(error.message);
  process.exitCode = 1;
}
