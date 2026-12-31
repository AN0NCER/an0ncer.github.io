/**
 * Перестановка строк списка за ручку: строки могут быть разной высоты, у края список листается сам.
 */

/** У края списка он листается сам: сколько px от края и за кадр */
const EDGE = 56;
const SPEED = 9;

/**
 * Взяли строку. Пока держат, у списка класс `-moving`, у строки `-held`
 * @param {PointerEvent} e - нажатие на ручку
 * @param {HTMLElement} node - строка, прямой потомок списка
 * @param {{ list: HTMLElement, body: HTMLElement, root: HTMLElement, done: (from: number, to: number) => void }} options -
 *   body: что прокручивается, root: окно на весь экран; done вызывается всегда, не переставили — номера равны
 * @returns {boolean} взяли
 */
export function dragRow(e, node, { list, body, root, done }) {
    if (e.button > 0 || !e.isPrimary) return false;

    const rows = [...list.children];
    const from = rows.indexOf(node);
    const handle = /** @type {HTMLElement} */ (e.currentTarget);
    const startY = e.clientY - node.getBoundingClientRect().top;

    const origin = list.getBoundingClientRect().top;
    const places = rows.map((x) => {
        const { top, height } = x.getBoundingClientRect();
        return { top: top - origin, height };
    });
    const { top: home, height } = places[from];
    const last = places.at(-1);
    const lowest = last.top + last.height - height;
    // Соседи сдвигаются на место строки вместе с промежутком
    const step = height + (rows.length > 1 ? places[1].top - places[0].top - places[0].height : 0);

    let y = e.clientY;
    let to = from;
    let frame = 0;

    const shift = () => {
        const top = Math.max(0, Math.min(lowest, y - startY - list.getBoundingClientRect().top));
        node.style.transform = `translateY(${top - home}px)`;

        to = from;
        rows.forEach((x, i) => {
            if (x === node) return;

            const middle = places[i].top + places[i].height / 2;
            const by = i > from && top + height > middle ? -1 : i < from && top < middle ? 1 : 0;

            to -= by;
            x.style.transform = by ? `translateY(${by * step}px)` : '';
        });
    };

    const tick = () => {
        const { top, bottom: end } = body.getBoundingClientRect();
        // Нерастянутое окно продолжается за нижним краем экрана
        const bottom = Math.min(end, root.getBoundingClientRect().bottom);
        const by = y < top + EDGE ? -SPEED : y > bottom - EDGE ? SPEED : 0;

        if (by) { body.scrollTop += by; shift(); }
        frame = requestAnimationFrame(tick);
    };

    const onMove = (x) => { y = x.clientY; shift(); };

    const stop = (keep) => {
        cancelAnimationFrame(frame);
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', drop);
        handle.removeEventListener('pointercancel', lose);
        list.classList.remove('-moving');
        node.classList.remove('-held');
        for (const x of rows) x.style.transform = '';

        done(from, keep ? to : from);
    };
    const drop = () => stop(true);
    const lose = () => stop(false);

    handle.setPointerCapture(e.pointerId);
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', drop);
    handle.addEventListener('pointercancel', lose);

    list.classList.add('-moving');
    node.classList.add('-held');
    shift();
    frame = requestAnimationFrame(tick);
    return true;
}
