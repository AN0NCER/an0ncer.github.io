import { TSheet } from "/javascript/core/sheet/sheet.js";
import { Tunime } from "/javascript/modules/api.tunime.js";
import { Island } from "/javascript/modules/tun.island.js";
import { icon } from "../header/header.icons.js";
import { amount } from "../modules/mod.collection.js";
import { el, p } from "../modules/mod.dom.js";
import { animeUrl, posterBlank, posterCard, posterGrid } from "../modules/mod.poster.js";

/**
 * Окно коллекции: состав. Владелец меняет её и добавляет аниме, остальные копируют себе.
 */

let opened = null;

/**
 * @param {ReturnType<import('../modules/mod.source.js').profileSource>} source
 * @param {string} id
 */
export function openCollection(source, id) {
    opened ??= createCollection(source);
    return opened.open(id);
}

/**
 * Изменить свои коллекции: список на этом устройстве сначала сверяется с сервером
 * @template T
 * @param {(collections: import('/javascript/modules/tun.collections.js').default) => Promise<T>} run
 * @returns {Promise<{ result: T, waiting: boolean }>} waiting - связи не было: уйдёт на сервер позже
 */
async function withCollections(run) {
    const { default: Collections } = await import("/javascript/modules/tun.collections.js");
    await Collections.init({ favourites: false, force: true });

    let refused = null;
    const onError = (err) => { refused = err; };
    Collections.on('error', onError);

    try {
        const result = await run(Collections);
        if (refused) throw refused;
        return { result, waiting: Collections.pending > 0 };
    } finally {
        Collections.off('error', onError);
    }
}

function createCollection(source) {
    const { mine, viewer } = source;

    /** @type {import('../modules/mod.collection.js').TCollectionCard} */
    let card = null;
    /** Состав; null — ещё не загружен @type {number[] | null} */
    let ids = null;
    let failure = null;
    let busy = false;
    let offs = [];

    /** Что уже скопировали себе, пока открыта страница */
    const copied = new Set();

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const share = el('button', { type: 'button', className: 'ts-x cw-share', title: 'Поделиться' }, icon('share'));
    const name = el('b', { id: 'cw-title' });
    const count = el('span');
    const state = el('div', { className: 'cw-state' });
    const grid = posterGrid(source.titles, {
        className: 'cw-grid',
        tile: (anime) => {
            const node = posterCard(anime);
            node.firstChild.href = animeUrl(anime.id, card.id);
            return node;
        },
        blank: posterBlank
    });
    const body = el('div', { className: 'ts-body' }, state, ...grid.nodes);

    const author = el('div', { className: 'cw-author', hidden: true });
    const button = (sign, text, run, className = '') => {
        const node = el('button', { type: 'button', className }, icon(sign), text);
        node.title = node.ariaLabel = text;
        node.addEventListener('click', () => act(run));
        return node;
    };
    const copy = button('copy', 'Скопировать', copyIt, 'cw-main');
    const kept = el('a', { className: 'cw-kept', href: '/collections.html', title: 'Мои коллекции' }, icon('check'), 'Мои коллекции');
    const actions = mine
        ? [button('pencil', 'Редактировать', edit), button('plus', 'Добавить аниме', fill, 'cw-main')]
        : [author, copy, kept];

    const dock = el('div', { className: 'ts-dock -capsule' }, el('div', { className: 'ts-cap' }, actions));
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head fr-head st-head' },
            el('div', {}, el('div', { className: 'ts-title' }, name, count), share, close)),
        body, dock);
    const root = el('div', { className: 'tsheet fr-sheet st-sheet cw-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    share.setAttribute('aria-label', 'Поделиться');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'cw-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog', land: 'aside' });

    /* ---------- действия ---------- */

    const say = (tone, sign, title) => Island.show({ tone, icon: sign, title, info: card.title, timeout: 4000 });

    /** Одно действие за раз */
    async function act(run) {
        if (busy) return;

        busy = true;
        draw();

        try {
            await run();
        } catch (err) {
            console.error('[collection]', err);
            say('warn', 'alert', 'Не получилось');
            // Часть могла сохраниться
            if (mine) await reload();
        } finally {
            busy = false;
            draw();
        }
    }

    async function copyIt() {
        const { id, title } = card;
        await source.copyCollection(title, ids);
        copied.add(id);
        say('ok', 'check', 'Коллекция скопирована');
    }

    /** Коллекция поменялась: перечитать карточку и состав */
    const reload = () => Promise.all([source.cols.check({ force: true }), source.collection(card.id).check({ force: true })]);

    async function saved(waiting) {
        if (waiting) say('warn', 'alert', 'Сохранится, когда появится связь');
        await reload();
    }

    async function edit() {
        const { id } = card;
        const { WCollectionEditor } = await import("/javascript/windows/collections/win.editor.js");

        const { result: action, waiting } = await withCollections(async (Collections) => {
            if (!Collections.get(id)) throw new Error('Коллекции нет среди своих');
            return (await WCollectionEditor.edit(id)).action;
        });
        if (!action) return;

        if (action === 'removed') {
            win.hide();
            await source.cols.check({ force: true });
        } else await saved(waiting);
    }

    async function fill() {
        const { id } = card;
        const { WAnimeList } = await import("/javascript/windows/collections/win.anime.js");

        const { accepted, added, removed } = await WAnimeList({ selected: ids });
        if (!accepted || added.length + removed.length === 0) return;

        const { waiting } = await withCollections(async (Collections) => {
            if (!Collections.get(id)) throw new Error('Коллекции нет среди своих');
            if (added.length > 0) await Collections.anime.add(added, id);
            if (removed.length > 0) await Collections.anime.remove(removed, id);
        });
        await saved(waiting);
    }

    share.addEventListener('click', async () => {
        const url = Tunime.share.collection(card.id);
        try {
            if (navigator.share) return await navigator.share({ title: card.title, url });

            await navigator.clipboard.writeText(url);
            say('ok', 'check', 'Ссылка скопирована');
        } catch {
            // Закрыли системное окно или нет доступа к буферу
        }
    });

    /* ---------- показать ---------- */

    function draw() {
        name.textContent = card.title;
        count.textContent = amount(ids?.length ?? card.count);
        share.disabled = !card.open || failure !== null;

        if (mine) {
            for (const x of actions) x.disabled = busy || !ids;
        } else {
            const done = copied.has(card.id);
            copy.hidden = !viewer || done || failure !== null;
            copy.disabled = busy || !ids?.length;
            kept.hidden = !done;
        }
    }

    function drawAuthor({ data }) {
        if (!data) return;
        author.replaceChildren(el('img', { src: data.avatar, alt: '' }), el('span', { textContent: data.nickname }));
        author.hidden = false;
    }

    function drawState() {
        if (failure) {
            const gone = failure.status === 404;
            const again = el('button', { type: 'button', className: 'fr-do -add', textContent: 'Загрузить ещё раз' });
            again.addEventListener('click', () => { again.disabled = true; source.collection(card.id).retry().finally(() => { again.disabled = false; }); });
            return state.replaceChildren(p(gone ? 'Коллекцию удалили или закрыли.' : 'Коллекция не загрузилась.'), ...gone ? [] : [again]);
        }
        state.replaceChildren(...ids?.length === 0 ? [p('В этой коллекции пока пусто.')] : []);
    }

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        grid.stop();
        for (const off of offs) off();
        offs = [];
    });

    return {
        async open(id) {
            if (win.showed) return;

            card = source.cols.data.find((x) => x.id === id);
            ids = null;
            failure = null;

            draw();
            drawState();
            grid.show(null, card.count);

            offs = [
                source.titles.watch(grid.fill),
                source.cols.watch(({ data }) => {
                    const next = data?.find((x) => x.id === id);
                    if (!next || next === card) return;
                    card = next;
                    draw();
                }),
                source.collection(id).watch(({ data, error }) => {
                    ids = data ?? null;
                    failure = data ? null : error;
                    draw();
                    drawState();
                    grid.show(ids, failure ? 0 : card.count);
                }),
                ...mine ? [] : [source.head.watch(drawAuthor)]
            ];

            const showing = win.show();
            body.scrollTop = 0;
            await showing;
        }
    };
}
