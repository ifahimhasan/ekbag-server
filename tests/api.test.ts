import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const intents = new Map<string, object>();
vi.mock('../src/lib/stripe.js', () => ({
  getStripe: () => ({
    paymentIntents: {
      create: async (options: { amount: number; metadata: object }) => {
        const id = `pi_${intents.size + 1}`;
        intents.set(id, { id, status: 'requires_payment_method', amount_received: 0, metadata: options.metadata });
        return { client_secret: `${id}_secret`, amount: options.amount };
      },
      retrieve: async (id: string) => intents.get(id),
    },
  }),
}));

const { app } = await import('../src/app.js');
const { client, db, users } = await import('../src/config/db.js');

const ORIGIN = 'http://localhost:3000';
let server: Server;
let base: string;

async function call(path: string, { token, method = 'GET', body }: { token?: string; method?: string; body?: unknown } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      origin: ORIGIN,
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
}

const person = (name: string, extra = {}) => ({
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@test.dev`,
  password: 'secret-123',
  bloodGroup: 'O+',
  district: 'Dhaka',
  upazila: 'Savar',
  ...extra,
});

async function join(name: string, role?: string) {
  const signUp = await call('/api/auth/sign-up/email', { method: 'POST', body: person(name) });
  expect(signUp.status).toBe(200);
  const cookie = signUp.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  if (role) await users.updateOne({ email: person(name).email }, { $set: { role: role as 'admin' } });
  const { token } = await (await fetch(`${base}/api/auth/token`, { headers: { cookie } })).json();
  return { token: token as string, cookie, id: signUp.body.user.id as string };
}

const newRequest = (extra = {}) => ({
  recipientName: 'Rahima Khatun',
  district: 'Dhaka',
  upazila: 'Savar',
  hospital: 'Savar Upazila Health Complex',
  address: 'Hospital Road, Savar',
  bloodGroup: 'A+',
  donationDate: '2099-01-01',
  donationTime: '10:30',
  message: 'She has an operation on this day.',
  ...extra,
});

let nusrat: Awaited<ReturnType<typeof join>>;
let imran: typeof nusrat;
let tariq: typeof nusrat;
let sadia: typeof nusrat;
const post = async (token: string, extra = {}) =>
  (await call('/api/donation-requests', { method: 'POST', token, body: newRequest(extra) })).body.id as string;

beforeAll(async () => {
  await db.dropDatabase();
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  nusrat = await join('Nusrat Jahan');
  imran = await join('Imran Hossain');
  tariq = await join('Tariq Aziz', 'volunteer');
  sadia = await join('Sadia Karim', 'admin');
}, 30_000);

afterAll(async () => {
  server.close();
  await db.dropDatabase();
  await client.close();
});

describe('accounts', () => {
  it('gives new accounts the donor role and active status', async () => {
    const { body } = await call('/api/users/me', { token: nusrat.token });
    expect(body).toMatchObject({ role: 'donor', status: 'active', bloodGroup: 'O+', upazila: 'Savar' });
  });
  it('does not let anyone sign up as an admin', async () => {
    await call('/api/auth/sign-up/email', { method: 'POST', body: person('Sly Person', { role: 'admin', status: 'x' }) });
    const saved = await users.findOne({ email: 'sly.person@test.dev' });
    expect(saved?.role ?? 'donor').toBe('donor');
  });
  it('does not let anyone change their own role', async () => {
    await fetch(`${base}/api/auth/update-user`, {
      method: 'POST',
      headers: { cookie: nusrat.cookie, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    });
    expect((await call('/api/users/me', { token: nusrat.token })).body.role).toBe('donor');
  });
  it('refuses a wrong area, a used email and a wrong password', async () => {
    const wrong = await call('/api/auth/sign-up/email', { method: 'POST', body: person('Wrong Area', { upazila: 'Paba' }) });
    expect([wrong.status, wrong.body.message]).toEqual([400, 'Choose a district and an upazila']);
    expect((await call('/api/auth/sign-up/email', { method: 'POST', body: person('Nusrat Jahan') })).status).toBe(422);
    const login = { email: person('Nusrat Jahan').email, password: 'nope-nope' };
    expect((await call('/api/auth/sign-in/email', { method: 'POST', body: login })).status).toBe(401);
  });
  it('updates a profile but never the email', async () => {
    const body = { name: 'Nusrat J', email: 'new@test.dev', bloodGroup: 'O+', district: 'Dhaka', upazila: 'Dhamrai' };
    const saved = await call('/api/users/me', { method: 'PATCH', token: nusrat.token, body });
    expect(saved.body).toMatchObject({ name: 'Nusrat J', upazila: 'Dhamrai', email: 'nusrat.jahan@test.dev' });
  });
});

describe('private routes', () => {
  it.each([
    ['GET', '/api/users/me'],
    ['GET', '/api/users'],
    ['GET', '/api/donation-requests/mine'],
    ['GET', '/api/donation-requests/all'],
    ['GET', '/api/donation-requests/64b7f1f1f1f1f1f1f1f1f1f1'],
    ['POST', '/api/donation-requests'],
    ['GET', '/api/fundings'],
    ['GET', '/api/stats'],
  ])('%s %s needs a token', async (method, path) => {
    expect((await call(path, { method })).status).toBe(401);
    expect((await call(path, { method, token: 'not.a.token' })).status).toBe(401);
    expect((await call(path, { method, token: `${nusrat.token.slice(0, -6)}AAAAAA` })).status).toBe(401);
  });
  it('keeps donors out of staff pages and volunteers out of user management', async () => {
    expect((await call('/api/stats', { token: nusrat.token })).status).toBe(403);
    expect((await call('/api/donation-requests/all', { token: nusrat.token })).status).toBe(403);
    expect((await call('/api/users', { token: tariq.token })).status).toBe(403);
    expect((await call('/api/stats', { token: tariq.token })).status).toBe(200);
    expect((await call('/api/users', { token: sadia.token })).status).toBe(200);
  });
});

describe('donation requests', () => {
  it('checks the form', async () => {
    const bad = (extra: object) => call('/api/donation-requests', { method: 'POST', token: nusrat.token, body: newRequest(extra) });
    expect((await bad({ donationDate: '2020-01-01' })).body.message).toBe('The donation date has passed');
    expect((await bad({ bloodGroup: 'Z' })).status).toBe(400);
    expect((await bad({ upazila: 'Paba' })).status).toBe(400);
    expect((await bad({ recipientName: '' })).status).toBe(400);
  });

  it('goes from pending to in progress to done', async () => {
    const id = await post(nusrat.token);
    const open = await call('/api/donation-requests');
    expect(open.body.items[0]).toMatchObject({ id, status: 'pending' });
    expect(JSON.stringify(open.body)).not.toContain('@');

    expect((await call(`/api/donation-requests/${id}/donate`, { method: 'POST', token: nusrat.token })).status).toBe(403);
    const early = { method: 'PATCH', token: nusrat.token, body: { status: 'done' } };
    expect((await call(`/api/donation-requests/${id}/status`, early)).status).toBe(409);

    const taken = await call(`/api/donation-requests/${id}/donate`, { method: 'POST', token: imran.token });
    expect(taken.body).toMatchObject({ status: 'inprogress', isDonor: true });
    expect((await call(`/api/donation-requests/${id}/donate`, { method: 'POST', token: sadia.token })).status).toBe(409);
    expect((await call('/api/donation-requests')).body.total).toBe(0);

    const mine = await call('/api/donation-requests/mine?status=inprogress', { token: nusrat.token });
    expect(mine.body.items[0].donor.email).toBe('imran.hossain@test.dev');

    const notMine = { method: 'PATCH', token: imran.token, body: { status: 'done' } };
    expect((await call(`/api/donation-requests/${id}/status`, notMine)).status).toBe(403);
    expect((await call(`/api/donation-requests/${id}/status`, early)).status).toBe(200);
    const done = await call(`/api/donation-requests/${id}`, { token: nusrat.token });
    expect(done.body).toMatchObject({ status: 'done', donor: { email: null } });
  });

  it('lets only one of two donors accept', async () => {
    const id = await post(nusrat.token);
    const answers = await Promise.all(
      [imran, tariq, sadia].map(({ token }) => call(`/api/donation-requests/${id}/donate`, { method: 'POST', token })),
    );
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409, 409]);
  });

  it('hides the donor from people who are not part of it', async () => {
    const id = await post(tariq.token);
    await call(`/api/donation-requests/${id}/donate`, { method: 'POST', token: sadia.token });
    expect((await call(`/api/donation-requests/${id}`, { token: imran.token })).body.donor).toBeNull();
    expect((await call(`/api/donation-requests/${id}`, { token: tariq.token })).body.donor.name).toBe('Sadia Karim');
  });

  it('gives each role the right powers over the requests of others', async () => {
    const id = await post(nusrat.token);
    const path = `/api/donation-requests/${id}`;
    const edit = { method: 'PATCH', body: newRequest({ recipientName: 'New Name' }) };
    for (const { token } of [imran, tariq]) {
      expect((await call(path, { ...edit, token })).status).toBe(403);
      expect((await call(path, { method: 'DELETE', token })).status).toBe(403);
    }
    const status = (token: string, value: string) => call(`${path}/status`, { method: 'PATCH', token, body: { status: value } });
    expect((await status(imran.token, 'done')).status).toBe(403);
    expect((await status(tariq.token, 'inprogress')).status).toBe(200);
    expect((await status(sadia.token, 'canceled')).status).toBe(200);
    expect((await call(path, { ...edit, token: sadia.token })).status).toBe(200);
    expect((await call(path, { token: nusrat.token })).body.recipientName).toBe('New Name');
    expect((await call(path, { method: 'DELETE', token: sadia.token })).status).toBe(204);
    expect((await call(path, { token: nusrat.token })).status).toBe(404);
    expect((await call('/api/donation-requests/not-an-id', { token: nusrat.token })).status).toBe(400);
  });

  it('filters and pages the public list', async () => {
    for (let i = 1; i <= 4; i++) await post(sadia.token, { bloodGroup: i % 2 ? 'B+' : 'AB+', donationDate: `2098-01-0${5 - i}` });
    const first = (await call('/api/donation-requests?limit=3')).body;
    expect([first.items.length, first.total, first.pages]).toEqual([3, 4, 2]);
    expect(first.items[0].donationDate).toBe('2098-01-01');
    expect((await call('/api/donation-requests?limit=3&page=2')).body.items).toHaveLength(1);
    expect((await call('/api/donation-requests?bloodGroup=A%2B')).body.total).toBe(2);
    expect((await call('/api/donation-requests?district=Khulna')).body.total).toBe(0);
  });
});

describe('admin actions', () => {
  it('blocks a user at once, even with an old token', async () => {
    const path = `/api/users/${imran.id}/status`;
    await call(path, { method: 'PATCH', token: sadia.token, body: { status: 'blocked' } });
    const refused = await call('/api/donation-requests', { method: 'POST', token: imran.token, body: newRequest() });
    expect([refused.status, refused.body.message]).toEqual([403, expect.stringContaining('blocked')]);
    expect((await call('/api/users?status=blocked', { token: sadia.token })).body.counts.blocked).toBe(1);
    await call(path, { method: 'PATCH', token: sadia.token, body: { status: 'active' } });
    expect((await call('/api/donation-requests', { method: 'POST', token: imran.token, body: newRequest() })).status).toBe(201);
  });
  it('changes roles, but not its own', async () => {
    const role = (id: string, value: string) =>
      call(`/api/users/${id}/role`, { method: 'PATCH', token: sadia.token, body: { role: value } });
    expect((await role(imran.id, 'volunteer')).body.role).toBe('volunteer');
    expect((await call('/api/donation-requests/all', { token: imran.token })).status).toBe(200);
    expect((await role(sadia.id, 'volunteer')).status).toBe(400);
    await users.updateOne({ email: 'imran.hossain@test.dev' }, { $set: { role: 'donor' } });
  });
});

describe('search, funding and assistant', () => {
  it('finds donors without showing an email', async () => {
    const exact = await call('/api/donors?bloodGroup=O%2B&district=Dhaka&upazila=Savar');
    expect(exact.body.map((donor: { name: string }) => donor.name)).toContain('Imran Hossain');
    expect(JSON.stringify(exact.body)).not.toContain('@');
    const wide = '/api/donors?bloodGroup=A%2B&district=Dhaka&upazila=Savar';
    expect((await call(wide)).body).toHaveLength(0);
    expect((await call(`${wide}&matching=true`)).body.length).toBeGreaterThan(0);
    expect((await call('/api/donors')).status).toBe(400);
  });

  it('saves a contribution only after Stripe confirms it', async () => {
    const intent = (amount: number) => call('/api/fundings/intent', { method: 'POST', token: nusrat.token, body: { amount } });
    expect((await intent(20)).status).toBe(400);
    const { body } = await intent(500);
    const id = body.clientSecret.replace('_secret', '');
    const confirm = (token: string) => call('/api/fundings/confirm', { method: 'POST', token, body: { paymentIntentId: id } });
    expect((await confirm(nusrat.token)).status).toBe(402);
    Object.assign(intents.get(id)!, { status: 'succeeded', amount_received: 50_000 });
    expect((await confirm(imran.token)).status).toBe(403);
    expect((await confirm(nusrat.token)).body.totalAmount).toBe(500);
    expect((await confirm(nusrat.token)).body.totalAmount).toBe(500);
    const list = await call('/api/fundings', { token: imran.token });
    expect(list.body).toMatchObject({ total: 1, totalAmount: 500 });
    expect((await call('/api/stats', { token: sadia.token })).body.totalFunding).toBe(500);
  });

  it('answers questions and stores contact messages', async () => {
    const answer = await call('/api/assistant', { method: 'POST', body: { messages: [{ role: 'user', text: 'How do I prepare?' }] } });
    expect(answer.body).toMatchObject({ source: 'guide', answer: expect.stringContaining('Sleep well') });
    const message = { name: 'Rezwan', email: 'rezwan@test.dev', message: 'Hello there' };
    expect((await call('/api/contact', { method: 'POST', body: message })).status).toBe(201);
    expect((await call('/api/contact', { method: 'POST', body: { ...message, email: 'x' } })).status).toBe(400);
  });

  it('answers unknown routes and broken JSON with a clear error', async () => {
    expect((await call('/api/nothing')).status).toBe(404);
    const broken = await fetch(`${base}/api/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
    expect(broken.status).toBe(400);
  });
});
