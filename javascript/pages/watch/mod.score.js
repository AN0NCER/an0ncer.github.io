import { TEvents } from "./utils/util.event.js";

const ITEM_W = 60; // width of each item slot in px
const ITEM_G = 10; // gap in row items
const ROW_PAD = 4; // row side padding

const STEP = ITEM_W + ITEM_G;

/** За краем ряд тянется с сопротивлением */
const EDGE = 0.3;

/** С клавиатуры оценка сохраняется после остановки, мс */
const KEY_DELAY = 600;

const icon = (id, box) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true"><use href="#${id}"></use></svg>`;

export const UIScore = new class extends TEvents {
    #items = [null, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

    #labels = {
        10: 'Шедевр', 9: 'Отлично', 8: 'Очень хорошо', 7: 'Хорошо',
        6: 'Неплохо', 5: 'Средне', 4: 'Плохо', 3: 'Очень плохо',
        2: 'Ужасно', 1: 'Провал'
    }

    #colors = {
        10: '#3A8FFF', 9: '#3A8FFF', 8: '#2ECC8A', 7: '#2ECC8A',
        6: '#F5C842', 5: '#F5C842', 4: '#FF8C42', 3: '#FF8C42',
        2: '#FF4C4C', 1: '#FF4C4C'
    }

    #minX = -10 * STEP;

    /** Оценку нельзя менять */
    disabled = false;

    #state = {
        currentIdx: 0,
        shownIdx: -1,
        startIdx: 0,
        offsetX: 0,
        dragStart: null,
        dragBaseOff: 0,
        didDrag: false,
    };

    #keyTimer = null;

    #area;
    #row;
    #fc;
    #lbl;
    #track;

    constructor() {
        super();

        this.#area = document.getElementById('scrollArea');
        this.#row = document.getElementById('itemsRow');
        this.#fc = document.getElementById('fc');
        this.#lbl = document.getElementById('lbl');
        this.#track = this.#area.parentElement;

        // Recompute now that #items is set
        this.#minX = -(this.#items.length - 1) * STEP;

        this.#buildItems();
        this.#attachListeners();
        this.updateUI(0);
    }

    updateUI(idx, callback = false) {
        idx = this.#clamp(idx);
        this.#state.currentIdx = idx;
        this.#paint(idx);

        if (callback) {
            this.trigger("score", this.#items[idx] ?? 0);
        }
    }

    snapTo(idx, callback = false) {
        idx = this.#clamp(idx);
        this.#state.offsetX = -idx * STEP;
        this.#row.style.transition = 'transform .24s cubic-bezier(.2, .8, .2, 1)';
        this.#row.style.transform = `translateX(${this.#state.offsetX}px)`;
        this.updateUI(idx, callback);
    }

    setScore(score) {
        // Ряд держат пальцем или листают стрелками: оценка ещё выбирается
        if (this.#state.dragStart !== null || this.#keyTimer) return;

        if (score === 0 || score === null) {
            this.snapTo(0);
            return;
        }
        const idx = this.#items.indexOf(score);
        if (idx !== -1) this.snapTo(idx);
    }

    // ─── Private ─────────────────────────────────────────────
    #clamp(idx) {
        return Math.max(0, Math.min(this.#items.length - 1, idx));
    }

    #paint(idx) {
        if (idx === this.#state.shownIdx) return;

        const first = this.#state.shownIdx === -1;
        const val = this.#items[idx];
        const color = this.#colors[val] ?? '';

        this.#state.shownIdx = idx;

        this.#fc.classList.toggle('-empty', val === null);
        this.#fc.style.setProperty('--c', color);
        if (val === null) this.#fc.innerHTML = icon('i-star', 640);
        else this.#fc.textContent = val;

        this.#lbl.classList.toggle('-set', val !== null);
        this.#lbl.style.setProperty('--c', color);
        this.#lbl.textContent = val === null ? 'Проведите для выбора оценки' : this.#labels[val];

        [...this.#row.children].forEach((el, i) => el.classList.toggle('active', i === idx));

        this.#track.setAttribute('aria-valuenow', val ?? 0);
        this.#track.setAttribute('aria-valuetext', val === null ? 'Без оценки' : `${val}, ${this.#labels[val]}`);

        if (first) return;

        this.#fc.classList.remove('-bump');
        this.#fc.offsetWidth;
        this.#fc.classList.add('-bump');
    }

    #buildItems() {
        this.#items.forEach((val) => {
            const div = document.createElement('div');
            div.className = 'r-item';
            div.style.setProperty('--c', this.#colors[val] ?? '');
            div.innerHTML = val === null ? icon('i-ban', 24) : `<b>${val}</b><i></i>`;
            this.#row.appendChild(div);
        });

        this.#row.style.transform = 'translateX(0px)';
    }

    #attachListeners() {
        const on = (event, handler) => this.#area.addEventListener(event, handler.bind(this));

        on('pointerdown', this.#onPointerDown);
        on('pointermove', this.#onPointerMove);
        on('pointerup', this.#onPointerUp);
        on('pointercancel', this.#onPointerCancel);
        // Палец повёл окно
        on('ts-drag', this.#onPointerCancel);

        this.#track.addEventListener('keydown', this.#onKey.bind(this));
    }

    #onPointerDown(e) {
        if (this.disabled || e.button !== 0 || !e.isPrimary) return;

        const s = this.#state;

        s.startIdx = s.currentIdx;
        s.dragStart = e.clientX;
        s.dragBaseOff = s.offsetX;
        s.didDrag = false;

        this.#area.setPointerCapture(e.pointerId);
        this.#row.style.transition = 'none';
    }

    #onPointerMove(e) {
        const s = this.#state;
        if (s.dragStart === null) return;

        const dx = e.clientX - s.dragStart;
        if (Math.abs(dx) > 5) s.didDrag = true;
        if (!s.didDrag) return;

        let x = s.dragBaseOff + dx;
        if (x > 0) x *= EDGE;
        else if (x < this.#minX) x = this.#minX + (x - this.#minX) * EDGE;

        this.#row.style.transform = `translateX(${x}px)`;

        // Live-update label while dragging
        this.updateUI(Math.round(-x / STEP));
    }

    #onPointerUp(e) {
        const s = this.#state;
        if (s.dragStart === null) return;

        s.dragStart = null;

        if (!s.didDrag) {
            const tapX = e.clientX - this.#area.getBoundingClientRect().left;
            this.snapTo(Math.round((tapX - ROW_PAD - ITEM_W / 2 - s.offsetX) / STEP), true);
        } else {
            this.snapTo(s.currentIdx, true);
        }
    }

    #onPointerCancel() {
        if (this.#state.dragStart === null) return;

        this.#state.dragStart = null;
        this.snapTo(this.#state.startIdx);
    }

    /** Стрелки вправо и влево двигают ряд, вверх и вниз — меняют оценку, Delete убирает её */
    #onKey(e) {
        if (this.disabled) return;

        const idx = this.#state.currentIdx, last = this.#items.length - 1;

        const next = {
            ArrowRight: idx + 1,
            ArrowLeft: idx - 1,
            ArrowUp: idx === 0 ? last : Math.max(1, idx - 1),
            ArrowDown: idx === 0 ? 1 : idx + 1,
            Home: 1,
            End: last,
            Delete: 0,
            Backspace: 0
        }[e.key];

        if (next === undefined) return;

        e.preventDefault();
        this.snapTo(next);

        clearTimeout(this.#keyTimer);
        this.#keyTimer = setTimeout(() => {
            this.#keyTimer = null;
            this.updateUI(this.#state.currentIdx, true);
        }, KEY_DELAY);
    }
}();