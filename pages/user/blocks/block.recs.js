import { ADVICE_MAX } from "/javascript/modules/tun.advice.js";
import { pickShot } from "/javascript/modules/tun.frames.js";
import { icon } from "../header/header.icons.js";
import { ownScore } from "../modules/mod.advice.js";
import { el } from "../modules/mod.dom.js";
import { animeUrl, picture } from "../modules/mod.poster.js";

/**
 * «Рекомендую посмотреть»: последний совет с кадром, словами и оценкой, под ним обложки прежних, внизу карточки вход в окно со всеми.
 */

/** Сколько обложек под последним советом */
const BEFORE = 4;

/** Сколько обложек тех, кто не поместился, в строке входа в окно */
const PEEK = 3;

const openAll = (source) => import('../windows/win.recs.js').then(({ openAdvices }) => openAdvices(source));

/**
 * Что показать крупно: выбранный кадр, не выбран — первый
 * @returns {{ src: string | null, row: boolean }} row — кадра нет, обложка в строку со словами
 */
function face({ id, shot }, source) {
    const anime = source.details.of(id);
    const cover = (poster) => ({ src: poster ?? null, row: !anime.loading });

    if (shot === 0) return cover(anime.poster);
    if (shot === null) return anime.shot ? { src: anime.shot, row: false } : cover(anime.poster);

    const { data, error } = source.frames.of(id);
    if (!data && !error) return { src: null, row: false };

    const image = data ? pickShot(data, shot)?.src : anime.shot;
    return image ? { src: image, row: false } : cover(anime.poster ?? data?.poster);
}

function frame(id, image) {
    const link = el('a', { className: 'rv-frame', href: animeUrl(id), tabIndex: -1 },
        image ? el('img', { src: image, alt: '', loading: 'lazy', decoding: 'async' }) : null);

    // Рядом такая же ссылка с названием
    link.setAttribute('aria-hidden', 'true');
    return link;
}

function cover(anime) {
    const link = el('a', { href: animeUrl(anime.id), title: anime.loading ? '' : anime.title }, picture(anime));
    link.setAttribute('aria-label', anime.title);
    return link;
}

export const recs = {
    id: 'recs',
    title: 'Рекомендую посмотреть',
    titleGuest: 'Рекомендует посмотреть',
    empty: 'Поставьте аниме 8 или выше, и под оценкой появится кнопка «Порекомендовать другим».',
    parts: ({ recs, scores, details, frames, titles, head }) => ({ recs, scores, details, frames, titles, head }),
    // Кадр, обложки и оценка появятся, когда загрузятся
    optional: ['scores', 'details', 'frames', 'titles', 'head'],

    wait: () => el('div', { className: 'rv-card' }, el('div', { className: 'rv' }, el('span', { className: 'rv-frame' }), el('b', { className: 'rv-name blank' }),
        el('div', { className: 'rv-before' }, Array.from({ length: BEFORE }, () => el('span', { className: 'pt-pic' }))))),

    body({ recs: list }, source) {
        if (list.length === 0) return null;

        const [last, ...before] = list.slice(0, BEFORE + 1);
        const { id, comment } = last;
        const anime = source.details.of(id);
        const { src, row } = face(last, source);

        const card = el('div', { className: `rv${row ? ' -row' : ''}` },
            frame(id, src),
            ownScore(source, id),
            el('a', { className: `rv-name${anime.loading ? ' blank' : ''}`, href: animeUrl(id), textContent: anime.loading ? '' : anime.title }),
            comment ? el('p', { textContent: comment }) : null,
            before.length > 0 ? el('div', { className: 'rv-before' }, before.map((x) => cover(source.titles.of(x.id)))) : null);

        // Единственный совет гость уже видит целиком
        if (!source.mine && list.length === 1) return [el('div', { className: 'rv-card' }, card)];

        const hidden = list.slice(BEFORE + 1, BEFORE + 1 + PEEK);
        const all = el('button', { type: 'button', className: 'rv-all' },
            hidden.length > 0 ? el('span', { className: 'rv-peek' }, hidden.map((x) => picture(source.titles.of(x.id)))) : null,
            el('span', {},
                el('b', { textContent: source.mine ? 'Изменить рекомендации' : 'Показать все рекомендации' }),
                el('small', { textContent: source.mine ? `${list.length} из ${ADVICE_MAX}` : `${list.length} аниме` })),
            icon('next'));
        all.addEventListener('click', () => openAll(source));

        return [el('div', { className: 'rv-card' }, card, all)];
    }
};
