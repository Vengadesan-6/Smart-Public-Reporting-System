import bcrypt from "bcryptjs";
import { ApiError } from "../middleware/errorMiddleware.js";
import { issueAdminToken } from "../middleware/authMiddleware.js";

const loginAttempts = new Map();
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

function configuredCredentials() {
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD_HASH: passwordHash } = process.env;
  if (!username || !passwordHash || !/^\$2[aby]\$\d{2}\$/.test(passwordHash)) {
    throw new ApiError(
      503,
      "Admin login is not configured. Set ADMIN_USERNAME and a bcrypt ADMIN_PASSWORD_HASH.",
    );
  }
  return { username, passwordHash };
}

function checkAttemptLimit(ip) {
  const now = Date.now();
  const current = loginAttempts.get(ip);
  if (!current || current.resetAt <= now) {
    loginAttempts.set(ip, { count: 0, resetAt: now + ATTEMPT_WINDOW_MS });
    return;
  }
  if (current.count >= MAX_ATTEMPTS) {
    throw new ApiError(429, "Too many login attempts. Please try again in 15 minutes.");
  }
}

function recordFailedAttempt(ip) {
  const attempt = loginAttempts.get(ip);
  if (attempt) attempt.count += 1;
}

function clearAttempts(ip) {
  loginAttempts.delete(ip);
}

export async function loginAdmin(request, response) {
  const ip = request.ip || request.socket?.remoteAddress || "unknown";
  checkAttemptLimit(ip);

  const { username: configuredUsername, passwordHash } = configuredCredentials();
  const { username, password } = request.body || {};
  const validInput = typeof username === "string"
    && typeof password === "string"
    && username.length <= 128
    && password.length <= 1024;
  let passwordMatches = false;
  try {
    passwordMatches = await bcrypt.compare(
      validInput ? password : "invalid-admin-password",
      passwordHash,
    );
  } catch {
    throw new ApiError(503, "Admin password hash configuration is invalid.");
  }

  if (!validInput || username !== configuredUsername || !passwordMatches) {
    recordFailedAttempt(ip);
    throw new ApiError(401, "Invalid username or password.");
  }

  clearAttempts(ip);
  const token = issueAdminToken(configuredUsername);
  response.json({
    token,
    expiresIn: 1800,
    admin: { username: configuredUsername, role: "Admin" },
  });
}

export function getCurrentAdmin(request, response) {
  response.json({ admin: request.admin });
}
