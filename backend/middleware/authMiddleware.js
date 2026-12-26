import jwt from "jsonwebtoken";
import { ApiError } from "./errorMiddleware.js";

export const JWT_ISSUER = "smart-public-reporting-system";
export const JWT_AUDIENCE = "smart-public-reporting-admin";

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new ApiError(503, "Admin authentication is not configured. Set a JWT_SECRET of at least 32 characters.");
  }
  return secret;
}

export function issueAdminToken(username) {
  return jwt.sign(
    { role: "Admin" },
    jwtSecret(),
    {
      subject: username,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: "30m",
      algorithm: "HS256",
    },
  );
}

export function requireAdmin(request, _response, next) {
  const header = request.get("authorization");
  if (typeof header !== "string" || !header.startsWith("Bearer ")) {
    next(new ApiError(401, "Admin authentication is required."));
    return;
  }

  const token = header.slice(7).trim();
  if (!token) {
    next(new ApiError(401, "Admin authentication is required."));
    return;
  }

  try {
    const claims = jwt.verify(token, jwtSecret(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (
      typeof claims === "string"
      || claims.role !== "Admin"
      || typeof claims.sub !== "string"
      || claims.sub !== process.env.ADMIN_USERNAME
    ) {
      next(new ApiError(401, "The admin token is invalid or expired."));
      return;
    }

    request.admin = { username: claims.sub, role: claims.role };
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      next(error);
      return;
    }
    if (error instanceof jwt.TokenExpiredError) {
      next(new ApiError(401, "Your admin session has expired. Please sign in again."));
      return;
    }
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.NotBeforeError) {
      next(new ApiError(401, "The admin token is invalid or expired."));
      return;
    }
    next(error);
  }
}
