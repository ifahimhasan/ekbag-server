import Stripe from 'stripe';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http-error.js';

let stripe: Stripe | undefined;

export function getStripe() {
  if (!env.STRIPE_SECRET_KEY) throw new HttpError(503, 'Payments are not set up yet');
  stripe ??= new Stripe(env.STRIPE_SECRET_KEY, { timeout: 15_000 });
  return stripe;
}
