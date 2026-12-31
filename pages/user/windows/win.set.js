import { TSheet } from "/javascript/core/sheet/sheet.js";
import { bar } from "../blocks/block.ach.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";
import { achievementsOf } from "../modules/mod.level.js";
import { markedCard, posterBlank, posterGrid } from "../modules/mod.poster.js";
import { animesOf } from "../modules/mod.sets.js";

/**
 * Окно франшизы или автора: все аниме, что засчитываются. Что в списке — отмечено уголком, внизу — фильтр и глаз.
 */

const seen = ({ status }) => status === 'completed' || status === 'rewatching';

const FILTERS = [
    { id: 'all', mine: 'Все', guest: 'Все', fits: () => true },
    { id: 'seen', mine: 'Просмотрено', guest: 'Вы видели', fits: seen, none: 'Отсюда вы пока ничего не посмотрели.' },
    { id: 'left', mine: 'Осталось', guest: 'Не видели', fits: (x) => !seen(x), none: 'Всё, что уже вышло, вы посмотрели.' }
];

let opened = null;

/**
 * @param {ReturnType<import('../modules/mod.source.js').profileSource>} source
 * @param {string} id
 */
export function openSet(source, id) {
    opened ??= createWindow(source);
    return opened.open(id);
}

/** Карточка с отметкой того, кто смотрит профиль */
function card(anime) {
    const node = markedCard(anime);
    node.classList.toggle('-seen', seen(anime));
    return node;
}

function createWindow(source) {
    const { mine, viewer } = source;

    /** Все аниме; null — ещё загружаются @type {Map<number, object> | null} */
    let animes = null;
    let item = null;
    let filter = FILTERS[0];
    let failed = false;
    let known = null;
    let off = null;

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const name = el('b', { id: 'st-title' });
    const count = el('span');
    const state = el('b');
    const line = el('div', {});
    const eye = el('button', { type: 'button', className: 'ts-rnd st-eye' }, icon('eye'), icon('eyeOff'));

    const say = el('div', { className: 'st-say' });
    const grid = posterGrid({ of: (id) => animes.get(id) }, { className: 'st-grid', tile: card, blank: posterBlank });
    const body = el('div', { className: 'ts-body' }, say, ...grid.nodes);

    const tabs = FILTERS.map((x) => {
        const button = el('button', { type: 'button', textContent: mine ? x.mine : x.guest });
        button.addEventListener('click', () => {
            filter = x;
            draw();
            body.scrollTop = 0;
        });
        return button;
    });

    // Без входа неизвестно, что посмотрено: панель не нужна
    const dock = viewer ? el('div', { className: 'ts-dock -capsule' }, el('div', { className: 'ts-cap', role: 'group', ariaLabel: 'Какие аниме показать' }, tabs), eye) : null;

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head fr-head st-head' },
            el('div', {}, el('div', { className: 'ts-title' }, name, el('div', { className: 'st-done' }, count, line, state)), close)),
        body, dock);
    const root = el('div', { className: `tsheet fr-sheet st-sheet${dock ? '' : ' -plain'}`, hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'st-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog', land: 'aside' });

    /** Приглушить просмотренное: выбор остаётся, пока открыта страница */
    function dim(on) {
        eye.classList.toggle('-on', on);
        eye.setAttribute('aria-pressed', String(on));
        eye.title = eye.ariaLabel = on ? 'Показать просмотренное ярко' : 'Приглушить просмотренное';
        grid.nodes[0].classList.toggle('-dim', on);
    }

    function head() {
        const all = animes ? [...animes.values()] : [];

        name.textContent = item.title;
        // У собранного счёта нет: Shikimori засчитывает и без части аниме
        count.textContent = !mine ? source.head.data?.nickname ?? '' : !item.done && all.length > 0 ? `${all.filter(seen).length} из ${all.length}` : '';
        count.title = mine ? 'Просмотрено' : '';
        state.replaceChildren(...item.done ? [icon('check'), 'Собрано'] : [`${item.progress}%`]);
        state.classList.toggle('-ok', item.done);
        line.replaceChildren(bar(item.done ? 100 : item.progress));
    }

    function draw() {
        tabs.forEach((x, i) => {
            x.classList.toggle('-on', FILTERS[i] === filter);
            x.setAttribute('aria-pressed', String(FILTERS[i] === filter));
        });
        // На других вкладках приглушать нечего
        eye.disabled = filter !== FILTERS[0];
        head();

        if (!animes) {
            grid.show(failed ? [] : null, 9);
            say.replaceChildren(...failed ? [p('Список аниме не загрузился.'), again] : []);
            return;
        }

        const found = [...animes.values()].filter(filter.fits);
        grid.show(found.map((x) => x.id));
        say.replaceChildren(...found.length > 0 ? [] : [p(filter.none ?? 'Из этого пока ничего не вышло.')]);
    }

    const again = el('button', { type: 'button', className: 'fr-do -add', textContent: 'Загрузить ещё раз' });
    again.addEventListener('click', () => {
        failed = false;
        draw();
        known.retry();
    });

    eye.addEventListener('click', () => dim(!eye.classList.contains('-on')));
    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        grid.stop();
        off?.();
        off = null;
    });
    dim(false);

    return {
        async open(id) {
            if (win.showed) return;

            const { franchises, authors } = achievementsOf(source.ach.data);
            item = [franchises, authors].flatMap(({ done, going, fresh }) => [...done, ...going, ...fresh]).find((x) => x.id === id);
            if (!item) return;

            animes = null;
            failed = false;
            filter = FILTERS[0];
            draw();

            known = animesOf(item, viewer);
            off = known.watch(({ data, error }) => {
                failed = !data && !!error;
                animes = data ? new Map(data.map((x) => [x.id, x])) : null;
                draw();
            });

            const shown = win.show();
            body.scrollTop = 0;
            await shown;
        }
    };
}
