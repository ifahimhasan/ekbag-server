import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  MONGODB_URI: z.string().startsWith('mongodb'),
  DB_NAME: z.string().min(1).default('ekbag'),
  BETTER_AUTH_SECRET: z.string().min(32),
  STRIPE_SECRET_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.6-flash'),
});

// An empty value in .env means "not set".
const values = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value?.trim()),
);

const parsed = schema.safeParse(values);
if (!parsed.success) {
  const names = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Missing or invalid environment variables: ${names}`);
}

export const env = parsed.data;
