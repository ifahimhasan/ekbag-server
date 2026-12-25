import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { contacts } from '../../config/db.js';
import type { Contact } from '../../types.js';
import { text } from '../../utils/validation.js';

const body = z.object({
  name: text('Name', 80),
  email: z.email('Write a valid email'),
  message: text('Message', 2000, 5),
});

const limiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'You have sent many messages. Try again in a few minutes.' },
});

export const contactRoutes = Router().post('/', limiter, async (req, res) => {
  await contacts.insertOne({ ...body.parse(req.body), createdAt: new Date() } as Contact);
  res.status(201).json({ message: 'Thank you. We have your message.' });
});
