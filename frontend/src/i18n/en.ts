import type zhTW from './zh-TW'

const en: typeof zhTW = {
  app: {
    title: 'Whiteboard Tutor',
    tagline: 'Ask a question and watch AI explain it step by step on a whiteboard',
    language: 'Language',
  },
  lesson: {
    pick: 'Choose a sample lesson',
    option: '{title} ({subject})',
    question: 'Question',
    subject: { math: 'Math', english: 'English' },
    locale: { 'zh-TW': 'Chinese', en: 'English' },
  },
  player: {
    play: 'Play',
    pause: 'Pause',
    replay: 'Replay',
    prev: 'Previous',
    next: 'Next',
    progress: 'Step {current} of {total}',
    ready: 'Press play to start',
    steps: 'Steps',
  },
  ask: {
    label: 'Your question',
    placeholder: 'Ask a math or English question, like: What is the Pythagorean theorem?',
    narrationLabel: 'Explanation language',
    narration: { 'zh-TW': 'In Chinese', en: 'In English' },
    submit: 'Explain it',
    generating: 'Generating…',
    empty: 'Enter a question first',
    hintDemo:
      "Demo mode only answers the sample questions below, in each question's own language, and doesn't call the AI.",
    hintClaude: 'Math and English questions are supported. It takes about 20 to 40 seconds.',
    offline: "Can't reach the server. You can still watch the sample lessons below.",
    demoBadge: 'Demo mode',
    tryThese: 'Try:',
    preparing: 'Getting the whiteboard ready…',
    preparingHint: 'The lesson starts on its own when it’s ready',
  },
  errors: {
    title: "Couldn't create the lesson",
    INVALID_REQUEST: 'That question looks invalid. Check it and try again.',
    UNSUPPORTED_QUESTION: 'Only math and English questions are supported. Try another one.',
    DEMO_QUESTION_NOT_FOUND: 'Demo mode only answers the sample questions. Pick one above.',
    GENERATION_FAILED: "The AI couldn't draw this one. Try again.",
    AI_UNAVAILABLE: 'The AI service is busy. Try again in a moment.',
    NOT_CONFIGURED: 'The server AI settings (key, model, or billing) need attention.',
    INTERNAL_ERROR: 'Something went wrong on the server. Try again later.',
    NETWORK_ERROR: "Can't reach the server. Make sure the backend is running.",
    TIMEOUT: 'This is taking too long. Try again in a moment.',
    NOT_FOUND: "That feature isn't available.",
    BAD_RESPONSE: 'The lesson came back in the wrong format. Try again.',
  },
}

export default en
