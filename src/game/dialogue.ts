import { LocalizedText } from '../i18n/translations';
import { GameSaveState, NpcKind } from './types';

export interface DialogueChoice {
  id: string;
  label: LocalizedText;
  next: string;
}

export interface DialogueNode {
  id: string;
  speaker: NpcKind | 'tikhon';
  text: LocalizedText;
  choices?: DialogueChoice[];
  next?: string;
  /** Quest milestones recorded upon entering/advancing this node. */
  step?: 'susyaMet' | 'eraDone' | 'dropsDone' | 'susyaDone' | 'susyaStayed';
}

export const SUSYA_DIALOGUE: Record<string, DialogueNode> = {
  s_bundle_1: {
    id: 's_bundle_1',
    speaker: 'sushen',
    step: 'susyaMet',
    text: {
      en: 'Psss... Don’t burn me. Last time someone almost filed me under “Useful Fibers”.',
      ru: 'Пссс... Не сжигай меня. В прошлый раз меня чуть не занесли в каталог «Полезные волокна».',
    },
    next: 's_bundle_2',
  },
  s_bundle_2: {
    id: 's_bundle_2',
    speaker: 'sushen',
    text: {
      en: 'Dry. COLD. The sun could rise any second. Or three times. Is anything here predictable?!',
      ru: 'Сухо. ХОЛОДНО. Солнце может взойти в любую секунду. Или три раза. Тут вообще хоть что-то предсказуемо?!',
    },
    next: 's_drop_accident',
  },
  s_drop_accident: {
    id: 's_drop_accident',
    speaker: 'sushen',
    text: {
      en: 'What are you DOING?! ...Oh no. Oh no no no. I’m unfolding. The sun rose THREE times this morning! How does anyone survive here?!',
      ru: 'Ты ЧТО делаешь?! ...О нет. О нет-нет-нет. Я разворачиваюсь. Солнце всходило ТРИЖДЫ за утро! Как тут выжить?!',
    },
    next: 's_choice_era',
  },
  s_choice_era: {
    id: 's_choice_era',
    speaker: 'tikhon',
    text: {
      en: 'Curl back up. / Or: hide behind me. Either way — Tuesday.',
      ru: 'Свернись обратно. / Или: прячься за мной. В любом случае — вторник.',
    },
    choices: [
      { id: 'c_curl', label: { en: 'Curl back up', ru: 'Свернись обратно' }, next: 's_coach_1' },
      { id: 'c_hide', label: { en: 'Hide behind me', ru: 'Прячься за мной' }, next: 's_coach_1' },
    ],
  },
  s_coach_1: {
    id: 's_coach_1',
    speaker: 'sushen',
    text: {
      en: 'What is this... folding? You just tucked all eight legs in and FELL ASLEEP?!',
      ru: 'Что это за... сворачивание? Ты просто сложила все восемь лапок и УСНУЛА?!',
    },
    next: 's_coach_2',
  },
  s_coach_2: {
    id: 's_coach_2',
    speaker: 'sushen',
    text: {
      en: 'Wait... The sun passed right over us. Twice. And you didn’t even notice?',
      ru: 'Подожди... Солнце прошло прямо над нами. Дважды. И ты даже не заметила?',
    },
    next: 's_coach_3',
  },
  s_coach_3: {
    id: 's_coach_3',
    speaker: 'sushen',
    text: {
      en: 'I’m writing this down. “The water bear sleeps beneath three suns. The annals are in shock.”',
      ru: 'Я записываю. «Тихоходка спит под тремя солнцами. Анналы в шоке».',
    },
    next: 's_era_done',
  },
  s_era_done: {
    id: 's_era_done',
    speaker: 'sushen',
    step: 'eraDone',
    text: {
      en: 'Three chaotic eras in a row. No warehouse. No orchestra. ...Maybe the orchestra IS needed? No?',
      ru: 'Три хаотические эры подряд. Без склада. Без оркестра. ...Может, оркестр всё-таки нужен? Нет?',
    },
    next: 's_puzzle_intro',
  },
  s_puzzle_intro: {
    id: 's_puzzle_intro',
    speaker: 'sushen',
    text: {
      en: 'Unfolding is a sacred ritual! An era with one moon, an orchestra of a hundred cilia, precise math... why are you just picking up dewdrops?!',
      ru: 'Разворачивание — сакральный ритуал! Эра с одной луной, оркестр из ста ресничек, точный расчёт... почему ты просто берёшь капли?!',
    },
    next: 's_finale',
  },
  s_finale: {
    id: 's_finale',
    speaker: 'sushen',
    step: 'dropsDone',
    text: {
      en: 'It worked. No orchestra. No warehouse. I will record this in the annals as heresy. Working heresy. So... your whole planet is one stable puddle, and you STILL dry out? For fun?!',
      ru: 'Сработало. Без оркестра. Без склада. Запишу в анналы как ересь. Работающую ересь. Так... вся ваша планета — одна стабильная лужа, и вы ВСЁ РАВНО сушитесь? По приколу?!',
    },
    choices: [
      { id: 'c_stay', label: { en: 'Stay here', ru: 'Останься' }, next: 's_finale_stay' },
      {
        id: 'c_go',
        label: { en: 'The world is bigger than one puddle', ru: 'Мир больше одной лужи' },
        next: 's_finale_go',
      },
    ],
  },
  s_finale_stay: {
    id: 's_finale_stay',
    speaker: 'sushen',
    step: 'susyaStayed',
    text: {
      en: 'Fine. The sill. But only until the first stable era. ...How do I tell it IS stable?',
      ru: 'Хорошо. Подоконник. Но только до первой стабильной эры. ...Как понять, что она стабильная?',
    },
    next: 's_idle_ambient',
  },
  s_finale_go: {
    id: 's_finale_go',
    speaker: 'sushen',
    step: 'susyaDone',
    text: {
      en: 'Four light-years, to learn that somewhere beings dry out for pleasure. Not a wasted trip.',
      ru: 'Четыре световых года, чтобы узнать, что где-то сушатся для удовольствия. Летела же не зря.',
    },
    next: 's_idle_ambient',
  },
  s_idle_ambient: {
    id: 's_idle_ambient',
    speaker: 'sushen',
    step: 'susyaDone',
    text: {
      en: 'Still one sun. Still suspicious. Ask me tomorrow, I will have a new complaint.',
      ru: 'Всё ещё одно солнце. Всё ещё подозрительно. Спроси завтра — будет новая жалоба.',
    },
  },
};

/** Single source of truth for resolving where Susya's dialogue starts from current save state. */
export function resolveSusyaDialogueEntry(state: GameSaveState): string {
  const p = state.puzzles;
  if (p.ch5SusyaRehydrated) return 's_idle_ambient';
  if (p.ch5ThreeDropsPlaced) return 's_finale';
  if (p.ch5SushenMet && (p.ch5ChaoticErasSurvived ?? 0) >= 3) return 's_era_done';
  if (p.ch5SushenMet) return 's_coach_1';
  return 's_bundle_1';
}

export interface DialogueAdvance {
  nextState: GameSaveState;
  nextNodeId: string | null;
}

export function advanceDialogue(
  state: GameSaveState,
  nodeId: string,
  choiceId?: string
): DialogueAdvance {
  const node = SUSYA_DIALOGUE[nodeId];
  if (!node) return { nextState: state, nextNodeId: null };

  let nextId: string | undefined;
  if (node.choices?.length) {
    const choice = node.choices.find((c) => c.id === choiceId) ?? node.choices[0];
    nextId = choice.next;
  } else {
    nextId = node.next;
  }

  let nextState = state;
  const step = node.step;
  const targetStep = nextId ? SUSYA_DIALOGUE[nextId]?.step : undefined;

  const applyStep = (
    cur: GameSaveState,
    s: NonNullable<DialogueNode['step']>
  ): GameSaveState => {
    const p = { ...cur.puzzles };
    let unlockedPatterns = cur.unlockedPatterns;
    let unlockedBestiary = cur.unlockedBestiary;
    let diary = cur.diary;
    const now = Date.now();

    const addDiaryOnce = (entryId: string, key: string, dayOffset = 0) => {
      if (!diary.some((d) => d.id === entryId || d.titleKey === key)) {
        diary = [
          {
            id: entryId,
            day: cur.dayCount + dayOffset,
            chapter: cur.chapter,
            titleKey: key,
            textKey: key,
            timestamp: now + dayOffset,
          },
          ...diary,
        ];
      }
    };

    if (s === 'susyaMet') {
      p.ch5SushenMet = true;
      if (!unlockedBestiary.includes('trisolaran_susya')) {
        unlockedBestiary = [...unlockedBestiary, 'trisolaran_susya'];
      }
      addDiaryOnce(`entry_triso_intro_${cur.dayCount}`, 'diary_triso_intro', 0);
    }
    if (s === 'eraDone') {
      p.ch5ChaoticErasSurvived = Math.max(p.ch5ChaoticErasSurvived ?? 0, 3);
      addDiaryOnce(`entry_triso_tun_${cur.dayCount}`, 'diary_triso_tun', 1);
    }
    if (s === 'dropsDone') {
      p.ch5ThreeDropsPlaced = true;
    }
    if (s === 'susyaDone' || s === 'susyaStayed') {
      p.ch5SusyaRehydrated = true;
      if (s === 'susyaStayed') {
        p.ch5SusyaStayed = true;
      }
      if (!unlockedPatterns.includes('chaotic_era')) {
        unlockedPatterns = [...unlockedPatterns, 'chaotic_era'];
      }
      if (!unlockedBestiary.includes('trisolaran_susya')) {
        unlockedBestiary = [...unlockedBestiary, 'trisolaran_susya'];
      }
      addDiaryOnce(`entry_triso_farewell_${cur.dayCount}`, 'diary_triso_farewell', 2);
    }

    return {
      ...cur,
      puzzles: p,
      unlockedPatterns,
      unlockedBestiary,
      diary,
    };
  };

  if (step) {
    nextState = applyStep(nextState, step);
  }
  if (targetStep && targetStep !== step && !choiceId && node.choices === undefined) {
    // Only record target step immediately when a terminal choice leads directly into a completion leaf
  }
  if (nextId && SUSYA_DIALOGUE[nextId]?.step && node.choices?.length) {
    // Choosing stay/go in s_finale immediately unlocks reward step from the leaf node
    const leafStep = SUSYA_DIALOGUE[nextId].step;
    if (leafStep) {
      nextState = applyStep(nextState, leafStep);
    }
  }

  return { nextState, nextNodeId: nextId ?? null };
}
