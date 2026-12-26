// Окно «Заметка» поверх окна «Аниме»: редактор со страницы просмотра, но без плеера.

import { TSheet } from "../../../core/sheet/sheet.js";
import { TITLE_KIND } from "../../../modules/dubs/dubs.format.js";
import { AnimeDB } from "../../watch/mod.db.js";
import { NOTE_LIMIT, joinNote, parseNote, refChip, splitNote, timeChip } from "../../watch/mod.note.js";
import { NoteEditor } from "../../watch/mod.note.editor.js";
import { extraOf, loadNames } from "./mod.extra.js";

/** Через сколько после остановки набора заметка сохраняется, мс */
const SAVE_DELAY = 2000;
/** Видимая высота, ниже которой редактор сжимается и без клавиатуры, px */
const SHORT_SCREEN = 480;
/** Сколько ждать клавиатуру после выбора из панели, прежде чем развернуть редактор, мс */
const KEYBOARD_BACK = 600;

/** Сколько ждать названия для меток заметки, мс */
const NAMES_WAIT = 400;

const STATUS = {
    ok: 'Сохранено автоматически',
    saving: 'Сохраняется…',
    over: 'Лимит превышен — не сохранено',
    fail: 'Не удалось сохранить'
};

/** @param {{ onsave: () => void, onfail: () => void }} act onsave — заметка сохранена, onfail — окно закрыли, а она не сохранилась */
export function NoteWindow({ onsave, onfail }) {
    const root = /** @type {HTMLElement} */ (document.querySelector('[data-sheet="rate-note"]'));
    const q = (s) => root.querySelector(s);
    const status = q('.as-status');

    /** @type {import('./mod.record.js').Rate | null} */
    let rate = null;
    /** @type {import('./mod.extra.js').Extra} */
    let extra = {};
    /** Тексты, которые не сохранились: id аниме → текст */
    const drafts = new Map();

    let saveTimer = 0, hintTimer = 0, compactTimer = 0;

    // ─── Состояние ───────────────────────────────────────

    const setStatus = (state, text = STATUS[state]) => {
        const el = status.querySelector('.as-saved');
        clearTimeout(hintTimer);
        el.dataset.state = state;
        el.lastElementChild.textContent = text;
        // В сжатом редакторе текст виден, только когда на него надо обратить внимание
        status.dataset.alert = String(state === 'fail' || text !== STATUS[state]);
    };

    const paintCount = (n) => {
        const count = status.querySelector('.as-count');
        count.textContent = `${n} / ${NOTE_LIMIT}`;
        count.classList.toggle('-over', n > NOTE_LIMIT);
    };

    const setCompact = (on) => {
        if (root.classList.contains('-compact') === on) return;
        root.classList.toggle('-compact', on);
        (on ? q('.as-bar-mid') : q('.as-edit')).append(status);
    };

    /** Редактор сжимается, когда открыта клавиатура, вместо неё панель выбора или экран низкий */
    const paintCompact = () => {
        const menu = q('.as-mention');
        const picking = !menu.hidden && menu.classList.contains('-sheet');
        const on = win.showed && (root.classList.contains('-ts-kb') || picking || window.innerHeight < SHORT_SCREEN);

        clearTimeout(compactTimer);
        if (on || !root.classList.contains('-compact')) return setCompact(on);
        compactTimer = setTimeout(() => setCompact(false), win.showed ? KEYBOARD_BACK : 0);
    };

    // ─── Списки вставок ──────────────────────────────────

    let cast = null;

    /** Персонажи: главные, затем второстепенные, внутри — по алфавиту */
    const characters = () => {
        if (cast) return cast;
        const seen = new Set();

        cast = (extra.characterRoles ?? [])
            .map(({ rolesEn = [], character }) => ({
                name: (character?.russian || character?.name || '').trim(),
                img: character?.poster?.previewUrl,
                main: rolesEn.includes('Main')
            }))
            .filter(c => c.name && !seen.has(c.name) && seen.add(c.name))
            .sort((a, b) => b.main - a.main || a.name.localeCompare(b.name, 'ru'))
            .map(c => ({ ...c, group: c.main ? 'Главные герои' : 'Второстепенные персонажи' }));
        return cast;
    };

    const count = () => Math.max(rate.aired, 1);
    const next = () => Math.min(rate.data.episodes + 1, count());

    const INSERT = {
        at: () => characters().length ? editor.insertAt() : editor.onHint('Персонажи ещё не загрузились'),
        spoiler: () => editor.insertSpoiler(),
        time: (anchor) => editor.pickMoment({
            anchor, start: next(), count: count(), seen: rate.data.episodes,
            length: () => ({ dur: (Number(extra.duration) || 0) * 60, exact: false })
        }),
        episode: (anchor) => editor.pickTag({
            anchor, layout: 'grid', title: 'Эпизод', empty: 'Серии ещё не вышли',
            items: Array.from({ length: rate.aired }, (_, i) => ({
                name: `Эпизод ${i + 1}`,
                mark: String(i + 1),
                chip: () => timeChip({ ep: i + 1, sec: null, dub: null }, true)
            }))
        }),
        anime: (anchor) => editor.pickTag({
            anchor, layout: 'cards', title: 'Аниме франшизы', empty: 'У аниме нет франшизы',
            items: (extra.chronology ?? []).filter(a => String(a.id) !== String(rate.anime.id)).map(a => ({
                name: a.russian || a.name,
                sub: [TITLE_KIND[a.kind], a.airedOn?.year].filter(Boolean).join(' · ') || undefined,
                poster: a.poster?.previewUrl ?? null,
                chip: () => refChip({ kind: 'anime', id: Number(a.id) }, true)
            }))
        }),
        studio: (anchor) => editor.pickTag({
            anchor, title: 'Студия аниме', empty: 'Студия аниме не указана',
            items: (extra.studios ?? []).map(s => ({
                name: s.name,
                chip: () => refChip({ kind: 'studio', id: Number(s.id) }, true)
            }))
        })
    };

    // ─── Сохранение ──────────────────────────────────────

    /** @returns {Promise<boolean>} заметка сохранена */
    const flush = async () => {
        clearTimeout(saveTimer);

        const target = rate, id = String(rate.anime.id);
        const text = editor.get();
        const { text: was, footer } = splitNote(target.data.text);

        if (text.length > NOTE_LIMIT) {
            drafts.set(id, text);
            setStatus('over');
            return false;
        }

        if (text !== was) {
            target.change({ text: joinNote(text, footer) });
            await target.flush();
        }

        const ok = splitNote(target.saved.text).text === text;
        if (ok) {
            drafts.delete(id);
            if (text !== was) new AnimeDB(id).set('anime', 'noteAt', Date.now());
            onsave();
        } else {
            drafts.set(id, text);
        }
        if (target === rate) setStatus(ok ? 'ok' : 'fail');
        return ok;
    };

    const editor = new NoteEditor({
        pane: q('.ts-panel'),
        editor: q('.as-editor'),
        menu: q('.as-mention'),
        characters,
        onChange: () => {
            const { length } = editor.get();
            paintCount(length);
            clearTimeout(saveTimer);
            if (length > NOTE_LIMIT) return setStatus('over');

            setStatus('saving');
            saveTimer = setTimeout(flush, SAVE_DELAY);
        },
        onHint: (message) => {
            const { state } = status.querySelector('.as-saved').dataset;
            setStatus(state, message);
            hintTimer = setTimeout(() => setStatus(state), 2000);
        }
    });

    const close = async () => {
        if (await flush()) return win.hide();

        // Текст остаётся в редакторе, пока его не получится сохранить
        status.classList.remove('-nudge');
        status.offsetWidth;
        status.classList.add('-nudge');
    };

    // ─── Окно ────────────────────────────────────────────

    const win = new TSheet(root, {
        size: 'tall',
        onhide: async () => {
            editor.blur();
            if (!await flush()) onfail();
        }
    });
    win.on('animshow', () => win.snapTo('full'));

    root.addEventListener('click', (e) => {
        if (e.target.closest('[data-rn="done"]')) return close();
        const btn = e.target.closest('[data-ins]');
        if (btn) INSERT[btn.dataset.ins](btn);
    });

    // Кнопки вставок не должны забирать курсор из текста
    for (const type of ['pointerdown', 'mousedown']) {
        q('.as-tools').addEventListener(type, (e) => e.preventDefault());
    }

    const watch = new MutationObserver(paintCompact);
    watch.observe(root, { attributes: true, attributeFilter: ['class'] });
    watch.observe(q('.as-mention'), { attributes: true, attributeFilter: ['hidden', 'class'] });
    window.addEventListener('resize', paintCompact);

    return {
        /** @param {import('./mod.record.js').Rate} next */
        async open(next) {
            rate = next;
            extra = {};
            cast = null;

            const { anime } = rate, id = String(anime.id);
            const text = drafts.get(id) ?? splitNote(rate.data.text).text;

            q('.as-anime img').src = anime.poster?.mainUrl || '/images/noanime.png';
            q('.as-anime b').textContent = anime.russian || anime.name;
            q('.as-anime span').textContent = 'Видите только вы';

            // Без названий метки тоже читаются, поэтому долго не ждём
            await Promise.race([loadNames(parseNote(text), id), new Promise(r => setTimeout(r, NAMES_WAIT))]);
            if (rate !== next) return;

            editor.set(text);
            paintCount(text.length);
            setStatus(drafts.has(id) ? 'fail' : 'ok');
            win.show();
            paintCompact();
            if (!text) editor.focusEnd();

            const data = await extraOf(id);
            if (rate !== next) return;
            extra = data;
            cast = null;
        }
    };
}
