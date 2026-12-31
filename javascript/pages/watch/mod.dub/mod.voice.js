// Действия с озвучкой из списка окна «Озвучки»: зажатие строки или правая кнопка мыши.
// На ПК — контекстное меню у курсора, на телефоне и боком — лист снизу.
// Субтитры — такие же студии: те же действия, другие подписи.

import { OAuth } from "../../../core/main.core.js";
import { TSheet, viewOf } from "../../../core/sheet/sheet.js";
import { ago, num, plural, TITLE_KIND } from "../../../modules/dubs/dubs.format.js";
import { animesOf, canSeen, seenOf } from "./mod.seen.js";
import { coversOf, studioUrl, studioWork } from "./mod.studio.js";

const HOLD = 600;   // мс до открытия; анимация строки (.-hold) рассчитана на то же время
const WAIT = 120;   // мс до начала анимации: обычное нажатие не мигает
const PEEK = 124;   // px: край листа, пока строку держат
const TAP = 250;    // мс: отпустили позже — передумали, это не нажатие
const GHOST = 400;  // мс: click после отпускания приходит с задержкой
const SLOP = 8;     // px: палец ушёл дальше — это прокрутка или смахивание
const EDGE = 8;     // px: отступ меню от краёв экрана
const STACK = 4;    // обложек на плитках «Вы смотрели» и «Студия»

const ANIME = ['аниме', 'аниме', 'аниме'];
const EPS = ['серия', 'серии', 'серий'];
const IN_PARTS = ['части', 'частях', 'частях'];
const COVERS = 5;   // обложек частей, дальше — «+N» на последней

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const img = (url) => (url ? ` style="--img:url('${esc(url)}')"` : '');

/**
 * Что показано в строке
 * @param {HTMLElement} row .ds-voice
 */
function readRow(row) {
    const subs = row.classList.contains('-subs');
    const sub = row.dataset.sub;
    return {
        tr: Number(row.dataset.id),
        av: row.querySelector('.ds-av'),
        name: row.querySelector('.ds-nm').textContent,
        sub: subs ? `Субтитры · ${sub}` : sub,
        cur: row.classList.contains('-sel'),
        subs,
    };
}

/**
 * Озвучка в других частях: кнопка «Смотреть с ней все части» с обложками.
 * Субтитры на всю франшизу не включаются, а у единственной части выбирать нечего — вместо кнопки подпись
 * @param {HTMLElement} root лист или меню
 * @param {DubParts | null} fr null — франшизы нет
 * @param {boolean} subs
 */
function fillParts(root, fr, subs) {
    const btn = /** @type {HTMLElement} */ (root.querySelector('.dv-fr'));
    const note = /** @type {HTMLElement} */ (root.querySelector('.dv-fn'));
    const k = fr?.covers.length ?? 0;
    const can = !!fr && !subs && k > 1;
    btn.hidden = !can;
    note.hidden = !fr || can;
    if (!fr) return;

    const where = k === fr.n ? `во всех ${fr.n} ${plural(fr.n, IN_PARTS)}` : `в ${k} ${plural(k, IN_PARTS)} из ${fr.n}`;
    if (!can) {
        note.textContent = k > 1 ? `Эти субтитры есть ${where}` : `Других частей ${subs ? 'с этими субтитрами' : 'в этой озвучке'} нет`;
        return;
    }
    btn.querySelector('b').textContent = fr.set ? 'Выбрана для всех частей' : 'Смотреть с ней все части';
    btn.querySelector('small').textContent = `Есть ${where}`;
    const rest = k - COVERS;
    btn.querySelector('.dv-fc').innerHTML = fr.covers.slice(0, COVERS)
        .map((url, i) => `<i${img(url)}${rest > 0 && i === COVERS - 1 ? ` data-n="+${rest + 1}"` : ''}></i>`).join('');
}

/**
 * «Уведомления»: включены, выключены, запрещены или ждём ответ. Новых серий не будет — кнопка неактивна
 * @param {HTMLButtonElement} b
 * @param {number} tr
 * @param {DubActions} act
 */
async function fillBell(b, tr, act) {
    const { on, busy, denied, news } = act.bell(tr);
    const active = on && !denied;
    b.dataset.tr = String(tr);
    b.setAttribute(b.getAttribute('role') ? 'aria-checked' : 'aria-pressed', String(active));
    b.setAttribute('aria-busy', String(busy));

    const some = await news;
    // Пока ждали, могли открыть другую озвучку
    if (b.dataset.tr !== String(tr)) return;
    b.disabled = !some;
    b.querySelector('small').textContent = !some ? 'всё озвучено' : denied ? 'запрещены' : active ? 'включены' : 'выключены';
}

/** «В избранное» @param {HTMLButtonElement} b @param {boolean} on @param {string} undo подпись, когда озвучка в избранном */
function fillFav(b, on, undo) {
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('span').textContent = on ? undo : 'В избранное';
}

/** «Сообщить о проблеме»: гостю — замок, в меню ещё и подпись, что нужен вход @param {HTMLElement} b */
function fillReport(b) {
    const small = b.querySelector('small');
    b.querySelector('use').setAttribute('href', OAuth.auth ? '#i-flag' : '#i-padlock');
    if (small) small.textContent = OAuth.auth ? '' : 'нужен вход';
}

/** Подпись выбора @param {ReturnType<typeof readRow>} d */
const pickText = (d) => d.subs
    ? (d.cur ? 'Выбраны сейчас' : 'Смотреть с этими субтитрами')
    : (d.cur ? 'Выбрана сейчас' : 'Смотреть с этой озвучкой');

/** «с ней» / «с ними» — у субтитров множественное @param {ReturnType<typeof readRow>} d */
const withText = (d) => (d.subs ? 'вы посмотрели с ними' : 'вы посмотрели с ней');

/** Лист снизу @param {DubActions} act */
function voiceSheet(act) {
    const sheet = new TSheet('[data-sheet="dub-voice"]', { size: 'fit' });
    const $ = (s) => sheet.root.querySelector(s);
    const tile = $('[data-dv="watched"]');
    const work = $('[data-dv="studio"]');
    const list = $('.dv-list');

    /** @type {ReturnType<typeof readRow> | null} */
    let cur = null;
    /** @type {import('./mod.seen.js').Seen | null} */
    let data = null;
    let ask = 0; // номер показа: ответ для прошлой озвучки не нужен

    $('[data-dv="close"]').addEventListener('click', () => sheet.hide());
    $('[data-dv="plan"]').addEventListener('click', async () => {
        const tr = cur?.tr;
        await sheet.hide();
        act.plan(tr);
    });
    const report = $('[data-dv="report"]');
    report.addEventListener('click', async () => {
        const tr = cur?.tr;
        await sheet.hide();
        act.report(tr);
    });
    const go = $('.dv-go');
    go.addEventListener('click', () => {
        if (cur && act.pick(cur.tr)) sheet.hide();
    });
    const bell = $('[data-dv="bell"]');
    bell.addEventListener('click', () => cur && act.toggleBell(cur.tr));
    const fav = $('[data-dv="fav"]');
    fav.addEventListener('click', () => cur && act.toggleFav(cur.tr));
    tile.addEventListener('click', () => showList());
    $('[data-dv="back"]').addEventListener('click', () => sheet.setScreen('main', true));

    /** Плитка «Вы смотрели» @param {import('./mod.seen.js').Seen | null | undefined} s undefined — ждём ответ */
    const fillTile = (s, d) => {
        const n = s?.n ?? 0;
        tile.classList.toggle('-load', s === undefined);
        tile.classList.toggle('-zero', s !== undefined && !n);
        tile.disabled = !n;
        tile.querySelector('.dv-stack').innerHTML = '';
        tile.querySelector('b').textContent = s === undefined ? '…' : n ? `${n} ${plural(n, ANIME)}` : 'Пока ни одного';
        tile.querySelector('small').textContent = s === undefined ? withText(d)
            : n ? `${withText(d)} · ${s.eps} ${plural(s.eps, EPS)}`
                : `аниме ${d.subs ? 'с этими субтитрами' : 'с этой озвучкой'}`;
    };

    const loadSeen = async (d) => {
        if (tile.hidden) return;
        const n = ask;
        const s = await seenOf(d.tr, d.cur);
        if (n !== ask) return;
        if (!s) {
            tile.hidden = true;
            return;
        }
        data = s;
        fillTile(s, d);
        if (!s.n) return;

        const top = await animesOf(s.items.slice(0, STACK).map((x) => x.aid));
        if (n !== ask) return;
        tile.querySelector('.dv-stack').innerHTML = top.map((a) => `<i${img(a?.poster?.previewUrl)}></i>`).join('');
    };

    /** Плитка «Студия», пока ждём ответ */
    const fillStudio = (d) => {
        const id = act.studio(d.tr);
        work.hidden = id == null;
        if (id == null) return;

        const branch = d.subs ? d.tr : undefined;
        work.href = studioUrl(id, branch);
        work.classList.add('-load');
        work.querySelector('.dv-stack').innerHTML = '';
        work.querySelector('b').textContent = '…';
        work.querySelector('small').textContent = d.subs ? 'перевела студия' : 'озвучила студия';
    };

    const loadStudio = async (d) => {
        if (work.hidden) return;
        const n = ask;
        const id = act.studio(d.tr);
        const branch = d.subs ? d.tr : undefined;
        const w = await studioWork(id, branch);
        if (n !== ask) return;
        if (!w?.n) {
            work.hidden = true;
            return;
        }
        work.classList.remove('-load');
        work.querySelector('b').textContent = `${num(w.n)} ${plural(w.n, ANIME)}`;

        const covers = (await coversOf(w.aids)).slice(0, STACK);
        if (n !== ask) return;
        work.querySelector('.dv-stack').innerHTML = covers.map((url) => `<i${img(url)}></i>`).join('');
    };

    /** Экран со списком аниме */
    const showList = async () => {
        if (!cur || !data?.n) return;
        const n = ask, d = cur, s = data;

        $('.dv-lt b').textContent = `Вы смотрели с ${d.name}`;
        $('.dv-lt span').textContent = `${s.n} ${plural(s.n, ANIME)} · ${s.eps} ${plural(s.eps, EPS)}`;
        list.innerHTML = '<p class="dv-ln">Загружаем…</p>';
        sheet.setScreen('list');

        const info = await animesOf(s.items.map((x) => x.aid));
        if (n !== ask) return;

        list.innerHTML = s.items.map((x, i) => {
            const a = info[i];
            const name = a ? (a.russian || a.name) : `Аниме ${x.aid}`;
            const meta = [a && (TITLE_KIND[a.kind] || a.kind), a?.airedOn?.year, x.eps ? `${x.eps} ${plural(x.eps, EPS)}` : '']
                .filter(Boolean).join(' · ');
            const when = ago(new Date(x.at).toISOString());
            return `<a class="dv-li" href="watch.html?id=${x.aid}"><i${img(a?.poster?.previewUrl)}></i>` +
                `<span><b>${esc(name)}</b><small>${esc(meta)}</small></span>${when ? `<em>${when}</em>` : ''}</a>`;
        }).join('');
        sheet.refresh();
    };

    /** Всё, что известно без запросов @param {ReturnType<typeof readRow>} d */
    const fill = (d) => {
        ask++;
        cur = d;
        data = null;
        sheet.setScreen('main');
        const av = d.av.cloneNode(true);
        av.classList.add('-lg');
        $('.dv-head .ds-av').replaceWith(av);

        $('.dv-name').textContent = d.name;
        $('.dv-sub').textContent = d.sub;
        sheet.panel.setAttribute('aria-label', d.name);

        go.classList.toggle('-cur', d.cur);
        go.disabled = d.cur;
        go.querySelector('span').textContent = pickText(d);

        fillFav(fav, act.fav(d.tr), 'В избранном');
        fillBell(bell, d.tr, act);

        fillParts(sheet.root, act.parts(d.tr), d.subs);
        tile.hidden = !canSeen();
        if (!tile.hidden) fillTile(undefined, d);
        fillStudio(d);
        fillReport(report);
    };

    return {
        get open() { return sheet.showed; },

        /** Строку держат: снизу выглядывает край листа, уже заполненный @param {ReturnType<typeof readRow>} d */
        peek(d) {
            if (!sheet.canPeek) return;
            fill(d);
            sheet.peek(PEEK, HOLD - WAIT);
        },

        unpeek: () => sheet.unpeek(),

        /** Избранное или уведомления изменились, пока лист открыт */
        update() {
            if (!cur || !sheet.showed) return;
            fillFav(fav, act.fav(cur.tr), 'В избранном');
            fillBell(bell, cur.tr, act);
        },

        /**
         * @param {HTMLElement} row
         * @param {ReturnType<typeof readRow>} d тот же, что у peek(), — лист уже заполнен
         * @param {'main' | 'list'} [screen] list — сразу список «Вы смотрели»
         */
        async show(row, d, screen = 'main') {
            if (cur !== d) fill(d);
            sheet.anchor = row.querySelector('.ds-pick');
            const seen = loadSeen(d);
            loadStudio(d);
            sheet.show();
            if (screen === 'list') {
                await seen;
                showList();
            }
        },
    };
}

/** Контекстное меню у курсора @param {DubActions} act */
function voiceMenu(act) {
    const menu = /** @type {HTMLElement} */ (document.querySelector('.dv-menu'));
    const $ = (s) => menu.querySelector(s);
    const items = () => [...menu.querySelectorAll('[role^="menuitem"]')].filter(b => !b.hidden && !b.disabled);

    /** @type {HTMLElement | null} */
    let back = null;
    let ctrl = null;

    const close = (focusBack = true) => {
        if (menu.hidden) return;
        const inside = menu.contains(document.activeElement);
        menu.hidden = true;
        ctrl?.abort();
        ctrl = null;
        if (focusBack && inside) {
            // Список под меню могли перерисовать
            const to = back?.isConnected ? back : document.querySelector(`.ds-voice[data-id="${at?.d.tr}"] .ds-act`);
            /** @type {HTMLElement | null} */ (to)?.focus({ preventScroll: true });
        }
        back = null;
        at = null;
    };

    /** Меню у точки; не помещается справа или снизу — открывается в другую сторону, а если и там нет места — сдвигается вверх */
    const place = (x, y) => {
        const w = menu.offsetWidth, h = menu.offsetHeight;
        const W = window.innerWidth, H = window.innerHeight;
        const left = x + w + EDGE > W ? x - w : x;
        const top = y + h + EDGE > H && y - h >= EDGE ? y - h : y;

        menu.style.left = `${Math.max(EDGE, Math.min(left, W - w - EDGE))}px`;
        menu.style.top = `${Math.max(EDGE, Math.min(top, H - h - EDGE))}px`;
        menu.style.transformOrigin = `${left < x ? 'right' : 'left'} ${top < y ? 'bottom' : 'top'}`;
    };

    const onKey = (e) => {
        const list = items();
        const i = list.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));

        switch (e.key) {
            case 'Escape':
                // Иначе Esc закроет и окно под меню
                e.preventDefault();
                close();
                break;
            case 'ArrowDown':
                e.preventDefault();
                list[(i + 1) % list.length]?.focus();
                break;
            case 'ArrowUp':
                e.preventDefault();
                list[(i - 1 + list.length) % list.length]?.focus();
                break;
            case 'Home':
                e.preventDefault();
                list[0]?.focus();
                break;
            case 'End':
                e.preventDefault();
                list[list.length - 1]?.focus();
                break;
            case 'Tab':
                close(false);
                break;
        }
    };

    /** @type {{ row: HTMLElement, d: ReturnType<typeof readRow> } | null} */
    let at = null;
    let ask = 0;
    const bell = $('[data-dv="bell"]');

    menu.addEventListener('click', (e) => {
        const item = e.target.closest('[role^="menuitem"]');
        if (!item) return;
        const dv = item.dataset.dv;
        // Выключают уведомления сразу, меню остаётся. Включают через вопрос — он откроется поверх, меню закрываем
        if (dv === 'bell' && at) {
            const { tr } = at.d;
            if (!act.bell(tr).on) close();
            act.toggleBell(tr);
            return;
        }
        // План и список открываются в другом окне, а после выбора закрывается и это — фокус возвращать некуда
        const away = dv === 'plan' || dv === 'watched' || dv === 'pick' || dv === 'report';
        const was = at;
        // Список перерисуется — фокус вернётся уже в новую строку
        if (dv === 'fav' && was) act.toggleFav(was.d.tr);
        close(!away);
        if (dv === 'pick' && was) act.pick(was.d.tr);
        if (dv === 'plan') act.plan(was?.d.tr);
        if (dv === 'report' && was) act.report(was.d.tr);
        if (dv === 'watched' && was) act.seen?.(was.row, was.d);
    });

    /** Пункт «Вы смотрели»: число аниме, пока нет ответа — «…» */
    const loadSeen = async (d) => {
        const n = ++ask;
        const item = $('[data-dv="watched"]');
        item.hidden = !canSeen();
        if (item.hidden) return;

        item.disabled = true;
        item.querySelector('small').textContent = '…';
        const s = await seenOf(d.tr, d.cur);
        if (n !== ask) return;
        if (!s) {
            item.hidden = true;
            return;
        }
        item.disabled = !s.n;
        item.querySelector('small').textContent = s.n ? `${s.n} ${plural(s.n, ANIME)}` : 'ни одного';
    };

    return {
        get open() { return !menu.hidden; },

        /** Избранное или уведомления изменились, пока меню открыто */
        update() {
            if (!at) return;
            fillFav($('[data-dv="fav"]'), act.fav(at.d.tr), 'Убрать из избранного');
            fillBell(bell, at.d.tr, act);
        },

        /** @param {HTMLElement} row @param {ReturnType<typeof readRow>} d @param {number} x @param {number} y */
        async show(row, d, x, y) {
            close(false);

            const av = d.av.cloneNode(true);
            av.classList.remove('-lg');
            $('.dv-mh .ds-av').replaceWith(av);
            $('.dv-mh b').textContent = d.name;
            $('.dv-mh span').textContent = d.sub;
            menu.setAttribute('aria-label', d.name);

            const pick = $('[data-dv="pick"]');
            pick.disabled = d.cur;
            pick.querySelector('span').textContent = pickText(d);

            fillFav($('[data-dv="fav"]'), act.fav(d.tr), 'Убрать из избранного');
            await fillBell(bell, d.tr, act);

            fillParts(menu, act.parts(d.tr), d.subs);

            const id = act.studio(d.tr);
            const studio = $('[data-dv="studio"]');
            studio.hidden = id == null;
            if (id != null) studio.href = studioUrl(id, d.subs ? d.tr : undefined);

            fillReport($('[data-dv="report"]'));

            at = { row, d };
            loadSeen(d);

            back = row.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement) : row.querySelector('.ds-pick');
            menu.hidden = false;
            place(x, y);
            items()[0]?.focus({ preventScroll: true });

            ctrl = new AbortController();
            const signal = ctrl.signal;
            document.addEventListener('pointerdown', (e) => {
                if (!menu.contains(/** @type {Node} */ (e.target))) close(false);
            }, { capture: true, signal });
            document.addEventListener('scroll', () => close(false), { capture: true, signal });
            window.addEventListener('resize', () => close(false), { signal });
            window.addEventListener('blur', () => close(false), { signal });
            menu.addEventListener('keydown', onKey, { signal });
        },
    };
}

/**
 * @typedef {{ covers: (string | null)[], n: number, set: boolean }} DubParts
 * — озвучка во франшизе: covers — обложки частей, где она есть, n — частей всего, set — выбрана для всех частей
 */

/**
 * @typedef {{ pick: (tr: number) => boolean, plan: (tr?: number) => void, parts: (tr: number) => DubParts | null,
 *  studio: (tr: number) => number | null,
 *  bell: (tr: number) => { on: boolean, busy: boolean, denied: boolean, news: Promise<boolean> }, toggleBell: (tr: number) => void,
 *  fav: (tr: number) => boolean, toggleFav: (tr: number) => void, report: (tr: number) => void,
 *  seen?: (row: HTMLElement, d: ReturnType<typeof readRow>) => void }} DubActions
 * — действия окна «Озвучки»: pick — включить в плеере (false — нельзя), plan — открыть окно франшизы с этой озвучкой, parts — где она есть,
 *  studio — id студии (null — неизвестна или подпись без студии),
 *  bell — уведомления: включены, ждём ответ, запрещены в браузере, будут ли новые серии; toggleBell — переключить,
 *  fav — в избранном ли; toggleFav — добавить или убрать, report — открыть окно «Проблема с озвучкой»,
 *  seen — список «Вы смотрели» (заполняет DubVoice)
 */

/**
 * @param {HTMLElement} list — список озвучек (.ds-main)
 * @param {DubActions} act
 */
export function DubVoice(list, act) {
    const sheet = voiceSheet(act);
    const menu = voiceMenu({ ...act, seen: (row, d) => sheet.show(row, d, 'list') });

    /** @type {{ x: number, y: number, row: HTMLElement, t: number, wait: number } | null} */
    let hold = null;
    let downAt = 0;
    let mute = 0;   // до этого времени click не считается

    const stop = () => {
        if (!hold) return;
        clearTimeout(hold.t);
        clearTimeout(hold.wait);
        hold.row.classList.remove('-hold');
        hold = null;
    };

    // Отпустили раньше или сдвинули палец
    const cancel = () => {
        if (!hold) return;
        stop();
        sheet.unpeek();
    };

    /** @param {HTMLElement} row @param {number} x @param {number} y */
    const open = (row, x, y, d = readRow(row)) => {
        stop();
        if (sheet.open) return;

        if (viewOf() === 'desk') menu.show(row, d, x, y);
        else sheet.show(row, d);
    };

    // Палец: держать HOLD мс на месте. «⋯» открывает и так, её не зажимают
    document.addEventListener('pointerdown', () => {
        cancel();
        mute = 0;
        downAt = 0;
    }, true);
    list.addEventListener('pointerdown', (e) => {
        const row = e.target.closest('.ds-pick')?.closest('.ds-voice');
        if (e.pointerType === 'mouse' || !e.isPrimary || !row) return;

        const { clientX: x, clientY: y } = e;
        downAt = performance.now();
        row.classList.add('-hold');
        /** @type {ReturnType<typeof readRow> | undefined} */
        let d;
        hold = {
            x, y, row,
            wait: setTimeout(() => {
                if (viewOf() === 'desk') return;
                d = readRow(row);
                sheet.peek(d);
            }, WAIT),
            t: setTimeout(() => {
                mute = Infinity;
                navigator.vibrate?.(10);
                open(row, x, y, d);
            }, HOLD),
        };
    });

    // Окно при перетаскивании забирает палец себе, поэтому слушаем документ
    document.addEventListener('pointermove', (e) => {
        if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > SLOP) cancel();
    }, true);
    document.addEventListener('pointercancel', () => {
        cancel();
        if (downAt) mute = 0;
        downAt = 0;
    }, true);
    document.addEventListener('pointerup', () => {
        cancel();
        if (!downAt) return;
        const now = performance.now();
        if (now - downAt > TAP) mute = now + GHOST;
        downAt = 0;
    }, true);

    // Отпустили после открытия или передумали — это не выбор озвучки.
    // Под пальцем уже может быть затемнение листа, поэтому ловим на всём документе
    document.addEventListener('click', (e) => {
        if (performance.now() > mute) return;
        mute = 0;
        e.preventDefault();
        e.stopPropagation();
    }, true);

    // «⋯» у строки: меню — под кнопкой
    list.addEventListener('click', (e) => {
        const more = /** @type {HTMLElement} */ (e.target).closest('[data-ds="more"]');
        if (!more) return;
        const r = more.getBoundingClientRect();
        open(more.closest('.ds-voice'), r.right, r.bottom);
    });

    // Правая кнопка и клавиша меню. Android присылает это же событие на долгое нажатие раньше,
    // чем пройдёт HOLD: пока палец на строке, открывает только таймер
    list.addEventListener('contextmenu', (e) => {
        const row = e.target.closest('.ds-voice');
        if (!row) return;
        e.preventDefault();
        if (downAt) return;

        // С клавиатуры координат нет — меню под строкой
        if (!e.clientX && !e.clientY) {
            const r = row.getBoundingClientRect();
            open(row, r.left + 24, r.bottom);
        } else {
            open(row, e.clientX, e.clientY);
        }
    });

    return {
        /** Открыть лист, на ПК — меню в точке x, y */
        open: (row, x, y) => open(row, x, y),

        /** Избранное или уведомления изменились: обновить открытый лист или меню */
        update() {
            sheet.update();
            menu.update();
        },
    };
}
