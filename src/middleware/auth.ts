import type { Request, RequestHandler } from 'express';
import { createLocalJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { ObjectId } from 'mongodb';
import { users } from '../config/db.js';
import { env } from '../config/env.js';
import { auth } from '../lib/auth.js';
import type { Role, User } from '../types.js';
import { HttpError } from '../utils/http-error.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
  }
}

type KeySet = Awaited<ReturnType<typeof auth.api.getJwks>>;
let cached: KeySet | undefined;

/** Public keys that check a token. Reload them when a token names a key we have not seen. */
async function keysFor(token: string) {
  const { kid } = decodeProtectedHeader(token);
  if (!cached?.keys.some((key) => key.kid === kid)) cached = await auth.api.getJwks();
  return createLocalJWKSet(cached as Parameters<typeof createLocalJWKSet>[0]);
}

/**
 * Checks the JWT, then loads the user. The role and status come from the database,
 * so a block or a new role works at once and not only after the token expires.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new HttpError(401, 'Log in to continue');

  let id: string | undefined;
  try {
    const { payload } = await jwtVerify(token, await keysFor(token), {
      issuer: env.CLIENT_URL,
      audience: env.CLIENT_URL,
    });
    id = payload.sub;
  } catch (error) {
    // Only token problems mean 401. A database problem must not log anyone out.
    if (error instanceof Error && /^(ERR_J|Invalid)/.test((error as { code?: string }).code ?? error.message)) {
      throw new HttpError(401, 'Your login has expired. Log in again.');
    }
    throw error;
  }

  const user = id && ObjectId.isValid(id) ? await users.findOne({ _id: new ObjectId(id) }) : null;
  if (!user) throw new HttpError(401, 'This account no longer exists');
  req.user = user;
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!roles.includes(currentUser(req).role)) throw new HttpError(403, 'You do not have access to this');
    next();
  };

export const requireActive: RequestHandler = (req, _res, next) => {
  if (currentUser(req).status !== 'active') {
    throw new HttpError(403, 'Your account is blocked. Contact us if this is a mistake.');
  }
  next();
};

/** The logged in user. Use it only after requireAuth. */
export function currentUser(req: Request): User {
  if (!req.user) throw new HttpError(401, 'Log in to continue');
  return req.user;
}
