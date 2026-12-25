import { describe, expect, it } from 'vitest';
import { answerFromGuide } from '../src/modules/assistant/guide.js';
import { toBuckets } from '../src/modules/stats/buckets.js';
import { canGive, donorsFor, patientsFor } from '../src/utils/blood.js';

describe('blood matching', () => {
  it('follows the red cell rules', () => {
    expect(patientsFor('O-')).toHaveLength(8);
    expect(donorsFor('AB+')).toHaveLength(8);
    expect(donorsFor('O-')).toEqual(['O-']);
    expect(donorsFor('A+')).toEqual(['O-', 'O+', 'A-', 'A+']);
    expect(canGive('A+', 'B+')).toBe(false);
    expect(canGive('O+', 'O-')).toBe(false);
  });
});

describe('chart buckets', () => {
  const days = new Map([
    ['2026-12-25', 3],
    ['2026-12-19', 2],
    ['2026-12-18', 1],
    ['2026-01-01', 4],
    ['2025-12-31', 9],
  ]);
  const { daily, weekly, monthly } = toBuckets(days, '2026-12-25');

  it('ends every range today', () => {
    expect(daily.map((day) => day.count)).toEqual([2, 0, 0, 0, 0, 0, 3]);
    expect(weekly.at(-1)).toEqual({ from: '2026-12-19', count: 5 });
    expect(weekly.at(-2)?.count).toBe(1);
  });
  it('covers twelve calendar months', () => {
    expect(monthly[0]).toEqual({ from: '2026-01-01', count: 4 });
    expect(monthly.at(-1)).toEqual({ from: '2026-12-01', count: 6 });
  });
});

describe('assistant guide', () => {
  it.each([
    ['How do I prepare?', /Sleep well/],
    ['Can I donate with a tattoo?', /6 months/],
    ['I am 17 years old, can I donate?', /18 to 65/],
    ['how often can i donate', /12 weeks/],
    ['Who won the match?', /ask a doctor|home page/],
  ])('%s', (question, answer) => expect(answerFromGuide(question)).toMatch(answer));
});
