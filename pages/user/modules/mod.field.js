import { el } from "./mod.dom.js";

/**
 * Поле для текста со счётчиком знаков
 * @param {{ label: string, max: number, rows: number, hint: string }} options
 */
export function textField({ label, max, rows, hint }) {
    const count = el('span');
    const field = el('textarea', { rows, placeholder: hint });
    const node = el('label', { className: 'lk-field ch-why' }, el('span', {}, label, count), field);

    // Как на сервере: эмодзи — один знак
    const size = () => [...field.value.trim()].length;

    const draw = () => {
        count.textContent = `${size()} из ${max}`;
        count.classList.toggle('-over', size() > max);
    };

    field.addEventListener('input', draw);
    draw();

    return {
        node, field,
        get value() { return field.value.trim(); },
        set value(text) { field.value = text; draw(); },
        get fits() { return size() <= max; }
    };
}

/** Почему не сохранилось: сервер объяснил или нет связи */
export const reason = (err) => err?.errors?.length
    ? err.errors.map((x) => x.msg).join(' ')
    : 'Не сохранилось. Проверьте связь и попробуйте ещё раз.';
