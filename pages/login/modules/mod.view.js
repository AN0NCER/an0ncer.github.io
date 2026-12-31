/**
 * Состояния страницы входа. pri — кнопка «Войти через Shikimori»: 'open' — можно нажать,
 * 'wait' — колёсико вместо значка; вид у неё всегда один и тот же.
 */

const HOME = ['Смотреть без входа', '/index.html'];
const HELLO = { head: 'Войди в аккаунт', text: 'Список, оценки и коллекции будут с тобой на любом устройстве.' };

const STATES = {
    // Страница ещё подключается
    prep: { ...HELLO, pri: 'wait' },
    idle: { ...HELLO, pri: 'open' },
    // Нажали «Войти», открывается Shikimori
    open: { ...HELLO, pri: 'wait' },
    // Вернулись с Shikimori
    enter: { head: 'Входим в аккаунт', text: 'Это займёт пару секунд.', speed: 2.5 },
    done: { head: 'Привет!', text: 'Открываем твой профиль.' },

    deny: { err: true, head: 'Вход не завершён', text: 'Shikimori не подтвердил вход. Попробуй ещё раз.', pri: 'open' },
    block: { err: true, head: 'Устройство заблокировано', text: 'Войти с него в этот аккаунт нельзя. Можно войти в другой.', pri: 'open' },
    fail: { err: true, head: 'Shikimori не отвечает', text: 'Попробуй через минуту или смотри без входа.', pri: 'open' },
    down: { err: true, head: 'Нет связи с Tunime', text: 'Попробуй через минуту или смотри без входа.', pri: 'open' },
    offline: { err: true, head: 'Нет интернета', text: 'Скачанные серии можно смотреть и сейчас.', pri: 'open', sec: ['Открыть загрузки', '/downloads.html'] },
};

/**
 * @param {HTMLElement} page
 * @param {import('./mod.scene.js').Scene} scene
 */
export function createView(page, scene) {
    const $ = (selector) => page.querySelector(selector);
    const head = $('.msg h1'), text = $('.msg p'), main = $('.button.-main'), other = $('.button.-plain'), ava = $('.ava image');

    return {
        state: null,

        /** @param {keyof typeof STATES} key  @param {any} [user] кто вошёл, для 'done' */
        show(key, user) {
            const state = STATES[key];

            this.state = page.dataset.state = key;
            page.classList.toggle('-err', !!state.err);

            head.textContent = user?.nickname ? `Привет, ${user.nickname}` : state.head;
            text.textContent = state.text;
            if (user) ava.setAttribute('href', user.image?.x160 ?? user.avatar ?? '/images/icon-web.png');

            if (state.pri) {
                const [label, href] = state.sec ?? HOME;
                main.disabled = state.pri === 'wait';
                other.textContent = label;
                other.href = href;
            }

            scene.mood({ color: key === 'done', dark: !!state.err, speed: state.speed });
        }
    };
}
