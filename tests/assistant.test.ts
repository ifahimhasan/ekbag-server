import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { ask } from '../src/modules/assistant/assistant.service.js';

const question = [{ role: 'user' as const, text: 'How do I prepare?' }];
const says = (text: string) => Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
const fails = (status: number) => Response.json({ error: { code: status, message: 'No' } }, { status });

/** Plays one reply per call. "slow" never answers, so only the timeout can end it. */
function gemini(...replies: (Response | 'slow')[]) {
  const models: string[] = [];
  vi.stubGlobal('fetch', (url: string, { signal }: { signal: AbortSignal }) => {
    models.push(url.match(/models\/(.+):/)![1]!);
    const reply = replies.shift()!;
    if (reply !== 'slow') return Promise.resolve(reply);
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  });
  return models;
}

describe('assistant with a Gemini key', () => {
  beforeEach(() => {
    env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    env.GEMINI_API_KEY = undefined;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses only the chosen model when it answers', async () => {
    const models = gemini(says('Drink water.'));
    expect(await ask(question)).toEqual({ answer: 'Drink water.', source: 'ai' });
    expect(models).toEqual([env.GEMINI_MODEL]);
  });

  it.each([503, 429, 404])('moves to the next model after %i', async (status) => {
    const models = gemini(fails(status), says('Sleep well.'));
    expect(await ask(question)).toEqual({ answer: 'Sleep well.', source: 'ai' });
    expect(models).toEqual([env.GEMINI_MODEL, 'gemini-3.5-flash-lite']);
  });

  it('uses the guide when every model is busy', async () => {
    const models = gemini(fails(503), fails(503), fails(503));
    expect(await ask(question)).toMatchObject({ source: 'guide', answer: expect.stringContaining('Sleep well') });
    expect(models).toHaveLength(3);
  });

  it('does not repeat a request that the key is refused for', async () => {
    const models = gemini(fails(403));
    expect((await ask(question)).source).toBe('guide');
    expect(models).toHaveLength(1);
  });

  it('gives an answer within ten seconds when nothing responds', async () => {
    gemini('slow', 'slow', 'slow');
    const start = Date.now();
    expect((await ask(question)).source).toBe('guide');
    expect(Date.now() - start).toBeLessThan(9500);
  }, 12_000);
});
