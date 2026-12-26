import test from "node:test";
import assert from "node:assert/strict";
import {
  validateComplaintFilters,
  validateComplaintInput,
  validateStatusUpdate,
} from "../middleware/complaintValidation.js";

const validComplaint = {
  fullName: "Alex Morgan",
  email: "ALEX@example.com",
  category: "Road damage",
  description: "A pothole needs repair.",
  location: "Market Street",
};

test("validates and normalizes complaint fields and optional coordinates", () => {
  const complaint = validateComplaintInput({
    ...validComplaint,
    latitude: "12.5",
    longitude: "-45",
    ignored: "not persisted",
  });
  assert.equal(complaint.email, "alex@example.com");
  assert.equal(complaint.latitude, 12.5);
  assert.equal(complaint.longitude, -45);
  assert.equal("ignored" in complaint, false);
});

test("rejects invalid complaint fields and unpaired coordinates", () => {
  assert.throws(
    () => validateComplaintInput({ ...validComplaint, email: "invalid" }),
    /valid email address/,
  );
  assert.throws(
    () => validateComplaintInput({ ...validComplaint, category: "Unknown" }),
    /category must be one of/,
  );
  assert.throws(
    () => validateComplaintInput({ ...validComplaint, latitude: 95, longitude: 10 }),
    /latitude must be between/,
  );
  assert.throws(
    () => validateComplaintInput({ ...validComplaint, latitude: 12 }),
    /provided together/,
  );
});

test("validates pagination, filters, and status update fields", () => {
  assert.deepEqual(validateComplaintFilters({ page: "2", limit: "15", status: "Pending" }), {
    page: 2,
    limit: 15,
    category: undefined,
    status: "Pending",
    sort: undefined,
  });
  assert.throws(() => validateComplaintFilters({ limit: "101" }), /between 1 and 100/);
  assert.throws(() => validateComplaintFilters({ sort: "random" }), /sort must be newest or oldest/);
  assert.throws(() => validateComplaintFilters({ search: "x".repeat(101) }), /at most 100 characters/);
  assert.deepEqual(
    validateStatusUpdate({ status: "Resolved", resolutionNotes: "  Fixed  ", priority: "High" }),
    { status: "Resolved", resolutionNotes: "Fixed", priority: "High" },
  );
  assert.throws(() => validateStatusUpdate({ status: "Unknown" }), /status must be one of/);
});
