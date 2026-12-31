import { TSheet } from "/javascript/core/sheet/sheet.js";
import { Island } from "/javascript/modules/tun.island.js";
import { INFO } from "../blocks/now.place.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";
import { WHO } from "../modules/mod.who.js";

/**
 * Окно «Кто видит, что вы смотрите»: выбранное сохраняется сразу.
 */

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openNow(source) {
    opened ??= createNow(source);
    return opened.open();
}

function createNow(source) {
    /** @type {{ who: string, time: boolean, hidden: number[] }} */
    let draft = null;
    let dirty = false;
    let sending = false;

    /** Какие аниме перечислены: скрытое и открытое снова остаётся на месте, пока окно открыто @type {number[]} */
    let listed = [];
    /** @type {Set<number>} */

    const saved = () => {
        const { blocks, watch } = source.hub.data;
        return { who: blocks.find((x) => x.id === 'now').who, time: watch.time, hidden: [...watch.hidden] };
    };

    /* ---------- разметка ---------- */

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const note = el('p', { className: 'lk-note' });
    const who = el('div', { className: 'nw-who' });
    const time = el('button', { type: 'button', className: 'lk-switch' },
        el('span', {}, 'Показывать время', el('small', { textContent: 'Сколько осталось и когда вы смотрели. Иначе видно только номер серии' })), el('i'));
    const list = el('div', { className: 'nw-list' });
    const body = el('div', { className: 'ts-body' }, who, time, list);
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'nw-title', textContent: INFO })), close),
        note, body);
    const root = el('div', { className: 'tsheet nw-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    note.setAttribute('role', 'alert');
    who.setAttribute('role', 'radiogroup');
    who.setAttribute('aria-labelledby', 'nw-title');
    time.setAttribute('role', 'switch');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'nw-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });

    const choices = Object.entries(WHO).map(([key, { title, info }]) => {
        const button = el('button', { type: 'button', className: 'nw-choice' }, el('i'), el('span', {}, title, el('small', { textContent: info })));

        button.setAttribute('role', 'radio');
        button.addEventListener('click', () => change({ who: key }));
        return { key, button };
    });

    who.append(...choices.map((x) => x.button));

    /* ---------- показать ---------- */

    function draw() {
        for (const { key, button } of choices) button.setAttribute('aria-checked', String(draft.who === key));
        time.setAttribute('aria-checked', String(draft.time));

        list.replaceChildren(
            el('p', { className: 'lk-label', textContent: 'Скрыть аниме от других' }),
            ...listed.length === 0 ? [p('Здесь появятся аниме, которые вы смотрите.')] : listed.map(row),
            el('p', { className: 'nw-hint', textContent: 'Скрытое аниме другие не увидят ни здесь, ни в списке друзей. Но в вашем списке и истории на Shikimori оно остаётся, а они открыты всем.' })
        );
    }

    function row(aid) {
        const anime = source.details.of(aid);
        const hidden = draft.hidden.includes(aid);
        const src = anime.thumb ?? anime.poster;
        const button = el('button', { type: 'button', className: 'button -plain', textContent: hidden ? 'Показать' : 'Скрыть' });

        button.dataset.aid = aid;
        button.setAttribute('aria-label', hidden ? `Показать другим: ${anime.title}` : `Скрыть от других: ${anime.title}`);
        button.addEventListener('click', () => {
            change({ hidden: hidden ? draft.hidden.filter((x) => x !== aid) : [...draft.hidden, aid] });
            list.querySelector(`[data-aid="${aid}"]`).focus({ preventScroll: true });
        });

        return el('div', { className: `nw-row${hidden ? ' -off' : ''}` },
            src ? el('img', { src, alt: '' }) : el('span', { className: anime.loading ? 'blank' : '' }),
            el('span', {}, el('b', { textContent: anime.title }), el('small', {}, hidden ? icon('lock') : null, hidden ? 'Видите только вы' : 'Не скрыто')),
            button);
    }

    /* ---------- изменить ---------- */

    function change(patch) {
        draft = { ...draft, ...patch };
        note.textContent = '';
        draw();
        dirty = true;
        if (!sending) send();
    }

    /** Изменения уходят по одному: опоздавший ответ не вернёт прежнее */
    async function send() {
        sending = true;

        while (dirty) {
            dirty = false;

            const { blocks } = source.hub.data;
            const before = saved();
            const { who, time, hidden } = draft;

            const parts = {
                ...who !== before.who && { blocks: blocks.map((x) => x.id === 'now' ? { ...x, who } : x) },
                ...(time !== before.time || hidden.join() !== before.hidden.join()) && { watch: { time, hidden } }
            };

            if (Object.keys(parts).length === 0) continue;

            try {
                await source.save(parts);
            } catch (err) {
                console.error('[now]', err);

                dirty = false;
                draft = saved();
                draw();

                const text = err.errors?.length ? err.errors.map((x) => x.msg).join(' ') : 'Не сохранилось, всё осталось как было. Проверьте связь и попробуйте ещё раз.';
                if (win.showed) note.textContent = text;
                else Island.show({ tone: 'warn', icon: 'alert', title: 'Не сохранилось', info: 'Кто видит просмотр', timeout: 5000 });
            }
        }

        sending = false;
    }

    time.addEventListener('click', () => change({ time: !draft.time }));
    close.addEventListener('click', () => win.hide());

    // Названия и кадры скрытых аниме приходят позже
    source.details.watch(() => { if (win.showed) draw(); });

    return {
        async open() {
            if (win.showed) return;

            const { now, recent = [] } = source.live.data ?? {};
            if (!sending) draft = saved();
            const seen = [...now ? [now] : [], ...recent];
            listed = [...new Set([...seen.map((x) => x.aid), ...draft.hidden])];
            note.textContent = '';

            draw();
            await win.show();
        }
    };
}
