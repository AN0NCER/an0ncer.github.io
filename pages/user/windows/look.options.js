/**
 * Что можно выбрать в оформлении шапки: значение → название.
 */

export const SCENES = {
    rhombs: 'Ромбы', aurora: 'Сияние', liquid: 'Жидкий цвет', waves: 'Волны', warp: 'Гиперпрыжок', grid: 'Неоновая сетка',
    smoke: 'Дым', lines: 'Линии высот', rays: 'Лучи', tunnel: 'Тоннель', dots: 'Точки', blobs: 'Лава', water: 'Вода',
    bokeh: 'Огни города', pulse: 'Пульс', pixels: 'Пиксели', threads: 'Нити', sky: 'Звёздное небо'
};

/** Спокойные фоны, остальные яркие */
export const CALM = ['aurora', 'waves', 'smoke', 'lines', 'dots', 'water', 'bokeh', 'threads', 'sky'];

export const FILTERS = {
    none: 'Без фильтра', glitch: 'Помехи', pixel: 'Крупные пиксели', half: 'Печать точками', ripple: 'Рябь',
    mirror: 'Калейдоскоп', crt: 'Старый экран', grain: 'Плёнка', duo: 'Два цвета', flute: 'Рифлёное стекло',
    manga: 'Манга', drops: 'Дождь на стекле', holo: 'Голограмма'
};

export const PARTS = {
    snow: 'Снег', petals: 'Лепестки', rain: 'Дождь', sparks: 'Искры', flies: 'Светлячки', bubbles: 'Пузыри',
    comets: 'Кометы', confetti: 'Конфетти', leaves: 'Листья', hexes: 'Ромбики', links: 'Созвездия', bolts: 'Молнии'
};

export const HEIGHTS = { low: 'Низкая', mid: 'Средняя', tall: 'Высокая', full: 'На весь экран' };
export const LAYOUTS = {
    left: 'Слева', center: 'По центру', huge: 'Крупный ник', line: 'В одну строку',
    mag: 'Обложка журнала', spine: 'Вертикальный ник'
};
export const EDGES = { hex: 'Ромбы', fade: 'Растворяется', wave: 'Волна', arc: 'Дуга', slant: 'Наклон', pixel: 'Пиксели', flat: 'Ровный' };

export const NICKS = {
    none: 'Без эффекта', glow: 'Свечение', grad: 'Два цвета', shine: 'Блик', neon: 'Неон',
    out: 'Контур', glitch: 'Помехи', wave: 'Волна', deep: 'Объёмный'
};

export const FONTS = { manrope: 'Обычный', unbounded: 'Широкий', comfortaa: 'Мягкий', pixel: 'Пиксельный', caveat: 'Рукописный' };

export const SHAPES = { rom: 'Ромбик', round: 'Круг', sq: 'Квадрат' };

export const RINGS = {
    own: 'Серая', color: 'Цветная', duo: 'Два цвета', gold: 'Сине-золотая',
    spin: 'Вращается', pulse: 'Пульсирует', level: 'Полоса уровня'
};

/** Подходят к любой форме */
export const FRAMES = {
    none: 'Без рамки', ice: 'Лёд', magic: 'Магический круг', dragon: 'Дракон', shadow: 'Тёмная аура', cat: 'Кошачьи ушки',
    wings: 'Крылья', comb: 'Соты', water: 'Волна', neon: 'Неон', pixel: 'Пиксели', gold: 'Золото'
};

/** Объёмные: каждая сделана под одну форму */
export const VOLUMES = {
    rom: {
        vfox: 'Кицунэ', vdragon: 'Лазурный дракон', vcrystal: 'Кристаллы', vsakura: 'Ветка сакуры', vmech: 'Меха',
        vsea: 'Море и карпы', vwitch: 'Полка ведьмы', vdemon: 'Повелитель демонов', vsweet: 'Сладости',
        vwolf: 'Серебряный волк', vkitten: 'Котёнок Tunime', vsamurai: 'Самурай'
    },
    round: {
        vmoon: 'Лунный кролик', vramen: 'Котёнок и рамен', vforest: 'Волшебный лес', vmoths: 'Лунные мотыльки',
        vgears: 'Часовой механизм', vcosmos: 'Космос', vmagical: 'Волшебница'
    },
    sq: {
        vmimic: 'Мимик', vgrimoire: 'Гримуар', vcastle: 'Небесный замок', vknight: 'Серебряный рыцарь',
        vtv: 'Котёнок на телевизоре', vstall: 'Ночная лавка', varcade: 'Игровой автомат'
    }
};

export const VOLUME_TITLES = { rom: 'Объёмные для ромбика', round: 'Объёмные для круга', sq: 'Объёмные для квадрата' };
export const SHAPE_CHANGES = { rom: 'Аватар станет ромбиком', round: 'Аватар станет круглым', sq: 'Аватар станет квадратным' };

/** Подходит ли рамка к форме аватара */
export const fits = (frame, shape) => frame in FRAMES || frame in VOLUMES[shape];

export const COLORS = [
    ['Синий и золото', '#2393F1', '#EBC709'], ['Сияние', '#2FD6A3', '#4C6BFF'], ['Неон', '#FF4FA3', '#27C4F5'],
    ['Космос', '#8B6CF0', '#3AA6FF'], ['Закат', '#FF7A45', '#E0387F'], ['Сакура', '#FF8FB8', '#B79BFF'],
    ['Океан', '#22B8D6', '#2458E6'], ['Тревога', '#F04848', '#FFB199'], ['Лайм', '#A4DB3A', '#12A67C'],
    ['Огонь', '#FF9A1F', '#E5352B'], ['Лёд', '#9FD8FF', '#5C7CFA'], ['Графит', '#C3CAD6', '#6C7686']
];

const colors = (name) => COLORS.find(([x]) => x === name).slice(1);

/** Образ меняет всё, кроме картинки аватара и отклика на касания */
const BASE = {
    scene: 'rhombs', filter: 'none', layout: 'left', height: 'mid', edge: 'hex', nick: 'none', font: 'manrope',
    shape: 'rom', ring: 'gold', picture: null, colors: colors('Синий и золото'), parts: [],
    speed: 1, power: 1, frame: 'none'
};

const preset = (id, name, look) => ({ id, name, look: { ...BASE, ...look, preset: id } });

export const PRESETS = [
    preset('tunime', 'Ромбы Tunime', { frame: 'vfox' }),
    preset('aurora', 'Северное сияние', {
        scene: 'aurora', colors: colors('Сияние'), parts: ['snow'], layout: 'center', edge: 'fade', nick: 'glow', ring: 'duo', frame: 'vcrystal'
    }),
    preset('neon', 'Неоновая ночь', {
        scene: 'grid', colors: colors('Неон'), filter: 'crt', layout: 'huge', edge: 'flat', nick: 'neon', font: 'unbounded',
        shape: 'sq', ring: 'duo', frame: 'varcade'
    }),
    preset('warp', 'Гиперпрыжок', {
        scene: 'warp', colors: colors('Космос'), parts: ['comets'], layout: 'center', height: 'full', edge: 'arc', nick: 'shine',
        shape: 'round', ring: 'spin', frame: 'vcosmos'
    }),
    preset('glass', 'Жидкое стекло', {
        scene: 'liquid', colors: colors('Закат'), filter: 'flute', layout: 'center', edge: 'wave', ring: 'own', frame: 'vsea'
    }),
    preset('sakura', 'Сакура', {
        scene: 'threads', colors: colors('Сакура'), parts: ['petals'], edge: 'wave', nick: 'wave', font: 'comfortaa', ring: 'color', frame: 'vsakura'
    }),
    preset('deep', 'Глубина', {
        scene: 'water', colors: colors('Океан'), parts: ['bubbles'], layout: 'mag', edge: 'wave', ring: 'duo', frame: 'vdragon'
    }),
    preset('glitch', 'Сбой системы', {
        scene: 'pixels', colors: colors('Тревога'), filter: 'glitch', edge: 'pixel', nick: 'glitch', font: 'unbounded', shape: 'sq', ring: 'pulse', frame: 'pixel'
    }),
    preset('heroes', 'Мои герои', { scene: 'image', picture: 'wall', edge: 'fade', frame: 'comb' }),
    preset('rain', 'Дождливый город', {
        scene: 'bokeh', colors: colors('Огонь'), parts: ['rain'], edge: 'fade', nick: 'grad', shape: 'round', ring: 'own', frame: 'vgears'
    }),
    preset('storm', 'Гроза', {
        scene: 'smoke', colors: colors('Лёд'), parts: ['bolts', 'rain'], layout: 'huge', edge: 'slant', nick: 'out', font: 'unbounded', ring: 'pulse', frame: 'vwolf'
    }),
    preset('calm', 'Спокойный', { scene: 'lines', colors: colors('Графит'), layout: 'line', edge: 'flat', height: 'low', ring: 'own' })
];

const any = (list) => list[Math.floor(Math.random() * list.length)];
const anyKey = (options) => any(Object.keys(options));

/** Случайная шапка, кроме картинок: фон не повторяет прежний */
export function randomLook(current) {
    const shape = Math.random() < .5 ? 'rom' : anyKey(SHAPES);
    const parts = Object.keys(PARTS).sort(() => Math.random() - .5);

    return {
        ...BASE,
        preset: 'custom',
        scene: any(Object.keys(SCENES).filter((x) => x !== current.scene)),
        colors: any(COLORS).slice(1),
        filter: Math.random() < .5 ? 'none' : anyKey(FILTERS),
        parts: parts.slice(0, any([0, 0, 1, 1, 1, 2])),
        layout: anyKey(LAYOUTS),
        edge: anyKey(EDGES),
        nick: anyKey(NICKS),
        font: Math.random() < .6 ? 'manrope' : anyKey(FONTS),
        shape,
        ring: anyKey(RINGS),
        frame: anyKey({ ...FRAMES, ...VOLUMES[shape] })
    };
}
