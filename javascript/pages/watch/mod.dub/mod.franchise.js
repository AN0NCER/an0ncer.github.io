// Франшиза для окна «Озвучки»: части по хронологии и что у студии в каждой.
// Текущая часть — по Kodik (свежее), остальные — по API озвучек.

/** Основные части; остальные в полосе вдвое короче */
const MAIN_KINDS = new Set(['tv', 'movie']);

/**
 * @typedef {object} DubPart
 * @property {string} id
 * @property {string} kind
 * @property {boolean} extra не TV и не фильм
 * @property {boolean} cur эта страница
 * @property {string} name
 * @property {string} short без общего начала названий: «Фрирен 2» вместо «Провожающая … Фрирен 2»
 * @property {number | null} year
 * @property {string | null} poster
 * @property {number} len серий (вышло; у фильма — 1)
 * @property {Map<number, [number|null, string|null]>} dubs студия → [серия, состояние]
 * @property {Map<number, [number|null, string|null]>} subs
 */

/** @typedef {{ parts: DubPart[], studios: Record<string, {name: string, short: string, kind: string}> }} DubFranchise */

/**
 * Студия на этой части по Kodik: лучшая ветка
 * @typedef {Map<number, { ep: number, full: boolean, tr: number }>} DubHere
 */

/**
 * @typedef {object} StudioOn
 * @property {Map<string, { ep: number|null, state: string|null, full: boolean }>} on часть → что есть
 * @property {number} done частей целиком
 * @property {number} n частей всего
 * @property {boolean} all
 * @property {boolean} allMain все основные целиком
 */

/**
 * Франшиза из ответа /titles?dubs=1 в порядке хронологии. Части, которых нет в Kodik (анонсы), не считаются
 * @param {{ id: string, kind: string, russian?: string, name?: string, airedOn?: {year: number}, poster?: {previewUrl: string} }[]} chronology
 * @param {{ studios: Record<string, any>, items: { id: string, inKodik: boolean, aired: number|null, total: number|null, dubs: any[], subs: any[] }[] }} res
 * @param {string} curId
 * @returns {DubFranchise}
 */
export function toFranchise(chronology, res, curId) {
    const byId = new Map(res.items.map((x) => [String(x.id), x]));
    const toMap = (list) => new Map(list.map(([s, ep, state]) => [s, [ep, state]]));
    // Хронология приходит от новых к старым; в плане — от первой части
    const list = chronology.filter(({ id }) => byId.get(String(id))?.inKodik).reverse()
        .sort((a, b) => (a.airedOn?.year ?? 9999) - (b.airedOn?.year ?? 9999));
    const parts = list.map((c) => {
        const x = byId.get(String(c.id));
        return {
            id: String(c.id),
            kind: c.kind,
            extra: !MAIN_KINDS.has(c.kind),
            cur: String(c.id) === String(curId),
            name: c.russian || c.name || '',
            short: '',
            year: c.airedOn?.year ?? null,
            poster: c.poster?.previewUrl ?? null,
            len: c.kind === 'movie' ? 1 : (x.aired || x.total || 0),
            dubs: toMap(x.dubs || []),
            subs: toMap(x.subs || []),
        };
    });
    const short = shortNames(parts.map((p) => p.name));
    parts.forEach((p, i) => { p.short = short[i]; });
    return { studios: res.studios, parts };
}

const FULL = new Set(['complete', 'caught']);

/** Слово для сравнения: без знаков в конце и регистра */
const word = (w) => w.replace(/[:.,!?—–-]+$/, '').toLowerCase();

/**
 * Короткие названия: убрать общее начало, оставив его последнее слово
 * («Провожающая в последний путь Фрирен 2» → «Фрирен 2»). Общее начало из двух слов остаётся: «Магическая битва 2»
 * @param {string[]} names
 */
function shortNames(names) {
    const words = names.map((n) => n.split(/\s+/).filter(Boolean));
    let k = 0;
    while (words.every((w) => k < w.length && word(w[k]) === word(words[0][k]))) k++;
    if (k < 3) return names;
    return words.map((w, i) => (w.length > k - 1 ? w.slice(k - 1).join(' ') : names[i]));
}

/**
 * Что у студии в каждой части
 * @param {DubFranchise} fran
 * @param {number} studio
 * @param {boolean} subs
 * @param {DubHere} here студии на этой части по Kodik (озвучки или субтитры — как subs)
 * @returns {StudioOn}
 */
export function studioOn(fran, studio, subs, here) {
    const on = new Map();
    let done = 0, mains = 0, mainDone = 0;
    for (const p of fran.parts) {
        if (!p.extra) mains++;
        let r = null;
        if (p.cur) {
            const h = here.get(studio);
            if (h) r = { ep: h.ep, state: h.full ? 'complete' : 'inprogress', full: h.full };
        } else {
            const x = (subs ? p.subs : p.dubs).get(studio);
            // У субтитров ветки озвучечной студии серий и состояния нет — есть, значит, целиком
            if (x) r = { ep: x[0], state: x[1], full: x[1] == null || FULL.has(x[1]) };
        }
        if (!r) continue;
        on.set(p.id, r);
        if (r.full) {
            done++;
            if (!p.extra) mainDone++;
        }
    }
    const n = fran.parts.length;
    return { on, done, n, all: done === n, allMain: mains > 0 && mainDone === mains };
}
