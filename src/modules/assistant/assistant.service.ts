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

async function askGemini(messages: Message[]) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`,
    {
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
      // Stop well before the host's own limit, so visitors never see a 504.
      signal: AbortSignal.timeout(9000),
    },
  );
  if (!response.ok) throw new Error(`Gemini answered ${response.status}: ${(await response.text()).slice(0, 300)}`);

  const data = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const answer = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
  if (!answer) throw new Error('Gemini sent an empty answer');
  return answer;
}

export async function ask(messages: Message[]) {
  if (env.GEMINI_API_KEY) {
    try {
      return { answer: await askGemini(messages), source: 'ai' as const };
    } catch (error) {
      console.error('Assistant:', error instanceof Error ? error.message : error);
    }
  }
  return { answer: answerFromGuide(messages.at(-1)!.text), source: 'guide' as const };
}
