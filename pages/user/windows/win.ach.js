import { TSheet } from "/javascript/core/sheet/sheet.js";
import { bar } from "../blocks/block.ach.js";
import { coin } from "../coins/coin.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";
import { achievementsOf, leftOf } from "../modules/mod.level.js";
import { markedCard, posterBlank, posterGrid } from "../modules/mod.poster.js";
import { moreOf, offerOf } from "../modules/mod.sets.js";
import { openCoin } from "./win.coin.js";

/**
 * Окно достижения с уровнями: что посмотреть, внизу — монеты уровней. Франшизы и авторы — в win.set.js.
 */

let opened = null;

/**
 * @param {ReturnType<import('../modules/mod.source.js').profileSource>} source
 * @param {string} id
 */
export function openAchievement(source, id) {
    opened ??= createWindow(source);
    return opened.open(id);
}

function createWindow(source) {
    const viewer = source.mine ? source.viewer : null;

    let item = null;
    let known = null;
    let off = null;

    /** Что показано: список и откуда продолжать @type {{ list: object[], at: object | null } | null} */
    let feed = null;
    /** Номер открытия: опоздавшая порция от прежнего жанра не нужна */
    let turn = 0;
    let busy = false;
    let further = false;
    /** @type {Map<number, object>} */
    let animes = new Map();

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const name = el('b', { id: 'aw-title' });

    const grid = posterGrid({ of: (id) => animes.get(id) }, { className: 'st-grid', tile: markedCard, blank: posterBlank, onEnd: more });
    const tail = el('div', { className: 'st-grid' });
    const say = el('div', { className: 'st-say' });
    const body = el('div', { className: 'ts-body' }, ...grid.nodes, tail, say);

    const steps = el('div', { className: 'ts-cap aw-steps', role: 'group', ariaLabel: 'Уровни' });
    const line = el('div', { className: 'aw-line' });
    const dock = el('div', { className: 'ts-dock -capsule' }, el('div', { className: 'aw-dock' }, steps, line));

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head fr-head st-head' },
            el('div', {}, el('div', { className: 'ts-title' }, name, el('span', { textContent: source.mine ? 'Что посмотреть' : 'Популярное' })), close)),
        body, dock);
    const root = el('div', { className: 'tsheet fr-sheet st-sheet aw-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'aw-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog', land: 'aside' });

    /** Список не загрузился: начало или продолжение */
    function failed(retry) {
        const again = el('button', { type: 'button', className: 'fr-do -add', textContent: 'Загрузить ещё раз' });
        again.addEventListener('click', () => {
            say.replaceChildren();
            retry();
        });
        say.replaceChildren(p('Список аниме не загрузился.'), again);
    }

    function show({ data, error }) {
        // Список уже долистали дальше первой порции: обновление сбило бы прокрутку
        if (further) return;

        feed = data ?? null;
        animes = new Map(data?.list.map((x) => [x.id, x]));
        say.replaceChildren();

        if (!data && error) {
            grid.show([]);
            failed(() => {
                grid.show(null, 6);
                known.retry();
            });
            return;
        }

        grid.show(data ? data.list.map((x) => x.id) : null, 6);
        ended();
    }

    const ended = () => { if (feed && feed.list.length === 0 && !feed.at) say.replaceChildren(p('Здесь вы посмотрели всё.')); };

    async function more() {
        if (busy || !feed?.at) return;

        const now = turn;
        busy = further = true;
        tail.replaceChildren(...Array.from({ length: 6 }, posterBlank));

        const next = await moreOf(item, viewer, feed).catch(() => null);
        if (now !== turn) return;

        busy = false;
        tail.replaceChildren();
        if (!next) return failed(more);

        const fresh = next.list.slice(feed.list.length);
        feed = next;
        for (const x of fresh) animes.set(x.id, x);
        grid.add(fresh.map((x) => x.id));
        ended();
    }

    function levels() {
        const { level, next, progress } = item;
        const left = leftOf(item);

        const nodes = item.levels.map(([, title], i) => {
            const got = i < level;
            const button = el('button', { type: 'button', className: got ? '-got' : i === level ? '-next' : '' },
                coin(item.id, i, { off: !got }), `${i + 1} lvl`);
            button.setAttribute('aria-label', [`${i + 1}-й уровень, «${title}»`, got ? 'получен' : i === level ? left : null].filter(Boolean).join(', '));
            button.addEventListener('click', () => openCoin(item, i));

            return button;
        });

        steps.replaceChildren(...nodes);

        // До первого уровня пройденное неизвестно
        line.classList.toggle('-full', !next);
        line.replaceChildren(...[
            next ? null : icon('check'), el('span', { textContent: left }),
            level && next ? bar(progress) : null, level && next ? el('b', { textContent: `${progress}%` }) : null
        ].filter(Boolean));
    }

    close.addEventListener('click', () => win.hide());

    win.on('hide', () => {
        turn++;
        busy = false;
        grid.stop();
        off?.();
        off = null;
    });

    return {
        async open(id) {
            if (win.showed) return;

            const { genres, other, locked, otherLocked } = achievementsOf(source.ach.data);
            item = [genres, other, locked, otherLocked].flat().find((x) => x.id === id);
            if (!item) return;

            name.textContent = item.name;
            further = false;
            tail.replaceChildren();
            levels();

            show({});
            known = offerOf(item, viewer);
            off = known.watch(show);

            const shown = win.show();
            body.scrollTop = 0;
            await shown;
        }
    };
}
