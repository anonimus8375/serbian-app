// How the main characters look, as the story describes them (docs/story.md).
// Anyone not listed gets the plain face of their colour.

export interface Look {
  hair?: string;
  glasses?: boolean;
  moustache?: boolean;
}

const GREY = '#c3c6d0';
const BLONDE = '#e3b65c';
const BLACK = '#23222b';

const LOOKS: Record<string, Look> = {
  una: { hair: BLONDE },
  ana: { hair: BLONDE },
  jelena: { hair: BLACK },
  sara: { hair: BLACK, glasses: true },
  nenad: { hair: '#6f7079', moustache: true },
  duda: { hair: GREY, glasses: true },
  sveta: { hair: GREY, moustache: true },
};

export function lookOf(characterId: string): Look {
  return LOOKS[characterId] ?? {};
}
