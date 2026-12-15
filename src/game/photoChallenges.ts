import { LocalizedText } from '../i18n/translations';
import { WeatherFront } from './gameLogic';
import { ChapterId, GameSaveState } from './types';

export interface FrameMeta {
  subjectKind?: 'droplet' | 'baron' | 'susya' | 'tikhon_tun' | 'none';
  subjectShare?: number; // fraction of frame occupied (0..1)
  chapter?: ChapterId;
  isTun?: boolean;
  eraActive?: boolean;
  weather?: WeatherFront;
}

export interface PhotoChallengeDef {
  id: string;
  title: LocalizedText;
  hint: LocalizedText;
  check: (m: FrameMeta) => boolean;
}

export const PHOTO_CHALLENGES: PhotoChallengeDef[] = [
  {
    id: 'ph_dew_sky',
    title: { en: 'Sky in a Drop', ru: 'Небо в капле' },
    hint: {
      en: 'Frame a glowing droplet up close (>25% of view).',
      ru: 'Поймайте каплю крупным планом (>25% кадра).',
    },
    check: (m) => m.subjectKind === 'droplet' && (m.subjectShare ?? 0) > 0.25,
  },
  {
    id: 'ph_baron',
    title: { en: 'Catch Baron in Frame', ru: 'Поймай Барона в кадр' },
    hint: {
      en: 'Photograph Baron’s continent in Ch. 4 up close.',
      ru: 'Снимите просторы Барона в 4-й главе крупным планом.',
    },
    check: (m) => m.subjectKind === 'baron' && (m.subjectShare ?? 0) > 0.3,
  },
  {
    id: 'ph_susya_rise',
    title: { en: 'Susya at Sunrise', ru: 'Суся на восходе' },
    hint: {
      en: 'Snap Susya on the Ch. 5 sill during an active Chaotic Era.',
      ru: 'Снимите Сусю на подоконнике 5-й главы во время Хаотической эры.',
    },
    check: (m) => m.subjectKind === 'susya' && m.eraActive === true,
  },
  {
    id: 'ph_tun_selfie',
    title: { en: 'Tun Selfie', ru: 'Селфи в бочке' },
    hint: {
      en: 'Curl into Tun (T) and snap a close-up portrait.',
      ru: 'Свернитесь в бочку (T) и сделайте крупное селфи.',
    },
    check: (m) => m.isTun === true && m.subjectKind === 'tikhon_tun',
  },
  {
    id: 'ph_gutter_rainbow',
    title: { en: 'Gutter Rainbow', ru: 'Радуга в водостоке' },
    hint: {
      en: 'Take a photo in Ch. 2 while a Rain front blows through the gutter.',
      ru: 'Снимите кадр в 2-й главе во время дождливого фронта.',
    },
    check: (m) => m.chapter === 2 && m.weather === 'rain',
  },
  {
    id: 'ph_mycelium_glow',
    title: { en: 'Spore Cathedral', ru: 'Собор светящихся спор' },
    hint: {
      en: 'Photograph the subterranean mycelium network in Ch. 7 or Ch. 8.',
      ru: 'Снимите подземную сеть мицелия в 7-й или 8-й главе.',
    },
    check: (m) => m.chapter === 7 || m.chapter === 8,
  },
  {
    id: 'ph_roof_updraft',
    title: { en: 'Skylight Soaring', ru: 'Над стеклянной крышей' },
    hint: {
      en: 'Capture a high-altitude vista from the conservatory roof in Ch. 9 or Ch. 10.',
      ru: 'Сделайте кадр со стеклянной крыши или купола в 9–10 главах.',
    },
    check: (m) => m.chapter === 9 || m.chapter === 10,
  },
  {
    id: 'ph_frost_thaw',
    title: { en: 'Crystal & Thaw', ru: 'Иней и капель' },
    hint: {
      en: 'Snap a seasonal frame during Autumn Leaf-Fall or First Frost (Ch. 11–12).',
      ru: 'Запечатлейте листопад или первый иней (главы 11–12).',
    },
    check: (m) => m.chapter === 11 || m.chapter === 12,
  },
  {
    id: 'ph_three_suns_astrolabe',
    title: { en: 'Three Brass Suns', ru: 'Астролябия Трёх Солнц' },
    hint: {
      en: 'Photograph Kitchen II or the Three-Sun Sill Finale in Ch. 13 or Ch. 14.',
      ru: 'Снимите медный сифон или Подоконник трёх солнц (главы 13–14).',
    },
    check: (m) => m.chapter === 13 || m.chapter === 14,
  },
];

function activeChallengeStartIndex(dayCount: number): number {
  return Math.floor(
    Math.abs(Math.sin(dayCount * 13.37) * 43758.5453) % PHOTO_CHALLENGES.length
  );
}

/** Deterministic 3 daily photo challenge cards seeded by dayCount. */
export function activePhotoChallenges(dayCount: number): PhotoChallengeDef[] {
  const len = PHOTO_CHALLENGES.length;
  const start = activeChallengeStartIndex(dayCount);
  return [
    PHOTO_CHALLENGES[start],
    PHOTO_CHALLENGES[(start + 1) % len],
    PHOTO_CHALLENGES[(start + 2) % len],
  ];
}

export function submitPhoto(
  state: GameSaveState,
  dayCount: number,
  meta: FrameMeta
): {
  nextState: GameSaveState;
  completedId: string | null;
} {
  const len = PHOTO_CHALLENGES.length;
  const start = activeChallengeStartIndex(dayCount);
  const doneIds = state.puzzles.photoDoneIds;
  let matchedCard: PhotoChallengeDef | null = null;
  for (let i = 0; i < 3; i++) {
    const c = PHOTO_CHALLENGES[(start + i) % len];
    let alreadyDone = false;
    if (doneIds) {
      for (let j = 0; j < doneIds.length; j++) {
        if (doneIds[j] === c.id) {
          alreadyDone = true;
          break;
        }
      }
    }
    if (!alreadyDone && c.check(meta)) {
      matchedCard = c;
      break;
    }
  }
  if (!matchedCard) return { nextState: state, completedId: null };
  return {
    nextState: {
      ...state,
      dustCount: state.dustCount + 1,
      puzzles: {
        ...state.puzzles,
        photoDoneDay: dayCount,
        photoDoneIds: doneIds ? [...doneIds, matchedCard.id] : [matchedCard.id],
        photoCardsDone: (state.puzzles.photoCardsDone ?? 0) + 1,
      },
    },
    completedId: matchedCard.id,
  };
}
