// Окно «Аниме» на странице списка: статус, серии, оценка, совет, пересмотры, заметка, коллекции.
// Открывается зажатием карточки в списке, поиске и открытой коллекции, на ПК — правой кнопкой.
// Аниме, которого нет в списке, добавляется первым изменением.

import { TSheet } from "../../../core/sheet/sheet.js";
import { Tunime } from "../../../modules/api.tunime.js";
import { ACard } from "../../../modules/AnimeCard.js";
import { plural } from "../../../modules/dubs/dubs.format.js";
import Collections from "../../../modules/tun.collections.js";
import { Island } from "../../../modules/tun.island.js";
import { adviceRow } from "../../../windows/advice/mod.row.js";
import { AnimeDB } from "../../watch/mod.db.js";
import { parseNote, splitNote, timeLabel } from "../../watch/mod.note.js";
import { UIScore } from "../../watch/mod.score.js";
import { NO_RATE } from "../mod_alist.js";
import { FindRate, MoveRate, PatchRate } from "../mod_core.js";
import { loadNames, refName } from "./mod.extra.js";
import { InitHold } from "./mod.hold.js";
import { NoteWindow } from "./mod.note.win.js";
import { Rate } from "./mod.record.js";

const CARDS = ['.anime-content', '.window-collection-viewer .viewer-list'].map(x => `${x} .card-anime[data-id]`).join();

const PEEK = 112;       // px: край окна, пока карточку держат
const UNDO = 7000;      // мс: сколько можно вернуть прежнее
const REPEAT = 420;     // мс: «−» и «+» держат — серии идут подряд
const REPEAT_FAST = 80; // мс между сериями, пока держат
const SLOP = 8;         // px: палец ушёл дальше — это не удержание

const STATUS = {
    watching: 'Смотрю', planned: 'Посмотрю', completed: 'Просмотрено',
    rewatching: 'Пересматриваю', on_hold: 'Отложено', dropped: 'Заброшено'
};

const TIMES = ['раз', 'раза', 'раз'];

const pad = (n) => String(n).padStart(2, '0');

/** Сегодня — время, раньше — дата @param {string} at */
function whenText(at) {
    const d = new Date(at);
    if (!at || isNaN(d.getTime())) return '';
    if (d.toDateString() === new Date().toDateString()) return `Изменено ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const year = d.getFullYear() === new Date().getFullYear() ? '' : `.${d.getFullYear()}`;
    return `Изменено ${pad(d.getDate())}.${pad(d.getMonth() + 1)}${year}`;
}

/** Заметка одной строкой */
const noteLine = (text) => parseNote(text).map(n => n.t === 'text' ? n.v
    : n.t === 'mention' ? `@${n.name}`
        : n.t === 'time' ? timeLabel(n)
            : n.t === 'ref' ? refName(n.kind, n.id) : '[спойлер]').join('').replace(/\s+/g, ' ').trim();

/** Сообщить журналу просмотра. Список он не меняет, поэтому без ответа обойдёмся */
const journal = (type, rate, more = {}) => Tunime.watch
    .event({ type, aid: Number(rate.anime.id), ep: rate.data.episodes, age: 0, ...more })
    .catch(() => null);

const warn = (title, info) => Island.show({ tone: 'warn', icon: 'alert', title, info, timeout: UNDO });

export function InitRate() {
    const root = /** @type {HTMLElement} */ (document.querySelector('[data-sheet="rate"]'));
    const q = (s) => root.querySelector(s);
    const input = /** @type {HTMLInputElement} */ (q('.rs-num input'));

    /** @type {Rate | null} */
    let rate = null;
    /** Что было при открытии: к этому возвращает «Вернуть» */
    let was = null;
    let locked = false;

    const advice = adviceRow(q('.rcm'), () => {
        const { id, russian, name, poster } = rate.anime;
        return { id: Number(id), title: russian || name, poster: poster?.mainUrl ?? null };
    });

    // ─── Содержимое ──────────────────────────────────────

    const paintSaved = (text, wait = false) => {
        const el = q('.rs-saved');
        const tip = !text && !rate.data.status;
        if (tip) text = 'Выбери, чтобы добавить';
        el.classList.toggle('-tip', tip);
        el.classList.toggle('-wait', wait);
        el.hidden = !text;
        el.textContent = text;
    };

    const metaText = () => {
        const { data, aired, anime } = rate;
        if (!aired) return 'Анонс';
        if (rate.single) return anime.kind === 'movie' ? ['Фильм', anime.airedOn?.year].filter(Boolean).join(', ') : '1 серия';
        return data.episodes && data.status && data.status !== 'planned' ? `${data.episodes} из ${aired} эп.` : `${aired} эп. вышло`;
    };

    const hintText = () => {
        const { data, aired, anime } = rate;
        const at = anime.nextEpisodeAt ? new Date(anime.nextEpisodeAt) : null;
        // У завершённых аниме Shikimori тоже присылает дату следующей серии
        if (anime.status !== 'released' && at && at > new Date()) return `${aired + 1}-я выйдет ${at.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`;
        if (anime.status !== 'released') return 'Ещё выходит';
        if (data.episodes >= aired) return 'Просмотрены все';
        return data.episodes ? `Осталось ${aired - data.episodes}` : 'Вышли все';
    };

    const paintInput = () => {
        input.value = String(rate.data.episodes);
        input.style.setProperty('--n', String(input.value.length));
    };

    const paint = () => {
        const { data, aired, anime } = rate;

        root.dataset.status = data.status ?? '';
        const state = q('.as-state');
        state.dataset.state = data.status ?? '';
        state.textContent = STATUS[data.status] ?? 'Нет в списке';
        q('[data-rs="delete"]').hidden = !data.status;
        q('.as-progress').textContent = metaText();
        root.querySelectorAll('.rs-sts button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === data.status)));

        q('.rs-eps').hidden = !aired || rate.single;
        q('.rs-anons').hidden = aired > 0;
        if (document.activeElement !== input) paintInput();
        q('.rs-num em').textContent = `из ${aired}`;
        q('[data-step="-1"]').disabled = data.episodes <= 0;
        q('[data-step="1"]').disabled = data.episodes >= aired;

        const full = Math.max(anime.episodes || 0, aired, 1);
        const [out, seen] = q('.rs-bar').children;
        out.style.width = `${aired / full * 100}%`;
        seen.style.width = `${data.episodes / full * 100}%`;
        q('.rs-hint').textContent = hintText();

        // Ещё не смотрели — пересматривать нечего
        const planned = !data.status || data.status === 'planned';
        q('.rs-re').classList.toggle('-off', planned);
        q('.rs-re .rs-tx span').textContent = data.rewatches ? `Уже ${data.rewatches} ${plural(data.rewatches, TIMES)}`
            : planned ? 'Ещё не смотрели' : 'Пока ни разу';
        q('.rs-mini b').textContent = String(data.rewatches);
        q('[data-re="-1"]').disabled = planned || !data.rewatches;
        q('[data-re="1"]').disabled = planned;

        advice.rate(data.score);
        q('.rs-note').textContent = noteLine(splitNote(data.text).text) || 'Пока пусто. Видишь только ты';
        q('.rs-go span').textContent = !aired ? 'Открыть страницу' : anime.kind === 'movie' ? 'Смотреть фильм' : 'Смотреть аниме';
    };

    const paintCollections = () => {
        if (!rate) return;
        const titles = Collections.find(Number(rate.anime.id)).map(cid => Collections.get(cid)?.title).filter(Boolean);
        q('.rs-cols').textContent = titles.join(', ') || 'Пока ни в одной';
    };

    const setLock = (on) => {
        locked = on;
        root.classList.toggle('-locked', on);
        q('[data-rs="lock"]').setAttribute('aria-pressed', String(on));
        q('.score-track').setAttribute('aria-disabled', String(on));
        UIScore.disabled = on;
        input.readOnly = on;
        if (on) askDelete(false);
    };

    /** Кнопки панели сменяются вопросом и обратно */
    const askDelete = (on) => {
        const main = q('[data-dock="main"]'), ask = q('[data-dock="ask"]');
        if (ask.hidden === !on) return;
        main.hidden = on;
        ask.hidden = !on;
        (on ? ask : main).classList.add('-swap');
        (on ? main : ask).classList.remove('-swap');
    };

    // ─── Запись ──────────────────────────────────────────

    /** @param {string} id id аниме */
    const fill = (id) => {
        rate = new Rate(FindRate(id));
        was = { ...rate.data };
        const { anime } = rate, mine = rate;
        const name = anime.russian || anime.name;

        q('.as-poster').style.setProperty('--img', `url(${JSON.stringify(anime.poster?.mainUrl || '/images/noanime.png')})`);
        q('.as-name').textContent = name;
        win.panel.setAttribute('aria-label', name);
        win.body.scrollTop = 0;

        setLock(!!new AnimeDB(id).get('anime', 'lock'));
        askDelete(false);
        paint();
        paintSaved(whenText(rate.updatedAt));
        paintCollections();
        UIScore.setScore(rate.data.score);

        const update = () => {
            PatchRate(id, { ...mine.data, id: mine.id, updatedAt: mine.updatedAt });
            if (mine !== rate) return;
            paint();
            UIScore.setScore(rate.data.score);
        };

        rate.on('change', () => {
            mine.touched = true;
            update();
            if (mine === rate) paintSaved('Сохраняется', true);
        });
        rate.on('saved', () => {
            // Свежая запись с сервера, пользователь ещё ничего не менял
            if (!mine.touched && mine === rate) was = { ...mine.data };
            update();
            if (mine === rate) paintSaved(mine.touched ? 'Сохранено' : whenText(mine.updatedAt));
        });
        rate.on('fail', () => {
            update();
            if (mine === rate && win.showed) paintSaved('Не удалось сохранить', true);
            else warn('Не сохранено', name);
        });
    };

    /** Вернуть запись как была @param {Rate} rec @param {object} fields @param {() => void} [done] */
    const undo = async (rec, fields, done) => {
        const { id } = rec.anime;
        if (!await rec.restore(fields)) return warn('Не удалось вернуть', 'Попробуй ещё раз');
        PatchRate(id, { ...rec.data, id: rec.id, updatedAt: rec.updatedAt });
        MoveRate(id);
        done?.();
    };

    /** Аниме больше нет в списке @param {Rate} rec */
    const drop = ({ anime: { id } }) => {
        MoveRate(id, true);
        PatchRate(id, NO_RATE);
    };

    /** Аниме добавили в список: предложить убрать @param {Rate} rec */
    const added = (rec) => Island.show({
        tone: 'ok', icon: 'check', title: 'Добавлено в список', info: STATUS[rec.data.status], timeout: UNDO,
        actions: [{
            label: 'Убрать', quiet: true, run: async () => {
                rec.gone = true;
                if (!await rec.remove()) {
                    rec.gone = false;
                    return warn('Не удалось удалить', 'Попробуй ещё раз');
                }
                drop(rec);
                if (rec.data.status === 'completed') journal('reopen', rec);
            }
        }]
    });

    /** Окно закрыли или открыли в нём другое аниме: досохранить и разложить по вкладкам */
    const leave = async (rec, before) => {
        if (!rec || rec.gone) return;
        await rec.flush();
        if (rec.id === null) return;

        const { status } = rec.data;
        MoveRate(rec.anime.id);
        if (status === before.status) return;

        if (status === 'completed') journal('done', rec, { manual: true, final: true });
        if (!before.status) return added(rec);

        const { episodes, rewatches } = before;

        Island.show({
            tone: 'ok', icon: 'check', title: STATUS[status], info: `Было: ${STATUS[before.status]}`, timeout: UNDO,
            actions: [{
                label: 'Вернуть', quiet: true, run: () => undo(rec, { status: before.status, episodes, rewatches }, () => {
                    if (status === 'completed') journal('reopen', rec);
                })
            }]
        });
    };

    const remove = async () => {
        const rec = rate, name = rec.anime.russian || rec.anime.name;
        rec.gone = true;
        win.hide();

        if (!await rec.remove()) {
            rec.gone = false;
            return warn('Не удалось удалить', name);
        }

        const before = { ...rec.saved };
        drop(rec);
        // Удалили раньше, чем запись успела создаться
        if (!before.status) return;
        const past = journal('remove', rec, { ep: 0 });

        Island.show({
            tone: 'warn', icon: 'x', title: 'Удалено из списка', info: name, timeout: UNDO,
            actions: [{
                label: 'Вернуть', quiet: true, run: () => undo(rec, before, async () => {
                    rec.gone = false;
                    // Вместе с записью возвращаются и даты просмотра
                    const from = Math.max(0, ...Object.keys((await past)?.value?.journal?.archive ?? {}).map(Number));
                    if (from) journal('restore', rec, { ep: 0, from });
                })
            }]
        });
    };

    // ─── Действия ────────────────────────────────────────

    const note = NoteWindow({
        onsave: () => rate && paint(),
        onfail: () => warn('Заметка не сохранена', 'Текст остался в редакторе')
    });

    let opening = false;
    const openCollections = (btn) => {
        if (opening) return;
        opening = true;

        // Короткое ожидание не показываем, чтобы кнопка не мигала
        const wait = setTimeout(() => btn.setAttribute('aria-busy', 'true'), 120);
        const done = () => {
            clearTimeout(wait);
            btn.removeAttribute('aria-busy');
            opening = false;
        };
        import("../../../windows/collections/win.selector.js")
            .then(mod => mod.WCollectionSelector(Number(rate.anime.id), { onopen: done }))
            .then(done, done);
    };

    const ACTIONS = {
        close: () => win.hide(),
        status: (btn) => rate.setStatus(btn.dataset.v),
        note: () => note.open(rate),
        collections: openCollections,
        delete: () => askDelete(true),
        'delete-no': () => askDelete(false),
        'delete-yes': remove,
        lock: () => {
            setLock(!locked);
            new AnimeDB(String(rate.anime.id)).set('anime', 'lock', locked);
        },
        watch: async () => {
            // Страница просмотра читает запись с сервера
            await rate.flush();
            location.href = href;
        }
    };

    // Под замком нажатия на изменяемое не доходят до обработчиков
    root.addEventListener('click', (e) => {
        if (!locked || !e.target.closest('[data-lock]')) return;
        e.preventDefault();
        e.stopPropagation();

        const btn = q('[data-rs="lock"]');
        btn.classList.remove('-nudge');
        btn.offsetWidth;
        btn.classList.add('-nudge');
    }, true);

    root.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-rs], [data-re]');
        if (!btn || btn.disabled) return;
        if (btn.dataset.re) rate.change({ rewatches: Math.max(0, rate.data.rewatches + Number(btn.dataset.re)) });
        else ACTIONS[btn.dataset.rs](btn);
    });

    // «−» и «+»: нажатие — одна серия, удержание — подряд
    root.querySelectorAll('[data-step]').forEach((btn) => {
        const by = Number(btn.dataset.step);
        const step = () => rate.setEpisodes(rate.data.episodes + by);
        let timer = 0, held = false, x = 0, y = 0;

        const run = (ms) => {
            timer = setTimeout(() => {
                held = true;
                if (step()) run(REPEAT_FAST);
            }, ms);
        };
        btn.addEventListener('pointerdown', (e) => {
            held = false;
            x = e.clientX;
            y = e.clientY;
            if (!locked && !e.button) run(REPEAT);
        });
        // Палец повёл окно или содержимое
        btn.addEventListener('pointermove', (e) => {
            if (Math.hypot(e.clientX - x, e.clientY - y) > SLOP) clearTimeout(timer);
        });
        for (const type of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(type, () => clearTimeout(timer));
        btn.addEventListener('click', () => { if (!held) step(); held = false; });
        btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    input.addEventListener('focus', () => { if (!locked) input.select(); });
    input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '');
        input.style.setProperty('--n', String(Math.max(1, input.value.length)));
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
    input.addEventListener('blur', () => {
        if (!rate) return;
        if (input.value !== '') rate.setEpisodes(Number(input.value));
        paintInput();
    });

    UIScore.on('score', (score) => rate?.change({ score }));

    for (const event of ['sync', 'create', 'rename', 'remove', 'change', 'storage']) Collections.on(event, paintCollections);

    // Свернули или закрыли страницу: не ждём паузы перед отправкой
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') rate?.flush();
    });

    // ─── Окно ────────────────────────────────────────────

    const win = new TSheet(root, {
        size: 'tall',
        // Шапка, статус и серии, остальное — потянуть вверх
        start: () => [...root.querySelectorAll('.rs-eps, .rs-anons, .score-track')].find(e => e.offsetHeight),
        onhide: () => {
            if (root.contains(document.activeElement)) /** @type {HTMLElement} */ (document.activeElement).blur();
            advice.hide();
            leave(rate, was);
        }
    });

    /** Адрес карточки: в коллекции он помнит, откуда открыли аниме */
    let href = '';
    /** Аниме, которым окно заполнено, пока карточку держат */
    let ready = '';

    const open = (card) => {
        const { id } = card.dataset;
        if (!FindRate(id)) return;

        // На ПК страница рядом с панелью доступна: в открытом окне можно сменить аниме
        const swap = win.showed;
        if (swap && String(rate.anime.id) === id) return;
        if (swap) leave(rate, was);
        if (swap || ready !== id) fill(id);
        ready = '';

        href = card.getAttribute('href') || ACard.Url(id);
        win.anchor = card;
        win.show();
        advice.show();

        rate.refresh();
        loadNames(parseNote(splitNote(rate.data.text).text), id).then(() => rate && paint());
    };

    InitHold(CARDS, {
        peek: (card, ms) => {
            const { id } = card.dataset;
            if (!win.canPeek || !FindRate(id)) return;
            fill(id);
            ready = id;
            win.peek(PEEK, ms);
        },
        unpeek: () => {
            ready = '';
            win.unpeek();
        },
        open
    });
}
