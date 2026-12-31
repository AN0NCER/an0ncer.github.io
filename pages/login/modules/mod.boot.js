/**
 * Загрузка страницы входа, один раз за сессию. Решает, показывать ли её, скрипт в <head> (класс -boot),
 * вступление рисует CSS. Дальше: ready() — страница готова, нажатие — открыть сразу.
 * @param {HTMLElement} page
 * @param {import('./mod.scene.js').Scene} scene
 * @param {() => void} onopen
 */
export function createBoot(page, scene, onopen) {
    const root = document.documentElement;
    if (!root.classList.contains('-boot')) return { ready() { } };

    const $ = (selector) => page.querySelector(selector);
    const el = $('.boot');
    let loaded = false, shown = false, skip = false, leaving = false, done = false, anims = [];

    scene.enter = -1;

    Promise.allSettled(el.getAnimations({ subtree: true }).map((x) => x.finished)).then(() => { shown = true; next(); });
    el.addEventListener('pointerdown', () => { skip = true; next(); });

    function next() {
        if (done) return;
        if (loaded && skip) finish(2);
        else if (leaving) return;
        else if (loaded && shown) open();
        else if (shown) el.classList.add('-wait');
    }

    /** Убрать загрузку: страница на месте. enter — сколько секунд уже влетают кадры */
    function finish(enter) {
        done = true;
        anims.forEach((x) => x.cancel());
        root.classList.remove('-boot');
        el.remove();
        scene.enter = enter;
        onopen();
    }

    /** Кадры влетают, плашка поднимается, название летит на своё место в ней */
    function open() {
        leaving = true;
        scene.enter = 0;

        const go = (node, frames, options) => {
            const x = node.animate(frames, { fill: 'both', ...options });
            anims.push(x);
        };

        const word = $('.word'), logo = $('.logo'), arm = $('.board-arm');
        const a = word.getBoundingClientRect(), b = logo.getBoundingClientRect();
        const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
        const size = (node) => parseFloat(getComputedStyle(node).fontSize);

        go(arm, { transform: [getComputedStyle(arm).transform, 'rotate(-40deg)'] }, { duration: 200, easing: 'ease-out' });
        go($('.board'), { opacity: [1, 0], transform: ['none', 'scale(1.25)'] }, { duration: 200, easing: 'ease-in' });
        go($('.close'), { opacity: [0, 1] }, { duration: 300, delay: 350 });
        go($('.panel'), { opacity: [0, 1, 1], transform: ['translateY(70px)', 'translateY(20px)', 'none'], offset: [0, .4, 1] }, { duration: 460, delay: 200, easing: 'cubic-bezier(.2, .8, .3, 1)' });

        // Текст плашки — когда название уже почти на месте: оно не летит поверх букв
        ['.msg', '.acts', '.foot'].forEach((q, i) => go($(q), { opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, { duration: 260, delay: 430 + i * 45, easing: 'ease-out' }));

        go(word, { transform: ['none', `translate(${x}px, ${y}px) scale(${size(logo) / size(word)})`] }, { duration: 540, delay: 120, easing: 'cubic-bezier(.6, 0, .2, 1)' });

        Promise.all(anims.map((x) => x.finished)).then(() => finish(scene.enter), () => { });
    }

    return { ready() { loaded = true; next(); } };
}
