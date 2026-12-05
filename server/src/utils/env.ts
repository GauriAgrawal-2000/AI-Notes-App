/* 1. "Environment"
Your server needs settings it shouldn't hardcode, such as the database URL, the JWT secret and the Gemini API key. These live in a .env file or in the host's environment variables. dotenv.config() on line 4 loads them into process.env.

2. "Validation with Zod"
On its own, process.env is just a loose bag of strings. Nothing checks that a value exists or is valid. Zod is a schema library: you describe what the data must look like and it checks the real data against that description. Lines 6–12 do this:

Variable	Rule
PORT	Converted from a string to a number; defaults to 5000
DATABASE_URL	Required, can't be empty
JWT_SECRET	Required, at least 16 characters (a short secret is easy to guess)
GEMINI_API_KEY	Required, can't be empty
CLIENT_URL	Defaults to http://localhost:5173 (the Vite dev server)
3. "Fail-fast"
Line 14, envSchema.parse(process.env), runs as soon as the file is imported, which happens at server startup. If any rule fails, Zod throws an error and the server crashes right away with a clear message, for example:


DATABASE_URL is required
JWT_SECRET must be at least 16 characters
Without fail-fast: the server starts fine. Twenty minutes later a user makes the first AI request and it fails with a confusing error, because GEMINI_API_KEY was undefined. Tracing that back to the cause is hard.

With fail-fast: the server won't start until the configuration is right, so you find the problem in seconds, before any user does.

Bonus: type safety
The exported env object is fully typed. Elsewhere in the code you write env.PORT, which is a number, and env.JWT_SECRET, which is a string that's guaranteed to exist. You don't use process.env.PORT, which is string | undefined. That gives you autocomplete and saves you from writing if (!x) checks all over the codebase.
*/

import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  CLIENT_URL: z.string().default("http://localhost:5173"),
});

export const env = envSchema.parse(process.env); //Zod's parse method has a typed return value, and TypeScript infers that type from the schema you wrote. You never write the type yourself.
