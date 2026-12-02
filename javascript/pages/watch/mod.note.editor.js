import { cleanName, mentionChip, parseNote, readNote, renderNote, spoilerBlock, stringifyNote, timeChip } from "./mod.note.js";

/**
 * Строка списка выбора
 * @typedef {Object} PickItem
 * @property {string} name
 * @property {string} [sub] - вторая строка
 * @property {string} [img] - картинка в кружке
 * @property {string | null} [poster] - постер вместо кружка; null — постера нет
 * @property {string} [mark] - текст в кружке, если картинки нет, и подпись клетки сетки;
 *   по умолчанию — инициалы
 * @property {string} [group] - заголовок группы; строки одной группы идут подряд
 * @property {boolean} [now] - то, что сейчас открыто в плеере
 * @property {() => HTMLElement} [chip] - метка, которая встанет в текст (для тегов)
 */

/** Устройство с экранной клавиатурой */
const TOUCH = '(hover: none) and (pointer: coarse)';

/** Наибольшая высота списка у строки, px */
const MENU_HEIGHT = 320;

/** Наибольшая высота списка над кнопкой, px */
const POP_HEIGHT = 400;

const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta'];

/** Невидимый знак: держит строку, в которую можно поставить курсор. При чтении заметки отбрасывается */
const SPOT = '\u200B';

/** @param {Node} node */
const elementOf = (node) => node.nodeType === 1 ? node : node.parentElement;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const escape = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const initials = (name) => name.split(/\s+/).map(w => w[0] ?? '').join('').slice(0, 2);

const icon = (id) => `<svg viewBox="0 0 640 640" aria-hidden="true"><use href="#${id}"></use></svg>`;

/**
 * Редактор заметки: текст с упоминаниями, моментами серии и спойлерами
 */
export class NoteEditor {
    /**
     * Открытый список выбора: упоминание, которое набирают, или тег с кнопки.
     * sheet — список открыт панелью вместо клавиатуры, auto — «@» поставила кнопка,
     * range — куда встанет тег, anchor — кнопка тега
     * @type {{list:PickItem[], idx:number, sheet:boolean, title?:string, sub?:string,
     *   layout?:string, anchor?:HTMLElement, node?:Text, at?:number, end?:number, q?:string,
     *   auto?:boolean, range?:Range} | null}
     */
    #mention = null;
    /** Упоминание, от которого отказались: список для него больше не открывается */
    #dismissed = null;
    /** @type {Range | null} */
    #lastRange = null;
    /**
     * Метка, выбранная Backspace или Delete: следующее стирание убирает её, набор заменяет.
     * back — курсор стоит после неё
     * @type {{chip:HTMLElement, back:boolean} | null}
     */
    #chosen = null;

    /**
     * @param {object} o
     * @param {HTMLElement} o.pane - экран редактора, относительно него ставится список
     * @param {HTMLElement} o.editor
     * @param {HTMLElement} o.menu - список персонажей
     * @param {() => PickItem[]} o.characters
     * @param {() => void} o.onChange
     * @param {(message:string) => void} [o.onHint]
     */
    constructor({ pane, editor, menu, characters, onChange, onHint = () => { } }) {
        this.pane = pane;
        this.editor = editor;
        this.menu = menu;
        this.characters = characters;
        this.onChange = onChange;
        this.onHint = onHint;

        this.#listen();
    }

    /** @param {string} raw */
    set(raw) {
        this.closeMenu();
        this.#release();
        this.#lastRange = null;
        this.#dismissed = null;
        renderNote(parseNote(raw), this.editor, true);
        this.#ensureTail();
        this.#mark();
    }

    /** @returns {string} */
    get() {
        return stringifyNote(readNote(this.editor));
    }

    focusEnd() {
        this.#caretEnd(this.editor);
    }

    blur() {
        this.closeMenu();
        this.#release();
        this.editor.blur();
    }

    closeMenu() {
        this.#mention = null;
        this.menu.hidden = true;
        this.#draft(null);
    }

    insertAt() {
        const r = this.#range();
        r.deleteContents();

        const node = document.createTextNode((this.#needsSpace(r) ? ' ' : '') + '@');
        r.insertNode(node);
        this.#caret(node, node.length);
        this.#dismissed = null;

        this.#changed();

        if (!this.#touch()) return this.#check();

        const at = this.#draftAt();
        if (at) this.#open(at, true, true);
    }

    /** @param {{ep:number, sec:number | null, dub:number | null}} moment */
    insertTime(moment) {
        const r = this.#range();
        r.deleteContents();
        this.#place(r, timeChip(moment, true));
    }

    /**
     * Тег с кнопки: открывает список и ставит выбранное на место курсора.
     * С экранной клавиатурой список открывается панелью снизу, иначе — над кнопкой
     * @param {object} o
     * @param {string} o.title
     * @param {string} [o.sub] - пояснение под заголовком
     * @param {PickItem[]} o.items
     * @param {string} o.empty - подсказка, когда выбирать не из чего
     * @param {HTMLElement} o.anchor - кнопка тега
     * @param {'rows' | 'cards' | 'grid'} [o.layout] - строки, строки с постером или сетка
     */
    pickTag({ title, sub, items, empty, anchor, layout = 'rows' }) {
        // Повторное нажатие на кнопку закрывает её список
        if (this.#mention?.anchor === anchor) return this.#cancel();

        if (!items.length) return this.onHint(empty);

        this.closeMenu();

        const range = this.#range().cloneRange();

        // Единственный вариант ставится без списка
        if (items.length === 1) {
            range.deleteContents();
            return this.#place(range, items[0].chip());
        }

        const sheet = this.#touch();
        const now = items.findIndex(c => c.now);

        this.#mention = { list: items, idx: sheet ? -1 : Math.max(now, 0), sheet, title, sub, layout, anchor, range };

        if (sheet) {
            if (this.editor.contains(document.activeElement)) document.activeElement.blur();
        } else if (!this.editor.contains(document.activeElement)) {
            // Стрелки и Enter выбирают из списка, пока курсор в тексте
            this.#focusAt(range.startContainer, range.startOffset);
        }

        this.#paint(true);
    }

    /** Выделенный текст уходит в спойлер; без выделения вставляется пустой */
    insertSpoiler() {
        const r = this.#range();
        const start = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode;

        if (start.closest('.sp')) return this.onHint('Курсор уже внутри спойлера');

        let children = [];

        if (!r.collapsed) {
            const box = document.createElement('div');
            box.append(r.extractContents());
            children = readNote(box).flatMap(n => n.t === 'spoiler' ? n.children : [n]);
        }

        const sp = spoilerBlock({ children }, true, true);
        r.insertNode(sp);

        const next = sp.nextSibling;
        if (next && next.nodeType === 3 && next.nodeValue.startsWith('\n')) next.nodeValue = next.nodeValue.slice(1);

        this.#ensureTail();
        this.#caretEnd(sp.querySelector('.sp-body'));
        this.#changed();
    }

    #touch() {
        return window.matchMedia(TOUCH).matches;
    }

    #listen() {
        const { editor, menu } = this;

        editor.addEventListener('input', (e) => {
            const chosen = this.#chosen;
            this.#release();

            // Набранное встаёт вплотную к выбранной метке и заменяет её
            if (chosen?.chip.isConnected && e.inputType !== 'insertParagraph' && e.inputType !== 'insertLineBreak') {
                chosen.chip.remove();
            }

            this.#changed();

            if (!this.#touch()) return this.#check();

            // С экранной клавиатурой список открывает только что набранная «@»
            const at = this.#draftAt();
            if (at && at.q === '') this.#open(at, true);
        });

        editor.addEventListener('keydown', (e) => {
            const m = this.#mention;

            if (!m) return this.#leaveSpoiler(e);
            if (m.sheet) return;

            const idx = this.#move(e.key);

            if (idx !== null) {
                e.preventDefault();
                m.idx = idx;
                this.#activate();
            } else if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                this.#pick(m.idx);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.#cancel();
            } else if (m.anchor && !MODIFIERS.includes(e.key)) {
                // Набор текста и перемещение курсора закрывают список тега
                this.closeMenu();
            }
        });

        // Первое стирание у метки выбирает её, второе убирает целиком:
        // сам браузер неделимый блок стирает не всегда
        editor.addEventListener('beforeinput', (e) => {
            if (!e.cancelable || !e.inputType.startsWith('delete')) return;

            if (this.#chosen) {
                e.preventDefault();
                return this.#removeChosen();
            }

            const back = e.inputType === 'deleteContentBackward';
            if (!back && e.inputType !== 'deleteContentForward') return;

            const chip = this.#chipAt(back, true);
            if (!chip) return;

            e.preventDefault();
            this.#choose(chip, back);
        });

        editor.addEventListener('focusout', () => this.#release());

        // Вернулись к тексту, не выбрав персонажа
        editor.addEventListener('focusin', () => {
            if (this.#mention?.sheet) this.#cancel(false);
        });

        editor.addEventListener('click', (e) => {
            const cover = e.target.closest('.sp-cover'), act = e.target.closest('[data-act]');

            if (cover) {
                cover.parentNode.dataset.open = '1';
                this.#caretEnd(cover.parentNode.querySelector('.sp-body'));
            } else if (act?.dataset.act === 'hide') {
                act.closest('.sp').dataset.open = '0';
            } else if (act) {
                this.#unwrap(act.closest('.sp'));
            }
        });

        document.addEventListener('selectionchange', () => {
            if (!editor.isConnected || editor.offsetParent === null) return;

            const s = getSelection();
            if (s.rangeCount && editor.contains(s.getRangeAt(0).commonAncestorContainer)) {
                this.#lastRange = s.getRangeAt(0).cloneRange();
            }

            // Курсор ушёл от выбранной метки
            if (this.#chosen && this.#chipAt(this.#chosen.back) !== this.#chosen.chip) this.#release();

            if (!this.#mention?.sheet && !this.#mention?.anchor && !this.#touch()) this.#check();
        });

        editor.parentNode.addEventListener('scroll', () => {
            if (this.#mention && !this.#mention.sheet) this.#paint(false);
        });

        editor.parentNode.addEventListener('click', (e) => this.#caretAtGap(e));

        // Нажатие на список не должно забирать курсор из текста
        const keep = (e) => e.preventDefault();
        menu.addEventListener('pointerdown', keep);
        menu.addEventListener('mousedown', keep);

        menu.addEventListener('click', (e) => {
            if (!this.#mention) return;

            const item = e.target.closest('[data-i]');
            if (item) this.#pick(Number(item.dataset.i));
            else if (e.target.closest('[data-plain]')) this.#cancel();
        });

        // Картинка не загрузилась — на её месте плашка без значка битого изображения
        menu.addEventListener('error', (e) => {
            const img = e.target;
            if (img.tagName !== 'IMG') return;

            const stub = document.createElement('span');
            stub.className = img.className;
            if (img.classList.contains('mm-poster')) stub.innerHTML = icon('i-film');

            img.replaceWith(stub);
        }, true);

        const popup = () => !!this.#mention?.anchor && !this.#mention.sheet;

        // Нажатие мимо списка тега закрывает его
        document.addEventListener('pointerdown', (e) => {
            if (popup() && !menu.contains(e.target) && !this.#mention.anchor.contains(e.target)) this.closeMenu();
        }, true);

        // Кнопка уехала из-под своего списка
        this.pane.addEventListener('scroll', (e) => {
            if (popup() && !menu.contains(e.target) && e.target !== editor.parentNode) this.closeMenu();
        }, true);

        window.addEventListener('resize', () => {
            if (popup()) this.closeMenu();
        });
    }

    #changed() {
        // Пробел за меткой здесь не возвращается: иначе метку в конце текста не стереть
        this.#ensureTail(false);
        this.#anchorCaret();
        this.#mark();
        this.onChange();
    }

    /** Подсказки пустого редактора и пустых спойлеров */
    #mark() {
        const { editor } = this;

        editor.classList.toggle('-empty', !editor.textContent.replaceAll(SPOT, '').trim() && !editor.querySelector('.sp, .chip'));
        editor.querySelectorAll('.sp-body').forEach((b) => {
            b.classList.toggle('-empty', !b.textContent.trim() && !b.querySelector('.chip'));
        });
    }

    /**
     * После спойлера и метки в конце должно быть место для курсора
     * @param {boolean} [chips] - ставить пробел и за меткой
     */
    #ensureTail(chips = true) {
        const { editor } = this;
        let last = editor.lastChild;

        // Пустой текстовый узел строки не даёт: курсор за спойлер с ним не поставить
        while (last && last.nodeType === 3 && !last.nodeValue) {
            last.remove();
            last = editor.lastChild;
        }

        if (!last || last.nodeType !== 1) return;

        if (last.classList.contains('sp')) editor.append(document.createElement('br'));
        else if (chips && last.classList.contains('chip')) editor.append(document.createTextNode(' '));
    }

    /**
     * Курсор вплотную к метке, но не в тексте: браузер на телефоне рисует его в углу поля.
     * Ставит рядом пустой текстовый узел и курсор в него
     */
    #anchorCaret() {
        const s = getSelection();
        if (!s.rangeCount || !s.isCollapsed) return;

        const node = s.anchorNode, offset = s.anchorOffset;
        if (node.nodeType !== 1 || !this.editor.contains(node)) return;

        const isChip = (n) => n?.nodeType === 1 && n.classList.contains('chip');
        const before = node.childNodes[offset - 1], after = node.childNodes[offset];

        if (!isChip(before) && !isChip(after)) return;

        const spot = document.createTextNode(SPOT);
        node.insertBefore(spot, after ?? null);
        this.#caret(spot, isChip(before) ? 1 : 0);
    }

    /**
     * Метка вплотную к курсору
     * @param {boolean} back - перед курсором, иначе после него
     * @param {boolean} [gap] - между меткой и курсором может стоять один пробел
     * @returns {HTMLElement | null}
     */
    #chipAt(back, gap = false) {
        const s = getSelection();
        if (!s.rangeCount || !s.isCollapsed) return null;

        const node = s.anchorNode, offset = s.anchorOffset;
        if (!this.editor.contains(node)) return null;

        const side = back ? 'previousSibling' : 'nextSibling';
        let near;

        if (node.nodeType === 3) {
            const text = (back ? node.nodeValue.slice(0, offset) : node.nodeValue.slice(offset)).replaceAll(SPOT, '');

            // Между курсором и меткой ещё есть текст
            if (text && !(gap && back && /^[  ]$/.test(text))) return null;

            near = node[side];
        } else {
            near = node.childNodes[back ? offset - 1 : offset];

            if (gap && back && near?.nodeType === 3 && /^[  ]$/.test(near.nodeValue.replaceAll(SPOT, ''))) {
                near = near.previousSibling;
            }
        }

        while (near && near.nodeType === 3 && !near.nodeValue.replaceAll(SPOT, '')) near = near[side];

        return near?.nodeType === 1 && near.classList.contains('chip') ? near : null;
    }

    /**
     * Выбирает метку и ставит курсор вплотную к ней: набранное встанет на её место
     * @param {HTMLElement} chip
     * @param {boolean} back - курсор после метки
     */
    #choose(chip, back) {
        this.#release();
        this.#chosen = { chip, back };
        chip.classList.add('-chosen');

        const near = back ? chip.nextSibling : chip.previousSibling;

        if (near?.nodeType === 3) this.#caret(near, back ? 0 : near.length);
        else {
            const spot = document.createTextNode(SPOT);
            chip[back ? 'after' : 'before'](spot);
            this.#caret(spot, back ? 0 : 1);
        }
    }

    #release() {
        this.#chosen?.chip.classList.remove('-chosen');
        this.#chosen = null;
    }

    /** Убирает выбранную метку, курсор остаётся на её месте */
    #removeChosen() {
        const { chip } = this.#chosen;
        this.#release();

        const prev = chip.previousSibling, next = chip.nextSibling;

        // Пробел за меткой лишний, если перед ней строка начинается или уже стоит пробел
        const open = !prev || prev.nodeName === 'BR' || (prev.nodeType === 3 && /(^|\s)$/.test(prev.nodeValue.replaceAll(SPOT, '')));
        if (open && next?.nodeType === 3 && /^[  ]/.test(next.nodeValue)) next.deleteData(0, 1);

        const spot = document.createTextNode(SPOT);
        chip.replaceWith(spot);
        this.#caret(spot, 1);

        this.#changed();
    }

    // ─── Выход из спойлера ───────────────────────────────────

    /**
     * Ставит курсор в текст заметки рядом со спойлером; если строки там нет, создаёт её
     * @param {HTMLElement} sp
     * @param {boolean} after - после спойлера, иначе перед ним
     */
    #caretBeside(sp, after) {
        const side = after ? 'nextSibling' : 'previousSibling';
        let node = sp[side];

        while (node && node.nodeType === 3 && !node.nodeValue) {
            const empty = node;
            node = node[side];
            empty.remove();
        }

        if (node?.nodeType === 3) return this.#focusAt(node, after ? 0 : node.length);

        if (after && node?.nodeName === 'BR') {
            return this.#focusAt(this.editor, [...this.editor.childNodes].indexOf(node));
        }

        const spot = document.createTextNode(SPOT);
        sp[after ? 'after' : 'before'](spot);
        this.#focusAt(spot, after ? 0 : 1);
    }

    /** Курсор в спойлере стоит на первой или последней строке */
    #atEdgeLine(body, caret, forward) {
        const edge = document.createRange();
        edge.selectNodeContents(body);
        edge.collapse(!forward);

        const a = caret.getClientRects()[0], b = edge.getClientRects()[0];

        if (a && b) return Math.abs(a.top - b.top) < a.height / 2;

        // Место курсора не измерить — судим по переносам строк до края
        const rest = document.createRange();
        rest.selectNodeContents(body);
        if (forward) rest.setStart(caret.startContainer, caret.startOffset);
        else rest.setEnd(caret.startContainer, caret.startOffset);

        return !rest.toString().includes('\n');
    }

    /**
     * Стрелка у края спойлера выводит курсор в текст заметки:
     * вложенное поле браузер сам не покидает
     */
    #leaveSpoiler(e) {
        const forward = e.key === 'ArrowDown' || e.key === 'ArrowRight';

        if (!forward && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft') return;
        if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;

        const s = getSelection();
        if (!s.rangeCount || !s.isCollapsed) return;

        const caret = s.getRangeAt(0);
        const body = elementOf(caret.startContainer)?.closest('.sp-body');

        if (!body || !this.editor.contains(body)) return;

        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            // Между курсором и краем не должно остаться ни текста, ни меток
            const rest = document.createRange();
            rest.selectNodeContents(body);
            if (forward) rest.setStart(caret.startContainer, caret.startOffset);
            else rest.setEnd(caret.startContainer, caret.startOffset);

            if (rest.toString().replaceAll(SPOT, '')) return;
        } else if (!this.#atEdgeLine(body, caret, forward)) {
            return;
        }

        e.preventDefault();
        this.#caretBeside(body.closest('.sp'), forward);
    }

    /**
     * Нажатие на свободное место поля ставит курсор в текст заметки:
     * над спойлером, между спойлерами или в конец
     */
    #caretAtGap(e) {
        const { editor } = this;

        if (e.target !== editor && e.target !== editor.parentNode) return;

        const s = getSelection();
        if (s.rangeCount && !s.isCollapsed) return;

        const spoilers = [...editor.children].filter(el => el.classList.contains('sp'));
        const below = spoilers.find(sp => sp.getBoundingClientRect().top > e.clientY);

        if (below) {
            let prev = below.previousSibling;
            while (prev && prev.nodeType === 3 && !prev.nodeValue) prev = prev.previousSibling;

            // Строки текста над спойлером нет — она появляется
            if (!prev || (prev.nodeType === 1 && prev.classList.contains('sp'))) return this.#caretBeside(below, false);
        }

        const at = s.rangeCount ? elementOf(s.anchorNode) : null;
        const inText = !!at && editor.contains(at) && !at.closest('.sp') && editor.contains(document.activeElement);

        // Браузер уже поставил курсор в текст
        if (inText) return;

        if (below) return this.#caretBeside(below, false);

        this.#ensureTail();
        this.#caretEnd(editor);
    }

    #caret(node, offset) {
        const r = document.createRange();
        r.setStart(node, offset);
        r.collapse(true);

        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
    }

    /** Ставит курсор и возвращает фокус полю, в котором он стоит */
    #focusAt(node, offset) {
        const host = (node.nodeType === 1 ? node : node.parentElement)
            ?.closest('[contenteditable]:not([contenteditable="false"])') ?? this.editor;

        host.focus({ preventScroll: true });
        this.#caret(node, offset);
    }

    #caretEnd(host) {
        host.focus({ preventScroll: true });

        const r = document.createRange();
        r.selectNodeContents(host);
        r.collapse(false);

        const last = host.lastChild;
        if (last && last.nodeName === 'BR') {
            r.setStartBefore(last);
            r.collapse(true);
        }

        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
    }

    /** Место вставки: курсор в редакторе, последний известный или конец текста */
    #range() {
        const s = getSelection();

        if (s.rangeCount) {
            const r = s.getRangeAt(0);
            if (this.editor.contains(r.commonAncestorContainer)) return r;
        }

        if (this.#lastRange && this.editor.contains(this.#lastRange.commonAncestorContainer)) {
            s.removeAllRanges();
            s.addRange(this.#lastRange);
            return this.#lastRange;
        }

        this.#caretEnd(this.editor);
        return getSelection().getRangeAt(0);
    }

    #needsSpace(r) {
        const c = r.startContainer, o = r.startOffset;

        if (c.nodeType === 3) return o > 0 && !/\s/.test(c.nodeValue[o - 1]);

        const prev = c.childNodes[o - 1];
        if (!prev) return false;
        if (prev.nodeType === 3) return !!prev.nodeValue && !/\s$/.test(prev.nodeValue);

        return prev.nodeType === 1 && prev.classList.contains('chip');
    }

    #place(r, chip) {
        const tail = document.createTextNode(' ');
        const frag = document.createDocumentFragment();

        if (this.#needsSpace(r)) frag.append(' ');
        frag.append(chip, tail);
        r.insertNode(frag);

        const next = tail.nextSibling;
        if (next && next.nodeType === 3 && next.nodeValue.startsWith(' ')) next.nodeValue = next.nodeValue.slice(1);

        this.#focusAt(tail, 1);
        this.#changed();
    }

    #unwrap(sp) {
        sp.replaceWith(...sp.querySelector('.sp-body').childNodes);
        this.#ensureTail();
        this.#changed();
    }

    // ─── Упоминания ──────────────────────────────────────────

    /** Подсвечивает набираемое имя */
    #draft(range) {
        if (!window.Highlight || !CSS.highlights) return;

        if (range) CSS.highlights.set('mention-draft', new Highlight(range));
        else CSS.highlights.delete('mention-draft');
    }

    #draftRange() {
        const r = document.createRange();
        r.setStart(this.#mention.node, this.#mention.at);
        r.setEnd(this.#mention.node, this.#mention.end);
        return r;
    }

    /**
     * «@» с началом имени перед курсором
     * @returns {{node:Text, at:number, end:number, q:string} | null}
     */
    #draftAt() {
        const s = getSelection();
        const n = s.anchorNode;

        if (!s.rangeCount || !s.isCollapsed || !n || n.nodeType !== 3 || !this.editor.contains(n)) return null;

        const before = n.nodeValue.slice(0, s.anchorOffset);
        const m = before.match(/(?:^|[\s(«"])@([^\s@\[\]]{0,20})$/);

        if (!m) {
            this.#dismissed = null;
            return null;
        }

        const at = before.length - m[1].length - 1;
        if (this.#dismissed?.node === n && this.#dismissed.at === at) return null;

        return { node: n, at, end: s.anchorOffset, q: m[1] };
    }

    /** Список у строки: открывается и сужается по мере набора */
    #check() {
        const at = this.#draftAt();

        if (at) this.#open(at, false);
        else this.closeMenu();
    }

    /**
     * @param {{node:Text, at:number, end:number, q:string}} at
     * @param {boolean} sheet - панелью вместо клавиатуры
     * @param {boolean} [auto] - «@» поставила кнопка
     */
    #open(at, sheet, auto = false) {
        const q = at.q.toLowerCase();
        const list = this.characters()
            .filter(c => !q || c.name.toLowerCase().split(/\s+/).some(w => w.startsWith(q)));

        if (!list.length) return this.closeMenu();

        const prev = this.#mention;
        const same = !!prev && prev.q === at.q && prev.sheet === sheet;

        this.#mention = { ...at, list, sheet, auto, idx: same ? Math.min(prev.idx, list.length - 1) : 0 };

        // Клавиатура уходит, пока выбирают персонажа
        if (sheet && this.editor.contains(document.activeElement)) document.activeElement.blur();

        this.#paint(!same);
    }

    /** Строки, клетки и заголовок открытого списка */
    #markup() {
        const m = this.#mention;
        let body = '';

        if (m.layout === 'grid') {
            body = '<div class="mm-grid">' + m.list.map((c, i) =>
                `<button type="button" class="mm-cell${c.now ? ' -now' : ''}" role="option" data-i="${i}" aria-label="${escape(c.name)}">${escape(c.mark ?? c.name)}</button>`
            ).join('') + '</div>';
        } else {
            let group = null;

            m.list.forEach((c, i) => {
                if (c.group && c.group !== group) {
                    group = c.group;
                    body += `<div class="mm-group">${escape(group)}</div>`;
                }

                let picture;

                if ('poster' in c) {
                    picture = c.poster
                        ? `<img class="mm-poster" src="${escape(c.poster)}" alt="" loading="lazy">`
                        : `<span class="mm-poster">${icon('i-film')}</span>`;
                } else {
                    picture = c.img
                        ? `<img class="mm-ava" src="${escape(c.img)}" alt="" loading="lazy">`
                        : `<span class="mm-ava">${escape(c.mark ?? initials(c.name))}</span>`;
                }

                body += `<button type="button" class="mm-item${c.now ? ' -now' : ''}" role="option" data-i="${i}">${picture}<span class="mm-text"><span>${escape(c.name)}</span>`
                    + (c.sub ? `<small>${escape(c.sub)}</small>` : '') + '</span></button>';
            });
        }

        // У панели заголовок есть всегда, у списка над кнопкой — когда его не заменяют группы
        const titled = m.sheet || (m.anchor && (m.layout === 'grid' || !m.list[0].group));

        const top = titled
            ? `<div class="mm-top"><span class="mm-title"><b>${escape(m.title ?? 'Кого упомянуть')}</b>`
            + (m.sub ? `<small>${escape(m.sub)}</small>` : '') + '</span>'
            + (m.sheet ? '<button type="button" class="mm-close" data-plain>Отмена</button>' : '') + '</div>'
            : '';

        const plain = !m.sheet && m.q
            ? `<button type="button" class="mm-plain" data-plain>${icon('i-plus')}<span>Просто текст «${escape(m.q)}»</span></button>`
            : '';

        return `${top}<div class="mm-list">${body}</div>${plain}`;
    }

    /** @param {boolean} render - список изменился, а не только место */
    #paint(render) {
        const m = this.#mention, { menu } = this;

        if (render) menu.innerHTML = this.#markup();

        menu.classList.toggle('-sheet', m.sheet);
        menu.classList.toggle('-pop', !m.sheet && !!m.anchor);
        menu.dataset.layout = m.layout ?? 'rows';
        menu.style.cssText = '';
        menu.hidden = false;
        this.#draft(m.range ? null : this.#draftRange());

        if (!m.sheet) {
            if (m.anchor) this.#placeAbove(m.anchor);
            else this.#placeAtDraft();

            this.#activate();
        }

        // Открытое в плеере сразу на виду
        const now = render && menu.querySelector('.-now');
        if (now) this.#reveal(now, true);
    }

    /** Список встаёт над строкой с «@», если там хватает места, иначе под ней */
    #placeAtDraft() {
        const { menu, pane } = this;
        const r = this.#draftRange();
        const rc = r.getClientRects()[0] || r.getBoundingClientRect();
        const pr = pane.getBoundingClientRect();
        const above = rc.top - pr.top - 16, below = pr.bottom - rc.bottom - 16;

        menu.style.maxHeight = `${MENU_HEIGHT}px`;
        const up = above >= Math.min(menu.offsetHeight, 220) || above >= below;
        menu.style.maxHeight = `${clamp(up ? above : below, 120, MENU_HEIGHT)}px`;

        menu.style.top = `${up ? rc.top - pr.top - menu.offsetHeight - 8 : rc.bottom - pr.top + 8}px`;
        menu.style.left = `${clamp(rc.left - pr.left - 12, 10, pr.width - menu.offsetWidth - 10)}px`;
    }

    /** Список тега встаёт над своей кнопкой */
    #placeAbove(anchor) {
        const { menu, pane } = this;
        const ar = anchor.getBoundingClientRect(), pr = pane.getBoundingClientRect();

        menu.style.maxHeight = `${clamp(ar.top - pr.top - 22, 120, POP_HEIGHT)}px`;
        menu.style.top = `${ar.top - pr.top - menu.offsetHeight - 10}px`;
        menu.style.left = `${clamp(ar.left - pr.left, 10, pr.width - menu.offsetWidth - 10)}px`;
    }

    /**
     * Строка, на которую клавиша переводит выбор
     * @returns {number | null} null — клавиша список не листает
     */
    #move(key) {
        const m = this.#mention, n = m.list.length;

        if (m.layout !== 'grid') {
            if (key !== 'ArrowDown' && key !== 'ArrowUp') return null;

            return (m.idx + (key === 'ArrowDown' ? 1 : -1) + n) % n;
        }

        const cells = [...this.menu.querySelectorAll('.mm-cell')];
        const wrap = cells.findIndex(c => c.offsetTop !== cells[0].offsetTop);
        const cols = wrap < 0 ? n : wrap;
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[key];

        if (!step) return null;

        const next = m.idx + step;
        return next < 0 || next >= n ? m.idx : next;
    }

    /** Отмечает строку, которую выберет Enter */
    #activate() {
        const { idx } = this.#mention;

        this.menu.querySelectorAll('[data-i]').forEach((el, i) => {
            el.classList.toggle('-active', i === idx);
            el.setAttribute('aria-selected', String(i === idx));
            if (i === idx) this.#reveal(el);
        });
    }

    /** Прокручивает список к строке; прокрутку окна не трогает */
    #reveal(el, center = false) {
        const list = this.menu.querySelector('.mm-list');
        const lr = list.getBoundingClientRect(), er = el.getBoundingClientRect();
        // Заголовок группы прилипает к верху списка и закрывает первую строку
        const head = list.querySelector('.mm-group')?.offsetHeight ?? 0;

        if (center) list.scrollTop += er.top - lr.top - (lr.height - er.height) / 2;
        else if (er.top < lr.top + head) list.scrollTop += er.top - lr.top - head;
        else if (er.bottom > lr.bottom) list.scrollTop += er.bottom - lr.bottom;
    }

    #pick(i) {
        const m = this.#mention, c = m.list[i];
        const r = m.range ?? this.#draftRange();

        this.closeMenu();
        r.deleteContents();
        this.#place(r, m.range ? c.chip() : mentionChip({ name: cleanName(c.name) }, true));
    }

    /**
     * Персонажа не выбрали: набранное остаётся текстом, «@» от кнопки убирается
     * @param {boolean} [refocus] - вернуть курсор в текст после панели
     */
    #cancel(refocus = true) {
        const m = this.#mention;
        if (!m) return;

        // Тег не выбрали — после панели курсор возвращается на место
        if (m.range) {
            this.closeMenu();

            if (refocus && m.sheet) {
                const { startContainer, startOffset } = m.range;
                this.#focusAt(startContainer, startOffset);
            }
            return;
        }

        if (m.sheet && m.auto) {
            const r = this.#draftRange();

            this.closeMenu();
            r.deleteContents();
            this.#changed();

            if (refocus) this.#focusAt(m.node, m.at);
            return;
        }

        this.#dismissed = { node: m.node, at: m.at };
        this.closeMenu();

        if (m.sheet && refocus) this.#focusAt(m.node, m.end);
    }
}
