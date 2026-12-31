import { TSheet } from "/javascript/core/sheet/sheet.js";
import { Island } from "/javascript/modules/tun.island.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "./mod.dom.js";

/**
 * Окно, где ищут и выбирают персонажей или аниме: сразу несколько или одно.
 */

/** Ждём, пока человек допишет */
const TYPING = 500;

let windows = 0;

/**
 * @template {{ id: number, title: string }} T
 * @typedef {{ title: string, about?: string, list: T[] }} TGroup
 */

/**
 * Часть списка; next — следующая, её загружают при прокрутке
 * @template {{ id: number, title: string }} T
 * @typedef {{ groups: TGroup<T>[], next?: (() => Promise<TPart<T>>) | null }} TPart
 */

/**
 * @template {{ id: number, title: string, image?: string | null, poster?: string | null }} T
 * @param {Object} options
 * @param {string} options.title
 * @param {string} options.hint - подсказка в поле поиска
 * @param {() => Set<number>} options.mine - что уже добавлено
 * @param {() => Promise<TPart<T> | TGroup<T>[]>} options.offer - что предложить, пока не ищут; спрашивается один раз
 * @param {(text: string) => Promise<TGroup<T>[]>} options.search
 * @param {(list: T[]) => Promise<void>} options.save
 * @param {{ wait: string, failed: string, none: string, start: string, had: string, add: (n: number) => string, many: (n: number) => string, what: string }} options.words
 */
export function createPicker({ title, hint, mine, offer, search, save, words }) {
    /** Выбранные остаются, когда ищут следующего @type {Map<number, T>} */
    const picked = new Map();
    const titleId = `picker-${++windows}`;

    let turn = 0;
    let timer = 0;
    let saving = false;
    let waiting = false;
    /** Что искали последним; null — ещё ничего не показано @type {string | null} */
    let asked = null;
    /** @type {TPart<T> | null} */
    let offered = null;
    /** Что показано @type {TPart<T> | null} */
    let part = null;
    let observer = null;

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const field = el('input', { type: 'text', placeholder: hint, autocomplete: 'off', enterKeyHint: 'search' });
    const mark = el('button', { type: 'button' }, icon('search'), icon('close'), el('i'));
    const finder = el('div', { className: 'ch-search' }, field, mark);
    const found = el('div', { className: 'ch-found' });
    const end = el('div', { className: 'ch-end' });
    const body = el('div', { className: 'ts-body' }, found, end);
    const note = el('p', { className: 'lk-note' });
    const go = el('button', { type: 'button', className: 'ts-pri' });
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: titleId, textContent: title })), close),
        note,
        body,
        el('div', { className: 'ts-dock' }, go, finder));
    const root = el('div', { className: 'tsheet ch-sheet pk-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    field.setAttribute('aria-label', hint);
    note.setAttribute('role', 'alert');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', titleId);
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog', start: () => innerHeight });

    const drawGo = () => {
        go.hidden = picked.size === 0;
        go.disabled = saving;
        go.textContent = saving ? 'Добавляем…' : words.add(picked.size);
    };

    /* ---------- список ---------- */

    function choice(item, added) {
        const src = item.image ?? item.poster;
        const pic = el('span', { className: 'ch-pic' }, src ? el('img', { src, alt: '', loading: 'lazy', decoding: 'async' }) : null);
        const button = el('button', { type: 'button', className: 'ch-pick' }, pic, el('b', { lang: 'ru', textContent: item.title }));

        if (added) {
            button.disabled = true;
            button.classList.add('-had');
            button.title = words.had;
            pic.append(el('i', {}, icon('heart')));
            button.append(el('small', { textContent: words.had }));
            return button;
        }

        pic.append(el('i', {}, icon('check')));
        button.dataset.id = item.id;
        button.setAttribute('aria-pressed', String(picked.has(item.id)));
        button.addEventListener('click', () => {
            if (saving) return;
            if (!picked.delete(item.id)) picked.set(item.id, item);

            // Одно и то же бывает в нескольких группах
            for (const x of found.querySelectorAll(`[data-id="${item.id}"]`)) x.setAttribute('aria-pressed', String(picked.has(item.id)));
            note.textContent = '';
            drawGo();
        });
        return button;
    }

    const mode = () => { mark.dataset.mode = waiting ? 'wait' : field.value ? 'clear' : 'find'; mark.ariaLabel = field.value ? 'Очистить поиск' : 'Найти'; };

    const sections = (groups, added = mine()) => groups.map(({ title, about, list }) => el('section', {},
        el('h3', {}, title, about ? el('small', { textContent: about }) : null),
        el('div', { className: 'ch-grid' }, list.map((x) => choice(x, added.has(x.id))))));

    const blank = () => el('section', { role: 'status', ariaLabel: words.wait }, el('h3', { className: 'blank' }),
        el('div', { className: 'ch-grid' }, Array.from({ length: 12 }, () => el('span', { className: 'ch-pick' }, el('span', { className: 'ch-pic' }), el('b', { className: 'blank' })))));

    const repeat = (run) => {
        const button = el('button', { type: 'button', className: 'button -plain', textContent: 'Повторить' });
        button.addEventListener('click', run);
        return [p(words.failed), button];
    };

    /** Край списка мог остаться на экране: наблюдатель должен посмотреть заново */
    const follow = () => {
        observer?.disconnect();
        end.replaceChildren();
        if (!part?.next) return;

        end.append(el('i'));
        observer = new IntersectionObserver((entries) => { if (entries.some((x) => x.isIntersecting)) more(); }, { root: body, rootMargin: '500px' });
        observer.observe(end);
    };

    const more = async () => {
        const own = part;
        if (!own?.next || own.busy) return;

        own.busy = true;

        try {
            const { groups, next } = await own.next();
            own.groups.push(...groups);
            own.next = next;
            own.busy = false;

            // Пока грузилось, могли начать искать
            if (part !== own) return;
            found.append(...sections(groups));
            follow();
        } catch (err) {
            console.error('[picker]', err);
            own.busy = false;
            if (part !== own) return;

            observer?.disconnect();
            end.replaceChildren(...repeat(() => { follow(); }));
        }
    };

    const show = async (ask, empty) => {
        const own = ++turn;

        part = null;
        follow();
        waiting = true;
        mode();
        body.scrollTop = 0;
        body.setAttribute('aria-busy', 'true');
        found.replaceChildren(blank());

        try {
            const answer = await ask();
            if (own !== turn) return;

            part = Array.isArray(answer) ? { groups: answer } : answer;
            found.replaceChildren(...part.groups.length === 0 ? [p(empty)] : sections(part.groups));
            follow();
        } catch (err) {
            if (own !== turn) return;

            console.error('[picker]', err);
            found.replaceChildren(...repeat(() => show(ask, empty)));
        }

        waiting = false;
        body.removeAttribute('aria-busy');
        mode();
    };

    const look = () => {
        clearTimeout(timer);
        const text = field.value.trim().replace(/\s+/g, ' ');
        if (text === asked) return;

        asked = text;
        if (text) show(() => search(text), words.none);
        else show(async () => offered ??= await offer(), words.start);
    };

    field.addEventListener('input', () => {
        mode();
        clearTimeout(timer);
        timer = setTimeout(look, TYPING);
    });

    field.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        look();
        // На телефоне клавиатура закрывает найденное
        field.blur();
    });

    mark.addEventListener('click', () => {
        if (!field.value) return field.focus();
        field.value = '';
        look();
    });

    /* ---------- добавить ---------- */

    go.addEventListener('click', async () => {
        const list = [...picked.values()];

        saving = true;
        note.textContent = '';
        drawGo();

        try {
            await save(list);
            picked.clear();
            Island.show({ tone: 'ok', icon: 'check', title: 'Добавлено', info: list.length === 1 ? list[0].title.slice(0, 24) : words.many(list.length), timeout: 3000 });
            if (win.showed) await win.hide();
        } catch (err) {
            console.error('[picker]', err);
            note.textContent = 'Добавились не все. Проверьте связь и попробуйте ещё раз.';
            if (!win.showed) Island.show({ tone: 'warn', icon: 'alert', title: 'Не добавилось', info: words.what, timeout: 5000 });
        } finally {
            saving = false;
            drawGo();
        }
    });

    close.addEventListener('click', () => win.hide());

    return {
        async open() {
            if (win.showed) return;

            note.textContent = '';
            field.value = '';
            // Любимые могли измениться
            asked = null;
            if (!saving) picked.clear();

            drawGo();
            look();
            await win.show();
        }
    };
}
