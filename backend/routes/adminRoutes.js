import { Router } from "express";
import { getCurrentAdmin, loginAdmin } from "../controllers/adminController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/login", loginAdmin);
router.get("/me", requireAdmin, getCurrentAdmin);

export default router;
