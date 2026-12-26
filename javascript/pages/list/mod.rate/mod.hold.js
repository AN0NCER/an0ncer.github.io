// Зажатие карточки аниме. На ПК — правая кнопка и клавиша меню.

const HOLD = 600;   // мс до открытия; анимация карточки (.-hold) рассчитана на то же время
const WAIT = 120;   // мс до начала анимации: обычное нажатие не мигает
const TAP = 250;    // мс: отпустили позже — передумали, это не нажатие
const GHOST = 400;  // мс: click после отпускания приходит с задержкой
const SLOP = 8;     // px: палец ушёл дальше — это прокрутка

/**
 * @param {string} cards селектор карточек
 * @param {{ peek: (card: HTMLElement, ms: number) => void, unpeek: () => void, open: (card: HTMLElement) => void }} act
 *  peek — карточку держат, до открытия осталось ms; unpeek — передумали
 */
export function InitHold(cards, act) {
    /** @type {{ x: number, y: number, card: HTMLElement, wait: number, t: number } | null} */
    let hold = null;
    let downAt = 0;
    let mute = 0;   // до этого времени click не считается

    const stop = () => {
        if (!hold) return;
        clearTimeout(hold.wait);
        clearTimeout(hold.t);
        hold.card.classList.remove('-hold');
        hold = null;
    };

    // Отпустили раньше или сдвинули палец
    const cancel = () => {
        if (!hold) return;
        stop();
        act.unpeek();
    };

    document.addEventListener('pointerdown', () => {
        cancel();
        mute = 0;
        downAt = 0;
    }, true);

    document.addEventListener('pointerdown', (e) => {
        const card = e.target.closest(cards);
        if (e.pointerType === 'mouse' || !e.isPrimary || !card) return;

        downAt = performance.now();
        card.classList.add('-hold');
        hold = {
            x: e.clientX, y: e.clientY, card,
            wait: setTimeout(() => act.peek(card, HOLD - WAIT), WAIT),
            t: setTimeout(() => {
                mute = Infinity;
                navigator.vibrate?.(10);
                stop();
                act.open(card);
            }, HOLD)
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

    // Отпустили после открытия или передумали — страницу аниме не открываем.
    // Под пальцем уже может быть затемнение окна, поэтому ловим на всём документе
    document.addEventListener('click', (e) => {
        if (performance.now() > mute) return;
        mute = 0;
        e.preventDefault();
        e.stopPropagation();
    }, true);

    // Android присылает это же событие на долгое нажатие раньше, чем пройдёт HOLD:
    // пока палец на карточке, открывает только таймер
    document.addEventListener('contextmenu', (e) => {
        const card = e.target.closest(cards);
        if (!card) return;
        e.preventDefault();
        if (!downAt) act.open(card);
    });
}
