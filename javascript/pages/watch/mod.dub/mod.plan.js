// Разметка окна «Озвучка на всю франшизу» и блока «Ещё» в конце списка озвучек.

import { plural, TITLE_KIND } from "../../../modules/dubs/dubs.format.js";
import { studioOn } from "./mod.franchise.js";
import { hereOf } from "./mod.list.js";

const PART = ['часть', 'части', 'частей'];
const PARTS = ['части', 'частей', 'частей'];
const IN_PARTS = ['части', 'частях', 'частях'];

/** Сколько обложек частей в «Ещё» */
const TIP_POSTERS = 4;
/** Сколько недостающих частей перечислять в подписи */
const GAPS_MAX = 2;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const img = (url) => (url ? ` style="--img:url('${esc(url)}')"` : '');
const kindName = (k) => TITLE_KIND[k] || k || '';
const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-chevron-right"></use></svg>';

/**
 * @typedef {object} RankedStudio
 * @property {number} id
 * @property {string} name
 * @property {string} short
 * @property {import('./mod.franchise.js').StudioOn} st
 * @property {{ ep: number, full: boolean, tr: number } | undefined} here ветка на этой части
 */

/**
 * Студии франшизы: больше частей целиком — выше
 * @param {import('./mod.franchise.js').DubFranchise} fran
 * @param {import('./mod.list.js').DubItem[]} items
 * @param {boolean} [subs] субтитры
 * @returns {RankedStudio[]}
 */
export function rankStudios(fran, items, subs = false) {
    const here = hereOf(items, subs);
    const known = new Map(items.filter((d) => d.studio != null && d.subs === subs).map((d) => [d.studio, d]));
    const ids = new Set(here.keys());
    for (const p of fran.parts) for (const id of (subs ? p.subs : p.dubs).keys()) ids.add(id);

    return [...ids].map((id) => {
        const info = fran.studios[id];
        const d = known.get(id);
        return {
            id,
            name: info?.name || d?.hueName || String(id),
            short: info?.short || d?.short || '?',
            st: studioOn(fran, id, subs, here),
            here: here.get(id),
        };
    })
        .filter((x) => x.st.on.size)
        .sort((a, b) => (b.st.done - a.st.done) || (Number(b.st.allMain) - Number(a.st.allMain)) ||
            (b.st.on.size - a.st.on.size) || a.name.localeCompare(b.name));
}

/** Выбранная озвучка во франшизе @returns {{ d: any, st: import('./mod.franchise.js').StudioOn } | null} */
export function mineOf(fran, items) {
    const d = items.find((x) => x.sel);
    if (!d || d.studio == null) return null;
    return { d, st: studioOn(fran, d.studio, d.subs, hereOf(items, d.subs)) };
}

const avatar = (s) => `<i class="ds-av" aria-hidden="true">${esc(s.short)}</i>`;

/** «нет «Мини-серий», «Фрирен 2» 9/12 и ещё 3» */
function gaps(fran, st) {
    const miss = fran.parts.filter((p) => !st.on.get(p.id)?.full);
    const text = miss.slice(0, GAPS_MAX).map((p) => {
        const r = st.on.get(p.id);
        return r ? `«${esc(p.short)}» ${r.ep ?? 0} из ${p.len}` : `нет «${esc(p.short)}»`;
    });
    if (miss.length > GAPS_MAX) text.push(`и ещё ${miss.length - GAPS_MAX}`);
    return text.join(', ');
}

/** Кто озвучил целиком: «AniDUB», «AniDUB и SHIZA», «AniDUB, SHIZA и ещё 2» */
const names = (list) => (list.length > 2
    ? `${list.slice(0, 2).map((s) => esc(s.name)).join(', ')} и ещё ${list.length - 2}`
    : list.map((s) => esc(s.name)).join(' и '));

/**
 * «Ещё»: выбранная озвучка во франшизе — внутренность кнопки .ds-tip
 * @param {import('./mod.franchise.js').DubFranchise} fran
 * @param {RankedStudio[]} ranked
 * @param {ReturnType<typeof mineOf>} mine
 */
export function tipHTML(fran, ranked, mine) {
    const n = fran.parts.length;
    const st = mine?.st;
    const name = mine ? esc(mine.d.hueName) : '';
    const full = ranked.filter((s) => s.st.all);
    const fullMain = ranked.filter((s) => s.st.allMain);

    let title, text;
    if (st?.all) {
        title = `${name} — вся франшиза`;
        text = `Все ${n} ${plural(n, PART)} озвучены до конца`;
    } else if (st?.allMain) {
        const miss = fran.parts.filter((p) => p.extra && !st.on.get(p.id)?.full).slice(0, GAPS_MAX).map((p) => `«${esc(p.short)}»`).join(', ');
        title = `${name} есть во всех основных частях`;
        text = `Нет ${miss}${full.length ? ` — целиком франшизу озвучили ${names(full)}` : ''}`;
    } else {
        const g = st ? gaps(fran, st) : '';
        title = st ? `${name} — ${st.done} из ${n} ${plural(n, PARTS)} целиком` : 'Озвучка для всей франшизы';
        text = `${g ? `${g.charAt(0).toUpperCase()}${g.slice(1)}. ` : ''}${fullMain.length ? `Все основные части целиком — у ${names(fullMain)}` : 'Никто не озвучил франшизу целиком'}`;
    }

    const dots = fran.parts.slice(0, TIP_POSTERS).map((p) => {
        const r = st?.on.get(p.id);
        return `<i class="${r?.full ? '-y' : r ? '-p' : '-n'}"${img(p.poster)}></i>`;
    }).join('');

    return `<span class="ds-tph"><span class="ds-tps" aria-hidden="true">${dots}</span>` +
        `<small>Франшиза · ${n} ${plural(n, PART)}</small>${CHEVRON}</span>` +
        `<span class="ds-tt"><b>${title}</b><span>${text}</span></span>`;
}

/**
 * Что включится в каждой части: выбранная озвучка, а где её нет — другая.
 * Другой первой берётся та, что закрывает больше таких частей; со всеми сериями — раньше неполных.
 * @param {import('./mod.franchise.js').DubFranchise} fran
 * @param {RankedStudio[]} ranked
 * @param {RankedStudio} s выбранная
 * @returns {Map<string, { s: RankedStudio, r: { ep: number|null, state: string|null, full: boolean }, mine: boolean }>}
 *  части без озвучки в ответ не попадают
 */
export function planParts(fran, ranked, s) {
    const res = new Map();
    for (const p of fran.parts) {
        const r = s.st.on.get(p.id);
        if (r) res.set(p.id, { s, r, mine: true });
    }
    for (const ok of [(r) => r?.full, (r) => !!r]) {
        for (;;) {
            const left = fran.parts.filter((p) => !res.has(p.id));
            let best = null, max = 0;
            for (const x of ranked) {
                const n = left.filter((p) => ok(x.st.on.get(p.id))).length;
                if (n > max) { best = x; max = n; }
            }
            if (!best) break;
            for (const p of left) {
                const r = best.st.on.get(p.id);
                if (ok(r)) res.set(p.id, { s: best, r, mine: false });
            }
        }
    }
    return res;
}

/** Озвучек в окне сразу, остальные — «Все озвучки» */
const SHOW = 4;

/**
 * Окно «Озвучка на всю франшизу» — внутренность .ds-plan-body
 * @param {import('./mod.franchise.js').DubFranchise} fran
 * @param {RankedStudio[]} ranked
 * @param {{ s: RankedStudio, parts: ReturnType<typeof planParts>, now: number | null, started: Set<string>, all: boolean }} o
 *  s — выбранная; now — студия в плеере; started — части, где озвучка не изменится; all — показать все озвучки
 */
export function planHTML(fran, ranked, { s, parts, now, started, all }) {
    const n = fran.parts.length;
    const mine = s.st.on.size;
    const other = fran.parts.filter((p) => parts.has(p.id) && !parts.get(p.id).mine && !started.has(p.id)).length;
    const none = n - parts.size;
    const rest = [
        other && `в ${other} ${plural(other, IN_PARTS)} включится другая озвучка`,
        none && `${none} ${plural(none, PART)} никто не озвучил`,
    ].filter(Boolean).join(', ');
    const sum = `<p class="ds-sum"><b>${esc(s.name)}</b> есть ${mine === n ? `во всех ${n} ${plural(n, IN_PARTS)}` : `в ${mine} ${plural(mine, IN_PARTS)} из ${n}`}.` +
        `${rest ? `<span>Ещё ${rest}.</span>` : ''}` +
        `${started.size ? '<span>В частях, которые вы уже начали смотреть, озвучка не изменится.</span>' : ''}</p>`;

    const card = (p) => {
        const x = parts.get(p.id);
        const keep = started.has(p.id);
        let st = '<span>Озвучки нет</span>';
        if (keep) st = '<small>Вы уже начали</small><span>Озвучка не изменится</span>';
        else if (x) {
            const label = [x.mine ? '' : 'Другая озвучка', x.r.full ? '' : `${x.r.ep ?? 0} из ${p.len} серий`].filter(Boolean).join(' · ');
            st = `<small>${label || 'Озвучка'}</small><span>${esc(x.s.name)}</span>`;
        }
        return `<div class="ds-part${p.cur ? ' -cur' : ''}${x || keep ? '' : ' -no'}" role="listitem"><i${img(p.poster)}></i>` +
            `<div class="ds-pt"><b title="${esc(p.name)}">${esc(p.short)}</b>` +
            `<small>${[p.cur ? 'Сейчас' : '', kindName(p.kind), p.year].filter(Boolean).join(' · ')}</small></div>` +
            `<div class="ds-pd${x?.mine && !keep ? ' -mine' : ''}">${st}</div></div>`;
    };

    // Озвучки этой части: та, что в плеере, потом — у кого больше частей
    const cur = fran.parts.find((p) => p.cur);
    const list = ranked.filter((x) => x.here || x === s)
        .sort((a, b) => Number(b.id === now) - Number(a.id === now) || b.st.on.size - a.st.on.size || b.st.done - a.st.done);
    const row = (x) => {
        const k = x.st.on.size;
        const text = [x.id === now ? 'Сейчас в плеере' : '', k === n ? `Все ${n} ${plural(n, PART)}` : `${k} из ${n} ${plural(n, PARTS)}`].filter(Boolean).join(' · ');
        const here = !x.here ? 'В этой части её нет' : x.here.full ? '' : `В этой части ${x.here.ep} из ${cur?.len ?? 0} серий`;
        return `<button type="button" class="ds-prow" role="radio" aria-checked="${x === s}" data-ds="planpick" data-studio="${x.id}">${avatar(x)}` +
            `<span class="ds-rt"><b>${esc(x.name)}</b><small>${text}${here ? `<br>${here}` : ''}</small></span><i class="ds-radio" aria-hidden="true"></i></button>`;
    };
    const rows = list.filter((x, k) => all || k < SHOW || x === s).map(row).join('');
    const more = list.length > SHOW
        ? `<button type="button" class="ds-more-btn" data-ds="planall">${all ? 'Свернуть' : `Все озвучки · ${list.length}`}</button>`
        : '';

    return `${sum}<div class="ds-parts" role="list" tabindex="0" aria-label="Части франшизы">${fran.parts.map(card).join('')}</div>` +
        `<h3 class="ds-ph" id="ds-ph">С какой озвучкой смотреть</h3>` +
        `<div class="ds-rows"><div role="radiogroup" aria-labelledby="ds-ph">${rows}</div>${more}</div>`;
}

/**
 * Панель окна: кнопка или «уже включена»
 * @param {RankedStudio} s
 * @param {boolean} on эта озвучка уже выбрана для всех частей
 * @param {boolean} other где-то включится другая озвучка
 */
export function planFootHTML(s, on, other) {
    if (on) {
        return `<div class="ds-set"><span>${esc(s.name)} уже выбрана для всех частей</span>` +
            `<button type="button" data-ds="planoff">Отменить</button></div>`;
    }
    return `<button type="button" class="ds-go" data-ds="planset"><span>Смотреть все части в озвучке ${esc(s.name)}</span>` +
        `${other ? '<small>Где её нет, включится другая озвучка</small>' : ''}</button>`;
}
