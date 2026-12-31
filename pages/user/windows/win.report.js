import { TSheet } from "/javascript/core/sheet/sheet.js";
import { Island } from "/javascript/modules/tun.island.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";
import { textField } from "../modules/mod.field.js";

/**
 * Окно «Жалоба на профиль»: на что, почему и комментарий.
 */

const TEXT_MAX = 300;

/** «Другое» нужно объяснить */
const TEXT_MIN = 10;

/** На что можно пожаловаться: только то, что есть в этом профиле */
const PARTS = [
    ['header', 'Картинка в шапке', ({ hub }) => hub.look.scene === 'image' && hub.look.picture === 'own' && hub.banner?.link],
    ['avatar', 'Картинка вместо аватара', ({ hub }) => hub.look.avatar === 'own' && hub.avatar?.link],
    ['status', 'Подпись под ником', ({ hub }) => hub.status],
    ['about', '«О себе»', ({ hub }) => hub.about],
    ['hero', 'Слова о главном герое', ({ hub }) => hub.hero?.why],
    ['recs', 'Рекомендации аниме', ({ recs }) => recs?.some((x) => x.comment)],
    ['cols', 'Названия коллекций', ({ cols }) => cols?.length > 0],
    ['other', 'Другое', () => true]
];

const REASONS = [
    ['adult', '18+ или жестокость'],
    ['insult', 'Оскорбления или травля'],
    ['spam', 'Реклама или обман'],
    ['private', 'Чужие личные данные'],
    ['other', 'Другое']
];

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openReport(source) {
    opened ??= createReport(source);
    return opened.open();
}

/** Выбрать одно */
function choice(name, onPick) {
    const chips = el('div', { className: 'lk-chips' });
    const node = el('div', { className: 'lk-group' }, el('p', { className: 'lk-label', textContent: name }), chips);
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', name);

    let value = null;
    const mark = () => { for (const x of chips.children) x.setAttribute('aria-pressed', String(x.dataset.id === value)); };

    return {
        node,
        get value() { return value; },

        /** @param {string[][]} options - выбранное остаётся, если оно ещё есть */
        show(options) {
            if (!options.some(([id]) => id === value)) value = null;

            chips.replaceChildren(...options.map(([id, text]) => {
                const button = el('button', { type: 'button', textContent: text });
                button.dataset.id = id;
                button.addEventListener('click', () => { value = id; mark(); onPick(); });
                return button;
            }));
            mark();
        },

        clear() { value = null; mark(); },
        lock(on) { for (const x of chips.children) x.disabled = on; }
    };
}

function createReport(source) {
    let sending = false;

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const part = choice('На что жалуетесь?', () => changed());
    const cause = choice('Что не так?', () => changed());
    const text = textField({ label: 'Комментарий', max: TEXT_MAX, rows: 3, hint: 'Можно не писать' });
    const note = el('p', { className: 'lk-note' });
    const send = el('button', { type: 'button', className: 'button -main' });
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'rp-title', textContent: 'Жалоба на профиль' })), close),
        el('div', { className: 'ts-body' },
            el('div', { className: 'lk-tab rp-tab' }, part.node, cause.node, text.node,
                p('Жалобу прочитает администратор Tunime. Человек не узнает, кто её отправил. На ник и обычный аватар жалуются на Shikimori.')),
            note,
            el('div', { className: 'ch-actions' }, send)));
    const root = el('div', { className: 'tsheet ch-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    note.setAttribute('role', 'alert');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'rp-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });

    const explain = () => part.value === 'other' || cause.value === 'other';
    const short = () => explain() && [...text.value].length < TEXT_MIN;

    const draw = () => {
        text.field.placeholder = explain() ? `Опишите, что случилось: хотя бы ${TEXT_MIN} знаков` : 'Можно не писать';
        send.disabled = sending || !part.value || !cause.value || !text.fits || short();
        send.textContent = sending ? 'Отправляем…' : 'Отправить жалобу';
        part.lock(sending);
        cause.lock(sending);
        text.field.readOnly = sending;
    };

    const changed = () => {
        note.textContent = '';
        draw();
    };

    text.field.addEventListener('input', changed);

    send.addEventListener('click', async () => {
        sending = true;
        changed();

        try {
            const first = await source.report({ part: part.value, reason: cause.value, text: text.value });

            Island.show(first
                ? { tone: 'ok', icon: 'check', title: 'Жалоба отправлена', info: 'Спасибо, мы посмотрим', timeout: 4000 }
                : { tone: 'ok', icon: 'check', title: 'Жалоба уже отправлена', info: 'На это вы сегодня уже жаловались', timeout: 4000 });
            part.clear();
            cause.clear();
            text.value = '';
            if (win.showed) await win.hide();
        } catch (err) {
            console.error('[report]', err);
            note.textContent = err.errors?.length
                ? err.errors.map((x) => x.msg).join(' ')
                : 'Жалоба не отправилась. Проверьте связь и попробуйте ещё раз.';
            if (!win.showed) Island.show({ tone: 'warn', icon: 'alert', title: 'Жалоба не отправилась', info: 'Попробуйте ещё раз', timeout: 5000 });
        } finally {
            sending = false;
            draw();
        }
    });

    close.addEventListener('click', () => win.hide());

    return {
        async open() {
            if (win.showed) return;

            const now = { hub: source.hub.data, recs: source.recs.data, cols: source.cols.data };
            if (!sending) {
                part.show(PARTS.filter(([, , there]) => there(now)));
                cause.show(REASONS);
                note.textContent = '';
            }

            draw();
            await win.show();
        }
    };
}
