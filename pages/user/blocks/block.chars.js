import { icon } from "../header/header.icons.js";
import { aboutCharacter, hexagon, portrait } from "../modules/mod.character.js";
import { el } from "../modules/mod.dom.js";
import { lookOf } from "../modules/mod.look.js";
import { fewView } from "./chars.few.js";
import { hive } from "./chars.hive.js";

/**
 * «Любимые персонажи»: до четырёх — вместе с их аниме (chars.few.js), больше — главный герой крупно, остальные сотами рядом. Узко — соты листаются вбок: на телефоне в три ряда, в боковой колонке в два.
 */

const TITLE = 'Любимые персонажи';

/** Уже этого — телефон */
const NARROW = 680;

/** Сколько персонажей в ряду ленты, остальные — по ромбику «+3» */
const LANE = 12;

/** Столько видно в одном ряду: следующий нужен, когда больше */
const ROW = 4;

/** Показать всех: пока страница открыта */
let all = false;

const openAdd = (source) => import('../windows/win.addchar.js').then(({ openAddCharacters }) => openAddCharacters(source));
/** write — сразу писать, почему любимый */
const openOne = (source, id, write = false) => import('/javascript/windows/character/win.character.js').then(({ openCharacter }) => {
    const { title, image } = source.people.of(id);
    return openCharacter(id, { title, image, profile: source.mine, write });
});

/** Название аниме появляется, когда узнаем */
function animeOf(id) {
    const node = el('small');
    const off = aboutCharacter(id).watch(({ data, error }) => {
        if (data) node.textContent = data.anime?.title ?? '';
        if (data || error) queueMicrotask(() => off());
    });
    return node;
}

function face(person, frame, source, large = false) {
    const button = el('button', { type: 'button', className: 'face', title: large ? '' : person.title }, portrait(person, frame, large));
    if (person.loading) button.classList.add('-loading');

    button.setAttribute('aria-label', person.title);
    button.addEventListener('click', () => openOne(source, person.id));
    return button;
}

function more(count, person, frame, onClick) {
    const button = el('button', { type: 'button', className: 'face -more' }, portrait(person, frame), el('b', { textContent: `+${count}` }));
    button.setAttribute('aria-label', `Показать всех, ещё ${count}`);
    button.addEventListener('click', onClick);
    return button;
}

function adder(source) {
    const button = el('button', { type: 'button', className: 'face -add', title: 'Добавить персонажей' }, hexagon(null), icon('plus'));
    button.setAttribute('aria-label', 'Добавить персонажей');
    button.addEventListener('click', () => openAdd(source));
    return button;
}

function view(list, hub, source) {
    const [lead, ...rest] = list;
    const frames = hub?.character ?? {};
    const why = hub?.hero?.id === lead.id ? hub.hero.why : null;
    const { rim } = lookOf(hub);

    const person = source.people.of(lead.id);
    const star = el('button', { type: 'button', className: 'chars-star' },
        portrait(person, frames[lead.id], true),
        el('span', {}, el('b', { textContent: lead.title }), animeOf(lead.id), why ? el('q', { textContent: why }) : null));

    star.addEventListener('click', () => openOne(source, lead.id));

    const box = el('div', { className: 'chars-rest' });
    const foot = el('div', { className: 'chars-foot' });
    const node = el('div', { className: 'chars' }, star, box, foot);

    if (rim !== 'own') node.dataset.rim = rim;

    const toggle = () => { all = !all; draw(true); };
    const one = (x) => face(source.people.of(x.id), frames[x.id], source);

    let drawn = '';

    /** Сколько помещается, зависит от ширины */
    const draw = (force = false) => {
        const narrow = node.clientWidth < NARROW;
        const extra = source.mine ? 1 : 0;
        const plan = narrow && !all ? null : hive(box.clientWidth - 2 * parseFloat(getComputedStyle(box).paddingLeft), rest.length + extra, { all, narrow, gap: parseFloat(getComputedStyle(node).getPropertyValue('--gap')) });
        const lines = node.closest('.-slim') ? 2 : 3;
        const key = JSON.stringify([narrow, plan, lines]);

        if (!force && key === drawn) return;
        drawn = key;

        node.classList.toggle('-lane', !plan);

        const fits = plan ? plan.fits : LANE * lines;
        const cut = rest.length + extra > fits;
        const cells = cut
            ? [...rest.slice(0, fits - 1).map(one), more(rest.length - fits + 1, source.people.of(rest[fits - 1].id), frames[rest[fits - 1].id], toggle)]
            : [...rest.map(one), ...extra ? [adder(source)] : []];

        const columns = plan ? plan.columns : Math.max(ROW, Math.ceil(cells.length / lines));
        const rows = [];
        for (let i = 0; i < cells.length;) {
            const length = columns - (plan ? rows.length % 2 : 0);
            rows.push(el('div', {}, cells.slice(i, i + length)));
            i += length;
        }

        box.style.setProperty('--size', plan ? `${plan.size}px` : '');
        box.replaceChildren(...rows);

        const button = all && el('button', { type: 'button', className: 'button -plain', textContent: 'Свернуть' });
        if (button) button.addEventListener('click', toggle);
        foot.replaceChildren(...button ? [button] : []);
    };

    const observer = new ResizeObserver(() => {
        if (node.isConnected) draw();
        else observer.disconnect();
    });

    observer.observe(node);
    return node;
}

export const chars = {
    id: 'chars',
    title: TITLE,
    empty: 'Добавьте любимых персонажей: их увидят все, кто откроет ваш профиль.',
    start: { text: 'Добавить персонажей', run: openAdd },
    parts: ({ fav, hub, people, heroes }) => ({ fav, hub, people, heroes }),
    // Кто не пользуется Tunime, у того хаба нет, а избранное на Shikimori есть
    optional: ['hub', 'people', 'heroes'],

    wait: () => el('div', { className: 'chars -lane -wait' },
        el('div', { className: 'chars-star' }, hexagon(null), el('span', {}, el('b', { className: 'blank' }), el('small', { className: 'blank' }))),
        el('div', { className: 'chars-rest' }, [5, 5, 5].map((n) => el('div', {}, Array.from({ length: n }, () => el('span', { className: 'face' }, hexagon(null))))))),

    body({ fav, hub }, source) {
        if (fav.characters.length === 0) return null;

        const hero = hub?.hero?.id;
        const list = [...fav.characters].sort((a, b) => (b.id === hero) - (a.id === hero));

        return [fewView(list, hub, source, { onOpen: openOne, onAdd: openAdd }) ?? view(list, hub, source)];
    }
};
