import fs from "node:fs/promises";
import path from "node:path";
import multer from "multer";
import mongoose from "mongoose";
import { UPLOADS_DIRECTORY } from "../config/uploads.js";

export class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(_request, _response, next) {
  next(new ApiError(404, "The requested resource was not found."));
}

function responseForError(error) {
  if (error instanceof ApiError) {
    return { statusCode: error.statusCode, message: error.message };
  }
  if (error?.code === 11000) {
    return { statusCode: 409, message: "A record with that unique value already exists." };
  }
  if (error instanceof mongoose.Error.ValidationError) {
    const messages = Object.values(error.errors).map((item) => item.message);
    return { statusCode: 400, message: messages.join(" ") };
  }
  if (error instanceof mongoose.Error.CastError) {
    return { statusCode: 400, message: "A supplied value has an invalid format." };
  }
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return { statusCode: 413, message: "The image must be 5 MB or smaller." };
    }
    return { statusCode: 400, message: "The uploaded image could not be accepted." };
  }
  if (error?.type === "entity.too.large") {
    return { statusCode: 413, message: "The request body is too large." };
  }
  if (error?.type === "entity.parse.failed") {
    return { statusCode: 400, message: "The request body contains invalid JSON." };
  }
  const statusCode = error?.statusCode || error?.status;
  if (Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 500) {
    return { statusCode, message: error.message };
  }
  return { statusCode: 500, message: "An unexpected server error occurred." };
}

export async function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (request.file?.filename) {
    const filePath = path.join(UPLOADS_DIRECTORY, path.basename(request.file.filename));
    try {
      await fs.unlink(filePath);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") {
        console.error("Could not clean up a rejected upload:", cleanupError.name || "UnknownError");
      }
    }
  }

  const result = responseForError(error);
  if (result.statusCode >= 500) {
    console.error("Request failed:", error?.name || "UnknownError");
  }
  response.status(result.statusCode).json({ error: result.message });
}
