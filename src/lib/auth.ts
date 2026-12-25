import { APIError, betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { jwt } from 'better-auth/plugins';
import { db } from '../config/db.js';
import { env } from '../config/env.js';
import { BLOOD_GROUPS } from '../types.js';
import { isArea } from '../utils/validation.js';

type Fields = Record<string, unknown>;

/** Better Auth stores what it is given, so check blood group, area and photo here. */
function checkFields(user: Fields, creating: boolean) {
  const bad = (message: string) => new APIError('BAD_REQUEST', { message });

  if ((creating || 'name' in user) && String(user.name ?? '').trim().length < 2) throw bad('Write your full name');
  if ((creating || 'bloodGroup' in user) && !BLOOD_GROUPS.some((group) => group === user.bloodGroup)) {
    throw bad('Choose a blood group');
  }
  if ((creating || 'district' in user || 'upazila' in user) && !isArea(String(user.district), String(user.upazila))) {
    throw bad('Choose a district and an upazila');
  }
  if (user.image && !/^https:\/\/\S+$/.test(String(user.image))) throw bad('That photo address is not valid');
}

export const auth = betterAuth({
  // The website forwards /api to this server, so cookies belong to the website's own domain.
  baseURL: env.CLIENT_URL,
  basePath: '/api/auth',
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.CLIENT_URL],
  database: mongodbAdapter(db),
  emailAndPassword: { enabled: true, minPasswordLength: 6, autoSignIn: true },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  user: {
    additionalFields: {
      bloodGroup: { type: 'string', required: true },
      district: { type: 'string', required: true },
      upazila: { type: 'string', required: true },
      // input: false means nobody can set these from the sign up form
      role: { type: 'string', input: false, defaultValue: 'donor' },
      status: { type: 'string', input: false, defaultValue: 'active' },
    },
  },
  databaseHooks: {
    user: {
      create: { before: async (user) => checkFields(user, true) },
      update: { before: async (user) => checkFields(user, false) },
    },
  },
  rateLimit: { window: 10, max: 100, customRules: { '/sign-in/email': { window: 10, max: 15 } } },
  plugins: [
    jwt({
      jwt: {
        issuer: env.CLIENT_URL,
        audience: env.CLIENT_URL,
        expirationTime: '15m',
        definePayload: ({ user }) => ({ email: user.email, name: user.name, role: user.role, status: user.status }),
      },
    }),
  ],
});
