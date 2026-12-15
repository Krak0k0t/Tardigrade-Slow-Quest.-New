import { LocalizedText } from '../i18n/translations';
import { computeDenCozinessScore, denCozinessLevel } from './gameLogic';
import { GameSaveState } from './types';

interface AchievementDef {
  id: string;
  title: LocalizedText;
  hint: LocalizedText;
  check: (s: GameSaveState) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_diletant',
    title: { en: 'Amateur of the Year', ru: 'Дилетант года' },
    hint: {
      en: 'Lead an alien from three suns to working heresy.',
      ru: 'Довести пришельца с трёх солнц до работающей ереси.',
    },
    check: (s) => s.puzzles.ch5SusyaRehydrated === true,
  },
  {
    id: 'ach_first_try',
    title: { en: 'Not a Drop Wasted', ru: 'Ни капли лишней' },
    hint: {
      en: 'Solve the Three-Drop Problem without a single wrong placement.',
      ru: 'Решить «Задачу трёх капель» без единой неверной расстановки.',
    },
    check: (s) => s.puzzles.ch5ThreeDropsFirstTry === true,
  },
  {
    id: 'ach_quiet',
    title: { en: 'Barrel Evening', ru: 'Бочка-вечер' },
    hint: { en: 'Complete one Quiet Hour.', ru: 'Провести один Тихий час.' },
    check: (s) => s.puzzles.quietHourLastDay !== undefined,
  },
  {
    id: 'ach_synoptic',
    title: { en: 'Yard Forecaster', ru: 'Синоптик двора' },
    hint: {
      en: 'Witness all four weather fronts.',
      ru: 'Застать все четыре фронта погоды.',
    },
    check: (s) => (s.puzzles.weatherFrontsSeen?.length ?? 0) >= 4,
  },
  {
    id: 'arch_annals',
    title: { en: 'Full Fiber Catalog', ru: 'Полный каталог волокон' },
    hint: { en: 'Collect all 6 micro-relics.', ru: 'Собрать все 6 микро-реликвий.' },
    check: (s) => s.collectedRelicIds.length >= 6,
  },
  {
    id: 'ach_manor',
    title: { en: 'Moss Manor', ru: 'Мшистый особняк' },
    hint: {
      en: 'Reach the top coziness level in your den.',
      ru: 'Достичь высшего уровня уюта в своей норке.',
    },
    check: (s) => denCozinessLevel(computeDenCozinessScore(s)) === 'moss_manor',
  },
  {
    id: 'ach_monday',
    title: { en: 'The 501st Monday', ru: 'Пятьсот первый понедельник' },
    hint: { en: 'Visit your den 7 days in a row.', ru: 'Навещать норку 7 дней подряд.' },
    check: (s) => s.denStreak >= 7,
  },
  {
    id: 'ach_microcosm',
    title: { en: 'Microcosm', ru: 'Микрокосм' },
    hint: {
      en: 'Complete 5 photo challenge cards.',
      ru: 'Выполнить 5 карточек фото-заданий.',
    },
    check: (s) => (s.puzzles.photoCardsDone ?? 0) >= 5,
  },
  {
    id: 'ach_whispers',
    title: { en: 'Good Listener', ru: 'Шёпотчик' },
    hint: { en: 'Hear 25 ambient whispers.', ru: 'Услышать 25 шёпотов NPC.' },
    check: (s) => (s.puzzles.whispersHeard ?? 0) >= 25,
  },
  {
    id: 'ach_eight',
    title: { en: 'Eight of Eight', ru: 'Восемь из восьми' },
    hint: {
      en: 'Enter the greenhouse with all 8 legs.',
      ru: 'Войти в оранжерею со всеми восемью лапками.',
    },
    check: (s) => s.chapter === 6 && s.legsCount === 8,
  },
  {
    id: 'ach_finale',
    title: { en: 'Day 561', ru: 'День 561' },
    hint: {
      en: 'Hear the mist over the glasshouse.',
      ru: 'Услышать туман над оранжереей.',
    },
    check: (s) => s.completedGame === true,
  },
  {
    id: 'ach_ng',
    title: { en: 'The Moss Remembers', ru: 'Мох помнит' },
    hint: { en: 'Start a New Game+ as Bubble.', ru: 'Начать NG+ за Пузыря.' },
    check: (s) => s.ngPlusUnlocked === true && s.character === 'bubble',
  },
  {
    id: 'ach_far_edge',
    title: { en: 'Far-Edge Cartographer', ru: 'Картограф дальней кромки' },
    hint: {
      en: 'Read 2 Far-Edge Chronicles at the outer perimeter of the biomes.',
      ru: 'Прочесть 2 хроники дальней кромки на окраинах биомов.',
    },
    check: (s) => {
      const ids = s.completedInteractableIds;
      let count = 0;
      for (let i = 0; i < ids.length; i++) {
        if (ids[i].endsWith('_edge')) {
          count++;
          if (count >= 2) return true;
        }
      }
      return false;
    },
  },
  {
    id: 'ach_subsoil_healer',
    title: { en: 'Mycelium Webmaster', ru: 'Целитель подпочвы' },
    hint: {
      en: 'Awaken all mycelium spore nodes and cross the earthworm bridge in Ch. 8.',
      ru: 'Пробудите все узлы мицелия и перейдите мост червя в 8-й главе.',
    },
    check: (s) => s.puzzles.ch8SporeNodes >= 3 && s.puzzles.ch8WormBridge,
  },
  {
    id: 'ach_sky_glider',
    title: { en: 'Glasshouse Skylark', ru: 'Парящая под куполом' },
    hint: {
      en: 'Align all roof weathervanes and stardust prisms across Ch. 9–10.',
      ru: 'Настройте флюгеры и звёздные призмы крыши в главах 9–10.',
    },
    check: (s) => s.puzzles.ch9Vanes >= 3 && s.puzzles.ch10Prisms >= 3,
  },
  {
    id: 'ach_seasons_walked',
    title: { en: 'Four Seasons Walked', ru: 'Все четыре сезона' },
    hint: {
      en: 'Melt all frost ice lenses and meet Elder Tikhon at spring thaw (Ch. 12).',
      ru: 'Растопите ледяные линзы и встретьте Старейшину в весенней капели (гл. 12).',
    },
    check: (s) => s.puzzles.ch12IceLenses >= 3 && s.puzzles.ch12ElderSpring,
  },
  {
    id: 'ach_siphon_acoustician',
    title: { en: 'Siphon Acoustician', ru: 'Акустик сифона' },
    hint: {
      en: 'Tune all 3 copper siphon water-seal valves beneath the kitchen sink (Ch. 13).',
      ru: 'Откалибруйте все 3 клапана медного сифона на кухне (гл. 13).',
    },
    check: (s) => s.puzzles.ch13SiphonValves >= 3,
  },
  {
    id: 'ach_expansion_finale',
    title: { en: 'Day 742 · Three-Sun Legend', ru: 'День 742 · Легенда трёх солнц' },
    hint: {
      en: 'Complete the entire 14-chapter expedition through Three-Sun Sill Finale.',
      ru: 'Пройдите все 14 глав до Большого финала на Подоконнике трёх солнц.',
    },
    check: (s) => s.completedGame === true && s.puzzles.ch14ColonyAwakened === true,
  },
  {
    id: 'ach_all_relics_14',
    title: { en: 'Complete Micro-Museum (14/14)', ru: 'Полный микро-музей (14/14)' },
    hint: {
      en: 'Collect all 14 Human-World Micro-Relics across Chapters 1–14.',
      ru: 'Соберите все 14 артефактов Двуногих в главах 1–14.',
    },
    check: (s) => s.collectedRelicIds.length >= 14,
  },
];

const EMPTY_ACHIEVEMENT_IDS: string[] = [];

/** Evaluate all 19 achievements after any state transition; returns only newly unlocked IDs. */
export function evaluateAchievements(state: GameSaveState): {
  nextState: GameSaveState;
  newIds: string[];
} {
  const have = state.achievementIds ?? EMPTY_ACHIEVEMENT_IDS;
  let unlocked: string[] | null = null;
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const a = ACHIEVEMENTS[i];
    let alreadyHave = false;
    for (let j = 0; j < have.length; j++) {
      if (have[j] === a.id) {
        alreadyHave = true;
        break;
      }
    }
    if (!alreadyHave && a.check(state)) {
      if (!unlocked) unlocked = [];
      unlocked.push(a.id);
    }
  }
  if (!unlocked) return { nextState: state, newIds: EMPTY_ACHIEVEMENT_IDS };
  return {
    nextState: { ...state, achievementIds: [...have, ...unlocked] },
    newIds: unlocked,
  };
}
