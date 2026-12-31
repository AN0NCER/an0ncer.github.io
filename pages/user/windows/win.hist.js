import { TSheet } from "/javascript/core/sheet/sheet.js";
import { dayOf } from "../blocks/now.place.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";
import { foldHistory, historyRow } from "../modules/mod.history.js";

/**
 * Окно со всей историей: по дням, отбор в нижней панели; раньше — по кнопке.
 */

const TABS = [['all', 'Всё'], ['ep', 'Серии'], ['done', 'Досмотрено'], ['rate', 'Оценки']];

/** Под отбор может ничего не попасть: столько страниц смотрим за одно нажатие */
const PAGES = 4;

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openHistory(source) {
    opened ??= createHistory(source);
    return opened.open();
}

const timeOf = (at) => new Date(at).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
const capital = (text) => text[0].toUpperCase() + text.slice(1);

function createHistory(source) {
    let tab = 'all';
    let loading = false;
    let failed = false;
    let offs = [];

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const list = el('div', { className: 'hs-days' });
    const foot = el('div', { className: 'hs-foot' });
    const body = el('div', { className: 'ts-body' }, list, foot);
    const tabs = TABS.map(([id, name]) => {
        const button = el('button', { type: 'button', textContent: name });
        button.addEventListener('click', () => {
            tab = id;
            draw();
            body.scrollTop = 0;
        });
        return button;
    });
    const cap = el('div', { className: 'ts-cap' }, tabs);

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'hw-title', textContent: 'История' })), close),
        body, el('div', { className: 'ts-dock -capsule' }, cap));
    const root = el('div', { className: 'tsheet hs-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    foot.setAttribute('role', 'status');
    cap.setAttribute('role', 'group');
    cap.setAttribute('aria-label', 'Что показать');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'hw-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog' });

    const events = () => [...source.hist.data?.events ?? [], ...source.older.data?.events ?? []];
    const more = () => (source.older.data ?? source.hist.data)?.more ?? false;

    const found = () => foldHistory(events())
        .map((x) => ({ day: x.day, rows: x.rows.filter((row) => tab === 'all' || row.kinds.has(tab)) }))
        .filter((x) => x.rows.length > 0);

    /** Готовые строки: при подгрузке список не должен мигать @type {Map<string, HTMLElement>} */
    let ready = new Map();

    const rowsOf = (days) => {
        const next = new Map();

        const nodes = days.map(({ day, rows }) => el('section', {},
            el('h3', { textContent: capital(dayOf(day)) }),
            rows.map((x) => {
                const { thumb, shot, poster } = source.details.of(x.anime.id);
                const key = JSON.stringify([x.at, x.anime.id, x.text, thumb ?? shot ?? poster]);

                next.set(key, ready.get(key) ?? historyRow(x, source.details, { about: x.text, side: timeOf(x.at) }));
                return next.get(key);
            })));

        ready = next;
        return nodes;
    };

    const amount = () => found().reduce((sum, x) => sum + x.rows.length, 0);

    async function earlier() {
        if (loading) return;

        loading = true;
        failed = false;
        drawFoot();

        const before = amount();

        try {
            for (let i = 0; i < PAGES && more() && amount() === before; i++) await source.older.next();
        } catch (err) {
            console.error('[history]', err);
            failed = true;
        } finally {
            loading = false;
            drawFoot();
        }
    }

    function drawFoot() {
        if (!more()) {
            const first = events().at(-1);
            return foot.replaceChildren(p(first ? `Это вся история, начало — ${dayOf(first.at)}.` : 'Истории пока нет.'));
        }

        const button = el('button', { type: 'button', className: 'button -plain', textContent: loading ? 'Загружаем…' : 'Показать раньше', disabled: loading });
        button.addEventListener('click', earlier);
        foot.replaceChildren(...failed ? [p('Не загрузилось. Проверьте связь и попробуйте ещё раз.')] : [], button);
    }

    function draw() {
        tabs.forEach((x, i) => {
            const on = TABS[i][0] === tab;
            x.classList.toggle('-on', on);
            x.setAttribute('aria-pressed', String(on));
        });

        const days = found();

        list.replaceChildren(...days.length > 0 ? rowsOf(days) : [p(more() ? 'За последнее время такого не было.' : 'Такого в истории нет.')]);

        drawFoot();
    }

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        for (const off of offs) off();
        offs = [];
    });

    return {
        async open() {
            if (win.showed) return;

            tab = 'all';
            failed = false;
            draw();

            offs = [source.hist.watch(draw), source.older.watch(draw), source.details.watch(draw)];

            const showing = win.show();
            body.scrollTop = 0;
            await showing;
        }
    };
}
