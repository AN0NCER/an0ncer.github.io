import { TSheet } from "/javascript/core/sheet/sheet.js";
import { openLevels, openSet } from "../blocks/block.ach.js";
import { dayOf } from "../blocks/now.place.js";
import { coin } from "../coins/coin.js";
import { icon } from "../header/header.icons.js";
import { hexagon } from "../modules/mod.character.js";
import { el, p } from "../modules/mod.dom.js";
import { achievementsOf } from "../modules/mod.level.js";
import { RARE } from "../modules/data.rare.js";

/**
 * Окно «Все достижения»: жанры, особые, франшизы и авторы — все, полученные или оставшиеся.
 */

/** Сколько строк раздела видно сразу и сколько добавляет «Показать ещё» */
const FIRST = 16;
const NEXT = 50;
/** Ради стольких строк кнопка не нужна */
const FEW = 4;

const FILTERS = [['all', 'Все', () => true], ['got', 'Получено', (x) => x.got], ['left', 'Осталось', (x) => !x.got]];

let opened = null;

/**
 * @param {ReturnType<import('../modules/mod.source.js').profileSource>} source
 * @param {'genres' | 'franchises' | 'authors' | null} [kind] - показать только их
 */
export function openAll(source, kind = null) {
    opened ??= createWindow(source);
    return opened.open(kind);
}

/** «18 декабря», а если давно — «декабрь 2025» */
function dateOf(at) {
    const date = new Date(at);
    if (date.getFullYear() === new Date().getFullYear()) return dayOf(at);
    return date.toLocaleDateString('ru', { month: 'long', year: 'numeric' }).replace(/ г\.$/, '');
}

/** «есть у 26%» — у скольких людей на Shikimori это есть */
function rareOf({ id, level = 1 }) {
    const share = RARE[id]?.[level - 1];
    if (share === undefined) return null;
    if (share < .1) return 'менее 0,1%';
    return `есть у ${(share < 10 ? Math.round(share * 10) / 10 : Math.round(share)).toLocaleString('ru')}%`;
}

const leveled = (mine) => (x) => ({
    ...x, got: x.level > 0,
    text: x.level > 0 ? [`«${x.title}», `, el('i', { textContent: `${x.level}-й уровень` })] : mine ? `Нужно ${x.next.left} аниме` : 'Ещё не получено'
});

const named = (x) => ({ ...x, name: x.title, got: x.done, text: x.done ? 'Собрано' : x.progress > 0 ? `Просмотрено ${x.progress}%` : 'Ещё не начато' });

/** @returns {{ id: string, name: string, rows: object[] }[]} */
function partsOf(source) {
    const { genres, locked, other, otherLocked, franchises, authors } = achievementsOf(source.ach.data);

    return [
        { id: 'genres', name: 'Жанры', rows: [...genres, ...locked].map(leveled(source.mine)) },
        { id: 'other', name: 'Особые', rows: [...other, ...otherLocked].map(leveled(source.mine)) },
        { id: 'franchises', name: 'Франшизы', rows: [...franchises.done, ...franchises.going, ...franchises.fresh].map(named) },
        { id: 'authors', name: 'Авторы', rows: [...authors.done, ...authors.going, ...authors.fresh].map(named) }
    ];
}

const gotIn = (rows) => rows.filter((x) => x.got).length;

function badge({ image, title, got, progress }) {
    const node = hexagon(image);
    if (!image) node.lastChild.append(el('em', { textContent: title[0] }));
    if (!got) node.style.setProperty('--done', `${progress}%`);
    return el('span', { className: 'al-pic' }, node, got ? el('i', { className: 'al-ok' }, icon('check')) : null);
}

function row(x, source) {
    const { levels, level, got } = x;

    const steps = levels ? el('span', { className: 'al-steps', role: 'img' }, levels.map((_, i) => el('i', { className: i < level ? '-got' : '' }))) : null;
    steps?.setAttribute('aria-label', `Уровней получено: ${level} из ${levels.length}`);

    const button = el('button', { type: 'button', className: `al-row${got ? '' : ' -off'}` },
        levels ? el('span', { className: 'al-pic' }, coin(x.id, Math.max(0, level - 1), { off: !got, rare: true })) : badge(x),
        el('span', { className: 'al-text' }, el('b', { textContent: x.name }), el('span', {}, x.text), steps),
        got ? el('span', { className: 'al-side' }, x.at ? el('time', { dateTime: x.at, textContent: dateOf(x.at) }) : null, el('small', { textContent: rareOf(x) ?? '' })) : null);

    button.addEventListener('click', () => (levels ? openLevels : openSet)(source, x.id));
    return button;
}

function createWindow(source) {
    /** Только один вид; null — все */
    let kind = null;
    let filter = 'all';
    let off = null;
    /** Сколько строк раздела показано @type {Record<string, number>} */
    let limits = {};

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const name = el('b', { id: 'al-title' });
    const chips = el('div', { className: 'ts-chips', role: 'group', ariaLabel: 'Какие достижения показать' });
    const list = el('div', { className: 'al-list' });
    const body = el('div', { className: 'ts-body' }, list);

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head fr-head' }, el('div', {}, el('div', { className: 'ts-title al-title' }, name), close), chips),
        body);
    const root = el('div', { className: 'tsheet fr-sheet al-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'al-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'side', land: 'aside' });

    const buttons = FILTERS.map(([id, text]) => {
        const count = el('i');
        const node = el('button', { type: 'button', className: 'ts-chip' }, text, count);
        node.addEventListener('click', () => {
            filter = id;
            limits = {};
            draw();
            body.scrollTop = 0;
        });
        return { node, count };
    });
    chips.append(...buttons.map((x) => x.node));

    const everything = el('button', { type: 'button', className: 'button -plain al-all', textContent: 'Показать все виды достижений' });
    everything.addEventListener('click', () => {
        kind = null;
        filter = 'all';
        limits = {};
        draw();
        body.scrollTop = 0;
        close.focus({ preventScroll: true });
    });

    /** Строки раздела; длинный открывается частями */
    function rowsOf(id, found) {
        const upTo = (count) => found.length - count <= FEW ? found.length : count;

        limits[id] = upTo(limits[id] ?? (kind ? NEXT : FIRST));
        const nodes = found.slice(0, limits[id]).map((x) => row(x, source));
        if (found.length <= limits[id]) return nodes;

        const more = el('button', { type: 'button', className: 'button -plain al-more' });
        const label = () => { more.textContent = `Показать ещё ${upTo(limits[id] + NEXT) - limits[id]}`; };

        more.addEventListener('click', () => {
            const from = limits[id];
            limits[id] = upTo(from + NEXT);
            const next = found.slice(from, limits[id]).map((x) => row(x, source));
            more.before(...next);
            next[0].focus({ preventScroll: true });

            if (found.length > limits[id]) label();
            else more.remove();
        });

        label();
        return [...nodes, more];
    }

    function draw() {
        if (!source.ach.data) return;

        const parts = partsOf(source).filter((x) => !kind || x.id === kind);
        const rows = parts.flatMap((x) => x.rows);
        const fits = FILTERS.find(([id]) => id === filter)[2];

        const title = kind ? parts[0].name : 'Достижения';
        name.textContent = `${title}: ${gotIn(rows)}\u00a0из\u00a0${rows.length}`;

        FILTERS.forEach(([id, , test], i) => {
            const { node, count } = buttons[i];
            count.textContent = rows.filter(test).length;
            node.classList.toggle('-on', id === filter);
            node.setAttribute('aria-pressed', String(id === filter));
        });

        const sections = parts.map((part) => {
            const found = part.rows.filter(fits);
            if (found.length === 0) return null;

            // Один вид назван в шапке
            const head = kind ? null : el('h3', {}, part.name, el('span', { textContent: `получено ${gotIn(part.rows)} из ${part.rows.length}` }));
            return el('section', {}, head, rowsOf(part.id, found));
        }).filter(Boolean);

        const none = filter === 'got' ? 'Здесь пока ничего не получено.' : 'Здесь всё получено.';
        list.replaceChildren(...sections.length > 0 ? sections : [p(none)], ...kind ? [everything] : []);
    }

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        off?.();
        off = null;
        // Монеты в закрытом окне не нужны
        list.replaceChildren();
    });

    return {
        async open(only) {
            if (win.showed || !source.ach.data) return;

            kind = only;
            filter = 'all';
            limits = {};

            let known = null;
            off = source.ach.watch(({ data }) => {
                if (!data || data === known) return;
                known = data;
                draw();
            });

            const shown = win.show();
            body.scrollTop = 0;
            await shown;
        }
    };
}
