// Pairs of real words that differ in one sound, for training the ear (Review → Similar sounds).
import type { NeuralVoice } from '../audio/clipKey.ts';

export interface SoundGroup {
  id: string;
  title: string;
  /** What to listen for. */
  tip: string;
  /**
   * The voices that keep the two sounds apart. Measured on the recordings: š/s, ž/z and č/c are
   * clear in both; č/ć and đ/dž are far enough apart only in Sophie's.
   */
  voices: NeuralVoice[];
  /** Word, meaning, word, meaning. */
  pairs: [string, string, string, string][];
}

const BOTH: NeuralVoice[] = ['sophie', 'nicholas'];

export const SOUNDS: SoundGroup[] = [
  {
    id: 's',
    title: 'š and s',
    tip: '**š** is dark, like *sh* in “ship”; **s** is sharp, like “sip”.',
    voices: BOTH,
    pairs: [
      ['naš', 'our', 'nas', 'us'],
      ['vaš', 'your', 'vas', 'you (whom)'],
      ['šala', 'a joke', 'sala', 'a hall'],
      ['šok', 'a shock', 'sok', 'juice'],
      ['kaša', 'porridge', 'kasa', 'a till'],
      ['šiti', 'to sew', 'siti', 'full (we, they)'],
      ['viši', 'taller', 'visi', 'it hangs'],
    ],
  },
  {
    id: 'z',
    title: 'ž and z',
    tip: '**ž** is like *s* in “measure”; **z** buzzes, like “zoo”.',
    voices: BOTH,
    pairs: [
      ['koža', 'skin', 'koza', 'a goat'],
      ['laže', 'he lies', 'laze', 'they crawl'],
      ['leži', 'he is lying down', 'lezi', 'lie down!'],
      ['žuri', 'he is in a hurry', 'zuri', 'he stares'],
      ['veže', 'he ties', 'veze', 'connections'],
    ],
  },
  {
    id: 'c',
    title: 'č and c',
    tip: '**č** is like *ch* in “chalk”; **c** is always *ts*, like the end of “cats”.',
    voices: BOTH,
    pairs: [
      ['reči', 'words', 'reci', 'say!'],
      ['čelo', 'a forehead', 'celo', 'whole'],
      ['oči', 'eyes', 'oci', 'fathers'],
      ['čar', 'charm', 'car', 'an emperor'],
      ['tuče', 'he beats', 'tuce', 'a dozen'],
    ],
  },
  {
    id: 'cj',
    title: 'č and ć',
    tip: '**ć** is softer and higher, almost *tj*, with the tongue flat behind the teeth; **č** is darker, with the tongue pulled back. Many Serbs hardly separate them, so don’t worry if you miss some.',
    voices: ['sophie'],
    pairs: [
      ['vrača', 'he tells fortunes', 'vraća', 'he gives back'],
      ['čela', 'foreheads', 'ćela', 'a bald head'],
      ['veče', 'evening', 'veće', 'bigger'],
      ['reči', 'words', 'reći', 'to say'],
      ['leči', 'he treats', 'leći', 'to lie down'],
      ['spavačica', 'a sleeper', 'spavaćica', 'a nightgown'],
    ],
  },
  {
    id: 'dj',
    title: 'đ and dž',
    tip: '**đ** is the soft one, close to *dj*; **dž** is like *j* in “jam”.',
    voices: ['sophie'],
    pairs: [
      ['đak', 'a pupil', 'džak', 'a sack'],
      ['đon', 'a sole', 'Džon', 'John'],
    ],
  },
  {
    id: 'lj',
    title: 'lj, nj and l, n',
    tip: '**lj** and **nj** are one sound each, like *gli* and *gn* in Italian “figlio” and “gnocchi”.',
    voices: BOTH,
    pairs: [
      ['bolje', 'better', 'bole', 'they hurt'],
      ['njega', 'him', 'nega', 'care'],
      ['volja', 'will', 'vola', 'an ox (whom)'],
    ],
  },
];
