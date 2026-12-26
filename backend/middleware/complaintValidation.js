import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
} from "../models/Complaint.js";

export class RequestValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "RequestValidationError";
    this.statusCode = 400;
  }
}

function requiredText(body, field, label, { min = 1, max }) {
  const value = body[field];
  if (typeof value !== "string" || value.trim().length < min) {
    throw new RequestValidationError(`${label} is required and must contain at least ${min} characters.`);
  }
  const normalized = value.trim();
  if (normalized.length > max) {
    throw new RequestValidationError(`${label} must not exceed ${max} characters.`);
  }
  return normalized;
}

function optionalCoordinate(body, field, minimum, maximum) {
  const value = body[field];
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" && typeof value !== "string") {
    throw new RequestValidationError(`${field} must be a number.`);
  }
  const coordinate = Number(value);
  if (!Number.isFinite(coordinate) || coordinate < minimum || coordinate > maximum) {
    throw new RequestValidationError(`${field} must be between ${minimum} and ${maximum}.`);
  }
  return coordinate;
}

export function validateComplaintInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestValidationError("A complaint details object is required.");
  }

  const fullName = requiredText(body, "fullName", "fullName", { min: 2, max: 100 });
  const email = requiredText(body, "email", "email", { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestValidationError("email must be a valid email address.");
  }

  const category = requiredText(body, "category", "category", { max: 80 });
  if (!COMPLAINT_CATEGORIES.includes(category)) {
    throw new RequestValidationError(`category must be one of: ${COMPLAINT_CATEGORIES.join(", ")}.`);
  }

  const latitude = optionalCoordinate(body, "latitude", -90, 90);
  const longitude = optionalCoordinate(body, "longitude", -180, 180);
  if ((latitude === null) !== (longitude === null)) {
    throw new RequestValidationError("latitude and longitude must be provided together.");
  }

  return {
    fullName,
    email,
    category,
    description: requiredText(body, "description", "description", { min: 5, max: 5000 }),
    location: requiredText(body, "location", "location", { min: 2, max: 250 }),
    latitude,
    longitude,
  };
}

export function validateComplaintFilters(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) {
    throw new RequestValidationError("page must be a positive integer.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RequestValidationError("limit must be an integer between 1 and 100.");
  }

  if (query.status !== undefined && !COMPLAINT_STATUSES.includes(query.status)) {
    throw new RequestValidationError(`status must be one of: ${COMPLAINT_STATUSES.join(", ")}.`);
  }
  if (query.category !== undefined && !COMPLAINT_CATEGORIES.includes(query.category)) {
    throw new RequestValidationError(`category must be one of: ${COMPLAINT_CATEGORIES.join(", ")}.`);
  }
  if (query.sort !== undefined && !["newest", "oldest"].includes(query.sort)) {
    throw new RequestValidationError("sort must be newest or oldest.");
  }
  if (query.search !== undefined && (typeof query.search !== "string" || query.search.length > 100)) {
    throw new RequestValidationError("search must be a string of at most 100 characters.");
  }

  return {
    page,
    limit,
    category: query.category,
    status: query.status,
    sort: query.sort,
  };
}

export function validateStatusUpdate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestValidationError("A status update object is required.");
  }
  if (!COMPLAINT_STATUSES.includes(body.status)) {
    throw new RequestValidationError(`status must be one of: ${COMPLAINT_STATUSES.join(", ")}.`);
  }
  if (body.resolutionNotes !== undefined && typeof body.resolutionNotes !== "string") {
    throw new RequestValidationError("resolutionNotes must be a string.");
  }
  if (typeof body.resolutionNotes === "string" && body.resolutionNotes.trim().length > 2000) {
    throw new RequestValidationError("resolutionNotes must not exceed 2000 characters.");
  }

  const update = { status: body.status };
  if (body.resolutionNotes !== undefined) {
    update.resolutionNotes = body.resolutionNotes.trim();
  }
  if (body.assignedDepartment !== undefined) {
    if (typeof body.assignedDepartment !== "string" || body.assignedDepartment.trim().length > 120) {
      throw new RequestValidationError("assignedDepartment must be a string of at most 120 characters.");
    }
    update.assignedDepartment = body.assignedDepartment.trim() || null;
  }
  if (body.priority !== undefined) {
    if (typeof body.priority !== "string" || !["Low", "Medium", "High", "Critical"].includes(body.priority)) {
      throw new RequestValidationError("priority must be Low, Medium, High, or Critical.");
    }
    update.priority = body.priority;
  }
  return update;
}
