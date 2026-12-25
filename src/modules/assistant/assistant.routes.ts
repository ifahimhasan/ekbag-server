import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { ask } from './assistant.service.js';

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(40)
    // The model needs the recent part only, and it has to start with the visitor.
    .transform((messages) => {
      const recent = messages.slice(-9);
      return recent.slice(Math.max(0, recent.findIndex((message) => message.role === 'user')));
    })
    .refine((messages) => messages.at(-1)?.role === 'user', 'Write a question'),
});

const limiter = rateLimit({
  windowMs: 60_000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'That is a lot of questions. Wait a minute and try again.' },
});

export const assistantRoutes = Router().post('/', limiter, async (req, res) => {
  res.json(await ask(body.parse(req.body).messages));
});
