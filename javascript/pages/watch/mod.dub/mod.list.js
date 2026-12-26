// Список озвучек окна «Озвучки»: строки из ответа Kodik по группам.
// Целиком — первые и без заголовка, затем «Идёт», «Брошено» (свёрнута) и субтитры.
// Студия, сокращение, состояние и франшиза — из API озвучек; без него — только Kodik.

import { ago, plural } from "../../../modules/dubs/dubs.format.js";
import { studioOn } from "./mod.franchise.js";

/** Слова, которые не дают букву в аватаре, если есть другие */
const SKIP = /^(студия|studio|project|team|media|то|group|dub|subs?|subtitles|субтитры|tv)$/i;

const EPISODES = ['серия', 'серии', 'серий'];
const PARTS = ['части', 'частей', 'частей'];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Буквы студии, если API озвучек не ответил: AniLibria.TV → AL, SHIZA Project → SH
 * @param {string} name
 */
export function short(name) {
    const quoted = name.match(/[«"]([^»"]+)[»"]/);
    const text = (quoted ? quoted[1] : name).replace(/\(.*?\)|\[.*?\]/g, ' ');

    let words = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const main = words.filter((w) => !SKIP.test(w));
    if (main.length) words = main;
    if (!words.length) return '?';

    if (words.length > 1) return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase();

    const caps = words[0].match(/\p{Lu}/gu);
    if (caps && caps.length > 1 && caps.length < words[0].length) return caps.slice(0, 3).join('');
    return words[0].slice(0, 2).toUpperCase();
}

/**
 * @typedef {{ studios: Record<string, {name: string, short: string, kind: string}>,
 *  translations: Record<string, import('../../../modules/dubs/api.dubs.js').TDubBranch> }} DubApi
 */

/**
 * @typedef {object} DubItem
 * @property {number} id ID перевода (translation.id)
 * @property {string} name
 * @property {number | null} studio id студии в API озвучек
 * @property {string} short
 * @property {string} hueName название студии из API озвучек, иначе — перевода
 * @property {boolean} subs субтитры
 * @property {boolean} film
 * @property {number} ep последняя серия
 * @property {number} total серий вышло (у вышедшего — всего)
 * @property {boolean} full озвучены все вышедшие
 * @property {boolean} dead брошена
 * @property {string | null} progress последнее движение студии, ISO
 * @property {import('./mod.franchise.js').StudioOn | null} fr студия во франшизе; null — часть одна или студия неизвестна
 * @property {string | null} offer подпись, если озвучка предложена для этой части
 * @property {boolean} fav
 * @property {boolean} bell
 * @property {boolean} sel
 */

/**
 * Студии этой части по Kodik: лучшая ветка каждой (целиком, потом больше серий)
 * @param {DubItem[]} items
 * @param {boolean} subs
 * @returns {import('./mod.franchise.js').DubHere}
 */
export function hereOf(items, subs) {
    const here = new Map();
    for (const d of items) {
        if (d.studio == null || d.subs !== subs) continue;
        const h = here.get(d.studio);
        if (!h || (d.full && !h.full) || (d.full === h.full && d.ep > h.ep)) here.set(d.studio, { ep: d.ep, full: d.full, tr: d.id });
    }
    return here;
}

/**
 * Озвучки тайтла в удобном виде
 * @param {Map<number, any>} results ответ Kodik по ID перевода
 * @param {any} anime
 * @param {{ sel?: number, fav: Set<number>, bell: Set<string> }} state
 * @param {DubApi | null} api
 * @param {import('./mod.franchise.js').DubFranchise | null} fran
 * @returns {DubItem[]}
 */
export function toItems(results, anime, { sel, fav, bell }, api, fran) {
    const film = anime?.kind === 'movie';
    const total = anime?.status === 'released' ? anime.episodes : (anime?.episodesAired || anime?.episodes || 0);

    const items = [...results.values()].map((r) => {
        const id = r.translation.id;
        const name = r.translation.title;
        const info = api?.translations[id] ?? null;
        const st = info ? api.studios[info.studio] : null;
        const subs = r.translation.type === 'subtitles';
        const ep = r.last_episode ?? 0;
        const noEp = film || r.last_episode == null;
        const full = noEp || !total || ep >= total;

        return {
            id, name, subs, ep, total, full,
            studio: info?.studio ?? null,
            short: st?.short || short(name),
            hueName: st?.name || name,
            film: noEp,
            dead: !full && info?.state === 'abandoned',
            progress: info?.progress ?? null,
            fr: null,
            offer: null,
            fav: fav.has(id),
            bell: bell.has(r.id),
            sel: id === sel,
        };
    });

    if (fran && fran.parts.length > 1) {
        const here = { v: hereOf(items, false), s: hereOf(items, true) };
        for (const d of items) {
            if (d.studio == null) continue;
            d.fr = studioOn(fran, d.studio, d.subs, d.subs ? here.s : here.v);
        }
    }
    return items;
}

/** Подпись под названием @param {DubItem} d @param {any} anime */
export function subText(d, anime) {
    if (d.film) return d.subs ? 'Субтитры · фильм' : 'Фильм';
    if (!d.full) {
        const when = ago(d.progress);
        if (d.dead) return `${d.ep} из ${d.total}${when ? ` · без серий ${when}` : ''}`;
        return `${d.ep} из ${d.total}${when ? ` · ${when} назад` : ''}`;
    }
    if (anime?.status === 'released') return `Все ${d.total} ${plural(d.total, EPISODES)}`;
    return `Все вышедшие · ${d.ep} ${plural(d.ep, EPISODES)}`;
}

/**
 * Вторая строка в списке: у предложенной — подпись выбора, у неполной — серии, у полной — в скольких частях она есть, иначе ничего
 * @param {DubItem} d @param {any} anime
 */
function lineText(d, anime) {
    if (d.offer) return d.full ? d.offer : `${d.offer} · ${d.ep} из ${d.total}`;
    if (!d.full) return subText(d, anime);
    if (!d.fr) return '';
    const { on, n, all } = d.fr;
    return all ? 'Вся франшиза' : `${on.size} из ${n} ${plural(n, PARTS)}`;
}

/** Аватар: буквы, кольцо, если не до конца @param {DubItem} d @param {string} [cls] */
export function avatar(d, cls = '') {
    const p = d.full ? '' : ` style="--p:${Math.round(d.ep / d.total * 100)}"`;
    const c = [cls, d.dead ? '-dead' : ''].filter(Boolean).join(' ');
    return `<i class="ds-av${c ? ` ${c}` : ''}"${p} aria-hidden="true">${esc(d.short)}</i>`;
}

const STAR = '<svg class="ds-star" viewBox="0 0 24 24" role="img" aria-label="В избранном"><use href="#i-star-line"></use></svg>';
const BELL = '<svg class="-bell" viewBox="0 0 24 24" aria-label="Уведомления включены"><use href="#i-bell-line"></use></svg>';
const OFFER = '<svg class="-offer" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-layers"></use></svg>';
const MORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-more"></use></svg>';
const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-chevron-down"></use></svg>';

/** @param {DubItem} d @param {any} anime */
function row(d, anime) {
    const mk = d.offer || d.bell ? `<span class="ds-mk">${d.offer ? OFFER : ''}${d.bell ? BELL : ''}</span>` : '';
    const line = lineText(d, anime);
    return `<div class="ds-voice${d.sel ? ' -sel' : ''}${d.subs ? ' -subs' : ''}${d.offer ? ' -offer' : ''}" data-id="${d.id}" data-sub="${esc(subText(d, anime))}">` +
        `<button type="button" class="ds-pick" data-ds="pick"${d.sel ? ' aria-current="true"' : ''}>` +
        `<span class="ds-avw">${avatar(d)}${d.fav ? STAR : ''}</span>` +
        `<span class="ds-rt"><b><span class="ds-nm">${esc(d.name)}</span>${mk}</b>` +
        (line ? `<small>${esc(line)}</small>` : '') + `</span>` +
        `</button>` +
        `<button type="button" class="ds-act" data-ds="more" aria-label="Действия: ${esc(d.name)}">${MORE}</button></div>`;
}

/** @param {string | null} title заголовок; null — без заголовка @param {DubItem[]} list @param {any} anime */
function group(title, list, anime) {
    if (!list.length) return '';
    const head = title ? `<div class="ds-gh"><b>${title}</b><i>${list.length}</i></div>` : '';
    return `<section class="ds-grp">${head}<div class="ds-rows">${list.map((d) => row(d, anime)).join('')}</div></section>`;
}

/** Брошенные — свёрнуты; открыты, если там выбранная, предложенная или группу уже раскрыли */
function deadGroup(list, anime, open) {
    if (!list.length) return '';
    open ||= list.some((d) => d.sel || d.offer);
    return `<section class="ds-grp -dead${open ? ' -open' : ''}">` +
        `<button type="button" class="ds-gh -fold" data-ds="dead" aria-expanded="${open}">` +
        `<b>Брошено</b><i>${list.length}</i><small>полгода без серий</small>${CHEVRON}</button>` +
        `<div class="ds-rows">${list.map((d) => row(d, anime)).join('')}</div></section>`;
}

/** Выбранная первой, потом предложенная, избранные, потом у кого больше серий, потом по имени */
const order = (a, b) => (b.sel - a.sel) || (Number(!!b.offer) - Number(!!a.offer)) || (b.fav - a.fav) || (b.ep - a.ep) || a.name.localeCompare(b.name);

/**
 * Заполнить список
 * @param {HTMLElement} el .ds-list
 * @param {DubItem[]} items
 * @param {any} anime
 */
export function renderList(el, items, anime) {
    const voices = items.filter((d) => !d.subs).sort(order);
    const subs = items.filter((d) => d.subs).sort(order);
    const open = !!el.querySelector('.ds-grp.-dead.-open');

    el.innerHTML =
        group(null, voices.filter((d) => d.full), anime) +
        group('В процессе', voices.filter((d) => !d.full && !d.dead), anime) +
        deadGroup(voices.filter((d) => d.dead), anime, open) +
        group('Субтитры', subs, anime);
}
