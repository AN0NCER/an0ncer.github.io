import { el } from "/javascript/modules/tun.dom.js";

/**
 * Описание с Shikimori: разметка в квадратных скобках превращается в элементы, всё остальное — текст.
 */

const TAG = /\[(\/?)([a-z]+\d?|\*)(?:[= ]([^\]]*))?\]|\[\[([^\]]+)\]\]/gi;

const BOLD = new Set(['b', 'h1', 'h2', 'h3', 'h4', 'h5']);

/** Содержимое не показываем */
const HIDDEN = new Set(['img', 'image', 'poster', 'video', 'entry', 'comment']);

/** Просто текст внутри */
const PLAIN = new Set(['i', 'u', 's', 'url', 'quote', 'list', 'center', 'right', 'size', 'color', 'div', 'span', 'p', 'person', 'manga', 'ranobe', 'user', 'source', 'code']);

const ID = /^\d+/;

/** @returns {{ node: HTMLElement, into: HTMLElement } | null} into — куда идёт содержимое; null — не разметка */
function open(name, value, onCharacter) {
    const id = Number(value?.match(ID)?.[0] ?? 0);
    const same = (node) => ({ node, into: node });

    if (name === 'character' && id) {
        const node = el('button', { type: 'button', className: 'chw-link' });
        node.addEventListener('click', () => onCharacter(id, node.textContent));
        return same(node);
    }
    if (name === 'anime' && id) return same(el('a', { className: 'chw-link', href: `/watch.html?id=${id}` }));
    if (name === 'spoiler') {
        const into = el('div');
        const label = value?.trim() || 'Спойлер';
        return { node: el('details', {}, el('summary', { textContent: label[0].toUpperCase() + label.slice(1) }), into), into };
    }
    if (HIDDEN.has(name)) return { node: document.createComment(''), into: el('span') };
    if (BOLD.has(name)) return same(el('b', { className: name === 'b' ? '' : 'chw-h' }));
    if (PLAIN.has(name) || name === 'character' || name === 'anime') return same(el('span'));
    return null;
}

/**
 * @param {string} text
 * @param {(id: number, name: string) => void} onCharacter - нажали на другого персонажа
 */
export function describe(text, onCharacter) {
    const root = el('div');
    const stack = [{ name: '', into: root }];
    const top = () => stack.at(-1).into;

    const source = text.replace(/\r/g, '').replace(/(\[\/?(?:h\d|spoiler|quote|list)[^\]]*\])\n+/gi, '$1').replace(/\n{3,}/g, '\n\n').trim();
    let from = 0;

    for (const match of source.matchAll(TAG)) {
        const [raw, end, tag, value, plain] = match;
        const name = tag?.toLowerCase();

        top().append(source.slice(from, match.index));
        from = match.index + raw.length;

        if (plain) {
            top().append(plain);
        } else if (name === 'br' || name === 'hr') {
            top().append('\n');
        } else if (name === '*') {
            top().append('• ');
        } else if (end) {
            // Лишний закрывающий тег ничего не закрывает
            const at = stack.findLastIndex((x) => x.name === name);
            if (at > 0) stack.length = at;
        } else {
            const made = open(name, value, onCharacter);
            if (!made) {
                top().append(raw);
                continue;
            }
            top().append(made.node);
            stack.push({ name, into: made.into });
        }
    }

    top().append(source.slice(from));
    return root;
}
