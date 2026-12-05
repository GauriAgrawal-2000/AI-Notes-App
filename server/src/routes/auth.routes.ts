import { Router } from "express";
import {
  signup,
  login,
  getMe,
  signupSchema,
  loginSchema,
} from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/signup", validate({ body: signupSchema }), signup);
router.post("/login", validate({ body: loginSchema }), login);
router.get("/me", requireAuth, getMe);

export default router;
