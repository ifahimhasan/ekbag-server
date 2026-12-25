/** Checked answers. The bot uses them when the AI service is not available. */
export const GUIDE: { question: string; words: RegExp; answer: string }[] = [
  {
    question: 'How do I prepare?',
    words: /prepar|before|\beat|food|drink|breakfast/,
    answer:
      'Sleep well, eat a normal meal and drink extra water before you go. Bring an ID, and tell the staff about any medicine you take.',
  },
  {
    question: 'How often can I donate?',
    words: /often|again|how many times|next time|gap|interval/,
    answer: 'Wait at least 12 weeks between donations if you are a man, and 16 weeks if you are a woman.',
  },
  {
    question: 'Can I donate with a tattoo?',
    words: /tattoo|pierc/,
    answer: 'Usually yes, but wait 6 months after getting a new tattoo or piercing. Tell the staff about it before you donate.',
  },
  {
    question: 'How long does it take?',
    words: /how long|minute|hour|duration|take time/,
    answer:
      'Giving the blood takes about 10 minutes. Allow up to an hour for the health check, the donation and a short rest.',
  },
  {
    question: 'What do I do afterwards?',
    words: /after|\brest\b|recover|aftercare|exercise|gym/,
    answer:
      'Rest for 10 to 15 minutes, have a drink and a snack, and avoid heavy lifting for the rest of the day. If you feel faint, lie down and tell someone.',
  },
  {
    question: 'Which groups can I give to?',
    words: /group|type|match|compatib|universal|o\s?(neg|pos|\+|-)/,
    answer:
      'For red cells, O- can go to everyone and AB+ can receive from everyone. The match diagram on our home page shows every safe pair. The hospital always tests the match again.',
  },
  {
    question: 'Can I donate?',
    words: /can i|eligib|\bage\b|weigh|\bold\b|allowed|who can|requirement|pregnan|medicine|sick|fever/,
    answer:
      'Most healthy people aged 18 to 65 who weigh 50 kg or more can donate. Wait if you are ill or pregnant. The hospital checks your health first.',
  },
  {
    question: 'Does it hurt?',
    words: /hurt|pain|needle|scared|afraid|safe/,
    answer:
      'You feel a short pinch when the needle goes in, and little after that. Every needle is new and used once, so you cannot catch an infection by donating.',
  },
];

const OTHER =
  'I can help with who can donate, how to prepare, what happens during a donation, and what to do afterwards. For your own health, please ask a doctor.';

export function answerFromGuide(question: string) {
  const text = question.toLowerCase();
  return GUIDE.find((item) => item.words.test(text))?.answer ?? OTHER;
}
