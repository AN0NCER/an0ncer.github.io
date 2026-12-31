import { el } from "../modules/mod.dom.js";
import { achievementsOf, levelOf } from "../modules/mod.level.js";

/**
 * Карточка под шапкой: уровень, числа списка и два лучших достижения.
 */

/** Порядок полосы: что уже смотрели — слева */
const LISTS = [
    ['completed', 'Просмотрено', 'Просмотрено', '#3ddc97'],
    ['watching', 'Смотрю', 'Смотрит', 'var(--a)'],
    ['planned', 'В планах', 'В планах', '#7c8594'],
    ['on_hold', 'Отложено', 'Отложено', '#e9ae52'],
    ['dropped', 'Брошено', 'Брошено', '#ff5a5e']
];

const HEX = 'M23.500 46.824a3 3 0 0 0 3 0l16.650-9.613a3 3 0 0 0 1.500-2.598V15.387a3 3 0 0 0-1.500-2.598L26.500 3.176a3 3 0 0 0-3 0L6.850 12.789a3 3 0 0 0-1.500 2.598v19.226a3 3 0 0 0 1.500 2.598z';

/** Ромбик с числом; progress — какая часть контура закрашена, проценты */
function hexagon(value, progress = 100) {
    const node = el('span', { className: 'hexagon' });
    node.innerHTML = `<svg viewBox="0 0 50 50" aria-hidden="true"><path class="rest" d="${HEX}"/><path class="done" d="${HEX}" pathLength="100" stroke-dasharray="${progress} 100"/></svg>`;
    node.append(el('b', { textContent: value }));
    return node;
}

const total = (anime) => Object.values(anime).reduce((sum, x) => sum + x, 0);

function level({ completed }) {
    const { level, title, next } = levelOf(completed);
    const goal = next ? completed + next.left : completed;
    const bar = el('span', { className: 'bar' }, el('i'));
    bar.firstChild.style.width = `${goal ? completed / goal * 100 : 0}%`;

    return el('div', { className: 'level' },
        hexagon(level),
        el('div', {},
            el('p', {}, el('b', { textContent: title ?? 'Новичок' }), next ? el('span', { textContent: `${level + 1}-й уровень` }) : null),
            bar,
            el('p', { textContent: next ? `${completed} из ${goal} аниме` : `Последний уровень, ${completed} аниме` })
        )
    );
}

function lists(anime, mine) {
    const shown = LISTS.filter(([key]) => anime[key] > 0);
    const bar = el('div', { className: 'share' });
    const legend = el('ul');

    for (const [key, my, their, color] of shown) {
        const part = el('i');
        part.style.flexGrow = anime[key];
        part.style.background = color;
        bar.append(part);

        const mark = el('i');
        mark.style.background = color;
        legend.append(el('li', {}, mark, mine ? my : their, el('b', { textContent: anime[key] })));
    }

    return el('div', { className: 'lists' },
        el('p', {}, el('b', { textContent: total(anime) }), ' аниме в списке'),
        ...(shown.length > 0 ? [bar, legend] : [])
    );
}

/** Сколько достижений в карточке */
const PINS = 2;

/** Лучшие достижения: сначала выше уровнем, при равных — ближе к следующему @returns {HTMLElement[]} */
export function pins(best) {
    const { genres, other } = achievementsOf(best);
    const progress = (x) => x.next ? best[x.id][1] : 100;

    return [...genres, ...other]
        .sort((a, b) => b.level - a.level || progress(b) - progress(a))
        .slice(0, PINS)
        .map((x) => {
            const text = x.title ?? `${x.level}-й уровень`;
            return el('li', { title: `${x.name}: ${text}` },
                hexagon(x.level, progress(x)),
                el('div', {}, el('b', { textContent: x.name }), el('span', { textContent: text }))
            );
        });
}

/** Место под достижения, пока они не пришли */
export const pinsOutline = () => Array.from({ length: PINS }, () => el('li', { className: 'blank' }));

/** @param {import('../modules/mod.source.js').THead['anime']} anime */
export const numbers = (anime, mine) => [level(anime), lists(anime, mine)];

/** Какая часть уровня пройдена, проценты: для оправы аватара */
export function levelProgress({ completed }) {
    const { next } = levelOf(completed);
    return next ? completed / (completed + next.left) * 100 : 100;
}

/** Очертания карточки, пока числа не пришли */
export const outline = () => [
    el('div', { className: 'level' }, el('span', { className: 'hexagon blank' }), el('div', {}, el('i', { className: 'blank' }), el('i', { className: 'blank' }))),
    el('div', { className: 'lists' }, el('i', { className: 'blank' }), el('i', { className: 'blank' }), el('i', { className: 'blank' }))
];
