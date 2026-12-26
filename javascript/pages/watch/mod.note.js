/**
 * Заметка к аниме: разбор текста, сборка обратно и отрисовка.
 *
 * Разметка в тексте:
 *   @[Имя]            — упоминание персонажа
 *   [e5 12:31 d610]   — момент серии: эпизод, время и озвучка (время и озвучка необязательны)
 *   [d610]            — озвучка
 *   [a63382]          — аниме
 *   [s123]            — студия
 *   ||текст||         — спойлер
 */

/** Сколько знаков текста можно сохранить */
export const NOTE_LIMIT = 2000;

/** Метка синхронизации в заметке списка */
export const NOTE_TAG = /\[tunime-sync:(\d+):(\d+):"(.+?)"]/;

/**
 * Отделяет от заметки метку синхронизации
 * @param {string | null | undefined} raw
 */
export function splitNote(raw) {
    let text = String(raw ?? '').replace(/\r\n?/g, '\n');
    let footer = '';

    const match = text.match(NOTE_TAG);
    if (match) {
        footer = match[0];
        text = text.replace(match[0], '');
    }

    return { text: text.trim(), footer };
}

export const joinNote = (text, footer) => footer ? `${text}\r\n${footer}`.trim() : text;

/**
 * @typedef {'dub' | 'anime' | 'studio'} RefKind
 *
 * @typedef {{t:'text', v:string}
 *   | {t:'mention', name:string}
 *   | {t:'time', ep:number, sec:number | null, dub:number | null}
 *   | {t:'ref', kind:RefKind, id:number}
 *   | {t:'spoiler', children:NoteNode[]}} NoteNode
 */

const TOKEN = String.raw`@\[([^\[\]\n]{1,64})\]|\[e(\d{1,4})(?: (\d{1,3}(?::\d\d){1,2}))?(?: d(\d{1,9}))?\]|\[([ads])(\d{1,9})\]|\|\|([\s\S]+?)\|\|`;

/** Буква в разметке ↔ вид ссылки */
const REF = { d: 'dub', a: 'anime', s: 'studio' };
const REF_LETTER = { dub: 'd', anime: 'a', studio: 's' };

const REF_ICON = { dub: 'i-microphone', anime: 'i-film', studio: 'i-clapperboard' };
const REF_NAME = { dub: 'Озвучка', anime: 'Аниме', studio: 'Студия' };

const pad = (n) => String(n).padStart(2, '0');

/** @type {(kind:RefKind, id:number) => (string | null | undefined)} */
let resolve = () => null;

/**
 * Задаёт, откуда брать названия озвучек, аниме и студий по их id
 * @param {(kind:RefKind, id:number) => (string | null | undefined)} fn
 */
export function setNoteNames(fn) {
    resolve = fn;
}

/**
 * @param {number} sec
 * @returns {string} «12:31» или «1:02:05»
 */
export function formatTime(sec) {
    sec = Math.max(0, Math.floor(sec) || 0);
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** @param {string} time - «12:31» или «1:02:05» */
function parseTime(time) {
    return time.split(':').reduce((sec, part) => sec * 60 + Number(part), 0);
}

/**
 * Подпись момента: «Эп. 5 - 12:31», без времени — «Эп. 5»
 * @param {{ep:number, sec?:number | null}} moment
 */
export function timeLabel({ ep, sec }) {
    return sec == null ? `Эп. ${ep}` : `Эп. ${ep} - ${formatTime(sec)}`;
}

/** Имя персонажа без знаков, которые ломают разметку */
export function cleanName(name) {
    return String(name ?? '').replace(/[\[\]\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 64);
}

/**
 * @param {string} raw
 * @returns {NoteNode[]}
 */
export function parseNote(raw) {
    const re = new RegExp(TOKEN, 'g'), out = [];
    let i = 0, m, afterBlock = false;

    // Спойлер — блок: перенос строки рядом с ним в тексте лишний
    const text = (t, beforeBlock) => {
        if (afterBlock) t = t.replace(/^\n/, '');
        if (beforeBlock) t = t.replace(/\n$/, '');
        if (t) out.push({ t: 'text', v: t });
    };

    raw = String(raw ?? '').replace(/\r\n?/g, '\n');

    while ((m = re.exec(raw))) {
        const isBlock = m[7] !== undefined;
        text(raw.slice(i, m.index), isBlock);
        afterBlock = false;

        if (m[1] !== undefined) {
            out.push({ t: 'mention', name: m[1] });
        } else if (m[2] !== undefined) {
            out.push({
                t: 'time',
                ep: Number(m[2]),
                sec: m[3] === undefined ? null : parseTime(m[3]),
                dub: m[4] === undefined ? null : Number(m[4])
            });
        } else if (m[5] !== undefined) {
            out.push({ t: 'ref', kind: REF[m[5]], id: Number(m[6]) });
        } else {
            out.push({ t: 'spoiler', children: parseNote(m[7]) });
            afterBlock = true;
        }

        i = re.lastIndex;
    }

    text(raw.slice(i), false);
    return out;
}

/**
 * @param {NoteNode[]} ast
 * @returns {string}
 */
export function stringifyNote(ast) {
    let s = '', afterBlock = false;

    const add = (v) => {
        if (afterBlock) {
            v = v.replace(/^[ \t]*\n?/, '');
            if (!v) return;
            s += '\n';
            afterBlock = false;
        }
        s += v;
    };

    for (const n of ast) {
        if (n.t === 'text') add(n.v);
        else if (n.t === 'mention') add(`@[${cleanName(n.name)}]`);
        else if (n.t === 'time') add(`[e${n.ep}${n.sec == null ? '' : ` ${formatTime(n.sec)}`}${n.dub ? ` d${n.dub}` : ''}]`);
        else if (n.t === 'ref') add(`[${REF_LETTER[n.kind]}${n.id}]`);
        else {
            // Внутри спойлера своих спойлеров нет
            const inner = stringifyNote(n.children).replace(/\|\|/g, '');
            if (!inner) continue;
            s = s.replace(/[ \t]*\n?$/, '');
            s += `${s ? '\n' : ''}||${inner}||`;
            afterBlock = true;
        }
    }

    return s.trim();
}

const icon = (id) => `<svg viewBox="0 0 640 640" aria-hidden="true"><use href="#${id}"></use></svg>`;

/** Блок редактируется как простой текст; где такого режима нет — как обычный */
export function makeEditable(node) {
    node.contentEditable = 'plaintext-only';
    if (node.contentEditable !== 'plaintext-only') node.contentEditable = 'true';
}

/**
 * Метка в тексте. В редакторе она неделима, в готовой заметке — нажимается
 * @param {string} cls
 * @param {boolean} edit
 */
function chip(cls, edit) {
    const el = document.createElement('span');
    el.className = `chip ${cls}`;

    if (edit) el.contentEditable = 'false';
    else {
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
    }

    return el;
}

export function mentionChip(node, edit) {
    const el = chip('chip-mention', edit);
    el.dataset.name = node.name;
    el.textContent = `@${node.name}`;
    return el;
}

export function timeChip(node, edit) {
    const el = chip('chip-time', edit);
    const dub = node.dub ? resolve('dub', node.dub) : null;

    el.dataset.ep = node.ep;
    if (node.sec != null) el.dataset.sec = node.sec;
    if (node.dub) el.dataset.dub = node.dub;

    el.innerHTML = icon('i-play');
    el.append(timeLabel(node) + (dub ? ` · ${dub}` : ''));
    return el;
}

export function refChip(node, edit) {
    const el = chip('chip-ref', edit);

    el.dataset.kind = node.kind;
    el.dataset.id = node.id;

    el.innerHTML = icon(REF_ICON[node.kind]);
    el.append(resolve(node.kind, node.id) || `${REF_NAME[node.kind]} ${node.id}`);
    return el;
}

export function spoilerBlock(node, edit, open = false) {
    const el = document.createElement('div');
    el.className = 'sp';
    el.dataset.open = open ? '1' : '0';
    if (edit) el.contentEditable = 'false';

    el.innerHTML = `<button type="button" class="sp-cover">${icon('i-eye-slash')}<span>Спойлер - нажмите, чтобы показать</span></button>`
        + `<div class="sp-head"><span class="sp-title">${icon('i-eye')}Спойлер</span><span class="sp-actions">`
        + (edit ? '<button type="button" class="sp-pill" data-act="unwrap">Убрать</button>' : '')
        + '<button type="button" class="sp-pill" data-act="hide">Скрыть</button></span></div><div class="sp-body"></div>';

    const body = el.lastChild;

    if (edit) {
        makeEditable(body);
        body.dataset.placeholder = 'Текст спойлера';
    }

    renderNote(node.children, body, edit);
    return el;
}

/**
 * @param {NoteNode[]} ast
 * @param {HTMLElement} host
 * @param {boolean} [edit] - для редактора: метки и спойлеры не разбиваются курсором
 */
export function renderNote(ast, host, edit = false) {
    host.textContent = '';

    for (const n of ast) {
        host.append(
            n.t === 'text' ? document.createTextNode(n.v)
                : n.t === 'mention' ? mentionChip(n, edit)
                    : n.t === 'time' ? timeChip(n, edit)
                        : n.t === 'ref' ? refChip(n, edit)
                            : spoilerBlock(n, edit));
    }
}

/**
 * Читает заметку из разметки редактора
 * @param {HTMLElement} host
 * @returns {NoteNode[]}
 */
export function readNote(host) {
    const out = [];

    const text = (t) => {
        if (!t) return;
        const last = out[out.length - 1];
        if (last && last.t === 'text') last.v += t;
        else out.push({ t: 'text', v: t });
    };

    host.childNodes.forEach((n) => {
        if (n.nodeType === 3) return text(n.nodeValue.replace(/​/g, ''));
        if (n.nodeType !== 1) return;

        const data = n.dataset;

        if (n.tagName === 'BR') text('\n');
        else if (n.classList.contains('chip-mention')) out.push({ t: 'mention', name: data.name });
        else if (n.classList.contains('chip-time')) {
            out.push({
                t: 'time',
                ep: Number(data.ep),
                sec: data.sec === undefined ? null : Number(data.sec),
                dub: data.dub === undefined ? null : Number(data.dub)
            });
        }
        else if (n.classList.contains('chip-ref')) out.push({ t: 'ref', kind: data.kind, id: Number(data.id) });
        else if (n.classList.contains('sp')) out.push({ t: 'spoiler', children: readNote(n.querySelector('.sp-body')) });
        else {
            // Браузер может обернуть строку в свой блок
            if (out.length) text('\n');
            readNote(n).forEach(x => x.t === 'text' ? text(x.v) : out.push(x));
        }
    });

    return out;
}
