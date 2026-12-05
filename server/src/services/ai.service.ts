//Uses response_format: { type: "json_object" } for auto-tagging and validates the parsed array with Zod so malformed model output never reaches PostgreSQL:

import OpenAI from "openai";
import { json, z } from "zod";
import { env } from "../utils/env.js";

const openai = new OpenAI({
  apiKey: env.GEMINI_API_KEY,
  // Gemini exposes an OpenAI-compatible endpoint, so the openai SDK works unchanged.
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

const MODEL = "gemini-3.5-flash-lite"; // free-tier Flash model; see aistudio.google.com for current names

const tagsResponseSchema = z.object({
  tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).min(1).max(30),
});

export const summarizeNoteContent = async (
  title: string,
  content: string,
): Promise<string> => {
  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content:
          "You summarize user notes clearly and concisely. Return a brief 3-4 sentences summary or tight bullet points capturing key takeaways and action items. Output plain text or clean markdown only.",
      },
      {
        role: "user",
        content: `Title: ${title}\n\nContent:\n${content}`,
      },
    ],
  });

  const summary = response.choices[0]?.message?.content?.trim();
  if (!summary) {
    throw new Error("AI provider returned an empty summary");
  }
  return summary;
};

export const generateNoteTags = async (
  title: string,
  content: string,
): Promise<string[]> => {
  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          'Extract 3 to 5 concise, lowercase topic tags for the given note. Return valid JSON in this exact format: {"tags": ["tag1", "tag2", "tag3"]}. Use single words or hyphenated slugs only.',
      },
      {
        role: "user",
        content: `Title: ${title}\n\nContent:\n${content}`,
      },
    ],
  });

  const rawTags = response.choices[0]?.message?.content?.trim();
  if (!rawTags) {
    throw new Error("AI provider returned empty tags");
  }

  const { tags } = tagsResponseSchema.parse(JSON.parse(rawTags));

  // Deduplicate tags
  return Array.from(new Set(tags));
};

export const askQuestionAboutNote = async (
  title: string,
  content: string,
  question: string,
): Promise<string> => {
  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.4,
    messages: [
      {
        role: "system",
        content:
          "You are a helpful study and productivity assistant. Answer the user's question using ONLY the provided note as context. If the note does not contain the answer, state that clearly instead of guessing.",
      },
      {
        role: "user",
        content: `Note Title: ${title}\n\nNote Content:\n${content}\n\nQuestion: ${question}`,
      },
    ],
  });

  const answer = response.choices[0]?.message?.content?.trim();
  if (!answer) {
    throw new Error("AI provider returned an empty answer");
  }

  return answer;
};
