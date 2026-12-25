import express from 'express';
import { app } from './app.js';
import { env } from './config/env.js';

// Vercel uses the default export. Everywhere else we open a port.
const server = express();
server.set('trust proxy', 1);
server.use(app);

if (!process.env.VERCEL) {
  server.listen(env.PORT, () => console.log(`Ekbag API on http://localhost:${env.PORT}`));
}

export default server;
