import { Router } from "express";
import {
  createComplaint,
  deleteComplaint,
  getComplaintById,
  getComplaints,
  getDashboardStats,
  updateComplaintStatus,
} from "../controllers/complaintController.js";
import uploadComplaintImage, {
  validateUploadedImage,
} from "../middleware/uploadMiddleware.js";
import { requireAdmin } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/", uploadComplaintImage, validateUploadedImage, createComplaint);
router.get("/", requireAdmin, getComplaints);
router.get("/stats/overview", getDashboardStats);
router.get("/:id", getComplaintById);
router.put("/:id/status", requireAdmin, updateComplaintStatus);
router.delete("/:id", requireAdmin, deleteComplaint);

export default router;
