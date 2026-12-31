import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";
import { planButton } from "../modules/mod.rate.js";
import { WHO } from "../modules/mod.who.js";
import { INFO, dubsTitle, formatOf, placeOf, studioUrl, watchUrl } from "./now.place.js";

/**
 * «Сейчас смотрю»: последнее аниме, где остановились, и ещё несколько до него.
 */

/** Как часто двигать полоску, пока видео идёт */
const TICK = 5000;

/** Кадр, а если его нет — постер целиком на размытом фоне */
function picture(anime, small) {
    if (anime.loading) return [el('span', { className: 'now-pic blank' })];

    const image = (src, className) => {
        // loading раньше src: спрятанное на телефоне не загружается
        const img = el('img', { className, loading: small ? 'lazy' : 'eager', src, alt: '', decoding: 'async' });
        img.addEventListener('error', () => img.remove());
        return img;
    };

    const shot = small ? anime.thumb : anime.shot;
    if (shot) return [image(shot, 'now-pic')];
    if (anime.poster) return small ? [image(anime.poster, 'now-pic')] : [image(anime.poster, 'now-pic -blur'), image(anime.poster, 'now-pic -poster')];
    return [];
}

const bar = (part) => {
    const node = el('span', { className: 'now-bar', hidden: part === null }, el('i'));
    node.firstChild.style.width = `${(part ?? 0) * 100}%`;
    return node;
};

/** Название, а пока его нет — очертание */
const name = (tag, anime) => anime.loading ? el(tag, { className: 'blank' }) : el(tag, { textContent: anime.title });

/** Озвучка: микрофон, у субтитров — свой значок */
const voice = (dub) => dub ? el('span', { className: 'now-dub' }, icon(dub.subs ? 'subs' : 'mic'), el('b', { textContent: dub.name })) : null;

/** Строка через точки */
function facts(...parts) {
    const list = parts.filter(Boolean);
    return list.length > 0 ? el('p', { className: 'now-facts' }, list.flatMap((x, i) => i ? [el('i'), x] : [x])) : null;
}

const isHidden = ({ mine, hub }, aid) => mine && hub.data?.watch?.hidden.includes(aid);

/** Последнее аниме. Меняется со временем только то, что написано на кадре, и название кнопки */
function main(live, anime, source) {
    const { mine, viewer } = source;
    const { now: last } = live;
    const { series } = placeOf(last, anime, live.got);
    const href = watchUrl(anime.id, mine);

    const state = el('span', { className: 'now-state' });
    const side = el('span');
    const line = bar(null);

    const frame = el('a', { className: 'now-frame', href }, picture(anime),
        isHidden(source, last.aid) ? el('span', { className: 'now-top' }, el('span', { className: 'now-pill -dark' }, icon('lock'), 'Скрыто от других')) : null,
        el('span', { className: 'now-line' }, state, side), line);

    // Та же ссылка, что и кнопка под кадром: второй раз читать её незачем
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');

    // Владельцу — квадратная кнопка возле названия, остальным — широкая под кадром
    const go = el('a', { className: `button -main${mine ? ' now-go' : ''}`, href }, icon('play'), mine ? null : 'Открыть аниме');

    const draw = () => {
        const place = placeOf(last, anime, live.got);

        state.textContent = place.state;
        state.classList.toggle('-live', place.playing);
        side.textContent = place.side;
        line.hidden = place.part === null;
        line.firstChild.style.width = `${(place.part ?? 0) * 100}%`;
        frame.classList.toggle('-clear', !place.state && !place.side && line.hidden);

        const action = mine ? place.next : 'Открыть аниме';
        if (mine) go.title = action;

        // Вместе с написанным на кадре: картинку программа чтения с экрана пропускает
        go.setAttribute('aria-label', [action, anime.title, place.series, place.state, place.side].filter(Boolean).join(', '));

        return place.playing;
    };

    if (draw()) {
        const timer = setInterval(() => { if (!frame.isConnected || !draw()) clearInterval(timer); }, TICK);
    }

    return el('div', { className: 'now-main' },
        el('div', { className: 'now-head' },
            el('div', { className: 'now-text' }, facts(voice(last.dub), series || formatOf(anime)), name('h3', anime)),
            mine ? go : null),
        frame,
        mine ? null : el('div', { className: 'now-do' }, go, viewer ? planButton(viewer, anime.id) : null));
}

/** Сколько просмотрено: у владельца кольцо вокруг «Продолжить», у остальных в нём проценты */
function ring(part, mine) {
    if (!mine && part === null) return null;

    const percent = part === 1 ? 100 : Math.min(99, Math.round((part ?? 0) * 100));
    const node = el('span', { className: 'now-ring' }, mine ? icon('play') : percent === 100 ? icon('check') : el('em', { textContent: `${percent}%` }));

    node.style.setProperty('--p', `${percent}%`);
    if (!mine) node.title = percent === 100 ? 'Серия досмотрена' : `Просмотрено ${percent}% серии`;
    return node;
}

/** «7-я из 24»: где тесно, видно только «7-я» */
function seriesOf(short) {
    const [ep, all] = short.split(' из ');
    return all ? el('span', {}, ep, el('span', { className: 'now-of', textContent: ` из ${all}` })) : short;
}

function others(live, source) {
    if (live.recent.length === 0) return null;

    return el('div', { className: 'now-more' },
        el('h4', { textContent: source.mine ? 'Ещё смотрю' : 'Ещё смотрит' }),
        el('ul', {}, live.recent.map((last) => {
            const anime = source.details.of(last.aid);
            const { short, state, part } = placeOf(last, anime, live.got);

            return el('li', {}, el('a', { href: watchUrl(anime.id, source.mine) },
                el('span', { className: 'now-frame -small' }, picture(anime, true)),
                el('span', { className: 'now-name' }, name('b', anime),
                    facts(isHidden(source, last.aid) ? el('span', { className: 'now-lock', title: 'Скрыто от других' }, icon('lock')) : null, voice(last.dub), short ? seriesOf(short) : state)),
                ring(part, source.mine)));
        })));
}

/** Сколько озвучек помещается: на самом узком телефоне, на телефоне. Шире — все */
const NARROW = 2;
const PHONE = 3;

/** Любимые озвучки: чем чаще озвучка, тем длиннее её часть линии. Остальные — в окне */
function dubsLine(dubs, mine) {
    if (!dubs?.length) return null;

    const parts = dubs.map(({ id, name, count }, i) => {
        const part = el('a', { className: i >= PHONE ? '-wide' : i >= NARROW ? '-phone' : '', href: studioUrl(id) },
            el('i'), el('b', { textContent: name }), el('small', { textContent: `${count} аниме` }));
        part.style.flexGrow = count;
        return part;
    });

    let more = null;
    if (dubs.length > NARROW) {
        const rest = dubs.length - PHONE;
        more = el('button', { type: 'button', className: `now-dubs-more${rest > 0 ? '' : ' -narrow'}` }, el('i'),
            el('b', { className: 'now-dubs-narrow', textContent: `Ещё ${dubs.length - NARROW}` }),
            rest > 0 ? el('b', { className: 'now-dubs-phone', textContent: `Ещё ${rest}` }) : null);
        more.addEventListener('click', () => import('../windows/win.dubs.js').then(({ openDubs }) => openDubs(dubs, mine)));
    }

    const node = el('div', { className: 'now-dubs' }, parts, more);
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', dubsTitle(mine));
    return node;
}

export const now = {
    id: 'now',
    title: 'Сейчас смотрю',
    titleGuest: 'Сейчас смотрит',
    empty: 'Включите любое аниме, и здесь появится серия, на которой вы остановились.',
    start: { href: '/search.html', text: 'Найти аниме' },
    // Владельцу — ещё и настройки: кто видит и что скрыто
    parts: ({ live, details, hub, mine }) => ({ live, details, ...(mine && { hub }) }),
    optional: ['details'],

    link(source) {
        if (!source.mine) return null;

        const { who } = source.hub.data.blocks.find((x) => x.id === 'now');
        const { text, sign } = WHO[who];
        const button = el('button', { type: 'button', className: 'block-link' }, icon(sign), text);

        button.setAttribute('aria-label', `${INFO}. ${text}`);
        button.addEventListener('click', () => import('../windows/win.now.js').then(({ openNow }) => openNow(source)));
        return button;
    },

    wait: () => el('div', { className: 'card now' }, el('div', { className: 'now-main' },
        el('div', { className: 'now-head' }, el('div', { className: 'now-text' }, el('p', { className: 'blank' }), el('h3', { className: 'blank' }))),
        el('div', { className: 'now-frame -clear' }, el('span', { className: 'now-pic blank' })))),

    body({ live }, source) {
        if (!live?.now) return null;

        return [el('div', { className: 'card now' }, main(live, source.details.of(live.now.aid), source), others(live, source)), dubsLine(live.dubs, source.mine)];
    }
};
