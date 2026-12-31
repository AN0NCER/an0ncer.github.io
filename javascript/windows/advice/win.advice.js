import { OAuth } from "/javascript/core/main.core.js";
import { TSheet } from "/javascript/core/sheet/sheet.js";
import { ADVICE_MAX, WORDS_MAX, advicesOf, dropAdvice, saveAdvice } from "/javascript/modules/tun.advice.js";
import { swapCapsule } from "/javascript/modules/tun.capsule.js";
import { el } from "/javascript/modules/tun.dom.js";
import { framesOf, pickShot } from "/javascript/modules/tun.frames.js";
import { Island } from "/javascript/modules/tun.island.js";
import { createGlide } from "/javascript/pages/watch/utils/util.glide.js";

/**
 * Окно «Порекомендовать аниме»: карточка такая же, как в профиле, под ней слова и кадр.
 * Слова и кадр есть только у последнего совета; прежний можно посоветовать снова или удалить.
 */

const CSS = '/style/win/css/win.advice.css';

const PATHS = {
    close: 'M6.4 4.3 12 9.9l5.6-5.6 2.1 2.1-5.6 5.6 5.6 5.6-2.1 2.1-5.6-5.6-5.6 5.6-2.1-2.1L9.9 12 4.3 6.4z',
    prev: 'M15.700 4.300 8 12l7.700 7.700 2.100-2.100L12.200 12l5.600-5.600z',
    next: 'M8.300 4.300 16 12l-7.700 7.700-2.100-2.100 5.600-5.600-5.600-5.600z',
    star: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z',
    trash: 'M9.500 3h5l1 2H20v2.500H4V5h4.500zM5.500 9h13l-.8 10.200a2 2 0 0 1-2 1.800H8.300a2 2 0 0 1-2-1.800z'
};

function icon(name) {
    const holder = document.createElement('template');
    holder.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
    return holder.content.firstChild;
}

let opened = null;
let styles = null;

/** Стили приходят вместе с окном */
const loadStyles = () => styles ??= new Promise((resolve) => {
    const link = el('link', { rel: 'stylesheet', href: CSS });
    link.addEventListener('load', resolve);
    link.addEventListener('error', resolve);
    document.head.append(link);
});

/**
 * @typedef {Object} TKnown
 * @property {number} id
 * @property {string} title
 * @property {string | null} [poster] - показать, если кадры не загрузятся
 * @property {number | null} [score] - своя оценка
 */

/** @param {TKnown} anime */
export async function openAdvice(anime) {
    if (!OAuth.auth || !OAuth.user?.id) return;

    await loadStyles();
    opened ??= createAdvice();
    return opened.open(anime);
}

/** Мышь сдвинулась дальше — ряд тянут, а не нажимают на кадр, px */
const SLOP = 6;

function createAdvice() {
    /** @type {TKnown} */
    let anime = null;
    let viewer = null;
    let busy = false;
    let offs = [];
    /** Выбранный здесь кадр: id, 0 — обложка; undefined — не выбирали */
    let picked;
    /** Чей ряд кадров нарисован */
    let drawn = null;
    /** Ряд ещё не прокручен к выбранному */
    let reach = true;

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));

    const picture = el('div', { className: 'tip-frame' });
    const score = el('span', { className: 'tip-score' });
    const name = el('b');
    const words = el('p');
    const card = el('div', { className: 'tip-card' }, picture, score, name, words);

    const count = el('span');
    const field = el('textarea', { rows: 1, enterKeyHint: 'done', autocomplete: 'off', placeholder: 'Например: смешно и очень уютно' });
    const strip = el('div', { className: 'tip-strip' });
    const [prev, next] = [['prev', -1], ['next', 1]].map(([side, by]) => {
        const button = el('button', { type: 'button', className: `tip-step -${side}`, tabIndex: -1, hidden: true }, icon(side));
        button.setAttribute('aria-hidden', 'true');
        button.addEventListener('click', () => glide.to(strip.scrollLeft + by * strip.clientWidth * .8));
        return button;
    });
    const row = el('div', { className: 'tip-row' }, strip, prev, next);
    const choice = el('div', {}, el('div', { className: 'tip-label' }, el('b', { textContent: 'Кадр' })), row);
    const note = el('p', { className: 'tip-note' });

    const drop = el('button', { type: 'button', className: 'tip-drop' }, icon('trash'));
    const go = el('button', { type: 'button', className: 'tip-go' });
    const main = el('div', { className: 'ts-cap' }, drop, go);
    const no = el('button', { type: 'button', className: '-on', textContent: 'Отмена' });
    const yes = el('button', { type: 'button', className: '-red', textContent: 'Удалить' });
    const ask = el('div', { className: 'ts-cap', hidden: true }, el('span', { textContent: 'Удалить?' }), no, yes);

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'tip-title', textContent: 'Порекомендовать аниме' })), close),
        el('div', { className: 'ts-body' },
            card,
            el('label', {}, el('span', { className: 'tip-label' }, el('b', { textContent: 'Почему рекомендуешь' }), count), field),
            choice,
            note),
        el('div', { className: 'ts-dock -capsule' }, main, ask));
    const root = el('div', { className: 'tsheet tip-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    drop.setAttribute('aria-label', 'Удалить рекомендацию');
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'Кадр');
    row.dataset.tsNodrag = 'x';
    note.setAttribute('role', 'alert');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'tip-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });
    // Колесо мыши листает ряд, у края — окно
    const glide = createGlide(strip);

    const advices = () => advicesOf(viewer).data ?? [];
    const saved = () => advices().find((x) => x.id === anime.id);
    /** Последний совет: его слова и кадр можно менять */
    const last = () => advices()[0]?.id === anime.id ? advices()[0] : null;

    const frames = () => framesOf(anime.id);
    const poster = () => frames().data?.poster ?? anime.poster ?? null;

    /** Номер показанного кадра, 0 — обложка */
    const shown = (shot) => pickShot(frames().data, shot)?.id ?? 0;
    const current = () => picked ?? last()?.shot;

    // Как на сервере: эмодзи — один знак
    const typed = () => field.value.trim();
    const size = () => [...typed()].length;

    const changed = () => {
        const old = last();
        return !old || typed() !== (old.comment ?? '') || !!frames().data && shown(current()) !== shown(old.shot);
    };

    /* ---------- показать ---------- */

    function drawFrame() {
        const { data, error } = frames();
        const shot = data ? pickShot(data, current()) : null;
        const waiting = !data && !error;
        const src = shot?.src ?? (waiting ? null : poster());

        card.classList.toggle('-row', !shot && !waiting);
        if (picture.dataset.src === String(src)) return;

        picture.dataset.src = String(src);
        // Пока большой кадр загружается, виден маленький
        picture.style.backgroundImage = shot ? `url(${JSON.stringify(shot.thumb)})` : '';
        picture.replaceChildren(...src ? [el('img', { src, alt: '', decoding: 'async' })] : []);
    }

    function drawStrip() {
        const { data, error } = frames();
        const key = data ? `${anime.id}:${data.shots.length}` : `${anime.id}:${error ? 'none' : 'wait'}`;

        // Выбирать не из чего — раздела нет
        choice.hidden = data ? data.shots.length === 0 : !!error;

        if (drawn !== key) {
            drawn = key;
            strip.replaceChildren(...data
                ? [...data.shots.map((x, i) => frameButton(x.id, x.thumb, `Кадр ${i + 1}`)), ...poster() ? [frameButton(0, poster(), 'Обложка')] : []]
                : Array.from({ length: 5 }, () => el('span')));
            reach = true;
            drawSteps();
        }

        if (data) for (const x of strip.children) x.setAttribute('aria-pressed', String(Number(x.dataset.id) === shown(current())));
        reachFrame();
    }

    /** Открыли — ряд прокручен к выбранному кадру */
    function reachFrame() {
        const node = strip.querySelector('[aria-pressed="true"]');
        if (!reach || !node?.offsetWidth) return;

        reach = false;
        glide.center(node, { animated: false });
    }

    /** Стрелки мыши: видны, пока в их сторону есть что листать */
    function drawSteps() {
        prev.hidden = strip.scrollLeft < 2;
        next.hidden = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 2;
    }

    /** Ряд тянут мышью: пальцем его прокручивает браузер */
    function pull(e) {
        if (e.pointerType !== 'mouse' || e.button > 0) return;

        const from = strip.scrollLeft;
        let moved = false;

        const move = (x) => {
            const by = x.clientX - e.clientX;
            if (!moved && Math.abs(by) < SLOP) return;

            moved = true;
            strip.classList.add('-pull');
            strip.scrollLeft = from - by;
        };
        const stop = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', stop);
            window.removeEventListener('pointercancel', stop);
            strip.classList.remove('-pull');
            if (!moved) return;

            // Отпустили над кадром — он не выбирается
            const skip = (x) => { x.stopPropagation(); x.preventDefault(); };
            window.addEventListener('click', skip, { capture: true, once: true });
            setTimeout(() => window.removeEventListener('click', skip, true));
        };

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', stop);
        window.addEventListener('pointercancel', stop);
    }

    function frameButton(id, src, label) {
        const node = el('button', { type: 'button', className: id ? '' : '-poster' }, el('img', { src, alt: '', loading: 'lazy', decoding: 'async' }));

        node.dataset.id = id;
        node.setAttribute('aria-label', label);
        node.addEventListener('click', () => {
            if (busy) return;
            picked = id;
            draw();
            glide.reveal(node);
        });
        return node;
    }

    /** Поле высотой с текст */
    function grow() {
        field.style.height = 'auto';
        if (field.scrollHeight) field.style.height = `${field.scrollHeight + 2}px`;
    }

    function draw() {
        drawFrame();
        drawStrip();

        words.textContent = typed();
        count.textContent = `${size()} / ${WORDS_MAX}`;
        count.classList.toggle('-over', size() > WORDS_MAX);

        // Пока ждём ответа, список уже новый: кнопки не должны меняться раньше времени
        if (busy) return;

        const full = !saved() && advices().length >= ADVICE_MAX;

        if (full) note.textContent = `Рекомендаций уже ${ADVICE_MAX}. Удали лишнюю в своём профиле.`;
        drop.hidden = !saved();
        go.textContent = last() ? 'Сохранить' : saved() ? 'Порекомендовать снова' : 'Порекомендовать';
        go.disabled = full || size() > WORDS_MAX || !changed();
    }

    /** Кнопки сменяются вопросом и обратно */
    function askDrop(on) {
        const [from, to] = on ? [main, ask] : [ask, main];
        if (!to.hidden) return;

        const width = from.offsetWidth;

        main.hidden = on;
        ask.hidden = !on;
        swapCapsule(from, to, width);
    }

    /* ---------- действия ---------- */

    async function run(button, wait, task) {
        if (busy) return;

        const { title } = anime;

        busy = true;
        note.textContent = '';
        button.textContent = wait;
        field.readOnly = true;
        for (const x of [drop, go, no, yes]) x.disabled = true;

        try {
            await task();
            if (win.showed) await win.hide();
        } catch (err) {
            console.error('[advice]', err);
            note.textContent = err?.errors?.length ? err.errors.map((x) => x.msg).join(' ') : 'Не получилось. Проверь связь и попробуй ещё раз.';
            if (win.showed) note.scrollIntoView({ block: 'nearest' });
            else Island.show({ tone: 'warn', icon: 'alert', title: 'Не сохранилось', info: title.slice(0, 24), timeout: 5000 });
        } finally {
            busy = false;
            field.readOnly = false;
            yes.textContent = 'Удалить';
            for (const x of [drop, no, yes]) x.disabled = false;
            askDrop(false);
            draw();
        }
    }

    go.addEventListener('click', () => run(go, 'Сохраняем…', () => saveAdvice(viewer, {
        id: anime.id,
        comment: typed(),
        // Кадров нет или не загрузились — выбирать было не из чего
        shot: frames().data?.shots.length ? shown(current()) : undefined
    })));

    drop.addEventListener('click', () => { askDrop(true); no.focus({ preventScroll: true }); });
    no.addEventListener('click', () => { askDrop(false); drop.focus({ preventScroll: true }); });
    yes.addEventListener('click', () => run(yes, 'Удаляем…', () => dropAdvice(viewer, anime.id)));

    strip.addEventListener('scroll', drawSteps, { passive: true });
    strip.addEventListener('pointerdown', pull);
    strip.addEventListener('dragstart', (e) => e.preventDefault());
    new ResizeObserver(drawSteps).observe(strip);

    field.addEventListener('input', () => {
        if (field.value.includes('\n')) field.value = field.value.replace(/\n/g, ' ');
        note.textContent = '';
        grow();
        draw();
    });
    field.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        field.blur();
    });

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        for (const off of offs) off();
        offs = [];
    });

    return {
        /** @param {TKnown} next */
        async open(next) {
            if (win.showed || busy) return;

            anime = next;
            viewer = String(OAuth.user.id);
            picked = undefined;
            note.textContent = '';
            name.textContent = anime.title;
            score.replaceChildren(el('i', {}, icon('star'), String(anime.score)), el('span', { textContent: 'моя оценка' }));
            score.hidden = !anime.score;
            field.value = last()?.comment ?? '';
            askDrop(false);

            offs = [framesOf(anime.id).watch(draw), advicesOf(viewer).watch(draw)];
            draw();

            const showing = win.show();
            grow();
            reach = true;
            reachFrame();
            await showing;
        }
    };
}
