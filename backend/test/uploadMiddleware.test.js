import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import express from "express";
import { UPLOADS_DIRECTORY } from "../config/uploads.js";
import { errorHandler } from "../middleware/errorMiddleware.js";
import uploadComplaintImage, {
  validateUploadedImage,
} from "../middleware/uploadMiddleware.js";

async function withUploadServer(run) {
  const app = express();
  app.use("/uploads", express.static(UPLOADS_DIRECTORY, { dotfiles: "deny", index: false }));
  app.post("/upload", uploadComplaintImage, validateUploadedImage, (request, response) => {
    response.status(201).json({ filename: request.file?.filename || null });
  });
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

function imageForm(filename, type, bytes) {
  const form = new FormData();
  form.append("image", new Blob([Uint8Array.from(bytes)], { type }), filename);
  return form;
}

test("accepts a supported image, assigns a unique filename, and serves it", async () => {
  await withUploadServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/upload`, {
      method: "POST",
      body: imageForm("street.png", "image/png", [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]),
    });
    const result = await response.json();
    try {
      assert.equal(response.status, 201);
      assert.match(result.filename, /^[0-9a-f-]{36}\.png$/i);

      const uploaded = await fetch(`${baseUrl}/uploads/${result.filename}`);
      assert.equal(uploaded.status, 200);
      assert.equal(uploaded.headers.get("content-type"), "image/png");
    } finally {
      if (result.filename) await fs.unlink(path.join(UPLOADS_DIRECTORY, result.filename));
    }
  });
});

test("rejects mismatched image content and files over the size limit", async () => {
  await withUploadServer(async (baseUrl) => {
    const invalidImage = await fetch(`${baseUrl}/upload`, {
      method: "POST",
      body: imageForm("not-an-image.png", "image/png", [1, 2, 3, 4]),
    });
    assert.equal(invalidImage.status, 400);
    assert.match((await invalidImage.json()).error, /does not match/);

    const oversizedImage = await fetch(`${baseUrl}/upload`, {
      method: "POST",
      body: imageForm("large.png", "image/png", new Uint8Array(5 * 1024 * 1024 + 1)),
    });
    assert.equal(oversizedImage.status, 413);
    assert.match((await oversizedImage.json()).error, /5 MB/);
  });
});
