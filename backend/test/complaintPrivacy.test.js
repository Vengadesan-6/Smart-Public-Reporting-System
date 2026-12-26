import assert from "node:assert/strict";
import test from "node:test";
import Complaint from "../models/Complaint.js";
import { getComplaintById } from "../controllers/complaintController.js";

test("public complaint tracking selects and returns no personal or internal admin fields", async () => {
  const originalFindOne = Complaint.findOne;
  let selectedFields = "";
  Complaint.findOne = (filter) => {
    assert.deepEqual(filter, { complaintId: "SPR-12345678901234567890123456789012" });
    return {
      select(fields) {
        selectedFields = fields;
        return this;
      },
      async lean() {
        return {
          complaintId: "SPR-12345678901234567890123456789012",
          category: "Road damage",
          description: "A damaged road needs repair.",
          location: "Market Street",
          image: null,
          status: "Pending",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        };
      },
    };
  };

  try {
    const response = {
      json(value) {
        this.body = value;
      },
    };
    await getComplaintById(
      { params: { id: "SPR-12345678901234567890123456789012" } },
      response,
    );

    assert.equal(selectedFields.includes("email"), false);
    assert.equal(selectedFields.includes("fullName"), false);
    assert.equal(selectedFields.includes("resolutionNotes"), false);
    assert.equal("email" in response.body.data, false);
    assert.equal("fullName" in response.body.data, false);
    assert.equal("resolutionNotes" in response.body.data, false);
  } finally {
    Complaint.findOne = originalFindOne;
  }
});
