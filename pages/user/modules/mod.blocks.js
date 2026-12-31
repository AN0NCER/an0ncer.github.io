import { about } from "../blocks/block.about.js";
import { ach } from "../blocks/block.ach.js";
import { chars } from "../blocks/block.chars.js";
import { cols } from "../blocks/block.cols.js";
import { fav } from "../blocks/block.fav.js";
import { friends } from "../blocks/block.friends.js";
import { hist } from "../blocks/block.hist.js";
import { now } from "../blocks/block.now.js";
import { recs } from "../blocks/block.recs.js";
import { icon } from "../header/header.icons.js";
import { createColumns } from "./mod.columns.js";
import { el, failed, p, section } from "./mod.dom.js";
import { WHO } from "./mod.who.js";

/**
 * Блоки профиля: какие, в каком порядке, загрузка и ошибки. Сами блоки друг о друге не знают.
 */

/**
 * @typedef {Object} TBlock
 * @property {string} id
 * @property {string} title
 * @property {string} [titleGuest] - заголовок в чужом профиле
 * @property {string} empty - что написать владельцу, когда показывать нечего; гость такого блока не видит
 * @property {{ href?: string, run?: (source: any) => void, text: string }} [start] - кнопка под этой подсказкой
 * @property {() => Node} wait - очертания, пока данные загружаются
 * @property {(source: any) => Node | null} [link] - ссылка справа от заголовка
 * @property {(source: any) => Record<string, { watch: Function, retry?: Function }>} parts - какие данные нужны
 * @property {string[]} [optional] - без этих частей блок уже можно показать
 * @property {(data: Record<string, any>, source: any) => Node[] | null} body - null: показывать нечего
 */

/** @type {Map<string, TBlock>} */
const BLOCKS = new Map([now, chars, ach, friends, cols, fav, hist, about, recs].map((x) => [x.id, x]));

/** Название блока; у того, которого на странице ещё нет, — undefined @param {string} id */
export const blockTitle = (id) => BLOCKS.get(id)?.title;

const openSettings = (source, id) => import('../windows/win.blocks.js').then(({ openBlocks }) => openBlocks(source, id));

/** Человек не пользуется Tunime: то, что известно Shikimori */
const SHIKIMORI = [{ id: 'fav' }, { id: 'chars' }, { id: 'ach' }, { id: 'friends', wide: false }, { id: 'hist', wide: false }];

/** За сколько до появления на экране начинать загрузку */
const AHEAD = '400px';

/**
 * @param {HTMLElement} host
 * @param {ReturnType<import('./mod.source.js').profileSource>} source
 * @param {HTMLElement} slot - место в шапке для кнопки настройки
 */
export function renderBlocks(host, source, slot) {
    const none = host.appendChild(el('p', { className: 'blocks-none', textContent: 'Все блоки скрыты. Вернуть их можно кнопкой «Настроить блоки» вверху.', hidden: true }));
    const columns = createColumns();
    host.append(columns.node);

    /** @type {Map<string, { node: HTMLElement, head: () => void, close: () => void }>} */
    const opened = new Map();

    let missing = false;

    /** Показанные блоки по порядку */
    let shown = [];

    const place = () => columns.place(shown.map(({ id, wide }) => ({ node: opened.get(id).node, wide: wide !== false })));

    const settings = el('button', { type: 'button', className: 'button blocks-edit', hidden: true }, icon('layers'), el('span', { textContent: 'Настроить блоки' }));
    settings.setAttribute('aria-label', 'Настроить блоки');
    settings.addEventListener('click', () => openSettings(source));
    slot.append(settings);

    const show = () => {
        const { data } = source.hub;
        // Пока неизвестно, что открыто этому человеку, не показываем ничего
        if (data === undefined) return;

        const list = missing ? [] : data ? data.blocks.filter((x) => x.on !== false) : SHIKIMORI;
        const blocks = list.filter((x) => BLOCKS.has(x.id));

        for (const [id, view] of opened) {
            if (blocks.some((x) => x.id === id)) continue;
            view.close();
            opened.delete(id);
        }

        for (const { id } of blocks) {
            if (!opened.has(id)) opened.set(id, openBlock(BLOCKS.get(id), source, place));
            opened.get(id).head();
        }

        shown = blocks;
        place();

        // Настраивать нечего, пока человек не пользуется Tunime
        settings.hidden = !source.mine || missing || !data;
        none.hidden = settings.hidden || blocks.length > 0;
    };

    source.hub.watch(show);
    source.head.watch(({ data, error }) => {
        const gone = !data && error?.status === 404;
        if (gone === missing) return;

        missing = gone;
        show();
    });
}

/** @param {TBlock} block @param {() => void} onHide - блок исчез или появился: место других могло измениться */
function openBlock(block, source, onHide) {
    const { node, draw } = section(block.id, 'block');
    const offs = [];

    /** Что написано в заголовке сейчас */
    let who = undefined;

    const title = () => {
        const name = el('h2', { textContent: !source.mine && block.titleGuest || block.title });
        return el('div', { className: 'block-head' }, el('div', { className: 'block-name' }, name, limited()), block.link?.(source));
    };

    const whoOf = () => source.mine ? source.hub.data?.blocks.find((x) => x.id === block.id)?.who : undefined;

    /** Владельцу: блок видят не все. У «Сейчас смотрю» это сказано в ссылке справа */
    const limited = () => {
        who = whoOf();
        if (!who || who === 'all' || block.id === 'now') return null;

        const button = el('button', { type: 'button', className: 'block-who', title: WHO[who].text }, icon(WHO[who].sign), el('span', { textContent: WHO[who].text }));
        button.setAttribute('aria-label', `${WHO[who].text}. Изменить`);
        button.addEventListener('click', () => openSettings(source, block.id));
        return button;
    };

    /** Вместо содержимого: пусто или ошибка */
    const say = (...children) => el('div', { className: 'card block-say' }, ...children);

    const start = () => {
        if (!block.start) return null;

        const { href, run, text } = block.start;
        if (href) return el('a', { className: 'button -main', href, textContent: text });

        const button = el('button', { type: 'button', className: 'button -main', textContent: text });
        button.addEventListener('click', () => run(source));
        return button;
    };

    draw(title(), block.wait());

    const begin = () => {
        const parts = block.parts(source);
        const needed = Object.keys(parts).filter((name) => !block.optional?.includes(name));
        const data = {};
        const errors = {};

        const show = () => {
            const missing = needed.filter((name) => data[name] === undefined);
            const broken = missing.filter((name) => errors[name]);

            if (broken.length > 0) return draw(title(), say(...failed('Не загрузилось.', () => Promise.all(broken.map((name) => parts[name].retry())))));
            if (missing.length > 0) return;

            const body = block.body(data, source);

            const hidden = !body && !source.mine;
            draw(title(), body ?? say(p(block.empty), start()));

            if (node.hidden === hidden) return;
            node.hidden = hidden;
            onHide();
        };

        // Ошибка в одном блоке не должна мешать остальным
        const safe = () => {
            try {
                show();
            } catch (err) {
                console.error(`[block] ${block.id}`, err);
                draw(title(), say(p('Не получилось показать.')));
            }
        };

        for (const [name, part] of Object.entries(parts)) {
            offs.push(part.watch((state) => {
                data[name] = state.data;
                errors[name] = state.error;
                safe();
            }));
        }
    };

    const observer = new IntersectionObserver((entries) => {
        if (!entries.some((x) => x.isIntersecting)) return;
        observer.disconnect();
        begin();
    }, { rootMargin: AHEAD });

    observer.observe(node);

    return {
        node,
        /** Поменяли, кто видит, — сам блок прежний */
        head() { if (whoOf() !== who) node.querySelector('.block-head')?.replaceWith(title()); },
        close() {
            observer.disconnect();
            for (const off of offs) off();
            node.remove();
        }
    };
}
