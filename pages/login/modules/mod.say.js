/** Слоганы: их говорит героиня в облачке. Короткие слова и тире не отрываются от соседних */
export const SLOGANS = [
    "Открой для себя новые миры с Tunime — лучшим сайтом для просмотра аниме!",
    "Tunime — твой путеводитель в мир аниме!",
    "Погрузись в увлекательный мир аниме вместе с Tunime!",
    "Tunime — здесь твои любимые аниме всегда под рукой!",
    "Оставь реальность позади и окунись в мир Tunime!",
    "Смотри аниме легко и удобно с Tunime — твоим надежным партнером в аниме-мире!",
    "Tunime — твоя входная дверь в аниме-мир!",
    "С Tunime ты всегда на шаг впереди в мире аниме!",
    "В Tunime ты найдешь аниме для любого настроения и вкуса!",
    "Наслаждайся аниме без ограничений с Tunime!",
    "Tunime ведёт вперёд — где фантазия живёт и ждёт."
].map((text) => text.replaceAll(' —', '\u00a0—').replace(/(^|\s)([А-Яа-яё]{1,2}) /g, '$1$2\u00a0'));

/**
 * Облачко со слоганом: случайный при открытии, по нажатию — следующий
 * @param {HTMLButtonElement} bubble
 */
export function createSay(bubble, { calm }) {
    const label = bubble.querySelector('span'), shape = bubble.querySelector('path');
    let slogan = Math.floor(Math.random() * SLOGANS.length), last = null, drawn = '';

    /** Поставить облачко в правый верхний угол кадра; хвостик смотрит на рот */
    function place(at) {
        const { say: [right, width], mouth } = last = at;
        const key = [slogan, right, width, ...mouth].map(Math.round).join() + document.fonts.status;
        if (key === drawn) return;
        drawn = key;

        bubble.hidden = false;
        label.textContent = SLOGANS[slogan];
        Object.assign(bubble.style, { width: `${width}px`, left: `${right - width}px` });

        const w = bubble.offsetWidth, h = bubble.offsetHeight, a = w / 2, b = h / 2;
        const tx = mouth[0] - bubble.offsetLeft - a, ty = mouth[1] - bubble.offsetTop - b;

        // Точка на краю: между овалом и прямоугольником, чтобы текст не выходил за линию
        const edge = (angle) => {
            const c = Math.cos(angle), s = Math.sin(angle), r = (Math.abs(c / a) ** 3 + Math.abs(s / b) ** 3) ** (-1 / 3);
            return [c * r, s * r];
        };

        const angle = Math.atan2(ty, tx), [ex, ey] = edge(angle), reach = Math.hypot(ex, ey);
        const open = (9 + h * .03) / reach, far = Math.hypot(tx, ty) || 1;
        const tail = Math.min(26 + h * .08, Math.max(8, (far - reach) * .5)), points = [];

        for (let i = 0; i <= 72; i++) points.push(edge(angle + open + (Math.PI * 2 - open * 2) * i / 72));
        points.push([ex + tx / far * tail, ey + ty / far * tail]);

        shape.setAttribute('d', `M${points.map(([x, y]) => `${(x + a).toFixed(1)} ${(y + b).toFixed(1)}`).join('L')}Z`);
    }

    function pop() {
        if (calm) return;
        bubble.classList.remove('-pop');
        void bubble.offsetWidth;
        bubble.classList.add('-pop');
    }

    bubble.addEventListener('click', () => {
        slogan = (slogan + 1) % SLOGANS.length;
        place(last);
        pop();
    });

    return { place, pop };
}
