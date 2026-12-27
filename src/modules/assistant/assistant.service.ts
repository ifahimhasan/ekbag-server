import { env } from '../../config/env.js';
import { answerFromGuide, GUIDE } from './guide.js';

export interface Message {
  role: 'user' | 'assistant';
  text: string;
}

const INSTRUCTIONS = `You are the assistant on Ekbag, a website in Bangladesh that connects blood donors with patients.

Answer questions about blood donation: who can donate, preparation, the donation itself, aftercare, blood groups, and how to use Ekbag.
- Use plain words and at most 90 words. Plain text only, no markdown.
- Answer in the language of the question: English, Bangla, or Bangla written in English letters.
- You give general information. When someone asks about their own illness, medicine, pregnancy or symptoms, tell them to ask a doctor or the donation centre before donating. Never diagnose.
- In an emergency, tell them to call 999 or go to the nearest hospital.
- Politely refuse any other subject in one sentence.

How Ekbag works: anyone can join as a donor. A logged in user posts a request from the dashboard. A donor opens a pending request and presses Donate. The requester then sees the donor's name and email, and closes the request after the donation.

Facts to stay consistent with:
${GUIDE.map((item) => `- ${item.answer}`).join('\n')}`;

/** The chosen model first, then two others, because one model can be busy while the rest are fine. */
const MODELS = [...new Set([env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'])];

// All attempts together stay well before the host's own limit, so visitors never see a 504.
const TOTAL_MS = 9000;
const ATTEMPT_MS = 5000;

/** A refused key or request fails the same way on every model. */
const FINAL = new Set([400, 401, 403]);

class GeminiError extends Error {
  constructor(message: string, readonly final = false) {
    super(message);
  }
}

async function askModel(model: string, messages: Message[], timeout: number) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
      contents: messages.map((message) => ({
        role: message.role === 'user' ? 'user' : 'model',
        parts: [{ text: message.text }],
      })),
      generationConfig: { maxOutputTokens: 2048 },
    }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new GeminiError(`${response.status} ${error?.message ?? ''}`.trim().slice(0, 300), FINAL.has(response.status));
  }

  const data = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const answer = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
  if (!answer) throw new GeminiError('empty answer');
  return answer;
}

/** Returns nothing when no model could answer in time. */
async function askGemini(messages: Message[]) {
  const deadline = Date.now() + TOTAL_MS;
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 1000) break;
    try {
      return await askModel(model, messages, Math.min(ATTEMPT_MS, left));
    } catch (error) {
      console.warn(`Assistant: ${model} did not answer: ${error instanceof Error ? error.message : error}`);
      if (error instanceof GeminiError && error.final) break;
    }
  }
}

export async function ask(messages: Message[]) {
  const answer = env.GEMINI_API_KEY ? await askGemini(messages) : undefined;
  if (answer) return { answer, source: 'ai' as const };
  return { answer: answerFromGuide(messages.at(-1)!.text), source: 'guide' as const };
}
