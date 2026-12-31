import { swapCapsule } from "/javascript/modules/tun.capsule.js";
import { icon } from "../header/header.icons.js";
import { el } from "./mod.dom.js";

/**
 * Нижняя панель окон друзей: капсула и круглая кнопка. Капсула меняет ширину и содержимое:
 * кнопка окна, поиск или вопрос «Убрать?».
 */

/**
 * @param {Object} options
 * @param {HTMLElement} [options.main] - кнопка окна; без неё поиск открыт всегда
 * @param {boolean} [options.round] - поиск открывает круглая кнопка; иначе — сама main
 * @param {string} options.hint - подсказка в поле
 * @param {() => void} options.onInput
 * @param {() => void} [options.onEnter]
 */
export function createDock({ main = null, round = false, hint, onInput, onEnter }) {
    const base = main ? 'main' : 'find';
    let mode = base;
    /** Куда вернуться после вопроса */
    let back = base;
    let answer = null;

    const field = el('input', { type: 'text', placeholder: hint, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'search' });
    const clear = main ? null : el('button', { type: 'button', className: 'fr-clear', hidden: true }, icon('close'));
    const nick = el('b');
    const no = el('button', { type: 'button', className: '-on', textContent: 'Отмена' });
    const yes = el('button', { type: 'button', className: '-red', textContent: 'Убрать' });

    const caps = {
        main: main && el('div', { className: 'ts-cap fr-cap' }, main),
        find: el('div', { className: 'ts-cap fr-cap -find' }, icon('search'), field, clear),
        ask: el('div', { className: 'ts-cap fr-cap -ask' },
            el('span', { className: 'fr-ask' }, el('i', { textContent: 'Убрать' }), nick, el('span', { textContent: '?' })), el('div', {}, no, yes))
    };

    const side = el('button', { type: 'button', className: 'ts-rnd fr-side' }, icon('search'), icon('close'));
    const node = el('div', { className: 'ts-dock -capsule fr-dock' }, caps.main, caps.find, caps.ask, side);

    field.setAttribute('aria-label', hint);
    clear?.setAttribute('aria-label', 'Очистить поиск');
    caps.ask.setAttribute('role', 'group');
    caps.ask.setAttribute('aria-label', 'Убрать из друзей?');

    /** Esc сначала закрывает вопрос и поиск, а потом окно: на document, потому что фокус может быть вне окна */
    const onKey = (e) => {
        if (e.key !== 'Escape' || e.isComposing || node.closest('.-ts-under')) return;
        e.preventDefault();
        answer ? finish(false) : closeSearch();
    };

    const listen = (on) => document[on ? 'addEventListener' : 'removeEventListener']('keydown', onKey, true);

    const mark = () => {
        listen(mode !== base);
        for (const [name, cap] of Object.entries(caps)) if (cap) cap.hidden = name !== mode;

        side.hidden = !main || mode === 'ask' || mode === 'main' && !round;
        side.classList.toggle('-close', mode === 'find');
        side.setAttribute('aria-label', mode === 'find' ? 'Закрыть поиск' : 'Найти по нику');
        side.title = side.ariaLabel;
    };

    /** Капсула меняет ширину, содержимое появляется по очереди */
    function turn(next) {
        if (mode === next) return;

        const from = caps[mode];
        const to = caps[next];
        const width = from.offsetWidth;

        mode = next;
        mark();
        swapCapsule(from, to, width);
    }

    function finish(result) {
        if (!answer) return;

        const done = answer;
        answer = null;
        turn(back);
        done(result);
    }

    /** Фокус — сразу по нажатию, иначе iPhone не откроет клавиатуру */
    function openSearch() {
        turn('find');
        field.focus({ preventScroll: true });
    }

    function empty() {
        const had = field.value !== '';
        field.value = '';
        if (clear) clear.hidden = true;
        if (had) onInput();
    }

    function closeSearch() {
        field.blur();
        turn('main');
        empty();
        (round ? side : main).focus({ preventScroll: true });
    }

    if (main && !round) main.addEventListener('click', openSearch);
    side.addEventListener('click', () => mode === 'find' ? closeSearch() : openSearch());
    no.addEventListener('click', () => finish(false));
    yes.addEventListener('click', () => finish(true));
    clear?.addEventListener('click', () => {
        empty();
        field.focus({ preventScroll: true });
    });

    field.addEventListener('input', () => {
        if (clear) clear.hidden = field.value === '';
        onInput();
    });
    field.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        onEnter?.();
        // На телефоне клавиатура закрывает найденное
        field.blur();
    });

    mark();

    return {
        node,
        get text() { return field.value.trim(); },

        /** Спросить, убрать ли друга. Спросили о другом — ответ на прежний вопрос «нет» @param {{ nickname: string }} user @returns {Promise<boolean>} */
        ask(user) {
            answer?.(false);
            if (mode !== 'ask') back = mode;
            nick.textContent = user.nickname;

            return new Promise((resolve) => {
                // С клавиатуры — сразу к ответу
                const keys = document.activeElement?.matches('button:focus-visible');
                answer = resolve;
                turn('ask');
                if (keys) no.focus({ preventScroll: true });
            });
        },

        /** Окно закрывают: это «нет» */
        cancel() {
            finish(false);
            listen(false);
        },

        /** Как при открытии окна */
        reset() {
            answer?.(false);
            answer = null;
            back = base;
            mode = base;
            field.value = '';
            if (clear) clear.hidden = true;
            for (const cap of Object.values(caps)) cap?.classList.remove('-swap', '-morph');
            mark();
        }
    };
}
