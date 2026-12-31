import { Island } from "/javascript/modules/tun.island.js";
import { withArrows } from "/javascript/modules/tun.lane.js";
import { icon } from "../header/header.icons.js";
import { hexagon, portrait } from "../modules/mod.character.js";
import { el, keepScroll } from "../modules/mod.dom.js";
import { lookOf } from "../modules/mod.look.js";
import { watchUrl } from "./now.place.js";

/**
 * «Любимые персонажи», пока их немного: на каждое аниме панель в цвете героя, под ними — кого ещё добавить.
 */

/** Слово такой длины крупным не помещается */
const LONG = /\S{10}/;

const first = (title) => title.split(' ')[0];

const image = (src, className) => {
    const img = el('img', { src, className, alt: '', decoding: 'async', loading: 'lazy' });
    img.addEventListener('error', () => img.remove());
    return img;
};

function button(className, label, onClick, ...children) {
    const node = el('button', { type: 'button', className }, ...children);
    if (label) node.setAttribute('aria-label', label);
    node.addEventListener('click', onClick);
    return node;
}

function seriesOf(n) {
    const a = n % 100, b = n % 10;
    return `${n} ${b === 1 && a !== 11 ? 'серия' : b > 1 && b < 5 && (a < 10 || a > 20) ? 'серии' : 'серий'}`;
}

/** «2017, 12 серий», «1997, фильм» */
const aboutAnime = ({ year, kind, episodes }) => [year, kind === 'movie' ? 'фильм' : episodes > 0 ? seriesOf(episodes) : null].filter(Boolean).join(', ');

/** «Просмотрено, 28 серий», «Смотрю, 11-я серия из 19» */
function placeOf({ status, episodes: at }, { kind, episodes: all }, mine) {
    const film = kind === 'movie' || all === 1;
    const series = film || !at ? '' : `, ${at}-я серия${all > 0 ? ` из ${all}` : ''}`;

    if (status === 'completed') return `Просмотрено${!film && (all || at) ? `, ${seriesOf(all || at)}` : ''}`;
    if (status === 'on_hold') return `Отложено${series}`;
    if (status === 'dropped') return `Брошено${series}`;
    if (status === 'rewatching') return `${mine ? 'Пересматриваю' : 'Пересматривает'}${series}`;
    return `${mine ? 'Смотрю' : 'Смотрит'}${series}`;
}

const say = (tone, sign, title, info, actions) => Island.show({ tone, icon: sign, title, info: info.slice(0, 24), timeout: actions ? 6000 : 4000, actions });

/** Сделать и предложить вернуть; отказ — сказать, на странице всё уже как было */
async function change(run, undo, title, info) {
    try {
        await run();
        say('ok', 'check', title, info, [{ label: 'Вернуть', icon: 'undo', run: () => undo().catch(() => say('warn', 'alert', 'Не вернулось', info)) }]);
    } catch (err) {
        console.error('[characters]', err);
        say('warn', 'alert', 'Не получилось', info);
    }
}

function planButton({ anime, rate }, source) {
    const on = !!rate;

    const node = button('button few-plan', null, () => {
        node.disabled = true;

        const add = () => source.heroes.plan(anime.id, rate ?? { status: 'planned', score: 0, episodes: 0 });
        const remove = () => source.heroes.plan(anime.id, null);

        change(...on ? [remove, add, 'Убрано из планов'] : [add, remove, 'Теперь в планах'], anime.title).then(() => source.head.retry());
    }, icon(on ? 'check' : 'plus'), on ? 'Убрать из планов' : 'Добавить в планы');

    return node;
}

/** Как смотрит хозяин профиля. Не смотрел — ему предлагаем добавить в планы, остальным только год и серии */
function factsOf(group, source) {
    const { anime, rate, started, open } = group;
    if (anime.loading) return [el('span', { className: 'few-facts blank' })];

    const about = aboutAnime(anime);

    if (started) return [el('span', { className: 'few-facts' },
        rate.score > 0 ? el('b', { title: 'Оценка' }, icon('star'), String(rate.score)) : null,
        el('span', { textContent: placeOf(rate, anime, source.mine) }))];

    if (!source.mine || !open) return about ? [el('span', { className: 'few-facts', textContent: about })] : [];

    return [
        el('span', { className: 'few-facts' }, el('span', { textContent: rate ? 'В планах' : 'Ещё не смотрели' }), about ? el('em', { textContent: about }) : null),
        planButton(group, source)
    ];
}

function animeOf(group, source) {
    const { anime } = group;
    if (anime === null) return null;
    if (!anime) return el('div', { className: 'few-anime -wait' }, el('span', { className: 'few-pic' }), el('div', {}, el('span', { className: 'few-title blank' }), el('span', { className: 'few-facts blank' })));

    const href = watchUrl(anime.id);
    const pic = el('a', { className: 'few-pic', href }, anime.poster ? image(anime.poster) : null);

    // Рядом такая же ссылка с названием
    pic.tabIndex = -1;
    pic.setAttribute('aria-hidden', 'true');

    return el('div', { className: 'few-anime' }, pic,
        el('div', {}, el('a', { className: 'few-title', href, textContent: anime.title }), ...factsOf(group, source)));
}

/** @param {{ heroes: any[], anime: any }} group @param {boolean} top - панель главного героя */
function panel(group, top, { source, frames, why, onOpen }) {
    const [lead, ...rest] = group.heroes.map((x) => source.people.of(x.id));

    const face = button('few-face', lead.title, () => onOpen(source, lead.id), portrait(lead, frames[lead.id], true));
    face.classList.toggle('-loading', !!lead.loading);

    const color = el('span', { className: 'few-color' }, lead.image ? image(lead.image) : null);
    color.setAttribute('aria-hidden', 'true');

    const words = !top ? null
        : why ? el('q', { textContent: why })
        : source.mine && source.hub.data ? button('few-why', null, () => onOpen(source, lead.id, true), 'Написать, почему любимый') : null;

    const name = lead.loading ? el('b', { className: 'blank' }) : el('b', { className: LONG.test(lead.title) ? '-long' : '', textContent: lead.title });

    return el('div', { className: `few-panel${top ? ' -top' : ''}${rest.length > 0 ? ' -with' : ''}` }, color, face,
        el('div', { className: 'few-name' }, name, words,
            rest.length > 0 ? el('div', { className: 'few-rest' }, rest.map((x) => {
                const node = button('', x.title, () => onOpen(source, x.id), portrait(x, frames[x.id]), el('span', { textContent: x.loading ? '' : first(x.title) }));
                node.title = x.title;
                return node;
            })) : null),
        animeOf(group, source));
}

/** Владельцу: герои из тех же аниме, добавляются одним нажатием */
function offer(groups, list, source, onAdd) {
    const others = source.heroes.others(groups, list);
    if (!others) return null;
    if (others.length === 0) return button('button -plain few-add', null, () => onAdd(source), icon('plus'), 'Добавить персонажей');

    const cells = others.map((x) => {
        const node = button('few-new', `Добавить: ${x.title}`, () => {
            node.disabled = true;
            change(() => source.like([x], true), () => source.like([x], false), 'Теперь в любимых', x.title);
        }, hexagon(x.image), el('i', {}, icon('plus')), el('span', { textContent: first(x.title) }));

        node.title = x.title;
        return node;
    });

    const more = button('few-new -more', 'Добавить других персонажей', () => onAdd(source), hexagon(null), icon('search'), el('span', { textContent: 'Другие' }));

    return el('div', { className: 'few-offer' },
        el('h3', {}, groups.filter((x) => x.started).length > 1 ? 'Ещё из этих аниме' : 'Ещё из этого аниме', el('span', { textContent: 'видно только вам' })),
        withArrows(keepScroll('chars', el('div', { className: 'few-lane' }, cells, more))));
}

/**
 * @param {any[]} list - главный герой первый
 * @param {any} hub
 * @param {{ onOpen: Function, onAdd: Function }} actions
 * @returns {HTMLElement | null} null — персонажей слишком много
 */
export function fewView(list, hub, source, { onOpen, onAdd }) {
    const groups = source.heroes.groups(list);
    if (!groups) return null;

    const frames = hub?.character ?? {};
    const why = hub?.hero?.id === list[0].id ? hub.hero.why : null;
    const { rim } = lookOf(hub);

    const panels = el('div', { className: 'few-panels' }, groups.map((x, i) => panel(x, i === 0, { source, frames, why, onOpen })));
    panels.dataset.count = groups.length;

    const node = el('div', { className: 'few' }, panels, source.mine ? offer(groups, list, source, onAdd) : null);
    if (rim !== 'own') node.dataset.rim = rim;
    return node;
}
