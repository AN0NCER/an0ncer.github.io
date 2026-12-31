import { el } from "../modules/mod.dom.js";
import { ZOOM_MAX, fitView, moveView, tidyView, zoomView } from "../modules/mod.view.js";
import { iconButton, paintRange } from "./look.parts.js";

/**
 * Картинку двигают пальцем или мышью, приближают двумя пальцами, колесом, ползунком или кнопками «−» и «+».
 */

const STEP = .05;
const ARROWS = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };

/** Во сколько раз приближает одно нажатие */
const PRESS = 1.2;

/**
 * @param {{ label: string, onChange: (view: import('../modules/mod.view.js').TView) => void }} options - onChange — не чаще раза за кадр
 */
export function pictureStage({ label, onChange }) {
    const stage = el('div', { className: 'lk-stage', tabIndex: 0 });
    const range = el('input', { type: 'range', min: 1, max: ZOOM_MAX, step: .01 });
    const less = iconButton('minus', 'Отдалить', () => zoomTo(view.zoom / PRESS));
    const more = iconButton('plus', 'Приблизить', () => zoomTo(view.zoom * PRESS));
    const zoom = el('div', { className: 'lk-zoom' }, less, range, more);

    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', `${label}. Двигайте картинку пальцем, мышью или стрелками`);
    range.setAttribute('aria-label', 'Приближение');
    // Касания здесь двигают картинку, а не окно
    stage.dataset.tsNodrag = '';
    range.dataset.tsNodrag = '';

    let view = { x: .5, y: .5, zoom: 1 };
    let aspect = 0;
    let queued = 0;
    /** Что закрывает картинка @type {HTMLElement} */
    let frame = stage;
    let paint = () => {};

    const size = () => { const { width, height } = frame.getBoundingClientRect(); return [width, height]; };

    const draw = () => {
        if (!aspect || !frame.clientWidth) return;
        paint(view, aspect);

        range.value = view.zoom;
        paintRange(range);
        less.disabled = view.zoom <= 1;
        more.disabled = view.zoom >= ZOOM_MAX;
    };

    new ResizeObserver(draw).observe(stage);

    const change = (next) => {
        view = next;
        draw();
        queued ||= requestAnimationFrame(() => { queued = 0; onChange(tidyView(view)); });
    };

    const zoomTo = (next) => { if (aspect) change(zoomView(view, aspect, ...size(), next)); };

    /* ---------- пальцы и мышь ---------- */

    const fingers = new Map();
    let start = null;

    /** Середина между пальцами и расстояние между ними */
    const grip = () => {
        const [a, b = a] = [...fingers.values()];
        const box = frame.getBoundingClientRect();
        return { x: (a.x + b.x) / 2 - box.left, y: (a.y + b.y) / 2 - box.top, far: Math.hypot(a.x - b.x, a.y - b.y) };
    };

    /** Палец добавился или убрался — отсчёт заново, картинка не прыгает */
    const restart = () => { start = fingers.size > 0 ? { ...grip(), view } : null; };

    stage.addEventListener('pointerdown', (e) => {
        if (!aspect || e.button > 0 || fingers.size === 2) return;

        stage.setPointerCapture(e.pointerId);
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        stage.classList.add('-held');
        restart();
    });

    stage.addEventListener('pointermove', (e) => {
        if (!fingers.has(e.pointerId)) return;
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        const [w, h] = size();
        const now = grip();
        const next = start.far > 0 ? zoomView(start.view, aspect, w, h, start.view.zoom * now.far / start.far, start.x, start.y) : start.view;
        const at = fitView(next, aspect, w, h);
        change(moveView(next, aspect, w, h, at.x + now.x - start.x, at.y + now.y - start.y));
    });

    const release = (e) => {
        if (!fingers.delete(e.pointerId)) return;
        stage.classList.toggle('-held', fingers.size > 0);
        restart();
    };

    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);

    stage.addEventListener('wheel', (e) => {
        if (!aspect) return;
        e.preventDefault();

        const box = frame.getBoundingClientRect();
        change(zoomView(view, aspect, ...size(), view.zoom * Math.exp(-e.deltaY / 500), e.clientX - box.left, e.clientY - box.top));
    }, { passive: false });

    stage.addEventListener('keydown', (e) => {
        const step = ARROWS[e.key];
        if (!step || !aspect) return;

        e.preventDefault();
        change(tidyView({ ...view, x: view.x + step[0], y: view.y + step[1] }));
    });

    range.addEventListener('input', () => zoomTo(Number(range.value)));

    return {
        stage, zoom,

        /**
         * @param {{ frame: HTMLElement, paint: (view: any, aspect: number) => void }} target - paint ставит картинку в frame
         * @param {number} ratio - ширина картинки к высоте, 0: картинки нет
         * @param {import('../modules/mod.view.js').TView} next
         */
        show(target, ratio, next) {
            ({ frame, paint } = target);
            aspect = ratio;

            // Свои же изменения возвращаются сюда округлёнными
            if (!start && !queued) view = next;
            draw();
        }
    };
}
