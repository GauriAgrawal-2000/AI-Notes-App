import { useState, useEffect, type FormEvent } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Category, Note } from "../types";
import {
  Plus,
  Search,
  Sparkles,
  Tag,
  MessageSquare,
  Trash2,
  FolderPlus,
  LogOut,
  Loader2,
  Save,
  Menu,
  X,
  ArrowLeft,
} from "lucide-react";

export const WorkspacePage = () => {
  const { user, logout } = useAuth();

  const [categories, setCategories] = useState<Category[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  // Filters
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [selectedTag, setSelectedTag] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Editor state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  // AI states
  const [summarizing, setSummarizing] = useState(false);
  const [tagging, setTagging] = useState(false);
  const [question, setQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const fetchCategories = async () => {
    const res = await api.get("/categories");
    setCategories(res.data.categories);
  };

  const fetchNotes = async () => {
    const params: Record<string, string> = {};
    if (searchQuery.trim()) params.q = searchQuery.trim();
    if (selectedCategoryId) params.categoryId = selectedCategoryId;
    if (selectedTag) params.tag = selectedTag;

    const res = await api.get("/notes", { params });
    setNotes(res.data.notes);
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  // Debounced search & filter effect
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchNotes();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedCategoryId, selectedTag]);

  const selectNote = (note: Note) => {
    setSelectedNote(note);
    setTitle(note.title);
    setContent(note.content);
    setCategoryId(note.categoryId || "");
    setAiAnswer(null);
    setQuestion("");
  };

  const handleCreateNote = async () => {
    try {
      const res = await api.post("/notes", {
        title: "Untitled Note",
        content: "",
        categoryId: selectedCategoryId || null,
      });
      const created: Note = res.data.note;
      setNotes((prev) => [created, ...prev]);
      selectNote(created);
      fetchCategories();
    } catch (error) {
      console.error("Failed to create note", error);
      alert("Could not create note. Please try again.");
    }
  };

  const handleSaveNote = async () => {
    if (!selectedNote) return;
    setSaving(true);
    try {
      const res = await api.patch(`/notes/${selectedNote.id}`, {
        title: title.trim() || "Untitled Note",
        content,
        categoryId: categoryId || null,
      });
      const updated: Note = res.data.note;
      setSelectedNote(updated);
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      fetchCategories();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async () => {
    if (!selectedNote) return;
    await api.delete(`/notes/${selectedNote.id}`);
    setNotes((prev) => prev.filter((n) => n.id !== selectedNote.id));
    setSelectedNote(null);
    fetchCategories();
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    await api.post("/categories", { name: newCategoryName.trim() });
    setNewCategoryName("");
    fetchCategories();
  };

  const handleSummarize = async () => {
    if (!selectedNote) return;
    setSummarizing(true);
    try {
      await handleSaveNote();
      const res = await api.post(`/notes/${selectedNote.id}/summarize`);
      const updated: Note = res.data.note;
      setSelectedNote(updated);
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    } finally {
      setSummarizing(false);
    }
  };

  const handleAutoTag = async () => {
    if (!selectedNote) return;
    setTagging(true);
    try {
      await handleSaveNote();
      const res = await api.post(`/notes/${selectedNote.id}/tags`);
      const updated: Note = res.data.note;
      setSelectedNote(updated);
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    } finally {
      setTagging(false);
    }
  };

  const handleAskAI = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedNote || !question.trim()) return;
    setAsking(true);
    try {
      await handleSaveNote();
      const res = await api.post(`/notes/${selectedNote.id}/ask`, {
        question: question.trim(),
      });
      setAiAnswer(res.data.answer);
    } finally {
      setAsking(false);
    }
  };

  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags)));

  return (
    <div className="h-dvh flex bg-slate-50 text-slate-900 overflow-hidden">
      {/* Mobile/tablet drawer backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Pane 1: Left Sidebar (drawer below lg) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] transform transition-transform duration-200 lg:static lg:w-64 lg:max-w-none lg:translate-x-0 bg-slate-900 text-slate-200 flex flex-col justify-between p-4 shrink-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="space-y-6 overflow-y-auto min-h-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-bold text-lg">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <span>AI Notes</span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              title="Close menu"
              className="p-2 -mr-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">
              Folders
            </p>
            <button
              onClick={() => {
                setSelectedCategoryId("");
                setSidebarOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 ${
                selectedCategoryId === ""
                  ? "bg-indigo-600 text-white"
                  : "hover:bg-slate-800"
              }`}
            >
              All Notes
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategoryId(cat.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex justify-between items-center px-3 py-2 rounded-lg text-sm mb-1 ${
                  selectedCategoryId === cat.id
                    ? "bg-indigo-600 text-white"
                    : "hover:bg-slate-800"
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span className="text-xs opacity-70">
                  {cat._count?.notes ?? 0}
                </span>
              </button>
            ))}

            <form onSubmit={handleCreateCategory} className="mt-2 flex gap-1">
              <input
                type="text"
                placeholder="New folder..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="w-full bg-slate-800 text-sm px-2.5 py-1.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-400"
              />
              <button
                type="submit"
                title="Add Category"
                className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </form>
          </div>

          {allTags.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">
                Tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {allTags.map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setSelectedTag(selectedTag === t ? "" : t);
                      setSidebarOpen(false);
                    }}
                    className={`text-xs px-2 py-1 rounded-full ${
                      selectedTag === t
                        ? "bg-indigo-500 text-white"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
          <span className="text-sm truncate text-slate-400">{user?.name}</span>
          <button
            onClick={logout}
            title="Log out"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Pane 2: Note List & Search */}
      <section
        className={`w-full md:w-80 bg-white border-r border-slate-200 flex-col shrink-0 min-w-0 ${
          selectedNote ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSidebarOpen(true)}
              title="Open menu"
              className="p-2 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={handleCreateNote}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
            >
              <Plus className="w-4 h-4" />
              New Note
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {notes.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">
              No notes found.
            </p>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                onClick={() => selectNote(note)}
                className={`p-4 cursor-pointer transition ${
                  selectedNote?.id === note.id
                    ? "bg-indigo-50/70 border-l-4 border-indigo-600"
                    : "hover:bg-slate-50"
                }`}
              >
                <h3 className="font-semibold text-sm text-slate-900 truncate">
                  {note.title}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                  {note.content || "Empty note"}
                </p>
                {note.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {note.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Pane 3: Editor & AI Tools */}
      <main
        className={`flex-1 min-w-0 flex-col bg-white overflow-y-auto ${
          selectedNote ? "flex" : "hidden md:flex"
        }`}
      >
        {!selectedNote ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <Sparkles className="w-10 h-10 mb-2 text-slate-300" />
            <p>Select a note or create a new one to start writing.</p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto p-4 md:p-6 space-y-4">
            {/* Top Action Bar */}
            <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-200">
              {/* Category (top-left) */}
              <div className="order-1 flex items-center gap-2 min-w-0">
                <button
                  onClick={() => setSelectedNote(null)}
                  title="Back to notes"
                  className="p-1.5 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg md:hidden"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white max-w-[10rem] sm:max-w-none"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* AI actions: own row below on mobile, inline on larger screens */}
              <div className="order-3 sm:order-2 sm:ml-auto flex w-full sm:w-auto items-center gap-2">
                <button
                  onClick={handleSummarize}
                  disabled={summarizing}
                  title="Summarize"
                  className="flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 py-1.5 text-sm bg-violet-50 text-violet-700 hover:bg-violet-100 rounded-lg font-medium disabled:opacity-50"
                >
                  {summarizing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  Summarize
                </button>

                <button
                  onClick={handleAutoTag}
                  disabled={tagging}
                  title="Auto-Tag"
                  className="flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 py-1.5 text-sm bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg font-medium disabled:opacity-50"
                >
                  {tagging ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Tag className="w-4 h-4" />
                  )}
                  Auto-Tag
                </button>
              </div>

              {/* Save & delete (top-right) */}
              <div className="order-2 sm:order-3 ml-auto sm:ml-0 flex items-center gap-2">
                <button
                  onClick={handleSaveNote}
                  disabled={saving}
                  title="Save"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg font-medium disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Saving..." : "Save"}
                </button>

                <button
                  onClick={handleDeleteNote}
                  title="Delete note"
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* AI Summary Banner */}
            {selectedNote.summary && (
              <div className="p-4 rounded-xl bg-violet-50 border border-violet-200">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-700 mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Summary
                </div>
                <p className="text-sm text-slate-800 whitespace-pre-line">
                  {selectedNote.summary}
                </p>
              </div>
            )}

            {/* Tags Bar */}
            {selectedNote.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedNote.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Title & Content Inputs */}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title..."
              className="text-xl sm:text-2xl font-bold text-slate-900 focus:outline-none w-full min-w-0"
            />

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Start writing your note..."
              className="flex-1 min-h-[200px] sm:min-h-[260px] w-full resize-none text-slate-700 leading-relaxed focus:outline-none"
            />

            {/* Ask AI About This Note */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <form onSubmit={handleAskAI} className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1 min-w-0">
                  <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Ask AI a question about this note..."
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg disabled:opacity-50"
                >
                  {asking ? "Thinking..." : "Ask AI"}
                </button>
              </form>

              {aiAnswer && (
                <div className="p-4 rounded-xl bg-slate-100 text-sm text-slate-800 whitespace-pre-line">
                  <span className="font-semibold text-slate-900 block mb-1">
                    AI Answer:
                  </span>
                  {aiAnswer}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
