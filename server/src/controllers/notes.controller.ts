//Supports full CRUD, category ownership verification (so a user cannot assign someone else's categoryId), and combined keyword + category + tag filtering using PostgreSQL case-insensitive search (mode: "insensitive") and array has filtering:

import { Request, Response, NextFunction, response } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import {
  summarizeNoteContent,
  generateNoteTags,
  askQuestionAboutNote,
} from "../services/ai.service.js";

export const noteIdParamSchema = z.object({
  id: z.string().uuid("Invalid note ID"),
});

export const createNoteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  content: z.string().default(""),
  categoryId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string().trim().toLowerCase()).optional(),
});

export const updateNoteSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string().trim().toLowerCase()).optional(),
});

export const listNotesQuerySchema = z.object({
  q: z.string().trim().optional(),
  categoryId: z.string().uuid().optional(),
  tag: z.string().trim().toLowerCase().optional(),
});

export const askNoteSchema = z.object({
  question: z.string().trim().min(2, "Question is required").max(500),
});

export const getNotes = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    /* Reading the query string
    req.query is the part of the URL after ?, which Express turns into an object. For /notes?q=react&tag=work, it becomes { q: "react", tag: "work" }. The code then pulls out three optional filters:
    q: search text
    categoryId: show only notes in one folder
    tag: show only notes with this tag*/
    const { q, categoryId, tag } = req.query as z.infer<
      typeof listNotesQuerySchema
    >;

    //Building the filter with conditional spreads
    const where: Prisma.NoteWhereInput = {
      //The Prisma.NoteWhereInput annotation is Prisma's generated type for a valid where on the Note model. If you misspell a field name or pass the wrong type, TypeScript catches it.
      userId: req.user!.id,
      ...(categoryId ? { categoryId } : {}), //Note's categoryId equals this value
      ...(tag ? { tags: { has: tag } } : {}), // The tags array (a Postgres String[]) contains this tag
      ...(q
        ? {
            //	q appears in the title, or the content, or the AI summary
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { content: { contains: q, mode: "insensitive" } },
              { summary: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    //Running the query
    const notes = await prisma.note.findMany({
      //findMany returns an array of matching notes.
      where,
      orderBy: { updatedAt: "desc" },
      include: { category: { select: { id: true, name: true } } },
    });
    res.status(200).json({ notes }); //sends the array, wrapped in an object. Any error, such as the database being down, is passed to next(error), which reaches the global error handler in app.ts.
  } catch (error) {
    next(error);
  }
};

export const getNoteById = async (
  req: Request<z.infer<typeof noteIdParamSchema>>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const note = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        category: { select: { id: true, name: true } },
      },
    });
    if (!note) {
      res.status(404).json({ message: "Note not found" });
      return;
    }
    res.status(200).json({ note });
  } catch (error) {
    next(error);
  }
};

export const createNote = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { title, content, categoryId, tags } = req.body as z.infer<
      typeof createNoteSchema
    >;

    const userId = req.user!.id;

    if (categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: categoryId, userId },
      });
      if (!category) {
        res.status(404).json({ message: "Category not found" });
        return;
      }
    }

    const note = await prisma.note.create({
      data: {
        title,
        content,
        userId,
        categoryId: categoryId ?? null,
        tags: tags ?? [],
      },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    res.status(201).json({ note });
  } catch (error) {
    next(error);
  }
};

export const updateNote = async (
  req: Request<z.infer<typeof noteIdParamSchema>>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const data = req.body as z.infer<typeof updateNoteSchema>;

    const existing = await prisma.note.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!existing) {
      res.status(404).json({ message: "Note not found" });
      return;
    }

    if (data.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: data.categoryId, userId },
      });
      if (!category) {
        res.status(404).json({ message: "Category not found" });
        return;
      }
    }

    const note = await prisma.note.update({
      where: { id },
      data,
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({ note });
  } catch (error) {
    next(error);
  }
};

export const deleteNote = async (
  req: Request<z.infer<typeof noteIdParamSchema>>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await prisma.note.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!existing) {
      res.status(404).json({ message: "Note not found" });
      return;
    }

    await prisma.note.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const summarizeNote = async (
  req: Request<z.infer<typeof noteIdParamSchema>>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const note = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!note) {
      res.status(404).json({ message: "Note not found" });
      return;
    }

    if (!note.content.trim()) {
      res.status(400).json({ message: "Cannot summarize an empty note" });
      return;
    }

    const summary = await summarizeNoteContent(note.title, note.content);

    const updatedNote = await prisma.note.update({
      where: { id: note.id },
      data: { summary },
      include: { category: { select: { id: true, name: true } } },
    });

    res.status(200).json({ note: updatedNote });
  } catch (error) {
    next(error);
  }
};

export const autoTagNote = async (
  req: Request<z.infer<typeof noteIdParamSchema>>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const note = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!note) {
      res.status(404).json({ message: "Note not found" });
      return;
    }

    if (!note.content.trim()) {
      res
        .status(400)
        .json({ message: "Cannot generate tags for an empty note" });
      return;
    }

    const generatedTags = await generateNoteTags(note.title, note.content);

    // Merge with existing tags without duplicates
    const mergedTags = Array.from(new Set([...note.tags, ...generatedTags]));

    const updatedNote = await prisma.note.update({
      where: { id: note.id },
      data: { tags: mergedTags },
      include: { category: { select: { id: true, name: true } } },
    });

    res.status(200).json({ note: updatedNote });
  } catch (error) {
    next(error);
  }
};

export const askNote = async (
  req: Request<z.infer<typeof noteIdParamSchema>>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { question } = req.body as z.infer<typeof askNoteSchema>;

    const note = await prisma.note.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!note) {
      res.status(404).json({ message: "Note not found" });
      return;
    }

    const answer = await askQuestionAboutNote(
      note.title,
      note.content,
      question,
    );
    res.status(200).json({ answer });
  } catch (error) {
    next(error);
  }
};
