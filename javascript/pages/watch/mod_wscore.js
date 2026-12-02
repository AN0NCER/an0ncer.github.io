import { TWindow } from "../../core/window.core.js";
import { WindowIntercator } from "../../modules/win.module.js";
import { OAuth } from "../../core/main.core.js";
import { Private } from "./mod_private.js";
import { IPlayer } from "./mod_player.js";
import { DBAnime } from "./mod.db.js";
import { ASynch, NOTE_TAG } from "./mod.synch.js";
import { URate } from "./mod.urate.js";
import { UIScore } from "./mod.score.js";
import { tAnime } from "./mod.resource.js";
import { NOTE_LIMIT, cleanName, formatTime, parseNote, refChip, renderNote, setNoteNames, timeChip, timeLabel } from "./mod.note.js";
import { NoteEditor } from "./mod.note.editor.js";
import { WatchLog } from "./mod.watchlog.js";
import { Detour } from "./mod.detour.js";
import { pastView, renderPast, renderViewTime, viewTime } from "./mod.viewtime.js";
import { $ID } from "../watch.js";

const Player = IPlayer.Init();

const sheet = document.querySelector('.window-score > .content-score');
const q = (selector) => sheet.querySelector(selector);

const paneMain = q('.as-main');
const paneEdit = q('.as-edit');

/** Через сколько после остановки набора заметка сохраняется, мс */
const SAVE_DELAY = 2000;

/** Заметка без метки синхронизации и сама метка */
const Note = { text: '', footer: '' };

let locked = false;

const pad = (n) => String(n).padStart(2, '0');

/** @param {string | null | undefined} raw */
function splitNote(raw) {
    let text = String(raw ?? '').replace(/\r\n?/g, '\n');
    let footer = '';

    const match = text.match(NOTE_TAG);
    if (match) {
        footer = match[0];
        text = text.replace(match[0], '');
    }

    return { text: text.trim(), footer };
}

const joinNote = (text, footer) => footer ? `${text}\r\n${footer}`.trim() : text;

/** Строка с озвучкой, которую окно дописывает в заметку */
const DUB_LINE = /^Озвучка: .* - \d+$/;

/** Дописывает выбранную озвучку в конец заметки, прежнюю строку убирает */
function saveDub() {
    const { name, id } = Player.CTranslation;

    if (!name || !URate.uRate) return;

    const lines = Note.text.split('\n').filter(line => !DUB_LINE.test(line));
    const text = [...lines, `Озвучка: ${name} - ${id}`].join('\n').trim();

    if (text === Note.text || text.length > NOTE_LIMIT) return;

    URate.setNote(joinNote(text, Note.footer), true);
}

/** Сейчас в плеере */
const moment = () => ({
    ep: Number(Player.CEpisodes.selected) || 1,
    sec: Math.floor(Player.VData.time || 0),
    dub: Number(Player.CTranslation.id) || null
});

const KIND = {
    tv: 'TV Сериал', movie: 'Фильм', ova: 'OVA', ona: 'ONA',
    special: 'Спецвыпуск', tv_special: 'TV Спецвыпуск'
};

// Названия для меток с id: озвучки — из плеера, аниме и студии — из данных тайтла
setNoteNames((kind, id) => {
    if (kind === 'dub') return Player.resultsVoice?.get(id)?.translation?.title;

    const list = kind === 'anime' ? tAnime?.chronology : tAnime?.studios;
    const item = list?.find(x => Number(x.id) === id);

    return item?.russian || item?.name;
});

let cast = null;

/** Персонажи аниме: главные, затем второстепенные, внутри — по алфавиту */
function characters() {
    if (cast) return cast;

    const roles = tAnime?.characterRoles;
    if (!roles) return [];

    const seen = new Set();

    cast = roles
        .map(({ rolesEn = [], character }) => ({
            id: character?.id,
            name: (character?.russian || character?.name || '').trim(),
            img: character?.poster?.previewUrl,
            main: rolesEn.includes('Main')
        }))
        .filter(c => c.name && !seen.has(c.name) && seen.add(c.name))
        .sort((a, b) => b.main - a.main || a.name.localeCompare(b.name, 'ru'))
        .map(c => ({ ...c, group: c.main ? 'Главные герои' : 'Второстепенные персонажи' }));

    return cast;
}

// ─── Теги редактора ──────────────────────────────────────

/** Озвучки аниме: выбранная, затем озвучки и субтитры по алфавиту */
function dubItems() {
    const current = Number(Player.CTranslation.id);

    return [...(Player.resultsVoice?.values() ?? [])]
        .map(({ translation, last_episode }) => {
            const order = translation.id === current ? 0 : translation.type === 'subtitles' ? 2 : 1;

            return {
                name: translation.title,
                sub: last_episode ? `${last_episode} эп.` : undefined,
                group: ['Сейчас в плеере', 'Озвучка', 'Субтитры'][order],
                order,
                now: order === 0,
                chip: () => refChip({ kind: 'dub', id: translation.id }, true)
            };
        })
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ru'));
}

/** Эпизоды выбранной озвучки по порядку */
function episodeItems() {
    const { ep: current, dub } = moment();
    const count = Math.max(Number(Player.CEpisodes.count) || 0, current);

    return Array.from({ length: count }, (_, i) => ({
        name: `Эпизод ${i + 1}`,
        mark: String(i + 1),
        now: i + 1 === current,
        chip: () => timeChip({ ep: i + 1, sec: null, dub }, true)
    }));
}

/** Остальные аниме франшизы */
function animeItems() {
    return (tAnime?.chronology ?? [])
        .filter(a => String(a.id) !== String($ID))
        .map(a => ({
            name: a.russian || a.name,
            sub: [KIND[a.kind], a.airedOn?.year].filter(Boolean).join(' · ') || undefined,
            poster: a.poster?.previewUrl ?? null,
            chip: () => refChip({ kind: 'anime', id: Number(a.id) }, true)
        }));
}

function studioItems() {
    return (tAnime?.studios ?? []).map(st => ({
        name: st.name,
        chip: () => refChip({ kind: 'studio', id: Number(st.id) }, true)
    }));
}

// ─── Экраны окна ─────────────────────────────────────────

/** @param {'main' | 'edit'} view */
function setView(view, animated = true) {
    if (sheet.dataset.view === view) return;

    const from = sheet.offsetHeight;
    const pane = view === 'edit' ? paneEdit : paneMain;

    sheet.dataset.view = view;
    paneMain.hidden = view === 'edit';
    paneEdit.hidden = view !== 'edit';

    if (!animated) return;

    // Высота окна меняется плавно: от текущей к высоте нового экрана
    sheet.animate({ height: [`${from}px`, `${sheet.offsetHeight}px`] }, { duration: 300, easing: 'ease' });

    pane.classList.add(view === 'edit' ? '-in-right' : '-in-left');
    pane.addEventListener('animationend', () => pane.classList.remove('-in-right', '-in-left'), { once: true });
}

// ─── Шапка ───────────────────────────────────────────────

const STATE = {
    planned: 'Посмотрю',
    watching: 'Смотрю',
    rewatching: 'Пересматриваю',
    on_hold: 'Отложено',
    dropped: 'Заброшено',
    completed: 'Просмотрено'
};

const animeTitle = () => tAnime?.russian || tAnime?.name || document.title;
const animePoster = () => document.querySelector('.preview-wrapper > .main')?.getAttribute('src') || '';

/** Сколько серий просмотрено, пока не начали — сколько вышло */
function progressLabel(rate) {
    const { status, episodes: total = 0, episodesAired = 0 } = tAnime ?? {};
    const aired = status === 'released' ? total : episodesAired;

    if (rate?.episodes > 0 && rate.status !== 'planned') {
        return aired ? `${rate.episodes} из ${aired} эп.` : `${rate.episodes} эп.`;
    }

    if (aired) return `${aired} эп. вышло`;
    return status === 'anons' ? 'Анонс' : '';
}

function renderHead() {
    const rate = URate.uRate;
    const state = q('.as-state');
    const poster = animePoster(), img = q('.as-poster');

    if (poster && img.getAttribute('src') !== poster) img.src = poster;

    q('.as-name').textContent = animeTitle();
    q('.as-progress').textContent = progressLabel(rate);

    state.dataset.state = rate?.status ?? 'none';
    state.textContent = STATE[rate?.status] ?? 'Не в списке';
}

// ─── Время просмотра ─────────────────────────────────────

/** Журнал запрошен, ответа ещё нет */
let journalLoading = false;

function renderTime() {
    const host = q('.as-time');

    if (journalLoading) {
        host.dataset.kind = 'load';
        host.replaceChildren();
        renderPast(null, q('.as-past'));
        return;
    }

    const journal = WatchLog.journal, rate = URate.uRate;

    renderViewTime(viewTime({ journal, rate, anime: tAnime }), host);
    renderPast(pastView({ journal, rate }), q('.as-past'));
}

async function loadTime() {
    journalLoading = !WatchLog.journal;
    renderTime();

    if (!journalLoading) return;

    await WatchLog.preload();
    journalLoading = false;

    renderTime();
    renderSync();
}

// ─── Замок ───────────────────────────────────────────────

function setLock(on, save = true) {
    locked = on;
    sheet.classList.toggle('-locked', on);
    document.body.classList.toggle('-lockmod', on);
    q('[data-as="lock"]').setAttribute('aria-pressed', String(on));
    q('.score-track').setAttribute('aria-disabled', String(on));
    UIScore.disabled = on;

    if (on) askDelete(false);

    if (save) DBAnime.set('anime', 'lock', on);
}

/** Показывает, что изменению мешает замок */
function nudgeLock() {
    const btn = q('[data-as="lock"]');
    btn.classList.remove('-nudge');
    btn.offsetWidth;
    btn.classList.add('-nudge');
}

// ─── Заметка в окне ──────────────────────────────────────

function savedLabel() {
    const at = DBAnime.get('anime', 'noteAt') ?? URate.uRate?.updated_at;
    const date = at ? new Date(at) : null;

    if (!date || isNaN(date)) return '';

    const today = new Date().toDateString() === date.toDateString();

    return today
        ? `Сохранено ${pad(date.getHours())}:${pad(date.getMinutes())}`
        : `Сохранено ${pad(date.getDate())}.${pad(date.getMonth() + 1)}`;
}

function renderNoteCard() {
    const view = q('.as-note > .note-text');
    const saved = savedLabel();

    q('.as-note').classList.toggle('-empty', !Note.text);

    if (Note.text) {
        renderNote(parseNote(Note.text), view);
        markMentions(view);
    }
    else view.textContent = 'Заметки пока нет. Запишите впечатление, отметьте момент серии или спрячьте спойлер на потом.';

    const count = q('.as-note .as-count');
    count.textContent = `${Note.text.length} / ${NOTE_LIMIT}`;
    count.classList.toggle('-over', Note.text.length > NOTE_LIMIT);

    q('.as-note .as-saved').hidden = !Note.text || !saved;
    q('.as-note .as-saved > span').textContent = saved;
    q('[data-as="edit"] > span').textContent = Note.text ? 'Изменить' : 'Написать';
}

/** Упоминания персонажей этого аниме открывают окно персонажа */
function markMentions(view) {
    const ids = new Map(characters().map(c => [cleanName(c.name), c.id]));

    view.querySelectorAll('.chip-mention').forEach((chip) => {
        const id = ids.get(chip.dataset.name);

        if (id) chip.dataset.id = id;
        else {
            chip.removeAttribute('role');
            chip.removeAttribute('tabindex');
        }
    });
}

let characterLoading = false;

async function openCharacter(chip) {
    const { id } = chip.dataset;

    if (!id || characterLoading) return;

    characterLoading = true;
    chip.classList.add('-load');

    try {
        const { WCharacter } = await import("../../windows/win.character.js");
        await WCharacter(id);
    } finally {
        chip.classList.remove('-load');
        characterLoading = false;
    }
}

const showPlayer = () => {
    close();
    document.getElementById('kodik-player')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

/**
 * Переключает плеер на озвучку из заметки
 * @returns {boolean} озвучка сменилась
 */
function selectDub(id) {
    if (!id || !Player.resultsVoice?.has(id) || Number(Player.CTranslation.id) === id) return false;

    Player.CTranslation.Select({ id, user_handler: true });
    return true;
}

/** Открывает в плеере серию из заметки: озвучку, эпизод и, если указан, момент */
function jumpTo(chip) {
    const { ep, sec, dub } = chip.dataset;
    const episode = Number(ep);

    // В комнате серию и позицию задаёт владелец
    if (!Player.isOwner) return;

    showPlayer();

    const dubChanged = selectDub(Number(dub));
    const same = Number(Player.CEpisodes.selected) === episode;

    if (same && !dubChanged) {
        if (sec !== undefined) Player.PControl.Exec('seek', { seconds: Number(sec) });
        return;
    }

    // Момент из заметки важнее места, где остановились в прошлый раз
    if (sec !== undefined) {
        ASynch.resume(episode);
        pendingSeek = { ep: episode, sec: Number(sec) };
    }

    if (same) return;

    const item = document.querySelector(`.episode[data-index="${episode}"]`);
    if (!item) return;

    // Серия раньше места остановки не сдвигает его
    Detour.start(episode);
    item.click();
}

/** Нажатие на метку озвучки, аниме или студии */
function openRef(chip) {
    const { kind } = chip.dataset, id = Number(chip.dataset.id);

    if (kind === 'anime') location.href = `watch.html?id=${id}`;
    else if (kind === 'studio') location.href = `search.html?s=${id}`;
    else if (Player.isOwner && selectDub(id)) showPlayer();
}

/** Нажатие на метку в готовой заметке */
function openChip(chip) {
    if (chip.classList.contains('chip-mention')) openCharacter(chip);
    else if (chip.classList.contains('chip-time')) jumpTo(chip);
    else if (chip.classList.contains('chip-ref')) openRef(chip);
}

/** Перемотка, которая ждёт запуска другой серии */
let pendingSeek = null;

// ─── Синхронизация ───────────────────────────────────────

const syncOn = () => !!(DBAnime.get('anime', 'synch') ?? $PARAMETERS.anime.syncdata);

const MONTHS = ['янв', 'февр', 'марта', 'апр', 'мая', 'июня', 'июля', 'авг', 'сент', 'окт', 'нояб', 'дек'];

/** «16 нояб, 20:14», для другого года — «16 нояб 2025, 20:14» */
function syncDate(value) {
    const d = new Date(value);
    if (!value || isNaN(d)) return '';

    const year = d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`;
    return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Секунда, на которой стоит плеер, если в нём открыта эта серия */
const playerTime = (episode) =>
    Number(Player.CEpisodes.selected) === Number(episode) && Player.VData.time > 0 ? Player.VData.time : 0;

/**
 * Что синхронизировано: место с сервера, иначе — записанное на устройстве
 * @returns {{title:string, at:any, ep:number, time:string, dub:number} | null}
 */
function syncPlace() {
    const byNote = $PARAMETERS.anime.syncnote;
    const local = DBAnime.get('anime', 'ldata');
    const last = byNote ? null : WatchLog.journal?.last;

    // Пока события не отправлены, место на устройстве новее
    if (last && !WatchLog.pending()) {
        return {
            title: 'Синхронизировано',
            at: last.at,
            ep: last.ep,
            time: last.done ? 'просмотрена' : last.pos > 0 ? formatTime(last.pos) : '',
            dub: last.dub ?? local?.kodik_dub
        };
    }

    if (!local?.kodik_episode) return null;

    const time = playerTime(local.kodik_episode);

    return {
        title: byNote && URate.uRate ? 'Синхронизировано' : 'Сохранено на устройстве',
        at: local.date_update,
        ep: local.kodik_episode,
        time: time ? formatTime(time) : '',
        dub: local.kodik_dub
    };
}

/** Место остановки с кнопкой возврата: пока открыт момент из заметки или после «Остаться» */
function renderPlace() {
    const box = q('.as-place');
    const place = Detour.view();

    box.hidden = !place;
    if (!place) return;

    box.classList.toggle('-quiet', place.quiet);

    const ep = document.createElement('b');
    ep.textContent = `${place.ep} серия`;

    const dub = Player.resultsVoice?.get(place.dub)?.translation?.title;
    const rest = [place.pos > 0 ? formatTime(place.pos) : '', dub].filter(Boolean);

    box.querySelector('.as-place-data').replaceChildren(
        place.quiet ? 'Раньше: ' : '',
        ep,
        rest.length ? ` · ${rest.join(' · ')}` : ''
    );
}

function renderSync() {
    const btn = q('.as-sync');
    const title = btn.querySelector('b'), line = q('.as-sync-data');
    const on = syncOn();

    btn.setAttribute('aria-pressed', String(on));

    if (!on) {
        title.textContent = 'Синхронизация отключена';
        line.textContent = 'Нажмите, чтобы включить';
        return;
    }

    const place = syncPlace();

    if (!place) {
        title.textContent = 'Синхронизация включена';
        line.textContent = 'Серия ещё не выбрана';
        return;
    }

    const dub = Player.resultsVoice?.get(place.dub)?.translation?.title;

    title.textContent = `${place.title} ${syncDate(place.at)}`.trim();
    line.textContent = [`${place.ep} серия`, place.time, dub].filter(Boolean).join(' · ');
}

// ─── Удаление ────────────────────────────────────────────

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Кнопки панели сменяются вопросом и обратно: панель меняет ширину, содержимое появляется по очереди */
function askDelete(on) {
    const main = q('[data-dock="main"]'), ask = q('[data-dock="ask"]');
    const [from, to] = on ? [main, ask] : [ask, main];

    if (!to.hidden) return;

    const width = from.offsetWidth;

    main.hidden = on;
    ask.hidden = !on;
    from.classList.remove('-swap', '-morph');

    // Окно скрыто или анимации отключены
    if (!width || calm.matches) return;

    to.classList.add('-swap', '-morph');

    const morph = to.animate({ width: [`${width}px`, `${to.offsetWidth}px`] }, {
        duration: 280,
        easing: 'cubic-bezier(.3, 1.35, .5, 1)'
    });

    morph.onfinish = morph.oncancel = () => to.classList.remove('-morph');
}

// ─── Сообщение ───────────────────────────────────────────

/** @type {HTMLElement | null} */
let toastEl = null;
let toastTimer = null;

/** Короткое сообщение: выезжает из-под верхнего края страницы поверх окна */
function toast(message) {
    if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'as-toast';
        toastEl.setAttribute('role', 'status');
        document.body.append(toastEl);
    }

    toastEl.textContent = message;
    // Первое появление тоже должно быть плавным
    toastEl.offsetWidth;
    toastEl.classList.add('-on');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('-on'), 2200);
}

// ─── Редактор ────────────────────────────────────────────

let saveTimer = null;
/** @type {Promise | null} */
let saving = null;
let hintTimer = null;

const STATUS = {
    ok: 'Сохранено автоматически',
    saving: 'Сохраняется…',
    over: 'Лимит превышен — не сохранено',
    fail: 'Не удалось сохранить'
};

function setStatus(state, text = STATUS[state]) {
    const el = q('.as-status .as-saved');
    clearTimeout(hintTimer);
    el.dataset.state = state;
    el.lastElementChild.textContent = text;

    // В сжатом редакторе текст показывается вместо счётчика, только когда на него надо обратить внимание
    q('.as-status').dataset.alert = String(state === 'fail' || text !== STATUS[state]);
}

function paintCount(length) {
    const count = q('.as-status .as-count');
    count.textContent = `${length} / ${NOTE_LIMIT}`;
    count.classList.toggle('-over', length > NOTE_LIMIT);
}

const editor = new NoteEditor({
    pane: paneEdit,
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
        const el = q('.as-status .as-saved'), state = el.dataset.state;
        setStatus(state, message);
        hintTimer = setTimeout(() => setStatus(state), 2000);
    }
});

/**
 * Сохраняет заметку из редактора, если она изменилась
 * @returns {Promise<boolean>} заметка сохранена
 */
async function flush() {
    clearTimeout(saveTimer);

    const text = editor.get();

    if (text.length > NOTE_LIMIT) {
        setStatus('over');
        return false;
    }

    if (saving) await saving;

    if (text === Note.text) {
        setStatus('ok');
        return true;
    }

    saving = URate.setNote(joinNote(text, Note.footer), true);
    const response = await saving;
    saving = null;

    const ok = !!response?.id;

    if (ok) DBAnime.set('anime', 'noteAt', Date.now());
    setStatus(ok ? 'ok' : 'fail');

    return ok;
}

function paintMoment() {
    const now = moment();
    const dub = Player.CTranslation.name;

    q('[data-as="time"] > span').textContent = timeLabel(now);
    q('.as-anime span').textContent = `Сейчас: эп. ${now.ep} · ${formatTime(now.sec)}${dub ? ` · ${dub}` : ''}`;
}

const viewport = window.visualViewport;

/** Клавиатура считается открытой, если закрывает больше этой высоты, px */
const KEYBOARD_MIN = 120;

/** Видимая высота, ниже которой редактор сжимается и без клавиатуры, px */
const SHORT_SCREEN = 480;

/** Сжатый редактор: без карточки аниме, статус в шапке, кнопки одной полосой */
function setCompact(on) {
    if (sheet.classList.contains('-kb') === on) return;

    sheet.classList.toggle('-kb', on);

    const status = q('.as-status');

    if (on) q('.as-edit .as-bar-mid').append(status);
    else q('.as-edit > .as-dock').before(status);
}

/** Держит редактор в видимой части экрана, над экранной клавиатурой */
function fitKeyboard() {
    const keyboard = window.innerHeight - viewport.height;
    // Браузер мог сдвинуть страницу под клавиатурой: низ окна считается от видимой части
    const bottom = Math.max(0, keyboard - viewport.offsetTop);

    sheet.style.setProperty('--as-kb', `${Math.round(bottom)}px`);
    sheet.style.setProperty('--as-vh', `${Math.round(viewport.height)}px`);

    // Над клавиатурой отступ под жесты не нужен
    if (keyboard > KEYBOARD_MIN) sheet.style.setProperty('--as-safe', '0px');
    else sheet.style.removeProperty('--as-safe');

    // Пока выбирают из панели, клавиатура убрана, но вид редактора не меняется
    const picking = sheet.classList.contains('-kb') && !q('.as-mention').hidden;

    setCompact(keyboard > KEYBOARD_MIN || viewport.height < SHORT_SCREEN || picking);
}

// Панель выбора закрылась, а клавиатура не вернулась — редактор разворачивается обратно
if (viewport) {
    let timer = null;

    new MutationObserver(() => {
        clearTimeout(timer);

        if (!q('.as-mention').hidden) return;

        timer = setTimeout(() => {
            if (sheet.dataset.view === 'edit') fitKeyboard();
        }, 600);
    }).observe(q('.as-mention'), { attributes: true, attributeFilter: ['hidden'] });
}

function watchKeyboard(on) {
    if (!viewport) return;

    const method = on ? 'addEventListener' : 'removeEventListener';
    viewport[method]('resize', fitKeyboard);
    viewport[method]('scroll', fitKeyboard);

    if (on) return fitKeyboard();

    setCompact(false);
    ['--as-kb', '--as-vh', '--as-safe'].forEach(name => sheet.style.removeProperty(name));
}

function openEditor() {
    q('.as-anime img').src = animePoster();
    q('.as-anime b').textContent = animeTitle();
    paintMoment();

    editor.set(Note.text);
    paintCount(Note.text.length);
    setStatus('ok');

    setView('edit');
    watchKeyboard(true);
    editor.focusEnd();
}

function leaveEditor(animated = true) {
    editor.blur();
    watchKeyboard(false);
    setView('main', animated);
    renderNoteCard();
}

async function closeEditor() {
    if (await flush()) return leaveEditor();

    // Текст остаётся в редакторе, пока его не получится сохранить
    q('.as-status').classList.remove('-nudge');
    q('.as-status').offsetWidth;
    q('.as-status').classList.add('-nudge');
}

// ─── Окно ────────────────────────────────────────────────

function close() {
    win.hide();
}

/** @param {object | null} rate - запись списка */
function applyRate(rate) {
    UIScore.setScore(rate?.score ?? 0);
    ({ text: Note.text, footer: Note.footer } = splitNote(rate?.text));

    q('[data-as="delete"]').disabled = !rate;
    if (!rate) askDelete(false);

    renderHead();
    renderNoteCard();
    renderTime();
    renderSync();
}

let collectionsOpening = false;

function collectionsBusy(btn, on) {
    btn.classList.toggle('-loading', on);
    btn.setAttribute('aria-busy', String(on));
}

const ACTIONS = {
    lock: () => setLock(!locked),
    close,
    edit: openEditor,
    back: closeEditor,
    done: closeEditor,

    collections: (btn) => {
        if (collectionsOpening) return;
        collectionsOpening = true;

        // Окно выбора подгружается: короткое ожидание не показываем, чтобы кнопка не мигала
        const wait = setTimeout(() => collectionsBusy(btn, true), 120);
        const done = () => {
            clearTimeout(wait);
            collectionsBusy(btn, false);
            collectionsOpening = false;
        };

        import("/javascript/windows/collections/win.selector.js")
            .then(mod => mod.WCollectionSelector(parseInt($ID), { onopen: done }))
            .then(done, done);
    },

    place: () => {
        // В комнате серию задаёт владелец
        if (!Player.isOwner) return;

        showPlayer();
        Detour.back();
    },

    sync: () => {
        const on = !syncOn();

        DBAnime.set('anime', 'synch', on);
        renderSync();
        toast(on ? 'Синхронизация этого аниме включена' : 'Синхронизация этого аниме отключена');
    },

    incognito: (btn) => {
        Private.INCOGNITO = !Private.INCOGNITO;
        btn.setAttribute('aria-pressed', String(Private.INCOGNITO));
        toast(Private.INCOGNITO ? 'Инкогнито: просмотр не записывается' : 'Просмотр снова записывается');
    },

    'past-yes': () => {
        const view = pastView({ journal: WatchLog.journal, rate: URate.uRate });
        if (!view) return;

        WatchLog.restore(view.from);
        toast(view.past.finished_at ? 'Даты просмотра возвращены' : 'Начало просмотра возвращено');
    },

    'past-no': () => {
        const view = pastView({ journal: WatchLog.journal, rate: URate.uRate });
        if (view) WatchLog.dismiss(view.from);
    },

    delete: () => askDelete(true),
    'delete-no': () => askDelete(false),
    'delete-yes': () => {
        askDelete(false);
        URate.remove(true);
    },

    at: () => editor.insertAt(),
    time: () => editor.insertTime(moment()),
    spoiler: () => editor.insertSpoiler(),

    'tag-dub': (anchor) => editor.pickTag({
        anchor, title: 'Озвучка', items: dubItems(), empty: 'Озвучки ещё не загрузились'
    }),
    'tag-episode': (anchor) => editor.pickTag({
        anchor, layout: 'grid', title: 'Эпизод', sub: Player.CTranslation.name || undefined,
        items: episodeItems(), empty: 'Эпизоды ещё не загрузились'
    }),
    'tag-anime': (anchor) => editor.pickTag({
        anchor, layout: 'cards', title: 'Аниме франшизы', items: animeItems(), empty: 'У аниме нет франшизы'
    }),
    'tag-studio': (anchor) => editor.pickTag({
        anchor, title: 'Студия аниме', items: studioItems(), empty: 'Студия аниме не указана'
    })
};

function init() {
    // Под замком нажатия на изменяемое не доходят до обработчиков
    sheet.addEventListener('click', (e) => {
        if (!locked || !e.target.closest('[data-lock]')) return;

        e.preventDefault();
        e.stopPropagation();
        nudgeLock();
    }, true);

    sheet.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-as]');
        if (btn && !btn.disabled) ACTIONS[btn.dataset.as]?.(btn);
    });

    // Кнопки редактора не должны забирать курсор из текста
    q('.as-edit .as-dock').addEventListener('pointerdown', (e) => e.preventDefault());
    q('.as-edit .as-dock').addEventListener('mousedown', (e) => e.preventDefault());

    const view = q('.as-note > .note-text');

    view.addEventListener('click', (e) => {
        const cover = e.target.closest('.sp-cover'), hide = e.target.closest('[data-act="hide"]'), chip = e.target.closest('.chip');

        if (cover) cover.parentNode.dataset.open = '1';
        else if (hide) hide.closest('.sp').dataset.open = '0';
        else if (chip) openChip(chip);
    });

    view.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('chip')) {
            e.preventDefault();
            openChip(e.target);
        }
    });

    // Изменение оценки пользователем
    UIScore.on('score', async (value) => {
        const rate = URate.uRate;

        if ((rate?.score ?? 0) === value) return;

        await URate.setScore(value, true);

        if (value > 0 && $PARAMETERS.watch.saveinfo) saveDub();
    });

    URate.on('init', (rate) => {
        applyRate(rate);
        URate.on('update', applyRate);
    }, { replay: true });

    WatchLog.onUpdate(() => {
        renderTime();
        renderSync();
    });

    Detour.onUpdate(renderPlace);

    Player.on("inited", () => {
        renderNoteCard();
        renderSync();
        renderPlace();
        ASynch.on('loaded', renderSync, { once: true, replay: true });
        ASynch.on('update', renderSync);
    });

    Player.CMessage.on('tick', () => {
        if (sheet.dataset.view === 'edit' && win.showed) paintMoment();
    });

    Player.CMessage.on('play', () => {
        const seek = pendingSeek;
        pendingSeek = null;

        if (seek && Number(Player.CEpisodes.selected) === seek.ep) {
            Player.PControl.Exec('seek', { seconds: seek.sec });
        }
    });
}

function show() {
    document.body.classList.add('loading');

    setLock(!!DBAnime.get('anime', 'lock'), false);
    q('[data-as="incognito"]').setAttribute('aria-pressed', String(Private.INCOGNITO));
    askDelete(false);
    renderHead();
    renderSync();
    renderPlace();
    renderNoteCard();
    loadTime();
}

function hide() {
    document.body.classList.remove('loading');

    if (sheet.dataset.view !== 'edit') return;

    flush();
    editor.blur();
}

const win = new TWindow({
    oninit: init,
    onshow: show,
    onhide: hide,
    verification: () => OAuth.auth,
    animate: {
        // Первый экран возвращается, когда окно уже уехало
        animhide: () => {
            if (!win.showed && sheet.dataset.view === 'edit') leaveEditor(false);
        }
    }
}, '.window-score');

win.module.add(WindowIntercator);

// Замок виден в стилях страницы и до открытия окна
document.body.classList.toggle('-lockmod', !!DBAnime.get('anime', 'lock'));

export const ShowScoreWindow = () => win.show('Вы должны авторизоваться!');
