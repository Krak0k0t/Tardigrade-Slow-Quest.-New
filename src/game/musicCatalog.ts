import { ChapterId, LanguageCode } from './types';

const rawBase =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
    ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL!
    : './';
const AUDIO_BASE = `${rawBase.endsWith('/') ? rawBase : `${rawBase}/`}audio/`;

function buildTrackUrls(oggFile: string): { url: string } {
  return {
    url: `${AUDIO_BASE}${encodeURIComponent(oggFile)}`,
  };
}

export interface MusicTrackDef {
  id: string;
  fileName: string;
  url: string;
  title: {
    en: string;
    ru: string;
  };
  mood: {
    en: string;
    ru: string;
  };
  chapters: ChapterId[];
}

export const MUSIC_TRACKS: MusicTrackDef[] = [
  {
    id: 'tiny_adventures',
    fileName: 'Tiny Adventures.ogg',
    ...buildTrackUrls('Tiny Adventures.ogg'),
    title: {
      en: 'Tiny Steps on Giant Moss',
      ru: 'Крошечные шаги по великому мху',
    },
    mood: {
      en: 'Roof Moss · Dawn',
      ru: 'Крышный мох · Рассвет',
    },
    chapters: [1],
  },
  {
    id: 'flower_garden',
    fileName: 'The Flower Garden.ogg',
    ...buildTrackUrls('The Flower Garden.ogg'),
    title: {
      en: 'Moonlit Petals of the Garden',
      ru: 'Лунные лепестки сада',
    },
    mood: {
      en: 'Dew & Blossoms',
      ru: 'Ночная роса',
    },
    chapters: [1, 6],
  },
  {
    id: 'microscopic',
    fileName: 'Microscopic.ogg',
    ...buildTrackUrls('Microscopic.ogg'),
    title: {
      en: '0.5 mm Beneath the Dew',
      ru: 'Полмиллиметра под росой',
    },
    mood: {
      en: 'Macro Lens · Calm',
      ru: 'Макро-мир · Покой',
    },
    chapters: [2, 3],
  },
  {
    id: 'microcosm',
    fileName: 'Microcosm.ogg',
    ...buildTrackUrls('Microcosm.ogg'),
    title: {
      en: 'Cathedral Inside a Drop',
      ru: 'Собор внутри одной капли',
    },
    mood: {
      en: 'Stillness · Cryptobiosis',
      ru: 'Тихое созерцание',
    },
    chapters: [3, 5],
  },
  {
    id: 'flower_garden_2',
    fileName: 'The Flower Garden 2.ogg',
    ...buildTrackUrls('The Flower Garden 2.ogg'),
    title: {
      en: 'Echoes Under Conservatory Glass',
      ru: 'Эхо под стеклом оранжереи',
    },
    mood: {
      en: 'Greenhouse Oasis',
      ru: 'Дыхание оранжереи',
    },
    chapters: [6],
  },
  {
    id: 'demiurge_3',
    fileName: 'Demiurge3.ogg',
    ...buildTrackUrls('Demiurge3.ogg'),
    title: {
      en: 'Architect of the Silent Moss',
      ru: 'Демиург тихого мха',
    },
    mood: {
      en: 'Ancient Micro-World',
      ru: 'Древний микромир',
    },
    chapters: [5],
  },
  {
    id: 'gods_of_battle',
    fileName: 'Gods of Battle.ogg',
    ...buildTrackUrls('Gods of Battle.ogg'),
    title: {
      en: 'Thunder Over Baron’s Fur',
      ru: 'Гром над шерстью Барона',
    },
    mood: {
      en: 'Storm & Rapids',
      ru: 'Шторм и поток',
    },
    chapters: [2, 4],
  },
];

export function clampTrackIndex(index: number, total = MUSIC_TRACKS.length): number {
  if (total <= 0) return 0;
  const mod = index % total;
  return mod < 0 ? mod + total : mod;
}

export function getNextTrackIndex(currentIndex: number, total = MUSIC_TRACKS.length): number {
  return clampTrackIndex(currentIndex + 1, total);
}

export function getPrevTrackIndex(currentIndex: number, total = MUSIC_TRACKS.length): number {
  return clampTrackIndex(currentIndex - 1, total);
}

export function pickRandomTrackIndex(
  total = MUSIC_TRACKS.length,
  excludeIndex?: number,
  rng: () => number = Math.random
): number {
  if (total <= 1) return 0;
  const sample = Math.min(total - 1, Math.max(0, Math.floor(rng() * total)));
  if (excludeIndex !== undefined && sample === clampTrackIndex(excludeIndex, total)) {
    return (sample + 1) % total;
  }
  return sample;
}

export function createShuffledTrackOrder(
  total = MUSIC_TRACKS.length,
  rng: () => number = Math.random,
  avoidFirstIndex?: number
): number[] {
  if (total <= 0) return [];
  const order: number[] = [];
  for (let i = 0; i < total; i++) {
    order.push(i);
  }
  for (let i = total - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  if (
    total > 1 &&
    avoidFirstIndex !== undefined &&
    order[0] === clampTrackIndex(avoidFirstIndex, total)
  ) {
    const swapIdx = 1 + Math.min(total - 2, Math.max(0, Math.floor(rng() * (total - 1))));
    const tmp = order[0];
    order[0] = order[swapIdx];
    order[swapIdx] = tmp;
  }
  return order;
}

export function getTrackDisplayTitle(track: MusicTrackDef, lang: LanguageCode): string {
  return lang === 'ru' || lang === 'uk' ? track.title.ru : track.title.en;
}

export function getTrackMoodLabel(track: MusicTrackDef, lang: LanguageCode): string {
  return lang === 'ru' || lang === 'uk' ? track.mood.ru : track.mood.en;
}
