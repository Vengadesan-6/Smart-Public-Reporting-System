import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import test from "node:test";
import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import adminRoutes from "../routes/adminRoutes.js";
import complaintRoutes from "../routes/complaintRoutes.js";
import { errorHandler, notFoundHandler } from "../middleware/errorMiddleware.js";
import {
  JWT_AUDIENCE,
  JWT_ISSUER,
  requireAdmin,
} from "../middleware/authMiddleware.js";

process.env.ADMIN_USERNAME = "test-admin";
process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash("test-only-password-42", 4);
process.env.JWT_SECRET = crypto.randomBytes(48).toString("base64url");

async function withApiServer(run) {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);
  app.use("/api/complaints", complaintRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("valid admin credentials issue a signed token; incorrect credentials are rejected", async () => {
  await withApiServer(async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "test-admin", password: "wrong-password" }),
    });
    assert.equal(invalid.status, 401);
    assert.deepEqual(await invalid.json(), { error: "Invalid username or password." });

    const valid = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "test-admin", password: "test-only-password-42" }),
    });
    assert.equal(valid.status, 200);
    const session = await valid.json();
    assert.equal(session.admin.role, "Admin");
    assert.equal(session.expiresIn, 1800);
    assert.equal(typeof session.token, "string");
    assert.equal(jwt.verify(session.token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }).sub, "test-admin");

    const me = await fetch(`${baseUrl}/api/admin/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), { admin: { username: "test-admin", role: "Admin" } });
  });
});

test("complaint list, status, and delete APIs reject unauthenticated callers while submission stays public", async () => {
  await withApiServer(async (baseUrl) => {
    const list = await fetch(`${baseUrl}/api/complaints`);
    assert.equal(list.status, 401);

    const status = await fetch(`${baseUrl}/api/complaints/SPR-12345678901234567890123456789012/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Resolved" }),
    });
    assert.equal(status.status, 401);

    const remove = await fetch(`${baseUrl}/api/complaints/SPR-12345678901234567890123456789012`, {
      method: "DELETE",
    });
    assert.equal(remove.status, 401);

    const publicSubmission = await fetch(`${baseUrl}/api/complaints`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(publicSubmission.status, 400);
    assert.match((await publicSubmission.json()).error, /fullName is required/);
  });
});

test("admin middleware rejects absent, expired, wrong-role, and short-secret tokens", async () => {
  async function invoke(token) {
    return new Promise((resolve) => {
      const request = { get: () => token ? `Bearer ${token}` : undefined };
      requireAdmin(request, {}, (error) => resolve(error || request.admin));
    });
  }

  assert.equal((await invoke("")).statusCode, 401);

  const expired = jwt.sign(
    { role: "Admin" },
    process.env.JWT_SECRET,
    { subject: "test-admin", issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: -1 },
  );
  assert.match((await invoke(expired)).message, /session has expired/);

  const wrongRole = jwt.sign(
    { role: "User" },
    process.env.JWT_SECRET,
    { subject: "test-admin", issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: "1m" },
  );
  assert.equal((await invoke(wrongRole)).statusCode, 401);

  const secret = process.env.JWT_SECRET;
  const signedWithCurrentSecret = jwt.sign(
    { role: "Admin" },
    secret,
    { subject: "test-admin", issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: "1m" },
  );
  process.env.JWT_SECRET = "too-short";
  try {
    assert.equal((await invoke(signedWithCurrentSecret)).statusCode, 503);
  } finally {
    process.env.JWT_SECRET = secret;
  }
});
