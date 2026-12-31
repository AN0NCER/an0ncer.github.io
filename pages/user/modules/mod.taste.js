import { UserRates } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { TCache } from "/javascript/modules/tun.cache.js";
import { el } from "./mod.dom.js";

/**
 * Насколько совпадают вкусы: сравниваются оценки аниме, которые поставили оба.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Сколько помнить результат */
const KEEP = 7 * DAY;
const MAX = 500;

/** Меньше общих оценок — процент случайный */
export const COMMON_MIN = 10;

/** Пока общих оценок мало, процент ближе к середине */
const DOUBT = 5;

/** Сравниваем понемногу: у Shikimori общий предел запросов в минуту на всю страницу */
const PARALLEL = 2;
const PER_MINUTE = 40;

/** За сколько число набегает до своего значения */
const COUNT = 800;

/** Не загрузилось — столько не спрашиваем снова */
const PAUSE = 60 * 1000;

/**
 * 100 — оценки одинаковые, 50 — совпадают не чаще, чем у случайных людей
 * @param {Map<number, number>} mine - аниме → оценка
 * @param {Map<number, number>} theirs
 * @returns {TTaste}
 */
export function compareTaste(mine, theirs) {
    const pairs = [...mine].filter(([id]) => theirs.has(id)).map(([id, score]) => [score, theirs.get(id)]);
    const common = pairs.length;
    if (common < COMMON_MIN) return { percent: null, common };

    const mean = (i) => pairs.reduce((sum, x) => sum + x[i], 0) / common;
    // Один всем ставит 9, другой 6: важно не это, а что из общего понравилось больше
    const shift = mean(0) - mean(1);
    const gap = (a, b) => Math.abs(a - b - shift);

    const real = pairs.reduce((sum, [a, b]) => sum + gap(a, b), 0) / common;

    // Каким было бы расхождение, если оценки друга перемешать
    const count = (i) => pairs.reduce((all, x) => all.set(x[i], (all.get(x[i]) ?? 0) + 1), new Map());
    const [left, right] = [count(0), count(1)];
    let random = 0;
    for (const [a, n] of left) for (const [b, m] of right) random += gap(a, b) * n * m / common ** 2;

    // Все общие аниме оценены одинаково: сравнивать не по чему
    if (random === 0) return { percent: null, common };

    const alike = (1 - real / random) * common / (common + DOUBT);
    return { percent: Math.round(Math.min(100, Math.max(0, 50 + 50 * alike))), common };
}

/** @typedef {{ percent: number | null, common: number }} TTaste - percent null: общих оценок мало */

/** @type {Map<string, ReturnType<typeof createTaste>>} */
const opened = new Map();

/** @param {string} viewer - с чьими оценками сравнивать */
export function tasteOf(viewer) {
    if (!opened.has(viewer)) opened.set(viewer, createTaste(viewer));
    return opened.get(viewer);
}

function createTaste(viewer) {
    const cache = new TCache();
    const key = `taste:${viewer}`;

    /** @type {Map<number, TTaste & { at: number }>} */
    const known = new Map();
    /** Кого ждут на экране @type {Map<number, Set<(taste: TTaste | null, fresh: boolean) => void>>} */
    const wanted = new Map();
    const running = new Set();
    const failed = new Set();

    let starts = [];
    let timer = 0;
    let mine = null;

    const scoresOf = async (uid) => {
        const rates = await shiki(() => UserRates.list({ user_id: uid, target_type: 'Anime' }).GET(true), { priority: -1 });
        return new Map(rates.filter((x) => x.score > 0).map((x) => [x.target_id, x.score]));
    };

    const myScores = () => mine ??= scoresOf(viewer).catch((err) => { mine = null; throw err; });

    const ready = Promise.race([cache.get('requests', key), new Promise((resolve) => setTimeout(resolve, 1000, null))])
        .catch(() => null)
        .then((saved) => { for (const [id, x] of saved?.list ?? []) if (Date.now() - x.at < KEEP) known.set(id, x); });

    const tell = (id, taste, fresh = false) => {
        const waiting = wanted.get(id) ?? [];
        wanted.delete(id);
        for (const show of waiting) show(taste, fresh);
    };

    async function compare(id) {
        running.add(id);
        starts.push(Date.now());

        try {
            const [me, friend] = await Promise.all([myScores(), scoresOf(id)]);
            known.delete(id);
            known.set(id, { ...compareTaste(me, friend), at: Date.now() });
            cache.put('requests', key, { list: [...known].slice(-MAX) }, KEEP);
        } catch (err) {
            console.log('[taste]', err);
            failed.add(id);
            setTimeout(() => failed.delete(id), PAUSE);
        }

        running.delete(id);
        tell(id, known.get(id) ?? null, true);
        pump();
    }

    function pump() {
        clearTimeout(timer);

        for (const id of [...wanted.keys()]) {
            if (known.has(id)) { tell(id, known.get(id)); continue; }
            if (failed.has(id)) { tell(id, null); continue; }
            if (running.has(id)) continue;
            if (running.size >= PARALLEL) return;

            const now = Date.now();
            starts = starts.filter((x) => now - x < 60_000);
            if (starts.length >= PER_MINUTE) {
                timer = setTimeout(pump, starts[0] + 60_000 - now);
                return;
            }

            compare(id);
        }
    }

    return {
        /** Прочитано то, что лежит на устройстве */
        ready,

        /** Уже известное, без запроса @returns {TTaste | undefined} */
        known: (id) => known.get(Number(id)),

        /**
         * Узнать один раз. Список друга загружается, только если результата ещё нет
         * @param {number | string} id
         * @param {(taste: TTaste | null, fresh: boolean) => void} show - null: не загрузилось; fresh: посчитано только что, а не взято с устройства
         * @returns {() => void} больше не нужно: человека пролистали
         */
        want(id, show) {
            const uid = Number(id);
            if (!wanted.has(uid)) wanted.set(uid, new Set());
            wanted.get(uid).add(show);
            ready.then(pump);

            return () => {
                const waiting = wanted.get(uid);
                waiting?.delete(show);
                if (waiting?.size === 0) wanted.delete(uid);
            };
        }
    };
}

/* ---------- показ ---------- */

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Число набегает от нуля */
function countUp(node, percent) {
    const start = performance.now();

    const step = (now) => {
        const part = calm.matches || !node.isConnected ? 1 : Math.min(1, Math.max(0, now - start) / COUNT);
        node.textContent = `${Math.round(percent * (1 - (1 - part) ** 3))}%`;
        if (part < 1) requestAnimationFrame(step);
    };

    node.textContent = '0%';
    requestAnimationFrame(step);
}

/** Что делать, когда элемент появился на экране; вернувшаяся функция — когда ушёл @type {WeakMap<Element, { enter: () => (() => void) | void, leave?: (() => void) | void }>} */
const seen = new WeakMap();

const observer = new IntersectionObserver((list) => {
    for (const { target, isIntersecting } of list) {
        const item = seen.get(target);
        item.leave?.();
        item.leave = isIntersecting ? item.enter() : undefined;
    }
});

/**
 * Процент рядом с другом: считается, когда строка на экране
 * @param {{ id: number }} user
 * @returns {HTMLElement | null} null — сравнивать не с кем: нет входа или это сам человек
 */
export function tasteMark(user, { taste, viewer }) {
    if (!taste || String(user.id) === viewer) return null;

    const node = el('strong', { className: 'fr-taste' });

    const show = (value, fresh) => {
        const percent = value?.percent ?? null;
        node.classList.toggle('-none', percent === null);
        if (percent === null) return;

        node.classList.remove('blank');
        if (fresh) countUp(node, percent);
        else node.textContent = `${percent}%`;
        node.title = `Вкусы совпадают на ${value.percent}%`;
        node.setAttribute('role', 'img');
        node.setAttribute('aria-label', node.title);
    };

    const now = taste.known(user.id);
    if (now) {
        show(now);
        return node;
    }

    seen.set(node, {
        enter: () => {
            let waiting = true;

            const cancel = taste.want(user.id, (value, fresh) => {
                waiting = false;
                show(value, fresh);
                if (value) observer.unobserve(node);
            });

            // Сохранённый результат показываем сразу, без ожидания
            taste.ready.then(() => {
                if (!waiting || taste.known(user.id)) return;
                node.classList.remove('-none');
                node.classList.add('blank');
            });

            return () => { waiting = false; cancel(); };
        }
    });
    observer.observe(node);
    return node;
}

/**
 * Чужой профиль: место занято сразу, текст появляется, когда посчитали
 * @param {{ taste: ReturnType<typeof tasteOf>, uid: string }} source
 * @param {() => void} onDraw - текст сменился
 */
export function tasteCard({ taste, uid }, onDraw) {
    const node = el('section', { className: 'taste', ariaLabel: 'Совпадение вкусов' });

    const draw = (value, fresh) => {
        const [mark, title, text] = value === undefined ? [el('b', { className: 'blank' }), 'Сравниваем вкусы', 'По вашим общим аниме']
            : value === null ? ['', 'Сравнить вкусы не получилось', 'Откройте профиль чуть позже']
                : value.percent === null ? ['', 'Вкусы пока не сравнить', value.common < COMMON_MIN ? `Общих оценок: ${value.common}, нужно хотя бы ${COMMON_MIN}` : 'У общих аниме одинаковые оценки']
                    : [el('b', { textContent: `${value.percent}%` }), 'Вкусы совпадают', `${value.common} аниме оценили вы оба`];

        node.classList.toggle('-fresh', fresh === true);
        node.classList.toggle('-none', value !== undefined && value?.percent == null);
        if (fresh && value?.percent) countUp(mark, value.percent);
        node.replaceChildren(...mark ? [mark] : [], el('span', {}, title, el('small', { textContent: text })));
    };

    draw(taste.known(uid));
    if (!taste.known(uid)) taste.want(uid, (value, fresh) => { draw(value, fresh); onDraw(); });
    return node;
}
