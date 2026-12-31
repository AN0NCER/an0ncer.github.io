import { el } from "./mod.dom.js";
import { animeUrl } from "./mod.poster.js";

/**
 * История с Shikimori: всё, что было с одним аниме за день, собирается в одну строку.
 */

/** @typedef {{ id: number, at: string, text: string, anime: { id: number, title: string, image: string | null } }} TEvent */

/**
 * @typedef {Object} TRow
 * @property {string} at - когда было последнее событие
 * @property {TEvent['anime']} anime
 * @property {string} text
 * @property {Set<'ep' | 'done' | 'rate'>} kinds - что в строке есть
 */

/** @returns {TEvent[]} */
export const toEvents = (list) => list.filter((x) => x.target).map((x) => ({
    id: x.id,
    at: x.created_at,
    // Оценка приходит в тегах: «Оценено на <b>9</b>»
    text: x.description.replace(/<[^>]*>/g, ''),
    anime: { id: x.target.id, title: x.target.russian || x.target.name, image: x.target.image?.preview ?? null }
}));

/* ---------- разбор ---------- */

/** «Просмотрен 3-й эпизод», «Просмотрены 1-й и 2-й эпизоды», «Просмотрены с 1-го по 5-й эпизоды» @returns {[number, number][] | null} */
function rangesOf(text) {
    if (!/^Просмотрен.*\d-(?:й|го).*эпизод/.test(text)) return null;

    const numbers = [...text.matchAll(/(\d+)-(?:й|го)/g)].map((x) => Number(x[1]));
    return / с \d+-го по /.test(text) ? [[numbers[0], numbers[1]]] : numbers.map((x) => [x, x]);
}

/** Соседние серии — одним промежутком */
function joinRanges(ranges) {
    const joined = [];

    for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
        const last = joined.at(-1);
        if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
        else joined.push([from, to]);
    }

    return joined;
}

function episodesText(ranges) {
    const joined = joinRanges(ranges);
    if (joined.length === 1 && joined[0][0] === joined[0][1]) return `${joined[0][0]}-я серия`;
    return `Серии ${joined.map(([from, to]) => from === to ? from : `${from}–${to}`).join(', ')}`;
}

const STATUS = {
    'Запланировано': 'Добавлено в планы',
    'Смотрю': 'Начато',
    'Добавлено в список': 'Добавлено в список'
};

/** Говорят сами за себя, даже если в этот день были и серии */
const STRONG = ['Отложено', 'Брошено'];

const REMOVED = 'Удалено из списка';

/** @param {TEvent[]} events - одно аниме за один день, новые первыми @returns {{ text: string, kinds: TRow['kinds'] }} */
function describe(events) {
    const kinds = new Set();
    if (events[0].text === REMOVED) return { text: REMOVED, kinds };

    const ranges = [];
    const rest = [];
    let total = null;
    let done = null;
    let rate = null;

    for (const { text } of events) {
        const episodes = rangesOf(text);
        const count = text.match(/^Просмотрен[оы]? (\d+) эпизод/);
        const changed = text.match(/^Изменена оценка \S+ (\d+) на (\d+)/);
        const rated = text.match(/оценено на (\d+)/i);
        const finished = text.match(/^(Просмотрено|Пересмотрено)(?: и оценено|$)/);

        if (episodes) ranges.push(...episodes);
        if (count) total ??= `Просмотрено серий: ${count[1]}`;
        if (finished) done ??= finished[1] === 'Пересмотрено' ? 'пересмотрено' : 'досмотрено';
        if (changed) rate ??= `оценка\u00a0${changed[1]}\u00a0→\u00a0${changed[2]}`;
        if (rated) rate ??= `оценка\u00a0${rated[1]}`;
        if (!episodes && !count && !finished && !changed && !rated && text !== REMOVED) rest.push(text);
    }

    if (ranges.length > 0 || total) kinds.add('ep');
    if (done) kinds.add('done');
    if (rate) kinds.add('rate');

    const strong = rest.find((x) => STRONG.includes(x));
    // «Добавлено в список» пишется вместе с тем, куда именно добавили
    const status = rest.find((x) => x !== 'Добавлено в список') ?? rest[0];

    const parts = [ranges.length > 0 ? episodesText(ranges) : total, done, rate, strong ?? (kinds.size === 0 && status ? STATUS[status] ?? status : null)].filter(Boolean);
    const text = parts.map((x, i) => i === 0 ? x : x[0].toLowerCase() + x.slice(1)).join(', ') || REMOVED;

    return { text: text[0].toUpperCase() + text.slice(1), kinds };
}

/**
 * @param {TEvent[]} events - новые первыми
 * @returns {Array<{ day: string, rows: TRow[] }>}
 */
export function foldHistory(events) {
    /** @type {Map<string, Map<number, TEvent[]>>} */
    const days = new Map();

    for (const event of events) {
        const key = new Date(event.at).toDateString();
        if (!days.has(key)) days.set(key, new Map());

        const day = days.get(key);
        if (!day.has(event.anime.id)) day.set(event.anime.id, []);
        day.get(event.anime.id).push(event);
    }

    return [...days.values()].map((day) => {
        const rows = [...day.values()].map((list) => ({ at: list[0].at, anime: list[0].anime, ...describe(list) }));
        return { day: rows[0].at, rows };
    });
}

/* ---------- строка ---------- */

/**
 * Строка истории: кадр, название, что было
 * @param {TRow} row
 * @param {{ of: (id: number) => any }} details
 * @param {{ about: string, side?: string }} options - about: вторая строка, side: справа
 */
export function historyRow({ anime }, details, { about, side }) {
    const { thumb, shot, poster } = details.of(anime.id);
    const src = thumb ?? shot ?? poster;

    return el('a', { className: 'hs-row', href: animeUrl(anime.id) },
        el('span', { className: 'hs-pic' }, src ? el('img', { src, alt: '', loading: 'lazy', decoding: 'async' }) : null),
        el('span', { className: 'hs-text' }, el('b', { textContent: anime.title }), el('small', { textContent: about })),
        side ? el('time', { textContent: side }) : null);
}
