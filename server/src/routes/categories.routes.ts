import { Router } from "express";
import {
  getCategories,
  createCategory,
  deleteCategory,
  createCategorySchema,
  categoryIdParamSchema,
} from "../controllers/categories.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

router.use(requireAuth);

router.get("/", getCategories);
router.post("/", validate({ body: createCategorySchema }), createCategory);
router.delete(
  "/:id",
  validate({ params: categoryIdParamSchema }),
  deleteCategory,
);

export default router;
