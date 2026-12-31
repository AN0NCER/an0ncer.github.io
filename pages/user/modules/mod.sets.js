import { GraphQl } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { resource } from "/javascript/modules/tun.resource.js";

/**
 * Какие аниме входят в достижение и что из них посмотрено.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Сколько аниме жанра добавлять за раз и сколько просить у Shikimori: часть отсеется */
const OFFER = 16;
const ASK = 30;

const PLANS = 'planned,watching,on_hold';
const NEW = '!planned,!watching,!on_hold,!completed,!rewatching,!dropped';

/** Больше за один запрос Shikimori не отдаёт */
const PAGE = 50;

const CARD = ['id', 'russian', 'name', 'score', 'franchise', { airedOn: ['date', 'year'] }, { poster: ['mainUrl'] }];

/** Вышедшее, без клипов и роликов */
const REAL = { status: '"!anons"', kind: '"!music,!pv,!cm"' };

/** Хентай не предлагаем никогда, остальное 18+ — по настройке сайта */
const strict = () => typeof $PARAMETERS === 'undefined' || $PARAMETERS.censored !== false;

/** Сложность одного запроса у Shikimori ограничена: больше двух списков не проходит */
const AT_ONCE = 2;

const quoted = (value) => `"${value}"`;

const toCard = (x) => ({
    id: Number(x.id), title: x.russian || x.name, poster: x.poster?.mainUrl ?? null, status: x.userRate?.status ?? null,
    date: x.airedOn?.date ?? '9', year: x.airedOn?.year ?? null, score: x.score || null, franchise: x.franchise ?? null
});

/** Условия поиска: подходит любое. Несколько жанров в одном запросе означали бы «все сразу» */
function rulesOf(set, id) {
    if (set.franchise) return [{ franchise: quoted(id) }];

    return [
        ...(set.genres ?? []).map((genre) => ({ genre: quoted(genre) })),
        ...set.ids ? [{ ids: quoted(set.ids.join(',')) }] : [],
        ...set.old ? [{ season: quoted('2000,199x,ancient') }] : [],
        ...set.short ? [{ duration: quoted('S') }] : []
    ];
}

/** @param {{ args: object, mylist?: string }[]} list @returns {Promise<object[][]>} ответы в том же порядке */
async function ask(list, logged) {
    if (list.length > AT_ONCE) return (await Promise.all([ask(list.slice(0, AT_ONCE), logged), ask(list.slice(AT_ONCE), logged)])).flat();

    const root = Object.fromEntries(list.map(({ args, mylist }, i) => [`q${i}: animes`, {
        args: { ...args, ...mylist ? { mylist: quoted(mylist) } : {} },
        fields: logged ? [...CARD, { userRate: ['status'] }] : CARD
    }]));

    const { data } = await shiki(() => GraphQl.query(root).POST(logged), { priority: 8 });
    return list.map((x, i) => data[`q${i}`].map(toCard));
}

const unique = (list) => list.filter((x, i) => list.findIndex((y) => y.id === x.id) === i);

/**
 * Следующая порция жанра: сначала то, что уже в планах, потом популярное. Чужой профиль — просто популярное
 * @param {{ list: object[], at: { part: number, page: number, over: number[] } | null }} [known] - что уже показано и где остановились:
 *  часть, страница, какие условия закончились
 */
async function offer(set, id, mine, known = { list: [], at: { part: 0, page: 1, over: [] } }) {
    const rating = quoted(strict() ? '!rx,!r_plus' : '!rx');
    const rules = rulesOf(set, id).map((x) => ({ ...x, ...REAL, rating, limit: ASK, order: 'popularity' }));
    const parts = mine ? [PLANS, NEW] : [undefined];

    const list = [...known.list];
    const ids = new Set(list.map((x) => x.id));
    const series = new Set(list.map((x) => x.franchise).filter(Boolean));
    let { part, page, over } = known.at;

    // Просмотренные франшизы могут занять несколько страниц: за раз не больше четырёх
    for (let i = 0; i < 4 && part < parts.length && list.length < known.list.length + OFFER; i++) {
        const live = rules.map((x, n) => n).filter((n) => !over.includes(n));
        const found = await ask(live.map((n) => ({ args: { ...rules[n], page }, mylist: parts[part] })), mine);

        // Из нескольких условий — по очереди, чтобы одно не вытеснило другое
        for (const anime of Array.from({ length: ASK }, (x, n) => found.map((y) => y[n])).flat()) {
            // Из нового — по одному от франшизы
            if (!anime || ids.has(anime.id) || parts[part] !== PLANS && series.has(anime.franchise)) continue;

            ids.add(anime.id);
            if (anime.franchise) series.add(anime.franchise);
            list.push(anime);
        }

        over = [...over, ...live.filter((x, n) => found[n].length < ASK)];
        if (over.length < rules.length) page++;
        else [part, page, over] = [part + 1, 1, []];
    }

    return { list, at: part < parts.length ? { part, page, over } : null };
}

/** Франшиза или автор: всё, что засчитывается, от старого к новому */
async function contents(set, id, logged) {
    const args = {
        ...rulesOf(set, id)[0], ...REAL, limit: PAGE, order: 'id',
        ...set.not?.length ? { excludeIds: quoted(set.not.join(',')) } : {}
    };
    const list = [];

    for (let page = 1; ; page += AT_ONCE) {
        const pages = await ask(Array.from({ length: AT_ONCE }, (x, i) => ({ args: { ...args, page: page + i } })), logged);
        list.push(...pages.flat());
        if (pages.at(-1).length < PAGE) break;
    }

    return unique(list).sort((a, b) => a.date.localeCompare(b.date));
}

const setOf = async (id) => (await import('./data.sets.js')).SETS[id];

/**
 * Состав франшизы или автора
 * @param {{ id: string }} item - достижение
 * @param {string | null} viewer - чьи отметки; null — без учёта списка
 */
export const animesOf = ({ id }, viewer) => resource(`achievement:${viewer ?? 'all'}:${id}:all`, {
    keep: DAY,
    load: async () => ({ data: await contents(await setOf(id), id, !!viewer) })
});

/** Что посмотреть в жанре, первая порция: `{ list, at }`, at null — это всё */
export const offerOf = ({ id }, viewer) => resource(`achievement:${viewer ?? 'all'}:${id}:offer${strict() ? '' : ':any'}`, {
    keep: DAY,
    load: async () => ({ data: await offer(await setOf(id), id, !!viewer) })
});

/** Следующая порция: прежний список и продолжение */
export const moreOf = async ({ id }, viewer, known) => offer(await setOf(id), id, !!viewer, known);

/** Описание уровня */
export const aboutLevel = async (id, level) => (await setOf(id))?.texts?.[level - 1] ?? '';
