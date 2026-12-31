import { AVATAR_VIEW, fitView } from "../modules/mod.view.js";
import { ROM, ROM_INNER } from "./paint.js";

/**
 * Аватар: оправа с внутренней тенью, тонкая линия, зазор и картинка.
 */

const NS = 'http://www.w3.org/2000/svg';

/** Цвет оправы */
const RINGS = {
    own: '#3E4147', level: '#3E4147', color: 'var(--a)', pulse: 'var(--a)',
    duo: 'url(#ring-duo)', gold: 'url(#ring-gold)', spin: 'url(#ring-spin)'
};

const inset = (id, w, h) => `
    <filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="solid"/>
        <feOffset dy="3"/><feGaussianBlur stdDeviation="1"/>
        <feComposite in2="solid" operator="arithmetic" k2="-1" k3="1"/>
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.4 0"/>
        <feBlend in2="SourceGraphic"/>
    </filter>`;

const drop = (id, w, h) => `
    <filter id="${id}" x="1.7" y="1.7" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"/>
        <feOffset dy="2"/><feGaussianBlur stdDeviation="2"/>
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.4 0"/>
        <feBlend in="SourceGraphic"/>
    </filter>`;

const DEFS = `<defs>
    ${inset('ring-in', 200, 213)}${drop('ring-drop', 196, 208.5)}
    <linearGradient id="ring-gold" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#2393F1"/><stop offset="1" stop-color="#EBC709"/></linearGradient>
    <linearGradient id="ring-duo" x1="0" y1="1" x2="1" y2="0"><stop style="stop-color:var(--a)"/><stop offset="1" style="stop-color:var(--b)"/></linearGradient>
    <linearGradient id="ring-spin" gradientUnits="userSpaceOnUse" x1="0" y1="105" x2="186" y2="105">
        <stop style="stop-color:var(--a)"/><stop offset=".45" stop-color="#252930"/><stop offset=".6" stop-color="#3E4147"/><stop offset="1" style="stop-color:var(--b)"/>
        <animateTransform attributeName="gradientTransform" type="rotate" from="0 93 105" to="360 93 105" dur="4s" repeatCount="indefinite"/>
    </linearGradient>
</defs>`;

/** Контуры формы и место картинки: квадратная заполняет форму целиком, портрет показывает лицо */
const SHAPES = {
    rom: { box: [186, 211], outer: `<path d="${ROM}"/>`, inner: `<path d="${ROM_INNER}"/>`, portrait: [-4, 292] },
    round: { box: [200, 200], ...rounded(99.5, 94), portrait: [-26, 314] },
    sq: { box: [200, 200], ...rounded(52, 46), portrait: [-26, 314] }
};

/** Форм на странице может быть несколько: у каждой картинки свой контур обрезки */
let made = 0;

function rounded(outer, inner) {
    return {
        outer: `<rect x=".5" y=".5" width="199" height="199" rx="${outer}"/>`,
        inner: `<rect x="6" y="6" width="188" height="188" rx="${inner}"/>`
    };
}

/** Ширина формы к высоте */
export const ratioOf = (shape) => SHAPES[shape].box[0] / SHAPES[shape].box[1];

/** Как картинка стоит, пока её не двигали: у портрета видно лицо */
export function startView(shape, portrait, aspect) {
    if (!portrait) return AVATAR_VIEW;

    const { box: [w, h], portrait: [top] } = SHAPES[shape];
    const free = h - w / aspect;
    return { x: .5, y: free < 0 ? Math.min(1, top / free) : .5, zoom: 1 };
}

/**
 * Поставить картинку в форму; остальное не меняется
 * @param {SVGSVGElement} svg
 * @param {string} shape
 * @param {{ portrait: boolean, view?: import('../modules/mod.view.js').TView | null, aspect?: number }} from
 */
export function placeImage(svg, shape, { portrait, view, aspect }) {
    const { box: [w, h], portrait: [y, height] } = SHAPES[shape];
    const at = view && aspect ? fitView(view, aspect, w, h)
        : portrait ? { x: 0, y, width: w, height }
            : { x: 0, y: 0, width: w, height: h };

    const image = svg.querySelector('image');
    for (const [name, value] of Object.entries(at)) image.setAttribute(name, value);
}

/**
 * @param {{ shape: 'rom' | 'round' | 'sq', ring: string }} look
 * @param {{ src: string | null, portrait: boolean, progress: number, view?: import('../modules/mod.view.js').TView | null, aspect?: number }} from
 *   progress — сколько процентов уровня пройдено, view и aspect — видимая часть картинки и её пропорции
 * @returns {SVGSVGElement}
 */
export function avatar({ shape, ring }, { src, portrait, progress, view, aspect }) {
    const { box: [w, h], outer, inner } = SHAPES[shape];
    const svg = document.createElementNS(NS, 'svg');
    const clip = `avatar-clip-${++made}`;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `${DEFS}
        <clipPath id="${clip}">${inner}</clipPath>
        <g filter="url(#ring-in)" style="fill:${RINGS[ring]}">${outer}</g>
        <g fill="none" stroke="${ring === 'own' || ring === 'level' ? '#393E46' : 'rgba(0,0,0,.25)'}">${outer}</g>
        <g filter="url(#ring-drop)"><g clip-path="url(#${clip})">
            <rect width="${w}" height="${h}" fill="#191C21"/>
            <image preserveAspectRatio="${portrait ? 'xMidYMin' : 'xMidYMid'} slice"/>
        </g></g>
        ${ring === 'level' ? `<g class="avatar-level" fill="none">${outer.replace('/>', ` pathLength="100" stroke-dasharray="${progress} 100"/>`)}</g>` : ''}`;

    placeImage(svg, shape, { portrait, view, aspect });
    if (src) svg.querySelector('image').setAttribute('href', src);
    return svg;
}
