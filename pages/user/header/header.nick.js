import { el } from "../modules/mod.dom.js";

/** Ник с эффектом: «Волна» двигает буквы по одной, «Помехи» берут текст из data-text */
export function fillNick(node, name, effect) {
    node.dataset.text = name;
    node.replaceChildren(...effect === 'wave' ? [...name].map((x, i) => {
        const letter = el('span', { textContent: x });
        letter.style.setProperty('--i', i);
        return letter;
    }) : [name]);
}
