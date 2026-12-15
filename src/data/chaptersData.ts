import { LocalizedText } from '../i18n/translations';
import { ChapterId, DorsalPattern } from '../game/types';

export interface BestiaryDef {
  id: string;
  name: LocalizedText;
  fact: LocalizedText;
  joke: LocalizedText;
}

export const BESTIARY_DATA: BestiaryDef[] = [
  {
    id: 'tardigrade',
    name: { en: 'Tikhon (Tardigrade)', ru: 'Тихон (Тихоходка)' },
    fact: {
      en: 'A microscopic eight-legged water bear that synthesizes trehalose to survive drought, frost, and vacuum in Tun state.',
      ru: 'Микроскопический восьминогий зверь, вырабатывающий трегалозу, чтобы пережить засуху, мороз и вакуум в виде бочки.',
    },
    joke: {
      en: 'Weighs less than a speck of dust, yet keeps a 500-day mental diary like a Victorian explorer.',
      ru: 'Весит меньше пылинки, но ведёт ментальный дневник так серьёзно, будто открывает Антарктиду.',
    },
  },
  {
    id: 'moss',
    name: { en: 'Bryophyte Roof Moss', ru: 'Крышный мох' },
    fact: {
      en: 'Spongy miniature forests holding morning dew between overlapping emerald leaflets.',
      ru: 'Губчатые мини-леса, удерживающие утреннюю росу между изумрудными листочками.',
    },
    joke: {
      en: 'Panics with joy whenever it rains, then forgets everything three sunny days later.',
      ru: 'Впадает в панику счастья от каждого дождя, а через три солнечных дня всё забывает.',
    },
  },
  {
    id: 'rotifer_bubble',
    name: { en: 'Bubble (Rotifer)', ru: 'Пузырь (Коловратка)' },
    fact: {
      en: 'A wheel-animalcule using twin rotating ciliary crowns to swim briskly and filter algae.',
      ru: 'Коловратка, использующая два вращающихся венчика ресничек для быстрого плавания и фильтрации водорослей.',
    },
    joke: {
      en: 'Has told the story of "The Great Tuesday Flood" thirty times today; no two versions share a single fact.',
      ru: 'Рассказал о «Великом Потопе» уже тридцать раз за день — ни одна деталь ни разу не совпала.',
    },
  },
  {
    id: 'snail_umo',
    name: { en: 'Snail Umo', ru: 'Улитка Умо' },
    fact: {
      en: 'A tiny pond snail carrying a spiral calcium-carbonate shop on her back.',
      ru: 'Крошечная прудовая улитка, несущая на спине спиральный торговый ларёк из карбоната кальция.',
    },
    joke: {
      en: 'Moves at 0.001 km/h yet somehow always arrives at the next chapter before you do.',
      ru: 'Ползёт со скоростью метр в неделю, но почему-то всегда оказывается в следующей главе раньше тебя.',
    },
  },
  {
    id: 'daphnia',
    name: { en: 'Dunya (Daphnia)', ru: 'Дуня (Дафния)' },
    fact: {
      en: 'A translucent water flea propelled by jerky hops of its branched second antennae.',
      ru: 'Полупрозрачный рачок, прыгающий рывками при помощи ветвистых усиков-антенн.',
    },
    joke: {
      en: 'Has approximately 14 thoughts per second, 13 of which are "IS IT NOON YET?!"',
      ru: 'Думает четырнадцать мыслей в секунду, тринадцать из которых: «УЖЕ ПОЛДЕНЬ?!»',
    },
  },
  {
    id: 'flea',
    name: { en: 'Baron’s Flea Collective', ru: 'Блохи-разбойники Барона' },
    fact: {
      en: 'Wingless acrobats navigating dense canine fur forests via elastic resilin leg springs.',
      ru: 'Бескрылые акробаты, скачущие по шерстяным джунглям за счёт упругих пружинок резилина в лапках.',
    },
    joke: {
      en: 'Not actually villains—just loud neighbors who respond surprisingly well to polite leg-petting treaties.',
      ru: 'Совсем не злодеи, просто шумные соседи, с которыми легко договориться о поглаживании отросших лапок.',
    },
  },
  {
    id: 'mite_semyon',
    name: { en: 'Semyon the Dust Mite', ru: 'Клещ Семён' },
    fact: {
      en: 'An armored arachnid philosopher thriving in dry floor crevices beneath kitchen appliances.',
      ru: 'Панцирный философ, обитающий в сухой пыли под кухонными шкафами и холодильником.',
    },
    joke: {
      en: 'His deepest puzzle requires literally doing nothing while the kitchen hums.',
      ru: 'Его самая сложная головоломка — буквально ничего не делать, пока гудит холодильник.',
    },
  },
  {
    id: 'elder_tikhon',
    name: { en: 'Elder Tikhon', ru: 'Старейшина Тихон-старшая' },
    fact: {
      en: 'An ancient tardigrade who survived decades curled inside a dry greenhouse Tun.',
      ru: 'Древняя тихоходка, пережившая десятилетия в сухой бочке на листе оранжереи.',
    },
    joke: {
      en: 'Proof that almost every tardigrade ends up named some variation of Tikhon.',
      ru: 'Живое доказательство того, что почти всех тихоходок в итоге зовут примерно одинаково.',
    },
  },
  {
    id: 'trisolaran_susya',
    name: { en: 'Susya the Dehydrated', ru: 'Суся (Трисоляранин)' },
    fact: {
      en: 'An alien from a three-sun world who folds into dry fiber for chaotic eras and cannot wake up without help.',
      ru: 'Пришелец из мира трёх солнц: сворачивается в сухое волокно на время хаотических эр и просыпается только с чужой помощью.',
    },
    joke: {
      en: 'Flew four light-years to learn that local water bears do this recreationally every Tuesday.',
      ru: 'Летел четыре световых года, чтобы узнать, что местные тихоходки делают это по вторникам просто для удовольствия.',
    },
  },
  {
    id: 'mycelium_web',
    name: { en: 'Luminous Soil Mycelium', ru: 'Светящийся мицелий' },
    fact: {
      en: 'Underground fungal hyphae that trade mineral nutrients and capillary moisture between deep garden roots.',
      ru: 'Подземные нити грибницы, обменивающие минералы и капиллярную влагу между корнями сада.',
    },
    joke: {
      en: 'Essentially the internet of the dirt—except nobody argues in the comments below five centimeters.',
      ru: 'По сути почвенный интернет — только в комментариях на глубине пяти сантиметров никто не спорит.',
    },
  },
  {
    id: 'peat_worm',
    name: { en: 'Patriarch Earthworm', ru: 'Патриарх Торфяной Червь' },
    fact: {
      en: 'Aerates compacted humus tunnels with smooth circular muscles and a glistening hydrostatic skeleton.',
      ru: 'Рыхлит плотный перегной с помощью кольцевых мышц и блестящего гидростатического скелета.',
    },
    joke: {
      en: 'Serves as an accidental subway bridge every time he naps across a root chasm.',
      ru: 'Работает бесплатным мостом метро каждый раз, когда засыпает поперёк корня.',
    },
  },
  {
    id: 'trisolaran_scout',
    name: { en: 'Second Star-Scout (Roof Dome)', ru: 'Второй звёздный разведчик' },
    fact: {
      en: 'A fellow trisolaran observer stationed atop the conservatory skylight to track local single-sun predictability.',
      ru: 'Второй наблюдатель с Трёх Солнц, устроившийся на куполе оранжереи следить за подозрительно стабильным светилом.',
    },
    joke: {
      en: 'Gave up calibrating astronomical brass after seeing one sparrow scatter twenty dew prisms.',
      ru: 'Бросил калибровать латунный телескоп после того, как воробей сдул двадцать капельных призм.',
    },
  },
  {
    id: 'springtail_courier',
    name: { en: 'Frost-Garden Springtail', ru: 'Зимняя ногохвостка' },
    fact: {
      en: 'Tiny hexapod propelled across snow and frozen moss via a spring-loaded furcula tail.',
      ru: 'Крошечная шестиногая жительница сада, прыгающая по инею при помощи хвостовой вилки-пружины.',
    },
    joke: {
      en: 'Treats January hoarfrost as an extreme winter sports resort.',
      ru: 'Воспринимает январский иней как горнолыжный курорт повышенной сложности.',
    },
  },
];

export interface ShopPatternDef {
  id: DorsalPattern;
  name: LocalizedText;
  desc: LocalizedText;
  cost: number;
  swatch: string;
}

export const SHOP_PATTERNS: ShopPatternDef[] = [
  {
    id: 'moss_stripes',
    name: { en: 'Emerald Moss Stripes', ru: 'Изумрудные полоски мха' },
    desc: { en: 'Velvety bryophyte camouflage', ru: 'Бархатный узор крышного мха' },
    cost: 2,
    swatch: '#4ade80',
  },
  {
    id: 'dew_spots',
    name: { en: 'Morning Dew Polka', ru: 'Капельки росы' },
    desc: { en: 'Iridescent pearl droplets along the cuticle', ru: 'Переливчатые жемчужины на спинке' },
    cost: 3,
    swatch: '#38bdf8',
  },
  {
    id: 'golden_amber',
    name: { en: 'Trehalose Amber', ru: 'Трегалозный янтарь' },
    desc: { en: 'Warm sunlit honey carapace sheen', ru: 'Тёплый медовый блеск панциря' },
    cost: 4,
    swatch: '#f59e0b',
  },
  {
    id: 'starlight',
    name: { en: 'Greenhouse Mist Glow', ru: 'Оранжерейное сияние' },
    desc: { en: 'Bioluminescent spore dust motif', ru: 'Узор из светящихся спор' },
    cost: 5,
    swatch: '#c084fc',
  },
  {
    id: 'mother_of_pearl',
    name: { en: 'Umo’s Mother-of-Pearl Shell', ru: 'Перламутровый панцирь Умо' },
    desc: {
      en: 'Secret relic-master iridescence (Find all 6 Micro-Relics)',
      ru: 'Тайный перелив панциря (Соберите все 6 артефактов)',
    },
    cost: 0,
    swatch: '#e0f2fe',
  },
  {
    id: 'chaotic_era',
    name: { en: 'Chaotic Era Stripes', ru: 'Полосы хаотической эры' },
    desc: {
      en: 'Trembling gift from a three-sun world (Rehydrate Susya)',
      ru: 'Дрожащий подарок из мира трёх солнц (Разверните Сусю)',
    },
    cost: 0,
    swatch: '#ffc04d',
  },
  {
    id: 'mycelium_glow',
    name: { en: 'Mycelial Biophos', ru: 'Биофос мицелия' },
    desc: {
      en: 'Cyan fungal veins pulsing softly in subterranean dark',
      ru: 'Бирюзовые нити грибницы, сияющие в подземной тишине',
    },
    cost: 6,
    swatch: '#2dd4bf',
  },
  {
    id: 'sky_prism',
    name: { en: 'Skylight Prism Sheen', ru: 'Призма верхнего стекла' },
    desc: {
      en: 'Refractive conservatory glass rainbow across dorsal plates',
      ru: 'Радужный преломляющий отблеск оранжерейного купола',
    },
    cost: 7,
    swatch: '#60a5fa',
  },
  {
    id: 'frost_crystal',
    name: { en: 'January Hoarfrost Lace', ru: 'Морозное кружево' },
    desc: {
      en: 'Crystalline winter lattice shimmering against thawed moss',
      ru: 'Кристаллическая вязь первого инея поверх панциря',
    },
    cost: 8,
    swatch: '#bae6fd',
  },
  {
    id: 'solar_astrolabe',
    name: { en: 'Three-Sun Astrolabe Mantle', ru: 'Мантия астролябии Трёх Солнц' },
    desc: {
      en: 'Grand expedition sheen (Collect 14 Relics or finish Ch. 14)',
      ru: 'Награда большой одиссеи (14 артефактов или финал 14-й главы)',
    },
    cost: 0,
    swatch: '#facc15',
  },
];

export const DIARY_TEXTS: Record<string, { title: LocalizedText; text: LocalizedText }> = {
  diary_wake_title: {
    title: { en: 'Day 412 · Awakening on the Roof', ru: 'День 412 · Пробуждение на крыше' },
    text: {
      en: 'Three years in a dry Tun barrel, and the moss looks smaller than I remember. Today I dislike drought, wind, and existential loneliness—in that order. Time to find the legendary Greenhouse.',
      ru: 'Три года в сухой бочке, а мох вокруг будто просел. Сегодня я не люблю засуху, ветер и одиночество. Говорят, на дальнем берегу есть Оранжерея, где вода по расписанию.',
    },
  },
  diary_badday_title: {
    title: { en: 'A Bad Day (Three Weeks Later)', ru: 'Плохой день (три недели спустя)' },
    text: {
      en: 'I dried out completely and curled into a Tun without asking anyone’s permission. Woke up three weeks later in a fresh drop of moisture. Dignified? Hardly. Alive? Entirely.',
      ru: 'Я опять пересохла и свернулась в бочку. Проснулась три недели спустя в свежей капле. Достоинство пострадало, но лапки все на месте.',
    },
  },
  diary_ch2_title: {
    title: { en: 'Day 415 · Catapulted Down the Gutter', ru: 'День 415 · Сплав по водостоку' },
    text: {
      en: 'Rain arrived like an avalanche of glass boulders. I curled into a Tun and rode a birch leaf straight into the tin gutter river. All eight legs accounted for. Mostly.',
      ru: 'Ливень обрушился лавиной стеклянных валунов. Я свернулась в бочку и скатилась по водостоку на листе-плоту. Цела. Лапки все восемь. Почти.',
    },
  },
  diary_ch3_title: {
    title: { en: 'Day 419 · Puddle Metropolis', ru: 'День 419 · Лужа-метрополия' },
    text: {
      en: 'The gutter spilled into a bustling city beneath the porch. Ciliates direct traffic while frantic daphnia race against noon evaporation.',
      ru: 'Водосток вылил меня в огромный город у крыльца. Инфузории на перекрёстках, рачки-таксисты, и все куда-то спешат до полудня.',
    },
  },
  diary_ch4_title: {
    title: { en: 'Day 438 · The Hairy Continent', ru: 'День 438 · Живой континент Барон' },
    text: {
      en: 'A giant warm mountain sat beside the puddle, shook once, and carried me into a jungle of golden fur. I appear to be riding a dog named Baron.',
      ru: 'Огромная тёплая гора присела у лужи и унесла меня в джунгли шерсти. Похоже, я путешествую верхом на собаке по имени Барон.',
    },
  },
  diary_ch5_title: {
    title: { en: 'Day 498 · Under the Cold Monolith', ru: 'День 498 · Пустыня под холодильником' },
    text: {
      en: 'Baron sneezed me under the kitchen door. Now I cross an arid frontier of crumbs and dust bunnies where a fluorescent lamp dictates day and night.',
      ru: 'Барон чихнул — и вот я под кухонной дверью. Здесь пыль, крошки, сушь, а солнце включается вместе с лампочкой холодильника.',
    },
  },
  diary_ch6_title: {
    title: { en: 'Day 540 · The Glass Oasis', ru: 'День 540 · Оранжерея' },
    text: {
      en: 'A warm draft carried me beneath the greenhouse door. Giant elephant-ear leaves tower above, yet the humidifier sits silent and clogged.',
      ru: 'Сквозняк втянул меня в щель под дверью оранжереи. Вокруг гигантские листья и туман, но главный увлажнитель замолчал из-за засора.',
    },
  },
  diary_finale_title: {
    title: { en: 'Day 561 · Rain Outside the Glass', ru: 'День 561 · Дождь за окном' },
    text: {
      en: 'The old caretaker returned and switched on the mist. Elder Tikhon reminded me that home is where you leave from and return to. Outside, fresh rain begins—and deep roots beckon below.',
      ru: 'Хозяйка вернулась и включила увлажнитель. Старейшина напомнила: дом — это место, откуда уходишь и куда возвращаешься. А за окном идёт дождь, и глубоко под землёй зовут корни.',
    },
  },
  diary_ch7_title: {
    title: { en: 'Day 561 · Beneath the Greenhouse Floor', ru: 'День 561 · Под полом оранжереи' },
    text: {
      en: 'Through a damp fern drain I slid underground into a cathedral of gnarled roots. Bubble even brought a glowing spore lantern down here.',
      ru: 'Сквозь влажный дренаж я соскользнула под землю — в сводчатую пещеру корней. Даже Пузырь спустился сюда со споровым фонариком.',
    },
  },
  diary_ch8_title: {
    title: { en: 'Day 574 · Heart of the Mycelium', ru: 'День 574 · Сердце мицелия' },
    text: {
      en: 'Luminous hyphae hummed beneath every claw. When the great peat earthworm rolled aside, the path curved upward toward glass and sky.',
      ru: 'Светящиеся нити грибницы пели под каждым коготком. Когда старый торфяной червь прополз мостом через ров, путь вывел меня наверх, к небу и стеклу.',
    },
  },
  diary_ch9_title: {
    title: { en: 'Day 593 · Wind Over the Skylight', ru: 'День 593 · Ветер на стеклянной крыше' },
    text: {
      en: 'Updrafts from the warm conservatory lift me clear over brass weathervanes. Gosha somehow hauled a folded blueprint all the way up to the swallow’s nest.',
      ru: 'Тёплые потоки из теплицы поднимают меня прямо над латунными флюгерами. Гоша умудрился затащить на чердак к гнезду ласточки карту всех сквозняков.',
    },
  },
  diary_ch10_title: {
    title: { en: 'Day 612 · Dome of Stardust', ru: 'День 612 · Купол звёздной пыли' },
    text: {
      en: 'At the glass apex, dew prisms scattered moonlight into seven colors. Another folded Trisolaran scout asked why we celebrate predictable dawns.',
      ru: 'На самой вершине купола капли-призмы разложили лунный свет на семь цветов. Второй разведчик с Трёх Солнц всё не мог понять, чему мы радуемся на рассвете.',
    },
  },
  diary_ch11_title: {
    title: { en: 'Day 640 · Dry August & Leaf-Fall', ru: 'День 640 · Сухой август и листопад' },
    text: {
      en: 'Late summer winds swept dust across the garden border before autumn rains flooded the bronze maple-leaf canal.',
      ru: 'Пыльные шквалы конца лета утихли, когда осенние ливни затопили канал из бронзовых кленовых листьев.',
    },
  },
  diary_ch12_title: {
    title: { en: 'Day 688 · First Frost & Spring Thaw', ru: 'День 688 · Первый иней и оттепель' },
    text: {
      en: 'Silver frost tried to freeze my legs in place, yet warm emerald moss pockets melted three crystal lenses—and Elder Tikhon greeted the first spring drop.',
      ru: 'Иней пытался сковать лапки, но в тёплых островках мха растаяли все три ледяные линзы — и у первой весенней капели ждала Старейшина.',
    },
  },
  diary_ch13_title: {
    title: { en: 'Day 715 · Operation "Kitchen" II', ru: 'День 715 · Операция «Кухня II»' },
    text: {
      en: 'We returned inside the giants’ warm kitchen—gliding above stove drafts and tuning brass water-seal siphons beneath the copper sink.',
      ru: 'Мы вернулись в тёплый дом Двуногих: парили в тяге над плитой и настраивали клапаны медного сифона под раковиной.',
    },
  },
  diary_ch14_title: {
    title: { en: 'Day 736 · Three-Sun Sill Finale', ru: 'День 736 · Подоконник трёх солнц' },
    text: {
      en: 'Three brass suns hung in orbit above the sill. Switching between Chaotic and Stable eras woke Susya’s entire sleeping colony beside a fresh glass of dew.',
      ru: 'Над подоконником сошлись три латунных светила. Переключив фазу Хаотической и Стабильной эры, мы разбудили целый свёрток колонии Суси.',
    },
  },
  diary_expansion_finale_title: {
    title: { en: 'Day 742 · Chronicle of All Four Seasons', ru: 'День 742 · Летопись четырёх сезонов' },
    text: {
      en: 'From roof moss to deep soil roots, sky glass, winter hoarfrost, and the Three-Sun sill: eight legs walked every season and kept a peaceful Tun ready for rain.',
      ru: 'От крышного мха до корней, стеклянного купола, январского инея и подоконника трёх солнц — все восемь лапок прошли круг времён года, а бочка всегда ждёт дождя.',
    },
  },
  diary_relic_eyelash: {
    title: { en: 'Relic I · The Fallen Eyelash', ru: 'Артефакт I · Ресница Двуногого' },
    text: {
      en: 'A curved black bridge spanning three moss valleys. Perhaps it fell while someone looked up at the same moon.',
      ru: 'Изогнутый чёрный мост длиной в три мшистые долины. Наверняка упала, пока кто-то смотрел на ту же луну.',
    },
  },
  diary_relic_receipt: {
    title: { en: 'Relic II · Corner of Paper Thunder', ru: 'Артефакт II · Уголок бумажного чека' },
    text: {
      en: 'A crisp parchment raft bearing faded ink digits: "...0.99". The roof elders mistook it for a weather prophecy.',
      ru: 'Хрустящий бумажный плот с выцветшими цифрами «...99». Старики решили, что это прогноз дождя.',
    },
  },
  diary_relic_poppy: {
    title: { en: 'Relic III · The Poppy Boulder', ru: 'Артефакт III · Маковое зёрнышко' },
    text: {
      en: 'A sculpted obsidian-blue monolith tumbled from a human pastry. Daphnia worship its geometric dimples.',
      ru: 'Резной чёрно-синий монолит, упавший с чьей-то булки. Дафнии поклоняются его ямкам.',
    },
  },
  diary_relic_soap: {
    title: { en: 'Relic IV · Shard of Lavender Frost', ru: 'Артефакт IV · Осколок лавандового мыла' },
    text: {
      en: 'Smells of calm purple storms. Baron hates it; his fleas treat it like forbidden marble.',
      ru: 'Пахнет фиолетовой грозой. Барон это ненавидит, а блохи считают запретным мрамором.',
    },
  },
  diary_relic_wire: {
    title: { en: 'Relic V · Spiral of Copper Lightning', ru: 'Артефакт V · Спираль медной проволоки' },
    text: {
      en: 'Warm bronze coils beneath the cold monolith. Gosha claims ancient kitchen sparks once sang inside it.',
      ru: 'Тёплая бронзовая спираль под холодильником. Гоша клянётся, что внутри неё когда-то пели искры.',
    },
  },
  diary_relic_tag: {
    title: { en: 'Relic VI · Brass Botanical Plaque', ru: 'Артефакт VI · Латунная бирка теплицы' },
    text: {
      en: 'Stamped lettering reads "BRYOPHYTA · WATER AT DAWN". Even giants write reminders to care for tiny things.',
      ru: 'Выбита надпись: «ПОЛИВАТЬ НА РАССВЕТЕ». Значит, даже великаны оставляют себе заметки заботиться о малом.',
    },
  },
  diary_master_relics: {
    title: { en: '6/6 Relics · Umo’s Mother-of-Pearl Gift', ru: '6/6 артефактов · Перламутровый дар Умо' },
    text: {
      en: 'Having studied all six human-world curiosities, my chitinous plates caught Snail Umo’s opalescent sheen—proof that even giants’ lost trifles become treasure at half a millimeter.',
      ru: 'Собрав все шесть диковин мира Двуногих, я переняла у Улитки Умо перламутровый отлив панциря — даже забытые великанами мелочи на масштабе полумиллиметра становятся сокровищем.',
    },
  },
  diary_relic_ch7: {
    title: { en: 'Relic VII · Fossilized Amber Bead', ru: 'Артефакт VII · Капля древней смолы' },
    text: {
      en: 'Translucent pine resin buried beneath root arches, cradling an air bubble older than the shed.',
      ru: 'Прозрачная капля сосновой смолы под корнями — внутри неё застыл пузырёк воздуха старше самого сарая.',
    },
  },
  diary_relic_ch8: {
    title: { en: 'Relic VIII · Porcelain Pot Shard', ru: 'Артефакт VIII · Осколок фарфорового горшка' },
    text: {
      en: 'Glazed blue-and-white floral curve threaded neatly into glowing white fungal filaments.',
      ru: 'Бело-синий глазурованный черепок, который грибница аккуратно вплела в свой светящийся узор.',
    },
  },
  diary_relic_ch9: {
    title: { en: 'Relic IX · Silver Swallow Featherlet', ru: 'Артефакт IX · Пушинка ласточки' },
    text: {
      en: 'Weightless barbule left along the skylight ridge—perfect as a warm-air parachute.',
      ru: 'Невесомая пушинка с конька крыши — настоящий парашют для тёплого восходящего потока.',
    },
  },
  diary_relic_ch10: {
    title: { en: 'Relic X · Cut Crystal Chandelier Drop', ru: 'Артефакт X · Хрустальная подвеска' },
    text: {
      en: 'Faceted prism suspended under the glass dome that turns faint starlight into miniature rainbows.',
      ru: 'Гранёная капля хрусталя под куполом, превращающая свет далёких звёзд в карманную радугу.',
    },
  },
  diary_relic_ch11: {
    title: { en: 'Relic XI · Pressed Golden Maple Wing', ru: 'Артефакт XI · Крылатка клёна' },
    text: {
      en: 'A helicopter seed dry as parchment that once spun down through August gusts.',
      ru: 'Сухой кленовый вертолётик, прилетевший в сад на августовском суховее.',
    },
  },
  diary_relic_ch12: {
    title: { en: 'Relic XII · Tin Winter Coat Button', ru: 'Артефакт XII · Оловянная пуговица' },
    text: {
      en: 'Four-holed pewter disk dropped during January snow shoveling—already mossy along its rim.',
      ru: 'Оловянный диск с четырьмя отверстиями, потерянный в январском снегу и уже поросший весенним мхом.',
    },
  },
  diary_relic_ch13: {
    title: { en: 'Relic XIII · Brass Teakettle Rivet', ru: 'Артефакт XIII · Заклёпка от чайника' },
    text: {
      en: 'Warm copper-gold stud from the stove front, humming faintly whenever water boils upstairs.',
      ru: 'Тёплая медно-золотая заклёпка у плиты, гудящая всякий раз, когда наверху закипает чайник.',
    },
  },
  diary_relic_ch14: {
    title: { en: 'Relic XIV · Three-Sun Brass Ring', ru: 'Артефакт XIV · Тройное кольцо астролябии' },
    text: {
      en: 'A nested watchmaker’s balance ring orbiting calmly on the sunny window sill.',
      ru: 'Часовое балансирное кольцо с тремя делениями, спокойно сияющее на солнечном подоконнике.',
    },
  },
  diary_master_relics_14: {
    title: { en: '14/14 Relics · Astrolabe Crown', ru: '14/14 артефактов · Корона астролябии' },
    text: {
      en: 'Every relic from roof shingle to Three-Sun sill sits cataloged in memory—unlocking the Three-Sun Astrolabe mantle.',
      ru: 'Все четырнадцать диковин от шифера до подоконника трёх солнц собраны в летописи — открыта мантия астролябии.',
    },
  },
  diary_web_echo_1: {
    title: { en: 'Silk Echo I · Song of the Roof Dew', ru: 'Эхо паутины I · Песнь крышной росы' },
    text: {
      en: 'Plucking the dew pearl hummed like a tiny harp string: roof spiders only spin where night fog settles thickest.',
      ru: 'Капля на паутине отозвалась звоном, как струна крошечной арфы: пауки тянут сети лишь там, где ночной туман оседает гуще всего.',
    },
  },
  diary_web_echo_2: {
    title: { en: 'Silk Echo II · Tin-Gutter Resonance', ru: 'Эхо паутины II · Эхо жестяного жёлоба' },
    text: {
      en: 'The web pearl vibrated with distant raindrops tapping tin rivets—a rhythmic Morse code for everyone drifting downstream.',
      ru: 'Паутинка вибрировала от далёкой дроби дождя по заклёпкам жёлоба — словно азбука Морзе для всех, кого несёт течением.',
    },
  },
  diary_web_echo_3: {
    title: { en: 'Silk Echo III · Porch-Lantern Ripples', ru: 'Эхо паутины III · Рябь крылечного фонаря' },
    text: {
      en: 'Caught inside the silk node: three micro-reflections of the porch bulb swaying above the puddle metropolis.',
      ru: 'Внутри жемчужины на нити дрожали сразу три отражения фонаря над кипящей жизнью лужей-метрополией.',
    },
  },
  diary_web_echo_4: {
    title: { en: 'Silk Echo IV · Warmth of the Sleeping Hound', ru: 'Эхо паутины IV · Тепло спящего пса' },
    text: {
      en: 'Even on Baron’s collar edge, a stray thread remembers night air cooler than golden fur.',
      ru: 'Даже на краю ошейника Барона паутинка хранит прохладу ночного воздуха посреди тёплых джунглей шерсти.',
    },
  },
  diary_web_echo_5: {
    title: { en: 'Silk Echo V · Compressor Lullaby', ru: 'Эхо паутины V · Колыбельная компрессора' },
    text: {
      en: 'Every sixty seconds the fridge motor sighs, sending a slow silver tremor right up through the silk bead.',
      ru: 'Каждую минуту мотор холодильника вздыхает, и по капле на паутине пробегает тихая серебристая рябь.',
    },
  },
  diary_web_echo_6: {
    title: { en: 'Silk Echo VI · Breath of the Glass Oasis', ru: 'Эхо паутины VI · Дыхание оранжереи' },
    text: {
      en: 'Inside this mist-drenched pearl, you can almost hear the conservatory glass singing under dawn rain.',
      ru: 'В этой влажной жемчужине уже слышно, как поют стёкла оранжереи под утренним дождём.',
    },
  },
  diary_lore_ch1_a: {
    title: { en: 'Moss Plaque I-A · Lichen Calendar', ru: 'Память мха I-A · Лишайниковый календарь' },
    text: {
      en: 'Carved in spore-sap along an ancient shingle: “Seven dry summers passed before one sparrow shook autumn dew onto this roof.”',
      ru: 'Выведено споровым соком на старой черепице: «Минули семь сухих лет, прежде чем воробей стряхнул на эту крышу осеннюю росу».',
    },
  },
  diary_lore_ch1_b: {
    title: { en: 'Moss Plaque I-B · First Tun Oath', ru: 'Память мха I-B · Клятва первой бочки' },
    text: {
      en: '“Do not fear the cracking slate. Tuck your eight legs, drink the last salt crystal, and wake when the sky remembers water.”',
      ru: '«Не бойся треснувшего шифера. Сложи все восемь лапок, сохрани последний кристаллик сахара и проснись, когда небо вспомнит о дожде».',
    },
  },
  diary_lore_ch2_a: {
    title: { en: 'Moss Plaque II-A · Song of the Rivet', ru: 'Память мха II-A · Песнь заклёпки' },
    text: {
      en: 'Etched by drifting diatoms beside the copper bolt: “Every whirlpool looks eternal until you let go and swim sideways.”',
      ru: 'Нацарапано диатомеями у медной заклёпки: «Любой водоворот кажется вечным, пока не отпустишься и не поплывёшь поперёк течения».',
    },
  },
  diary_lore_ch2_b: {
    title: { en: 'Moss Plaque II-B · Upstream Wind', ru: 'Память мха II-B · Ветер с крыши' },
    text: {
      en: '“Once a feather raft carried three rotifers and a dreaming water bear clear past the chimney.”',
      ru: '«Однажды плот из пушинки пронёс троих коловраток и сонную тихоходку мимо самой трубы».',
    },
  },
  diary_lore_ch3_a: {
    title: { en: 'Moss Plaque III-A · Curbstone Chronicles', ru: 'Память мха III-A · Хроники поребрика' },
    text: {
      en: 'Micro-scratches on wet asphalt: “To daphnia, sunset is twilight of empire; to tardigrades, merely tea time.”',
      ru: 'Микро-зарубки на мокром асфальте: «Для дафнии закат — гибель империи, для тихоходки — всего лишь перерыв на чай».',
    },
  },
  diary_lore_ch3_b: {
    title: { en: 'Moss Plaque III-B · Lantern Meridian', ru: 'Память мха III-B · Меридиан фонаря' },
    text: {
      en: '“Walk toward the warm puddle edge when sky-water vanishes; damp concrete always hides one patient drop beneath a pebble.”',
      ru: '«Иди к краю фонарного отблеска, когда лужа мельчает: под каждым камешком прячется терпеливая капля».',
    },
  },
  diary_lore_ch4_a: {
    title: { en: 'Moss Plaque IV-A · Legend of the Golden Ridge', ru: 'Память мха IV-A · Сказ о Золотом Хребте' },
    text: {
      en: 'Woven into loose undercoat bristles: “Baron dreams of squirrels; his dreams shake four thousand hairs like wheat in July.”',
      ru: 'Вплетено в мягкий подшёрсток: «Когда Барону снятся белки, его вздохи колышут четыре тысячи волосков, как июльскую рожь».',
    },
  },
  diary_lore_ch4_b: {
    title: { en: 'Moss Plaque IV-B · Flea-Bears Truce', ru: 'Память мха IV-B · Древнее перемирие' },
    text: {
      en: '“Claws were forged to grip silk and fur, not war. Share the salt breeze behind the ear and both tribes prosper.”',
      ru: '«Коготки созданы держаться за шёлк и шерсть, а не для вражды. Поделись солёным ветром за ухом — и места хватит всем».',
    },
  },
  diary_lore_ch5_a: {
    title: { en: 'Moss Plaque V-A · Stone of the Frost-Giant', ru: 'Память мха V-A · Камень Ледяного Великана' },
    text: {
      en: 'Written in flour and quartz dust: “Above us, frost sleeps inside metal walls; down here, warmth lingers around copper coils.”',
      ru: 'Выложено крупинками муки и кварца: «Наверху внутри стен спит мороз, а внизу у медных трубок всегда теплится тихая надежда».',
    },
  },
  diary_lore_ch5_b: {
    title: { en: 'Moss Plaque V-B · Compass of Crumb', ru: 'Память мха V-B · Компас из крошки' },
    text: {
      en: '“Even across linoleum deserts, one cool condensation bead outweighs a kingdom of dry sugar.”',
      ru: '«Даже посреди линолеумной пустыни одна прохладная капля конденсата дороже целого царства сухого сахара».',
    },
  },
  diary_lore_ch6_a: {
    title: { en: 'Moss Plaque VI-A · Caretaker’s Window', ru: 'Память мха VI-A · Окно в дождь' },
    text: {
      en: 'Inscribed on a damp fern frond: “She left a bowl beneath each orchid so the smallest citizens could drink between storms.”',
      ru: 'Начертано на влажном листе папоротника: «Хозяйка оставляла блюдце под каждой орхидеей, чтобы крохотные жители могли напиться между дождями».',
    },
  },
  diary_lore_ch6_b: {
    title: { en: 'Moss Plaque VI-B · Choir of Eight Claws', ru: 'Память мха VI-B · Хор восьми лапок' },
    text: {
      en: '“Every moss-bear who remembers her origin turns any misted glasshouse into home—and still greets the rain outside.”',
      ru: '«Всякая тихоходка, помнящая свой крышный мох, превращает любую теплицу в дом — и всё равно радуется дождю за стеклом».',
    },
  },
  diary_triso_intro: {
    title: { en: 'Day 505 · The Shivering Bundle', ru: 'День 505 · Шуршащий свёрток' },
    text: {
      en: 'On the sunlit sill I found a dry fibrous bundle that begged not to be cataloged. One accidental drop later, an alien was screaming about three sunrises before noon. Amateur.',
      ru: 'На солнечном подоконнике нашла сухой волокнистый свёрток, который умолял не заносить его в каталог. Одна случайная капля — и пришелец кричит о трёх восходах солнца за утро. Дилетант.',
    },
  },
  diary_triso_tun: {
    title: { en: 'Day 507 · Teaching the Ritual, Canceling It', ru: 'День 507 · Ритуал отменяется' },
    text: {
      en: 'Susya demanded an era with one moon and an orchestra of a hundred cilia to unfold safely. I offered a dewdrop and silence. He called it heresy. It worked.',
      ru: 'Суся требовал эру с одной луной и оркестр из ста ресничек для безопасного разворачивания. Я предложила каплю и тишину. Он назвал это ересью. Сработало.',
    },
  },
  diary_triso_farewell: {
    title: { en: 'Day 511 · Notes of an Amateur', ru: 'День 511 · Записки дилетанта' },
    text: {
      en: '“Your whole planet is one stable puddle,” Susya wrote in his annals, “and they still dry out recreationally.” I tucked my legs into my Tun and agreed: it is a very good hobby.',
      ru: '«Ваша вся планета — одна стабильная лужа, — записал в анналы Суся, — и они всё равно сушатся для удовольствия». Я сложила лапки в бочку и согласилась: хобби отличное.',
    },
  },
  diary_quiet_hour: {
    title: { en: 'Quiet Hour · Nothing Done Perfectly', ru: 'Тихий час · Ничего не сделано' },
    text: {
      en: 'I did nothing at all for a full quiet hour. To-do list: curl into Tun barrel. Status: accomplished with distinction.',
      ru: 'Я ничего не делала целый тихий час. Список дел: бочка. Отметка: выполнено с достоинством.',
    },
  },
  diary_lore_edge_ch1: {
    title: { en: 'Far Edge I · Wind Over the Slate Ridge', ru: 'Дальняя кромка I · Хроника шиферного хребта' },
    text: {
      en: 'Beyond the old nail-canyon, silver lichen colonies trade pine spores carried from hills three yards away. Somewhere eastward beneath the slate lip glints a snail shell polishing moss quartz in the dark.',
      ru: 'За старым каньоном гвоздей серебристые лишайники ловят сосновые споры с холмов за три метра отсюда. Где-то восточнее под кромкой шифера во тьме поблескивает раковина улитки, полирующей кварц.',
    },
  },
  diary_lore_edge_ch2: {
    title: { en: 'Far Edge II · Solder Seam of 1984', ru: 'Дальняя кромка II · Спайка 1984 года' },
    text: {
      en: 'Scratched into zinc oxide: a family of autumn droplets carved their names before first frost and swore to reunite beside the conservatory lilac bush. Tiny pearly spirals mark Snail Umo’s dry-season detour.',
      ru: 'Выцарапано на серой спайке желоба: осенью здесь ночевало семейство капель. Перед заморозками они поклялись встретиться у сирени за оранжереей, а рядом виднеются перламутровые тропы Улитки Умо.',
    },
  },
  diary_lore_edge_ch3: {
    title: { en: 'Far Edge III · Night Asphalt Reef', ru: 'Дальняя кромка III · Асфальтовый риф' },
    text: {
      en: 'At the outer shoals of Puddle Metropolis, nocturnal springtails chart lantern constellations reflected on bicycle tire tracks—and leave mossy warning pebbles for whenever golden paw-steps thunder near the curb.',
      ru: 'На дальней отмели Лужи-метрополии ночные ногохвостки срисовывают созвездия фонаря из следов велосипедных шин и оставляют зелёные маячки там, где к поребрику подходит огромная рыжая лапа.',
    },
  },
  diary_lore_edge_ch4: {
    title: { en: 'Far Edge IV · Crown Beyond the Collar', ru: 'Дальняя кромка IV · Грива за ошейником' },
    text: {
      en: 'Where Baron’s golden coat thins toward his shoulder blades, an ancient flea truce-stone marks neutral fur where nobody ever scratches. Dust floating up from this ridge carries the cold metallic scent of a distant kitchen door.',
      ru: 'Там, где золотая шерсть Барона редеет к холке, лежит старый договорный узелок: нейтральная поляна, которую великан никогда не чешет. Воздух здесь уже пахнет прохладной жестью кухонного порога.',
    },
  },
  diary_lore_edge_ch5: {
    title: { en: 'Far Edge V · Plinth Beyond the Frost Line', ru: 'Дальняя кромка V · Кромка за плинтусом' },
    text: {
      en: 'Crumb cartographers drew a dotted compass here: six paces northeast lies the sunlit threshold where linoleum remembers garden shoes—and where three tiny sun-symbols wait sketched beside a dried alien fiber.',
      ru: 'Картографы из крошек начертили тут пунктирный компас: в шести шагах к северо-востоку лежит солнечный порог у садовых башмаков, а чуть поодаль — три крошечных знака солнца рядом с сухим иномирным волокном.',
    },
  },
  diary_lore_edge_ch6: {
    title: { en: 'Far Edge VI · Rain Beyond the Glasshouse', ru: 'Дальняя кромка VI · Дождь по ту сторону стекла' },
    text: {
      en: 'Pressed beneath an orchid pot shard: “Stay curious even after reaching perpetual summer—every conservatory windowpane is still a telescope toward roof moss, gutters, puddles, and the rain.”',
      ru: 'Спрятано под осколком горшка орхидеи: «Не теряй любопытства, даже найдя вечное лето — каждое стекло оранжереи смотрит назад на крышный мох, жёлоб, лужи и большой дождь».',
    },
  },
  diary_lore_ch7_a: {
    title: { en: 'Root Plaque VII-A · Water Below Clay', ru: 'Память корней VII-A · Вода под глиной' },
    text: {
      en: '“When winter freezes rooftops, birch roots still drink slow silver veins five fingers below the lawn.”',
      ru: '«Когда зима сковывает крыши, берёзовые корни всё ещё пьют медленные серебристые жилы в пяти пальцах под травой».',
    },
  },
  diary_lore_ch7_b: {
    title: { en: 'Root Plaque VII-B · Bubble’s Underground Beacon', ru: 'Память корней VII-B · Фонарь Пузыря' },
    text: {
      en: '“Spore lanterns never go out in damp clay; they only blink politely when earthworms pass.”',
      ru: '«Споровые фонарики в сырой глине не гаснут — они лишь вежливо мигают, пропуская дождевых червей».',
    },
  },
  diary_lore_edge_ch7: {
    title: { en: 'Far Edge VII · Pebble Geode Chamber', ru: 'Дальняя кромка VII · Галечная жеода' },
    text: {
      en: 'Etched inside quartz sand: subterranean springs whisper the temperature of next April.',
      ru: 'Нацарапано в кварцевом песке: подземные родники шепчут температуру будущего апреля.',
    },
  },
  diary_lore_ch8_a: {
    title: { en: 'Mycelium Plaque VIII-A · Fungal Post', ru: 'Память грибницы VIII-A · Подземная почта' },
    text: {
      en: '“One tap on an oak root travels through forty hyphae filaments before a drop falls upstairs.”',
      ru: '«Один стук по дубовому корню пробегает по сорока нитям мицелия быстрее, чем наверху упадёт капля».',
    },
  },
  diary_lore_ch8_b: {
    title: { en: 'Mycelium Plaque VIII-B · Worm-Bridge Accord', ru: 'Память грибницы VIII-B · Договор с червём' },
    text: {
      en: '“Thank the earthworm when crossing his back; he turns fallen apples into new garden sky.”',
      ru: '«Поблагодари червя, переходя его спину: он превращает опавшие яблоки в будущую землю сада».',
    },
  },
  diary_lore_edge_ch8: {
    title: { en: 'Far Edge VIII · Deep Humus Vault', ru: 'Дальняя кромка VIII · Глубокий свод перегноя' },
    text: {
      en: 'Ancient fern spores wait five winters untouched, proving Tun patience runs in plant blood too.',
      ru: 'Древние споры папоротника ждут по пять зим без единой капли — терпение бочки в крови и у растений.',
    },
  },
  diary_lore_ch9_a: {
    title: { en: 'Roof Plaque IX-A · Glass Slope', ru: 'Память крыши IX-A · Стеклянный склон' },
    text: {
      en: '“Stand above conservatory vents and open your side flaps—warm air becomes an invisible staircase.”',
      ru: '«Встань над тёплой решёткой оранжереи — восходящий воздух сам превратится в невидимую лестницу».',
    },
  },
  diary_lore_ch9_b: {
    title: { en: 'Roof Plaque IX-B · Swallow’s Feather', ru: 'Память крыши IX-B · Гнездо ласточки' },
    text: {
      en: '“Swallows map thunderheads twice a year; tiny water bears simply ride their shed down.”',
      ru: '«Ласточки сверяют грозы дважды в год, а тихоходки просто катаются в их пушинках».',
    },
  },
  diary_lore_edge_ch9: {
    title: { en: 'Far Edge IX · Copper Ridge Seam', ru: 'Дальняя кромка IX · Медный конёк крыши' },
    text: {
      en: 'From this height the old shed roof looks like a dark green postage stamp lost in clover.',
      ru: 'С этой высоты старый сарай внизу кажется тёмно-зелёной почтовой маркой посреди клевера.',
    },
  },
  diary_lore_ch10_a: {
    title: { en: 'Dome Plaque X-A · Refraction Song', ru: 'Память купола X-A · Песнь преломления' },
    text: {
      en: '“Align three dew prisms at dawn and every dust speck dances in spectral violet.”',
      ru: '«Выстрой три капли-призмы на рассвете — и каждая пылинка вспыхнет фиолетовой искрой».',
    },
  },
  diary_lore_ch10_b: {
    title: { en: 'Dome Plaque X-B · Second Observer', ru: 'Память купола X-B · Второй наблюдатель' },
    text: {
      en: '“Single sun, predictable arc—still the locals invent umbrellas. Astonishing species.”',
      ru: '«Одно солнце, ровная дуга — и местные всё равно изобрели зонты. Удивительная планета».',
    },
  },
  diary_lore_edge_ch10: {
    title: { en: 'Far Edge X · Zenith Weathervane', ru: 'Дальняя кромка X · Зенитный флюгер' },
    text: {
      en: 'A brass rooster etched with “N · E · S · W” slowly turns whenever warm night mist rises.',
      ru: 'Латунный петушок с буквами сторон света тихо поворачивается при каждом дыхании ночного тумана.',
    },
  },
  diary_lore_ch11_a: {
    title: { en: 'Season Plaque XI-A · August Gale', ru: 'Память сезонов XI-A · Августовский суховей' },
    text: {
      en: '“When amber pollen blows across dry gravel, curl your claws in Tun until the canal fills.”',
      ru: '«Когда янтарная пыльца метёт по сухой гальке, свернись в бочку, пока канал не наполнится».',
    },
  },
  diary_lore_ch11_b: {
    title: { en: 'Season Plaque XI-B · Maple Rafts', ru: 'Память сезонов XI-B · Кленовые плоты' },
    text: {
      en: '“Cleared leaf dams turn stagnant pools into crisp autumn rivers overnight.”',
      ru: '«Разобранная запруда из листьев за одну ночь превращает стоячий пруд в быструю реку».',
    },
  },
  diary_lore_edge_ch11: {
    title: { en: 'Far Edge XI · Sundial Terrace', ru: 'Дальняя кромка XI · Терраса солнечных часов' },
    text: {
      en: 'Shadow lines grow taller every week—a quiet countdown to silver frost.',
      ru: 'Тени от гномона вытягиваются с каждой неделей — тихий отсчёт до первого серебра инея.',
    },
  },
  diary_lore_ch12_a: {
    title: { en: 'Frost Plaque XII-A · Warmth Inside Moss', ru: 'Память зимы XII-A · Тепло во мху' },
    text: {
      en: '“Trehalose turns our droplets into glass so sharp ice crystals never pierce the heart.”',
      ru: '«Трегалоза превращает воду в мягкое стекло, и острые иглы инея бессильны перед сердцем».',
    },
  },
  diary_lore_ch12_b: {
    title: { en: 'Frost Plaque XII-B · First Thaw Drop', ru: 'Память зимы XII-B · Первая капель' },
    text: {
      en: '“When three ice lenses melt, spring arrives one drop at a time.”',
      ru: '«Когда растают три ледяные линзы, весна придёт по одной звонкой капле».',
    },
  },
  diary_lore_edge_ch12: {
    title: { en: 'Far Edge XII · Frozen Brass Spigot', ru: 'Дальняя кромка XII · Замёрзший кран' },
    text: {
      en: 'A beard of crystal icicles rings like tiny wind chimes in the March breeze.',
      ru: 'Борода хрустальных сосулек звенит на мартовском ветру, как крошечные колокольчики.',
    },
  },
  diary_lore_ch13_a: {
    title: { en: 'Kitchen Plaque XIII-A · U-Trap Song', ru: 'Память кухни XIII-A · Песнь сифона' },
    text: {
      en: '“Inside the curved copper pipe sits an eternal water seal—an underground pond hidden beneath porcelain.”',
      ru: '«В изгибе медного сифона спит вечный водяной замок — целый пруд прямо под фаянсовой раковиной».',
    },
  },
  diary_lore_ch13_b: {
    title: { en: 'Kitchen Plaque XIII-B · Burner Thermal', ru: 'Память кухни XIII-B · Жар конфорки' },
    text: {
      en: '“Ride the warm air rising past kettle brass, never lingering where tea steam turns dry.”',
      ru: '«Поднимайся на тёплой тяге мимо медного чайника, не задерживаясь там, где воздух слишком сух».',
    },
  },
  diary_lore_edge_ch13: {
    title: { en: 'Far Edge XIII · Tile Backslash Ridge', ru: 'Дальняя кромка XIII · Кафельный бордюр' },
    text: {
      en: 'Gosha’s chalk marks show every crumb depot from the toaster canyon to the sunny window.',
      ru: 'Меловые метки Гоши отмечают все склады крошек от тостера до солнечного окна.',
    },
  },
  diary_lore_ch14_a: {
    title: { en: 'Finale Plaque XIV-A · Three Brass Suns', ru: 'Память финала XIV-A · Три латунных солнца' },
    text: {
      en: '“Chaotic or Stable, three suns or one: every world yields to patience and a drop of water.”',
      ru: '«Хаотическая или стабильная, три солнца или одно — всякий мир открывается терпению и капле росы».',
    },
  },
  diary_lore_ch14_b: {
    title: { en: 'Finale Plaque XIV-B · Letter to Future Moss', ru: 'Память финала XIV-B · Письмо будущему мху' },
    text: {
      en: '“Count your eight legs once a season, name a droplet or two, and never hoard the morning dew.”',
      ru: '«Пересчитывай все восемь лапок раз в сезон, давай имена каплям и не жалей утренней росы путникам».',
    },
  },
  diary_lore_edge_ch14: {
    title: { en: 'Far Edge XIV · Windowpane Infinity', ru: 'Дальняя кромка XIV · Бесконечность стекла' },
    text: {
      en: 'Outside the double glass sit roof, garden, soil, and clouds—all still connected by one falling raindrop.',
      ru: 'За двойным стеклом раскинулись крыша, сад, почва и облака — всё по-прежнему связано одной каплей дождя.',
    },
  },
};

export interface DenDecorDef {
  id: string;
  requiredRelicId?: string;
  title: LocalizedText;
  desc: LocalizedText;
}

export const DEN_DECOR_ITEMS: DenDecorDef[] = [
  {
    id: 'decor_relic_eyelash',
    requiredRelicId: 'relic_eyelash',
    title: { en: 'Moonlit Eyelash Arch', ru: 'Арка из ресницы Двуногого' },
    desc: {
      en: 'Curved jet-black vault from the shed roof that funnels silver fog neatly over your threshold.',
      ru: 'Чёрная дуга с крыши сарая: аккуратно собирает серебристую росу прямо над вашим порогом.',
    },
  },
  {
    id: 'decor_relic_receipt',
    requiredRelicId: 'relic_receipt',
    title: { en: 'Paper Receipt Canopy', ru: 'Бумажный навес-пророчество' },
    desc: {
      en: 'Crisp gutter-borne parchment that rustles like tiny thunder whenever fog drifts in.',
      ru: 'Хрустящий обрывок из жёлоба, который шуршит, как крошечный гром в тумане.',
    },
  },
  {
    id: 'decor_relic_poppy',
    requiredRelicId: 'relic_poppy',
    title: { en: 'Poppy-Seed Stool', ru: 'Табурет из макового зёрнышка' },
    desc: {
      en: 'Dimpled obsidian geometry rescued from the puddle shoals, favored by visiting daphnia.',
      ru: 'Резной обсидиановый камень с отмели лужи — любимое место гостей-дафний.',
    },
  },
  {
    id: 'decor_relic_soap',
    requiredRelicId: 'relic_soap',
    title: { en: 'Lavender Crystal Lamp', ru: 'Лавандовый кристалл' },
    desc: {
      en: 'Translucent violet prism from Baron’s bath ridge, minus the tidal splashes.',
      ru: 'Лиловая призма с гребня Барона: пахнет лавандовым тазом, но без грозовых волн.',
    },
  },
  {
    id: 'decor_relic_wire',
    requiredRelicId: 'relic_wire',
    title: { en: 'Warm Copper Coil', ru: 'Тёплая медная спираль' },
    desc: {
      en: 'Bronze spring from beneath the frost monolith that keeps morning dew cozy all night.',
      ru: 'Бронзовая пружинка из-под холодильника: согревает утреннюю росу всю холодную ночь.',
    },
  },
  {
    id: 'decor_relic_tag',
    requiredRelicId: 'relic_tag',
    title: { en: 'Brass Botanical Table', ru: 'Латунная табличка-столик' },
    desc: {
      en: 'Conservatory brass plaque inscribed “Water at Dawn” for passing travelers.',
      ru: 'Оранжерейная табличка с надписью «Поливать на рассвете» для уставших путников.',
    },
  },
  {
    id: 'decor_relic_ch7',
    requiredRelicId: 'relic_ch7',
    title: { en: 'Amber Resin Nightlight', ru: 'Янтарный ночник-смола' },
    desc: {
      en: 'Warm golden bead from the deep root cavern glowing softly at dusk.',
      ru: 'Тёплая капля древней смолы из подземной пещеры корней.',
    },
  },
  {
    id: 'decor_relic_ch8',
    requiredRelicId: 'relic_ch8',
    title: { en: 'Mycelial Porcelain Mosaic', ru: 'Фарфоровая мозаика мицелия' },
    desc: {
      en: 'Glazed flower shard threaded with glowing white fungal laces.',
      ru: 'Осколок фарфора, оплетённый светящимися белыми нитями грибницы.',
    },
  },
  {
    id: 'decor_relic_ch9',
    requiredRelicId: 'relic_ch9',
    title: { en: 'Swallow Down Cushion', ru: 'Перина из пушинки ласточки' },
    desc: {
      en: 'Featherlight perch woven from a skylight draft-rider’s plume.',
      ru: 'Невесомая подушечка из серебристого пёрышка с крыши оранжереи.',
    },
  },
  {
    id: 'decor_relic_ch10',
    requiredRelicId: 'relic_ch10',
    title: { en: 'Stardust Crystal Prism', ru: 'Хрустальная призма звёздной пыли' },
    desc: {
      en: 'Casts tiny seven-color moons across your den walls.',
      ru: 'Отбрасывает семицветные блики на стены норки.',
    },
  },
  {
    id: 'decor_relic_ch11',
    requiredRelicId: 'relic_ch11',
    title: { en: 'Maple Wing Fan', ru: 'Веер из крылатки клёна' },
    desc: {
      en: 'Golden autumn helicopter blade keeping August dust calmly aside.',
      ru: 'Золотое осеннее крылышко, отводящее жаркую пыль.',
    },
  },
  {
    id: 'decor_relic_ch12',
    requiredRelicId: 'relic_ch12',
    title: { en: 'Pewter Coat-Button Stool', ru: 'Столик из оловянной пуговицы' },
    desc: {
      en: 'Winter-weathered pewter disk ringed with spring moss cushions.',
      ru: 'Оловянный диск из первого инея, уже поросший нежным весенним мхом.',
    },
  },
  {
    id: 'decor_relic_ch13',
    requiredRelicId: 'relic_ch13',
    title: { en: 'Copper Siphon Chime', ru: 'Медный колокольчик сифона' },
    desc: {
      en: 'Teakettle stud singing quietly with comforting kitchen warmth.',
      ru: 'Тёплая заклёпка от чайника, хранящая тихий уют кухни.',
    },
  },
  {
    id: 'decor_relic_ch14',
    requiredRelicId: 'relic_ch14',
    title: { en: 'Three-Sun Balance Clock', ru: 'Часы Трёх Солнц' },
    desc: {
      en: 'Delicate astrolabe balance ring honoring Susya’s unfolded colony.',
      ru: 'Изящное кольцо астролябии в память о пробуждённой колонии Суси.',
    },
  },
];

export const NPC_QUIET_WHISPERS: Record<string, LocalizedText> = {
  bubble: {
    en: 'Bubble hums softly: “Notice how moss holds yesterday’s rain without ever bragging about it.”',
    ru: 'Пузырь тихо напевает: «Заметь, как мох бережёт вчерашний дождь и совсем этим не хвастается».',
  },
  umo: {
    en: 'Snail Umo polishes a tiny speck: “Slowness isn’t delay, Tikhon—it’s how you notice every grain.”',
    ru: 'Улитка Умо протирает пылинку: «Медлительность — не опоздание, Тихон, а способ увидеть каждую песчинку».',
  },
  lucy: {
    en: 'Droplet Lucy shimmers nervously: “Even a droplet trembles before sunset, yet moonlight always cools us.”',
    ru: 'Капля Люся дрожит на свету: «Даже капля волнуется перед жарой, но лунный свет всегда остужает».',
  },
  dunya: {
    en: 'Dunya catches her breath: “Maybe... maybe noon doesn’t actually explode if you stop counting seconds.”',
    ru: 'Дуня переводит дух: «Может... полдень и правда не взорвётся, если перестать считать секунды».',
  },
  fleas: {
    en: 'A flea mutters: “Eight legs, four claws each—honestly, that’s excessive traction for a fur jungle.”',
    ru: 'Блоха бормочет: «Восемь лап, по четыре коготка на каждой — да это же читерство для шерстяных джунглей!»',
  },
  semyon: {
    en: 'Semyon whispers: “Listen to the fridge compressor. Even giants breathe in long, slow cycles.”',
    ru: 'Семён шепчет: «Послушай гул холодильника. Даже великаны дышат долгими, медленными циклами».',
  },
  gosha: {
    en: 'Gosha twitches an antenna: “Every crumb down here fell from a story nobody upstairs even remembers.”',
    ru: 'Гоша шевелит усом: «Каждая крошка здесь упала из истории, о которой наверху уже и забыли».',
  },
  elder: {
    en: 'Elder Tikhon smiles gently: “Your cuticle carries every mile of moss and wind you walked.”',
    ru: 'Старейшина Тихон улыбается: «На твоём панцире отпечаталась каждая тропинка мха и каждый ветер».',
  },
  sushen: {
    en: 'Susya rustles warily: “Three suns, four light-years... and you solve it all with one drop of dew.”',
    ru: 'Суся шелестит с опаской: «Три солнца, четыре световых года... а вы решаете всё это одной каплей росы».',
  },
};

export const BUBBLE_FLOOD_STORIES: LocalizedText[] = [
  {
    en: 'Ah, Tikhon! You missed the Great Flood last Tuesday—three whole millimeters tall, carrying seven pine needles... or was it twelve purple acorns? Want another version?',
    ru: 'О, Тихон! Ты пропустила Великий Потоп прошлого вторника — волна была три миллиметра высотой, а в ней плыли семь сосновых иголок... или двенадцать! Рассказать иначе?',
  },
  {
    en: 'Wait, no—it happened on Wednesday! A single pigeon sneezed, and forty-two moss cushions drifted north toward the chimney until a snail directed traffic!',
    ru: 'Постой, нет — это было в среду! Чихнул голубь, и сорок две подушки мха поплыли к трубе, а улитка регулировала движение!',
  },
  {
    en: 'Actually, I remember now: the Flood smelled faintly of dandelion tea, and my left ciliary wheel spun backwards for half an hour. Historical fact!',
    ru: 'Точно, вспомнил: Потоп пах одуванчиковым чаем, а мой левый венчик ресничек крутился в обратную сторону полчаса. Исторический факт!',
  },
  {
    en: 'Between us: nobody ever agrees whether the Tuesday Flood lasted four minutes or four centuries. In a drop of water, time bends like a blade of grass.',
    ru: 'Между нами: никто так и не решил, длился Потоп четыре минуты или четыре века. В капле воды время гнётся, как травинка.',
  },
  {
    en: 'Look at you, listening so patiently! Maybe today IS a tiny Flood in slow motion. Go dig those moss channels before the sun wakes up!',
    ru: 'Ты так терпеливо слушаешь! А вдруг сегодняшний день — это и есть медленный Потоп? Прорывай канавки во мху, пока солнце не встало!',
  },
];

export interface MicroRelicDef {
  id: string;
  chapter: ChapterId;
  x: number;
  z: number;
  colorHex: number;
  title: LocalizedText;
  diaryKey: string;
}

export const MICRO_RELICS: MicroRelicDef[] = [
  {
    id: 'relic_eyelash',
    chapter: 1,
    x: -10.2,
    z: -7.5,
    colorHex: 0x38bdf8,
    title: { en: 'Fallen Eyelash', ru: 'Ресница Двуногого' },
    diaryKey: 'diary_relic_eyelash',
  },
  {
    id: 'relic_receipt',
    chapter: 2,
    x: 8.6,
    z: -10.5,
    colorHex: 0xfef3c7,
    title: { en: 'Paper Receipt Corner', ru: 'Уголок бумажного чека' },
    diaryKey: 'diary_relic_receipt',
  },
  {
    id: 'relic_poppy',
    chapter: 3,
    x: -9.8,
    z: -9.5,
    colorHex: 0x93c5fd,
    title: { en: 'Poppy Seed Monolith', ru: 'Маковое зёрнышко' },
    diaryKey: 'diary_relic_poppy',
  },
  {
    id: 'relic_soap',
    chapter: 4,
    x: 9.2,
    z: -4.2,
    colorHex: 0xd8b4fe,
    title: { en: 'Lavender Soap Flake', ru: 'Осколок лавандового мыла' },
    diaryKey: 'diary_relic_soap',
  },
  {
    id: 'relic_wire',
    chapter: 5,
    x: -9.5,
    z: -8.0,
    colorHex: 0xf59e0b,
    title: { en: 'Coiled Copper Thread', ru: 'Медная проволочка' },
    diaryKey: 'diary_relic_wire',
  },
  {
    id: 'relic_tag',
    chapter: 6,
    x: -8.5,
    z: -13.0,
    colorHex: 0xfcd34d,
    title: { en: 'Brass Greenhouse Tag', ru: 'Латунная бирка' },
    diaryKey: 'diary_relic_tag',
  },
  {
    id: 'relic_ch7',
    chapter: 7,
    x: -10.5,
    z: -9.5,
    colorHex: 0xf59e0b,
    title: { en: 'Fossilized Amber Bead', ru: 'Капля древней смолы' },
    diaryKey: 'diary_relic_ch7',
  },
  {
    id: 'relic_ch8',
    chapter: 8,
    x: 10.2,
    z: -10.8,
    colorHex: 0x38bdf8,
    title: { en: 'Porcelain Pot Shard', ru: 'Осколок фарфорового горшка' },
    diaryKey: 'diary_relic_ch8',
  },
  {
    id: 'relic_ch9',
    chapter: 9,
    x: -10.8,
    z: -8.5,
    colorHex: 0xe2e8f0,
    title: { en: 'Silver Swallow Featherlet', ru: 'Пушинка ласточки' },
    diaryKey: 'diary_relic_ch9',
  },
  {
    id: 'relic_ch10',
    chapter: 10,
    x: 10.6,
    z: -11.4,
    colorHex: 0xa5b4fc,
    title: { en: 'Cut Crystal Prism', ru: 'Хрустальная подвеска' },
    diaryKey: 'diary_relic_ch10',
  },
  {
    id: 'relic_ch11',
    chapter: 11,
    x: -11.0,
    z: -10.2,
    colorHex: 0xfb923c,
    title: { en: 'Pressed Maple Wing', ru: 'Крылатка клёна' },
    diaryKey: 'diary_relic_ch11',
  },
  {
    id: 'relic_ch12',
    chapter: 12,
    x: 10.4,
    z: -10.0,
    colorHex: 0x94a3b8,
    title: { en: 'Pewter Coat Button', ru: 'Оловянная пуговица' },
    diaryKey: 'diary_relic_ch12',
  },
  {
    id: 'relic_ch13',
    chapter: 13,
    x: -10.5,
    z: -11.2,
    colorHex: 0xfbbf24,
    title: { en: 'Brass Teakettle Rivet', ru: 'Заклёпка от чайника' },
    diaryKey: 'diary_relic_ch13',
  },
  {
    id: 'relic_ch14',
    chapter: 14,
    x: -11.2,
    z: -11.5,
    colorHex: 0xfde047,
    title: { en: 'Three-Sun Balance Ring', ru: 'Тройное кольцо астролябии' },
    diaryKey: 'diary_relic_ch14',
  },
];


export interface ChapterMeta {
  id: ChapterId;
  objectiveSummary: LocalizedText;
  ambientHint: LocalizedText;
}

export const CHAPTER_META: Record<ChapterId, ChapterMeta> = {
  1: {
    id: 1,
    objectiveSummary: {
      en: 'Talk to Bubble the Rotifer, dig 3 moss channels to bring dew to the parched root, and read the Elders’ Greenhouse note.',
      ru: 'Поговорите с Пузырём, проройте 3 канавки во мху для росы и найдите рецепт стариков об Оранжерее.',
    },
    ambientHint: {
      en: 'Right-click to jump between moss cushions · E to dig channels & talk',
      ru: 'Правый клик — прыжок по подушкам мха · E — рыть канавки и говорить',
    },
  },
  2: {
    id: 2,
    objectiveSummary: {
      en: 'Use Hydro-Jelly (J) or Tun (T) across currents, gather 3 capillary fibers to bridge the Siphon, and guide nervous droplet Lucy to shade.',
      ru: 'Используйте Желе (J) в потоках, соберите 3 волоска-моста для Сифона и проводите каплю Люсю в тень.',
    },
    ambientHint: {
      en: 'Trade dust with Snail Umo · Guide Lucy to the shaded leaf',
      ru: 'Меняйте пылинки у Улитки Умо · Проводите Люсю в тень',
    },
  },
  3: {
    id: 3,
    objectiveSummary: {
      en: 'Complete 3+ Cilia-Express pollen deliveries and teach 2 frantic daphnia the calm art of Tun before noon.',
      ru: 'Доставьте 3–5 посылок «Экспресс-Реснички» и научите 2 суетливых дафний покою в бочке до полудня.',
    },
    ambientHint: {
      en: 'Watch Dunya hop · Interact with Cilia-Post beacons & Daphnia',
      ru: 'Следите за Дуней · Взаимодействуйте с маячками почты и дафниями',
    },
  },
  4: {
    id: 4,
    objectiveSummary: {
      en: 'Place 3 scent-map markers while Baron walks, settle the Flea treaty, and choose how to brave the lavender bath.',
      ru: 'Поставьте 3 пахучие метки на карте, помиритесь с блохами и выберите способ пережить купание в тазу.',
    },
    ambientHint: {
      en: 'The world sways when Baron breathes or walks · Watch your 3rd leg!',
      ru: 'Мир покачивается, когда Барон дышит и ходит · Берегите третью лапку!',
    },
  },
  5: {
    id: 5,
    objectiveSummary: {
      en: 'Build the fridge condenser drip trap, sit completely still for Semyon’s patience trial, and trade 2 stories with Gosha.',
      ru: 'Соберите ловушку для капли холодильника, замрите неподвижно для Семёна и расскажите 2 истории таракану Гоше.',
    },
    ambientHint: {
      en: 'Stand still near Tick Semyon to fill the Patience ring · Your 8th leg grows back here!',
      ru: 'Не двигайтесь рядом с Клещом Семёном · Здесь отрастает восьмая лапка!',
    },
  },
  6: {
    id: 6,
    objectiveSummary: {
      en: 'Reach the humidifier pipe, weave a capillary ladder, clear the dust clog in Tun barrel, and awaken Elder Tikhon.',
      ru: 'Доберитесь до трубки увлажнителя, сплетите капиллярную лестницу, выбейте засор в бочке и разбудите Старейшину.',
    },
    ambientHint: {
      en: 'Use Tun (T) to roll down the inclined nozzle and dislodge the giant dust clog',
      ru: 'Свернитесь в бочку (T) на наклонной трубке, чтобы сдвинуть засор',
    },
  },
  7: {
    id: 7,
    objectiveSummary: {
      en: 'Meet Bubble with his spore lantern, unclog 3 capillary root streams, and read the buried soil stratum note.',
      ru: 'Встретьте Пузыря со споровым фонарём, расчистите 3 капиллярных ручья корней и прочтите почвенную записку.',
    },
    ambientHint: {
      en: 'Use Hydro-Jelly (E) against groundwater currents beneath the root arches',
      ru: 'Используйте Желе (E) в подземных течениях под сводами корней',
    },
  },
  8: {
    id: 8,
    objectiveSummary: {
      en: 'Awaken 3 pulsing mycelium spore nodes and cross the Patriarch Earthworm bridge toward the surface.',
      ru: 'Пробудите 3 светящихся узла мицелия и перейдите по мосту Торфяного Червя к выходу наверх.',
    },
    ambientHint: {
      en: 'Glowing spore filaments link every subterranean node into one living web',
      ru: 'Светящиеся нити мицелия соединяют все подземные узлы в единую сеть',
    },
  },
  9: {
    id: 9,
    objectiveSummary: {
      en: 'Ride warm glasshouse updrafts to align 3 brass roof weathervanes and inspect Gosha’s high-altitude roof map.',
      ru: 'Используйте восходящие потоки тепла, чтобы настроить 3 латунных флюгера и сверить карту Гоши.',
    },
    ambientHint: {
      en: 'Hold Space in thermal updraft columns to spread glide membranes and soar higher!',
      ru: 'Удерживайте Пробел в тёплом восходящем потоке, чтобы парить выше на боковых крылышках!',
    },
  },
  10: {
    id: 10,
    objectiveSummary: {
      en: 'Align 3 stardust dew prisms, weave Umo’s star-silk bridge, and greet the second Trisolaran star-scout.',
      ru: 'Наведите 3 звёздные призмы росы, натяните шёлковый мост Умо и поприветствуйте второго звёздного разведчика.',
    },
    ambientHint: {
      en: 'Jump off condensation pads into thermal columns to reach upper dome ledges',
      ru: 'Прыгайте с капельных подушек в тёплые потоки, чтобы дотянуться до купола',
    },
  },
  11: {
    id: 11,
    objectiveSummary: {
      en: 'Shelter in Tun during autumn dust gales, clear 3 flooded leaf dams, and collect preserved seasonal pollen.',
      ru: 'Прячьтесь в бочку (T) от осенних порывов, разберите 3 запруды из листьев и соберите осеннюю пыльцу.',
    },
    ambientHint: {
      en: 'Watch for the golden Dust Gale warning · Tun barrel anchors you cleanly',
      ru: 'Следите за предупреждением об осеннем шквале · Бочка (T) удержит вас на месте',
    },
  },
  12: {
    id: 12,
    objectiveSummary: {
      en: 'Stay cozy via moss pockets or Hydro-Jelly to melt 3 frost ice lenses, then reunite with Elder Tikhon at spring thaw.',
      ru: 'Грейтесь в островках мха или под Желе, растопите 3 ледяные линзы и встретьте Старейшину у весенней капели.',
    },
    ambientHint: {
      en: 'First frost drains slightly faster outside warm green moss pockets',
      ru: 'Первый иней ускоряет потерю влаги вне тёплых островков мха и Желе',
    },
  },
  13: {
    id: 13,
    objectiveSummary: {
      en: 'Ride stove thermal vents, tune 3 copper siphon water-seal valves, and gather 2 kitchen expedition notes.',
      ru: 'Поднимитесь на тяге у плиты, откалибруйте 3 клапана медного сифона и соберите 2 заметки экспедиции.',
    },
    ambientHint: {
      en: 'Glowing stove vents give strong vertical lift across copper pipes',
      ru: 'Тёплые решётки плиты подбрасывают прямо на медные трубы сифона',
    },
  },
  14: {
    id: 14,
    objectiveSummary: {
      en: 'Align 3 Three-Sun astrolabe beacons, toggle the Chaotic/Stable Era dial, and awaken Susya’s hidden colony bundle.',
      ru: 'Согласуйте 3 маяка астролябии Трёх Солнц, переключите фазу эры и разбудите скрытую колонию Суси.',
    },
    ambientHint: {
      en: 'Complete every objective on the sunlit sill to unlock the Grand Finale',
      ru: 'Выполните все шаги на солнечном подоконнике, чтобы открыть Большой финал',
    },
  },
};

export interface InterludeDef {
  id:
    | '1_to_2'
    | '2_to_3'
    | '3_to_4'
    | '4_to_5'
    | '5_to_6'
    | '6_to_7'
    | '7_to_8'
    | '8_to_9'
    | '9_to_10'
    | '10_to_11'
    | '11_to_12'
    | '12_to_13'
    | '13_to_14'
    | '14_to_finale';
  dayBadge: LocalizedText;
  title: LocalizedText;
  pages: LocalizedText[];
  mood: 'rain' | 'gutter' | 'fur' | 'kitchen' | 'silence' | 'caretaker' | 'underground' | 'roof' | 'seasons';
}

export const CHAPTER_INTERLUDES: Record<InterludeDef['id'], InterludeDef> = {
  '1_to_2': {
    id: '1_to_2',
    dayBadge: { en: 'Day 414 · Evening Rain', ru: 'День 414 · Ливень на крыше' },
    title: { en: 'Interlude I · The Moss Panics With Joy', ru: 'Интермедия I · Мох в панике счастья' },
    mood: 'rain',
    pages: [
      {
        en: 'First drops strike the old shed roof like glass boulders. Every moss cushion drinks greedily while Tikhon curls neatly into a Tun barrel atop a drifting birch leaf.',
        ru: 'Начинается дождь. Мох вокруг в панике счастья пьёт воду, а Тихон сворачивается в сухую бочку и уплывает по потоку прямо вниз по крыше.',
      },
    ],
  },
  '2_to_3': {
    id: '2_to_3',
    dayBadge: { en: 'Day 415 · Porch Spillway', ru: 'День 415 · Вылет из водостока' },
    title: { en: 'Interlude II · Catapulted', ru: 'Интермедия II · Катапульта в лужу' },
    mood: 'gutter',
    pages: [
      {
        en: 'The tin gutter spits Tikhon out over the porch step in a sparkling arc. “Day four hundred fifteenth. I catapulted. Intact. All eight legs. Mostly.”',
        ru: 'Водосток с шумом выливается в широкую лужу у крыльца. «День четыреста пятнадцатый. Я катапультировалась. Цела. Лапки все восемь. Почти».',
      },
    ],
  },
  '3_to_4': {
    id: '3_to_4',
    dayBadge: { en: 'Day 438 · Porch Horizon', ru: 'День 438 · Горизонт у крыльца' },
    title: { en: 'Interlude III · A Warm Fur Mountain', ru: 'Интермедия III · Гора из золотой шерсти' },
    mood: 'fur',
    pages: [
      {
        en: 'A giant dog named Baron sits beside the shrinking puddle, shakes once like thunder, and settles down. As in dense golden jungles, a tiny traveler lands quietly in his coat.',
        ru: 'У крыльца садится пёс Барон. Собака пожимается, и в густой шерсти, словно в золотых джунглях, тихо оседает крошечная путешественница.',
      },
    ],
  },
  '4_to_5': {
    id: '4_to_5',
    dayBadge: { en: 'Day 498 · Threshold', ru: 'День 498 · У порога кухни' },
    title: { en: 'Interlude IV · Glass & Draft', ru: 'Интермедия IV · Вдали блестит стекло' },
    mood: 'kitchen',
    pages: [
      {
        en: 'Baron scratches beside the veranda, sits near the glass door, and lets out a mighty sneeze—launching Tikhon across the sill toward the humming monolith of the kitchen.',
        ru: 'Барон чешется у веранды и замечает стекло, за которым «всегда лето». Тихон спрыгивает — и мягкий сквозняк заносит её под кухонный холодильник.',
      },
    ],
  },
  '5_to_6': {
    id: '5_to_6',
    dayBadge: { en: 'Day 502 · Moment of Silence', ru: 'День 502 · Момент тишины' },
    title: { en: 'Interlude V · Lights Out Under the Fridge', ru: 'Интермедия V · Тишина в бочке' },
    mood: 'silence',
    pages: [
      {
        en: 'The fridge lamp clicks off. The kitchen lies completely empty and dark. Curled inside her Tun, Tikhon thinks only one quiet sentence: “Day five hundred second. I am in my Tun. I feel peaceful. Perhaps this is what home is.”',
        ru: 'Свет гаснет, кухня пустая, Тихон в бочке. «День пятьсот второй. Я в бочке. Мне спокойно. Это, наверное, и есть дом».',
      },
      {
        en: 'Later, a warm draft slips beneath the half-open conservatory door, carrying the scent of damp soil and glass summer.',
        ru: 'Позже щель под дверью в оранжерею приоткрывается от сквозняка — и тёплый ветер тянет Тихон прямо в мир вечного лета.',
      },
    ],
  },
  '6_to_7': {
    id: '6_to_7',
    dayBadge: { en: 'Day 561 · Rain & Deep Roots', ru: 'День 561 · Дождь и глубокие корни' },
    title: { en: 'Act II · Chronicles of the Subsoil', ru: 'Акт II · Хроники подпочвы' },
    mood: 'underground',
    pages: [
      {
        en: 'The caretaker switches on the greenhouse mist and opens a floor drain to water the orchid beds. Curious as ever, Tikhon rides the cool overflow downward beneath the floorboards into the living Underground Root Cavern.',
        ru: 'Хозяйка включает увлажнитель и открывает дренаж у орхидей. Полная любопытства Тихон скользит с прохладным ручьём вниз — в Подземную пещеру корней и мицелия.',
      },
    ],
  },
  '7_to_8': {
    id: '7_to_8',
    dayBadge: { en: 'Day 574 · Fungal Glow', ru: 'День 574 · Огни грибницы' },
    title: { en: 'Deeper Into the Mycelium', ru: 'В сердце мицелиевой сети' },
    mood: 'underground',
    pages: [
      {
        en: 'Unclogged root streams hum like harp strings, guiding Tikhon past amber beads straight into the glowing Heart of the Mycelium.',
        ru: 'Расчищенные ручьи звенят, как струны, и ведут Тихон мимо янтарной смолы прямо в светящееся Сердце мицелия.',
      },
    ],
  },
  '8_to_9': {
    id: '8_to_9',
    dayBadge: { en: 'Day 593 · Rising Warmth', ru: 'День 593 · Тёплая тяга наверх' },
    title: { en: 'Act III · Ascent to the Glass Slope', ru: 'Акт III · На крышу оранжереи' },
    mood: 'roof',
    pages: [
      {
        en: 'Beyond the earthworm’s humus arch, warm conservatory steam shoots skyward—lifting Tikhon onto the sunlit Glass Slope and Swallow’s Nest.',
        ru: 'За мостом Торфяного Червя тёплый пар из теплицы выносит Тихон прямо на стеклянный склон крыши, к самому гнезду ласточки.',
      },
    ],
  },
  '9_to_10': {
    id: '9_to_10',
    dayBadge: { en: 'Day 612 · High Skylight', ru: 'День 612 · Под звёздным стеклом' },
    title: { en: 'Above the Conservatory Dome', ru: 'К куполу звёздной пыли' },
    mood: 'roof',
    pages: [
      {
        en: 'With all three brass vanes humming in harmony, a tall thermal updraft launches Tikhon onto the shimmering Dome of Stardust.',
        ru: 'Когда все три латунных флюгера встают по ветру, мощная тёплая струя поднимает Тихон на самый Купол звёздной пыли.',
      },
    ],
  },
  '10_to_11': {
    id: '10_to_11',
    dayBadge: { en: 'Day 640 · Turning Leaves', ru: 'День 640 · Листья меняют цвет' },
    title: { en: 'Act IV · Four Seasons of the Garden', ru: 'Акт IV · Четыре сезона сада' },
    mood: 'seasons',
    pages: [
      {
        en: 'Floating down on Umo’s silk breeze, Tikhon lands in the garden border just as dry August winds whip copper maple leaves across the ground.',
        ru: 'На шёлковой нити Умо Тихон спускается в сад как раз тогда, когда сухой августовский ветер сменяется золотым листопадом.',
      },
    ],
  },
  '11_to_12': {
    id: '11_to_12',
    dayBadge: { en: 'Day 688 · Silver Hoarfrost', ru: 'День 688 · Серебро инея' },
    title: { en: 'First Frost & Coming Thaw', ru: 'Первый иней и ожидание весны' },
    mood: 'seasons',
    pages: [
      {
        en: 'Autumn rain stills into crystalline hoarfrost overnight. Every droplet freezes into glass—waiting for eight persistent legs to melt three lenses and wake spring.',
        ru: 'Осенний дождь за ночь застывает серебряным инеем. Вся вода превращается в хрусталь — пока восемь упрямых лапок не растопят три ледяные линзы.',
      },
    ],
  },
  '12_to_13': {
    id: '12_to_13',
    dayBadge: { en: 'Day 715 · Open Veranda', ru: 'День 715 · Снова в Дом Двуногих' },
    title: { en: 'Act V · Operation "Kitchen" II', ru: 'Акт V · Операция «Кухня II»' },
    mood: 'kitchen',
    pages: [
      {
        en: 'On a sunlit April leaf, a fresh garden breeze carries Tikhon back inside the Giants’ House—high above stove drafts and copper sink siphons.',
        ru: 'На тёплом апрельском листе свежий ветерок заносит Тихон обратно в Дом Двуногих — прямо над тёплой тягой плиты к медному сифону.',
      },
    ],
  },
  '13_to_14': {
    id: '13_to_14',
    dayBadge: { en: 'Day 736 · Three Brass Suns', ru: 'День 736 · Навстречу трём солнцам' },
    title: { en: 'Ascent to the Three-Sun Sill', ru: 'На подоконник трёх солнц' },
    mood: 'caretaker',
    pages: [
      {
        en: 'Through acoustic water-seals of the copper U-trap, warm kettle steam lifts Tikhon onto the gleaming sunlit window sill where three brass suns slowly turn.',
        ru: 'Сквозь водяной замок медного сифона тёплый пар от чайника поднимает Тихон на залитый светом подоконник трёх солнц.',
      },
    ],
  },
  '14_to_finale': {
    id: '14_to_finale',
    dayBadge: { en: 'Day 742 · Grand Finale', ru: 'День 742 · Большой финал' },
    title: { en: 'Grand Finale · Eight Legs Through Every Era', ru: 'Большой финал · Сквозь все времена года' },
    mood: 'caretaker',
    pages: [
      {
        en: 'Three astrolabe beacons shine steady while Susya’s awakened colony folds and unfolds happily beside fresh rain droplets on the double glass.',
        ru: 'Три маяка астролябии светят ровно, а пробуждённая колония Суси спокойно разворачивается у капель свежего дождя за двойным стеклом.',
      },
      {
        en: 'From roof moss to subterranean mycelium, sky glass, winter frost, and the Three-Sun sill: “All eight legs present. Whenever the sky forgets water, we know how to wait.”',
        ru: 'От крышного мха до корней, купола, зимы и подоконника трёх солнц: «Лапки все восемь. Когда небо снова забудет о воде — мы уже знаем, как её дождаться».',
      },
    ],
  },
};

export interface LorePlaqueDef {
  id: string;
  chapter: ChapterId;
  x: number;
  z: number;
  title: LocalizedText;
  diaryKey: string;
}

export const LORE_PLAQUES: LorePlaqueDef[] = [
  { id: 'lore_ch1_a', chapter: 1, x: -14.2, z: -13.6, title: DIARY_TEXTS.diary_lore_ch1_a.title, diaryKey: 'diary_lore_ch1_a' },
  { id: 'lore_ch1_b', chapter: 1, x: 14.8, z: -12.4, title: DIARY_TEXTS.diary_lore_ch1_b.title, diaryKey: 'diary_lore_ch1_b' },
  { id: 'lore_ch2_a', chapter: 2, x: -13.5, z: 13.8, title: DIARY_TEXTS.diary_lore_ch2_a.title, diaryKey: 'diary_lore_ch2_a' },
  { id: 'lore_ch2_b', chapter: 2, x: 15.2, z: -11.8, title: DIARY_TEXTS.diary_lore_ch2_b.title, diaryKey: 'diary_lore_ch2_b' },
  { id: 'lore_ch3_a', chapter: 3, x: -14.8, z: -13.2, title: DIARY_TEXTS.diary_lore_ch3_a.title, diaryKey: 'diary_lore_ch3_a' },
  { id: 'lore_ch3_b', chapter: 3, x: 14.6, z: 12.8, title: DIARY_TEXTS.diary_lore_ch3_b.title, diaryKey: 'diary_lore_ch3_b' },
  { id: 'lore_ch4_a', chapter: 4, x: -14.4, z: 13.4, title: DIARY_TEXTS.diary_lore_ch4_a.title, diaryKey: 'diary_lore_ch4_a' },
  { id: 'lore_ch4_b', chapter: 4, x: 15.0, z: -12.8, title: DIARY_TEXTS.diary_lore_ch4_b.title, diaryKey: 'diary_lore_ch4_b' },
  { id: 'lore_ch5_a', chapter: 5, x: -13.8, z: -13.5, title: DIARY_TEXTS.diary_lore_ch5_a.title, diaryKey: 'diary_lore_ch5_a' },
  { id: 'lore_ch5_b', chapter: 5, x: 14.4, z: 13.6, title: DIARY_TEXTS.diary_lore_ch5_b.title, diaryKey: 'diary_lore_ch5_b' },
  { id: 'lore_ch6_a', chapter: 6, x: -14.5, z: -13.0, title: DIARY_TEXTS.diary_lore_ch6_a.title, diaryKey: 'diary_lore_ch6_a' },
  { id: 'lore_ch6_b', chapter: 6, x: 14.8, z: -13.2, title: DIARY_TEXTS.diary_lore_ch6_b.title, diaryKey: 'diary_lore_ch6_b' },
  { id: 'lore_ch7_a', chapter: 7, x: -14.2, z: -13.0, title: DIARY_TEXTS.diary_lore_ch7_a.title, diaryKey: 'diary_lore_ch7_a' },
  { id: 'lore_ch7_b', chapter: 7, x: 14.6, z: 12.4, title: DIARY_TEXTS.diary_lore_ch7_b.title, diaryKey: 'diary_lore_ch7_b' },
  { id: 'lore_ch8_a', chapter: 8, x: -14.6, z: 13.2, title: DIARY_TEXTS.diary_lore_ch8_a.title, diaryKey: 'diary_lore_ch8_a' },
  { id: 'lore_ch8_b', chapter: 8, x: 15.0, z: -12.2, title: DIARY_TEXTS.diary_lore_ch8_b.title, diaryKey: 'diary_lore_ch8_b' },
  { id: 'lore_ch9_a', chapter: 9, x: -14.0, z: -12.6, title: DIARY_TEXTS.diary_lore_ch9_a.title, diaryKey: 'diary_lore_ch9_a' },
  { id: 'lore_ch9_b', chapter: 9, x: 14.4, z: 13.0, title: DIARY_TEXTS.diary_lore_ch9_b.title, diaryKey: 'diary_lore_ch9_b' },
  { id: 'lore_ch10_a', chapter: 10, x: -14.8, z: 12.8, title: DIARY_TEXTS.diary_lore_ch10_a.title, diaryKey: 'diary_lore_ch10_a' },
  { id: 'lore_ch10_b', chapter: 10, x: 14.6, z: -12.8, title: DIARY_TEXTS.diary_lore_ch10_b.title, diaryKey: 'diary_lore_ch10_b' },
  { id: 'lore_ch11_a', chapter: 11, x: -14.2, z: -13.4, title: DIARY_TEXTS.diary_lore_ch11_a.title, diaryKey: 'diary_lore_ch11_a' },
  { id: 'lore_ch11_b', chapter: 11, x: 14.8, z: 13.2, title: DIARY_TEXTS.diary_lore_ch11_b.title, diaryKey: 'diary_lore_ch11_b' },
  { id: 'lore_ch12_a', chapter: 12, x: -14.6, z: 13.0, title: DIARY_TEXTS.diary_lore_ch12_a.title, diaryKey: 'diary_lore_ch12_a' },
  { id: 'lore_ch12_b', chapter: 12, x: 15.0, z: -13.0, title: DIARY_TEXTS.diary_lore_ch12_b.title, diaryKey: 'diary_lore_ch12_b' },
  { id: 'lore_ch13_a', chapter: 13, x: -14.0, z: -13.2, title: DIARY_TEXTS.diary_lore_ch13_a.title, diaryKey: 'diary_lore_ch13_a' },
  { id: 'lore_ch13_b', chapter: 13, x: 14.4, z: 12.6, title: DIARY_TEXTS.diary_lore_ch13_b.title, diaryKey: 'diary_lore_ch13_b' },
  { id: 'lore_ch14_a', chapter: 14, x: -14.5, z: 13.2, title: DIARY_TEXTS.diary_lore_ch14_a.title, diaryKey: 'diary_lore_ch14_a' },
  { id: 'lore_ch14_b', chapter: 14, x: 14.8, z: -12.6, title: DIARY_TEXTS.diary_lore_ch14_b.title, diaryKey: 'diary_lore_ch14_b' },
  // Expanded outer-territory Far-Edge Chronicles (optional exploration mini-quests, 58m..82m)
  { id: 'lore_ch1_edge', chapter: 1, x: -58.0, z: -54.0, title: DIARY_TEXTS.diary_lore_edge_ch1.title, diaryKey: 'diary_lore_edge_ch1' },
  { id: 'lore_ch2_edge', chapter: 2, x: 56.0, z: -62.0, title: DIARY_TEXTS.diary_lore_edge_ch2.title, diaryKey: 'diary_lore_edge_ch2' },
  { id: 'lore_ch3_edge', chapter: 3, x: -64.0, z: 52.0, title: DIARY_TEXTS.diary_lore_edge_ch3.title, diaryKey: 'diary_lore_edge_ch3' },
  { id: 'lore_ch4_edge', chapter: 4, x: 66.0, z: -56.0, title: DIARY_TEXTS.diary_lore_edge_ch4.title, diaryKey: 'diary_lore_edge_ch4' },
  { id: 'lore_ch5_edge', chapter: 5, x: -68.0, z: -60.0, title: DIARY_TEXTS.diary_lore_edge_ch5.title, diaryKey: 'diary_lore_edge_ch5' },
  { id: 'lore_ch6_edge', chapter: 6, x: 70.0, z: -64.0, title: DIARY_TEXTS.diary_lore_edge_ch6.title, diaryKey: 'diary_lore_edge_ch6' },
  { id: 'lore_ch7_edge', chapter: 7, x: -62.0, z: -58.0, title: DIARY_TEXTS.diary_lore_edge_ch7.title, diaryKey: 'diary_lore_edge_ch7' },
  { id: 'lore_ch8_edge', chapter: 8, x: 64.0, z: -60.0, title: DIARY_TEXTS.diary_lore_edge_ch8.title, diaryKey: 'diary_lore_edge_ch8' },
  { id: 'lore_ch9_edge', chapter: 9, x: -60.0, z: 54.0, title: DIARY_TEXTS.diary_lore_edge_ch9.title, diaryKey: 'diary_lore_edge_ch9' },
  { id: 'lore_ch10_edge', chapter: 10, x: 62.0, z: -56.0, title: DIARY_TEXTS.diary_lore_edge_ch10.title, diaryKey: 'diary_lore_edge_ch10' },
  { id: 'lore_ch11_edge', chapter: 11, x: -66.0, z: -54.0, title: DIARY_TEXTS.diary_lore_edge_ch11.title, diaryKey: 'diary_lore_edge_ch11' },
  { id: 'lore_ch12_edge', chapter: 12, x: 66.0, z: 56.0, title: DIARY_TEXTS.diary_lore_edge_ch12.title, diaryKey: 'diary_lore_edge_ch12' },
  { id: 'lore_ch13_edge', chapter: 13, x: -68.0, z: 58.0, title: DIARY_TEXTS.diary_lore_edge_ch13.title, diaryKey: 'diary_lore_edge_ch13' },
  { id: 'lore_ch14_edge', chapter: 14, x: 72.0, z: -62.0, title: DIARY_TEXTS.diary_lore_edge_ch14.title, diaryKey: 'diary_lore_edge_ch14' },
];

export const CHAPTER_EDGE_LANDMARK_NOTES: Record<ChapterId, LocalizedText> = {
  1: { en: 'Outer Slate Rim · Lichen & Pine Spores', ru: 'Дальний край шифера · Лишайник и споры' },
  2: { en: 'Zinc Solder Reef · Dry-Season Snail Trail', ru: 'Спайка желоба · След улитки в сухостой' },
  3: { en: 'Asphalt Tire Shoals · Star Reflections', ru: 'Колея у поребрика · Зеркало созвездий' },
  4: { en: 'Shoulder-Blade Ridge · Neutral Fur Clearing', ru: 'Холка Барона · Мирная поляна в шерсти' },
  5: { en: 'Skirting Frontier · Sunlit Shoe Threshold', ru: 'Плинтусный рубеж · Порог у садовых шагов' },
  6: { en: 'Outer Glass Verge · View of the Rain', ru: 'Кромка стекла · Окно в большой дождь' },
  7: { en: 'Subsoil Quartz Pocket · Groundwater Spring', ru: 'Кварцевый карман · Родник под землёй' },
  8: { en: 'Deep Humus Vault · Ancient Fern Spores', ru: 'Свод перегноя · Древние споры папоротника' },
  9: { en: 'Copper Roof Ridge · View Over Shed Moss', ru: 'Медный конёк · Вид на крышный мох' },
  10: { en: 'Zenith Weathervane · High Starry Breeze', ru: 'Зенитный флюгер · Высокий звёздный бриз' },
  11: { en: 'Sundial Terrace · Autumn Leaf Horizon', ru: 'Терраса часов · Горизонт листопада' },
  12: { en: 'Frozen Brass Spigot · Crystal Icicle Chimes', ru: 'Замёрзший кран · Хрустальный перезвон' },
  13: { en: 'Tile Backsplash Ridge · Crumb Frontier', ru: 'Кафельный бордюр · Рубеж крошек' },
  14: { en: 'Double-Glass Infinity · Every Season Linked', ru: 'Бесконечность стекла · Связь всех сезонов' },
};
