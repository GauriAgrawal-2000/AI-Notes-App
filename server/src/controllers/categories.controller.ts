//Handles listing, creating, and deleting categories, while catching Prisma's P2002 unique constraint error if a user tries to create a duplicate folder name

import { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/prisma.js";

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(40),
});

export const categoryIdParamSchema = z.object({
  id: z.string().uuid("Invalid category ID"),
});

export const getCategories = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const categories = await prisma.category.findMany({
      where: { userId: req.user!.id },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { notes: true } },
      },
    });

    res.status(200).json({ categories });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { name } = req.body as z.infer<typeof createCategorySchema>;

    const category = await prisma.category.create({
      data: {
        name,
        userId: req.user!.id,
      },
    });

    res.status(201).json({ category });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      res.status(409).json({ message: "Category already exists" });
      return;
    }
    next(error);
  }
};

export const deleteCategory = async (
  req: Request<z.infer<typeof categoryIdParamSchema>>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;

    const existing = await prisma.category.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!existing) {
      res.status(404).json({ message: "Category not found" });
      return;
    }

    await prisma.category.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
