import { fillNick } from "../header/header.nick.js";
import { el } from "../modules/mod.dom.js";
import { EDGES, FONTS, HEIGHTS, LAYOUTS, NICKS } from "./look.options.js";
import { pictures, press, screen } from "./look.parts.js";

/** Разделы «Ник и подпись» и «Расположение» */

export const STATUS_MAX = 60;

/** Ник в образце: наибольший размер и ширина, на которую он рассчитан, px */
const NICK_SIZE = 23;
const NICK_ROOM = 116;

/** Эти шрифты заметно шире остальных */
const BROAD = ['unbounded', 'pixel'];

export const nickScreens = (context) => ({
    status: screen('Подпись', statusScreen, context),
    font: screen('Шрифт', fontScreen, context),
    effect: screen('Эффект ника', effectScreen, context)
});

export const placeScreens = (context) => ({
    height: screen('Высота', (...args) => sketches(HEIGHTS, 'height', heightSketch, ...args), context),
    layout: screen('Аватар и ник', (...args) => sketches(LAYOUTS, 'layout', (x) => LAYOUT[x], ...args), context),
    edge: screen('Нижний край', (...args) => sketches(EDGES, 'edge', edgeSketch, ...args), context)
});

/* ---------- ник и подпись ---------- */

function statusScreen(context, onSync) {
    const field = el('input', { type: 'text', maxLength: STATUS_MAX, placeholder: 'Например: смотрю всё подряд' });
    const count = el('small');

    field.addEventListener('input', () => { context.draft.status = field.value; context.draw(); });
    onSync(() => {
        const { status } = context.draft;
        if (field.value !== status) field.value = status;
        count.textContent = `${[...status].length} из ${STATUS_MAX}`;
    });

    return [el('label', { className: 'lk-field' }, el('span', {}, 'Строка под ником', count), field)];
}

const nickOf = ({ source }) => source.head.data?.nickname ?? 'Ник';

function fontScreen(context, onSync) {
    const buttons = Object.entries(FONTS).map(([font, name]) => {
        const sample = el('span', {}, el('b', { className: 'nick', textContent: nickOf(context) }));
        sample.dataset.font = font;

        const button = el('button', { type: 'button' }, sample, el('small', { textContent: name }), el('i'));
        button.setAttribute('aria-label', name);
        button.addEventListener('click', () => context.change({ font }));
        return [font, button];
    });

    onSync((look) => { for (const [font, button] of buttons) press(button, look.font === font); });
    return [el('div', { className: 'lk-fonts' }, buttons.map(([, button]) => button))];
}

function effectScreen(context, onSync) {
    const nick = nickOf(context);
    const samples = [];

    const picture = (effect) => {
        const sample = el('b', { className: 'nick' });
        const node = el('span', { className: 'lk-nick' }, sample);
        node.dataset.nick = effect;
        node.setAttribute('aria-hidden', 'true');
        fillNick(sample, nick, effect);
        samples.push(node);
        return node;
    };
    const list = pictures(NICKS, 'nick', picture, context, onSync);

    onSync(({ font }) => {
        const size = Math.min(NICK_SIZE, NICK_ROOM / nick.length / (BROAD.includes(font) ? 1.35 : 1));
        for (const node of samples) {
            node.dataset.font = font;
            node.style.setProperty('--size', `${size}px`);
        }
    });
    return [list];
}

/* ---------- расположение: схемы ---------- */

/** Заметно — то, о чём вопрос, серым — страница */
const TONE = 'class="-tone"';
const PAGE = 'class="-page"';

const LAYOUT = {
    left: `<circle ${TONE} cx="22" cy="42" r="11"/><path ${TONE} d="M39 34h34v7H39z"/><path ${PAGE} d="M39 46h24v4H39z"/>`,
    center: `<circle ${TONE} cx="48" cy="24" r="11"/><path ${TONE} d="M30 40h36v7H30z"/><path ${PAGE} d="M36 52h24v4H36z"/>`,
    huge: `<path ${TONE} d="M8 14h80v18H8z"/><circle ${TONE} cx="16" cy="47" r="7"/><path ${PAGE} d="M28 45h30v4H28z"/>`,
    line: `<circle ${TONE} cx="16" cy="32" r="8"/><path ${TONE} d="M29 28h28v8H29z"/><path ${PAGE} d="M63 30h24v4H63z"/>`,
    mag: `<path ${TONE} d="M8 8h80v20H8z"/><circle class="-gap" cx="48" cy="34" r="12.500"/><circle ${TONE} cx="48" cy="34" r="10"/><path ${PAGE} d="M34 51h28v4H34z"/>`,
    spine: `<path ${TONE} d="M10 8h11v48H10z"/><circle ${TONE} cx="39" cy="45" r="11"/><path ${PAGE} d="M56 42h30v4H56zM56 50h20v4H56z"/>`
};

const DEPTH = { low: 16, mid: 28, tall: 42, full: 64 };

function heightSketch(height) {
    const bottom = DEPTH[height];
    const lines = height === 'full' ? [] : [76, 60, 68].map((width, i) => `<path ${PAGE} d="M10 ${bottom + 8 + i * 9}h${width}v4H10z"/>`);
    return `<path ${TONE} d="M0 0H96V${bottom}H0z"/>${lines.join('')}`;
}

const EDGE = {
    hex: 'V42L84 49 72 42 60 49 48 42 36 49 24 42 12 49 0 42', wave: 'V40C80 50 64 50 48 42S16 34 0 42', arc: 'V36Q48 58 0 36',
    slant: 'V32L0 50', pixel: 'V40H84V48H68V42H56V50H40V42H24V48H12V40H0', flat: 'V44H0', fade: 'V54H0'
};

const FADE = '<defs><linearGradient id="lk-fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" style="stop-color:var(--tone)"/><stop offset="1" style="stop-color:var(--tone);stop-opacity:0"/></linearGradient></defs>';
const edgeSketch = (edge) => `${edge === 'fade' ? FADE : ''}<path ${edge === 'fade' ? 'fill="url(#lk-fade)"' : TONE} d="M0 0H96${EDGE[edge]}z"/>`;

function sketches(options, key, draw, context, onSync) {
    return [pictures(options, key, (value) => {
        const node = el('span', { className: 'lk-sketch' });
        node.innerHTML = `<svg viewBox="0 0 96 64" aria-hidden="true">${draw(value)}</svg>`;
        return node;
    }, context, onSync)];
}
