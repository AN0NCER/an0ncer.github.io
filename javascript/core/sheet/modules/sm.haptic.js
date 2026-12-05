// Haptic — короткий отклик, когда окно отпустили и оно встаёт на место (настройка winhaptic).
// Android — navigator.vibrate. В Safari на iPhone vibrate нет: отклик даёт переключатель
// <input type="checkbox" switch> (iOS 18+), и только внутри касания — поэтому отклик в момент,
// когда палец отпустил окно, а не когда окно доехало.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

const VIBRATE_MS = 8;

/** Отклик устройства; ничего не делает, если его нет */
export function tick() {
    if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(VIBRATE_MS);
        return;
    }

    const label = document.createElement('label');
    label.ariaHidden = 'true';
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    label.remove();
}

export class Haptic extends Module {
    /** Окно тянули пальцем в этом касании */
    #armed = false;

    constructor(win, opts = {}) {
        super(win, { id: 'haptic', ...opts });
    }

    on() {
        const win = this.win;
        this.listen('move', () => {
            if (win.dragging) this.#armed = true;
        });
        // Модуль жестов уже отпустил окно (он подключён раньше): закрытие — без отклика
        this.addEventListener(win.panel, 'touchend', () => this.#release());
        this.addEventListener(win.panel, 'touchcancel', () => { this.#armed = false; });
    }

    #release() {
        const win = this.win;
        const armed = this.#armed;
        this.#armed = false;
        if (!armed || !win.showed || !win.cfg.haptic) return;
        tick();
    }
}

TSheet.register(Haptic, { id: 'haptic' });
