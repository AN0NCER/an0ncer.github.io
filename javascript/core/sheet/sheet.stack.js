// Стопка открытых окон: порядок, слой, запрет прокрутки страницы, Esc.

/** @type {import('./sheet.core.js').TSheet[]} */
const stack = [];
const BASE_Z = 300;

/** Открытые окна TWindow */
const others = () => [...document.querySelectorAll('.windowed:not(.hide), .windowed-right:not(.hide)')];

function onKey(e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const win = top();
    if (!win) return;
    // Поверх открыто окно TWindow
    const z = Number(win.root.style.zIndex);
    if (others().some((el) => Number(getComputedStyle(el).zIndex) >= z)) return;
    e.preventDefault();
    win.dismiss();
}

/**
 * iOS прокручивает страницу под окном, даже если у html и body overflow: hidden.
 * Касание вне прокручиваемого содержимого верхнего окна страницу не двигает;
 * внутри содержимого решает модуль жестов.
 * @param {TouchEvent} e
 */
function onTouchMove(e) {
    const win = top();
    if (!win || !e.cancelable) return;

    const t = /** @type {Element} */ (e.target);
    // Страница сдвинута под панель и остаётся доступной
    if (win.root.classList.contains('-ts-shift') && !win.panel.contains(t)) return;
    // Окно TWindow поверх окна прокручивает себя само
    if (!win.root.contains(t) && t.closest?.('.windowed, .windowed-right')) return;
    if (win.body?.contains(t)) return;
    // Элемент окна с data-ts-nodrag сам обрабатывает касания (свои списки, шкалы)
    if (win.panel.contains(t) && (t.closest?.('[data-ts-nodrag]') || scrollsX(t, win.panel))) return;

    e.preventDefault();
}

/** Элемент или его предок до stop прокручивается по горизонтали */
export function scrollsX(el, stop) {
    for (let n = el; n && n !== stop; n = n.parentElement) {
        if (n.scrollWidth > n.clientWidth + 1) {
            const o = getComputedStyle(n).overflowX;
            if (o === 'auto' || o === 'scroll') return true;
        }
    }
    return false;
}

function lock(on) {
    document.documentElement.classList.toggle('-ts-lock', on);
    // Окно TWindow под последним закрытым ещё открыто — страница остаётся неподвижной
    document.body.classList.toggle('-noscrol', on || others().length > 0);

    if (on) {
        document.addEventListener('keydown', onKey);
        document.addEventListener('touchmove', onTouchMove, { passive: false });
    } else {
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('touchmove', onTouchMove);
    }
}

function update() {
    stack.forEach((win, i) => {
        win.root.style.zIndex = String(BASE_Z + i * 2);
        win.root.classList.toggle('-ts-under', i < stack.length - 1);
    });
}

/** Окно сверху стопки */
export function top() {
    return stack[stack.length - 1] || null;
}

/** Поставить поверх открытых окон, не добавляя в стопку @param {import('./sheet.core.js').TSheet} win */
export function lift(win) {
    win.root.style.zIndex = String(BASE_Z + stack.length * 2);
}

/** @param {import('./sheet.core.js').TSheet} win */
export function push(win) {
    remove(win, false);
    stack.push(win);
    if (stack.length === 1) lock(true);
    update();
}

/** @param {import('./sheet.core.js').TSheet} win */
export function remove(win, refresh = true) {
    const i = stack.indexOf(win);
    if (i === -1) return;

    stack.splice(i, 1);
    win.root.classList.remove('-ts-under');
    if (stack.length === 0) lock(false);
    if (refresh) update();
}

/** @param {import('./sheet.core.js').TSheet} win */
export function isTop(win) {
    return top() === win;
}

export function size() {
    return stack.length;
}
