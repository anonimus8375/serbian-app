// DESIGN PREVIEW ONLY. Sample path and lesson used to show the look and feel
// before the curriculum (phase 2) and the real engine (phase 3) exist.
// Delete this folder once real content is wired in.
import type { AvatarColor } from '../ui/avatarColor.ts';

export type DemoExercise =
  | {
      id: string;
      type: 'dialogue';
      instruction: string;
      speaker: { name: string; color: AvatarColor; long?: boolean };
      line: string;
      translation: string;
      options: string[];
      correct: number;
    }
  | {
      id: string;
      type: 'tiles';
      instruction: string;
      prompt: string;
      tiles: string[];
      accepted: string[];
    }
  | {
      id: string;
      type: 'type';
      instruction: string;
      prompt: string;
      accepted: string[];
    };

export const SAMPLE_LESSON: DemoExercise[] = [
  {
    id: 'demo-1',
    type: 'dialogue',
    instruction: 'Reply to Ana',
    speaker: { name: 'Ana', color: 'purple', long: true },
    line: 'Zdravo! Ja sam Ana. Kako se zoveš?',
    translation: 'Hi! I’m Ana. What’s your name?',
    options: ['Hvala, dobro sam.', 'Zovem se Luka. Drago mi je!', 'Laku noć!'],
    correct: 1,
  },
  {
    id: 'demo-2',
    type: 'tiles',
    instruction: 'Translate this sentence',
    prompt: 'I’m fine, thanks.',
    tiles: ['sam', 'Kako', 'hvala', 'Dobro', 'si', 'je'],
    accepted: ['Dobro sam, hvala.', 'Hvala, dobro sam.'],
  },
  {
    id: 'demo-3',
    type: 'type',
    instruction: 'Write this in Serbian',
    prompt: 'Good night!',
    accepted: ['Laku noć!'],
  },
  {
    id: 'demo-4',
    type: 'dialogue',
    instruction: 'Reply to Marko',
    speaker: { name: 'Marko', color: 'blue' },
    line: 'Ćao! Kako si?',
    translation: 'Hi! How are you?',
    options: ['Zovem se Ana.', 'Dobro sam, hvala. A ti?', 'Drago mi je.'],
    correct: 1,
  },
];

/** Serbian → English hints for the sample lesson. Keys are lowercase; chunks allowed. */
export const SAMPLE_GLOSSARY_SR: Record<string, string> = {
  zdravo: 'hi, hello (informal)',
  ćao: 'hi / bye (informal)',
  'ja sam': 'I am',
  sam: 'am (short form of biti)',
  si: 'you are (short form, informal)',
  je: 'is (short form)',
  kako: 'how',
  'kako se zoveš': 'what’s your name? (to a friend; lit. “how do you call yourself?”)',
  'kako si': 'how are you? (to a friend)',
  'zovem se': 'my name is (lit. “I call myself”)',
  'drago mi je': 'nice to meet you (lit. “it’s dear to me”)',
  hvala: 'thanks, thank you',
  dobro: 'well, good',
  'dobro sam': 'I’m fine',
  'laku noć': 'good night',
  'a ti': 'and you?',
};

/** English → Serbian hints for prompts written in English. */
export const SAMPLE_GLOSSARY_EN: Record<string, string> = {
  "i'm fine": 'dobro sam',
  "i'm": '(ja) sam',
  fine: 'dobro',
  thanks: 'hvala',
  'good night': 'laku noć',
};

export interface DemoUnit {
  title: string;
  subtitle: string;
  color: 'blue' | 'purple' | 'green' | 'orange';
  lessons: number;
}

export const SAMPLE_PATH: DemoUnit[] = [
  { title: 'Hello!', subtitle: 'Greet people, say your name', color: 'blue', lessons: 5 },
  { title: 'Who are you?', subtitle: 'Talk about yourself', color: 'purple', lessons: 5 },
  { title: 'Coffee, please', subtitle: 'Order at a café', color: 'green', lessons: 5 },
  { title: 'My family', subtitle: 'Talk about the people you love', color: 'orange', lessons: 5 },
];
