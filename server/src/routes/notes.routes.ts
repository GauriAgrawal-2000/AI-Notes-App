import { Router } from "express";
import {
  getNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
  summarizeNote,
  autoTagNote,
  askNote,
  createNoteSchema,
  updateNoteSchema,
  noteIdParamSchema,
  listNotesQuerySchema,
  askNoteSchema,
} from "../controllers/notes.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

router.use(requireAuth);

router.get("/", validate({ query: listNotesQuerySchema }), getNotes);
router.post("/", validate({ body: createNoteSchema }), createNote);
router.get("/:id", validate({ params: noteIdParamSchema }), getNoteById);
router.patch(
  "/:id",
  validate({ params: noteIdParamSchema, body: updateNoteSchema }),
  updateNote,
);
router.delete("/:id", validate({ params: noteIdParamSchema }), deleteNote);
router.post(
  "/:id/summarize",
  validate({ params: noteIdParamSchema }),
  summarizeNote,
);
router.post("/:id/tags", validate({ params: noteIdParamSchema }), autoTagNote);
router.post(
  "/:id/ask",
  validate({ params: noteIdParamSchema, body: askNoteSchema }),
  askNote,
);

export default router;
