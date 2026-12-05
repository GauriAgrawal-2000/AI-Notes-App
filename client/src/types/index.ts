export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Category {
  id: string;
  name: string;
  _count?: { notes: number };
}

export interface Note {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  tags: string[];
  categoryId: string | null;
  category: { id: string; name: string } | null;
  updatedAt: string;
}
