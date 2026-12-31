import { el } from "./mod.dom.js";

/**
 * Куда встают блоки: телефон — один столбец, планшет — сетка в две колонки,
 * ПК — широкая колонка и боковые: одна справа, а где помещается — слева и справа.
 */

const TABLET = matchMedia('(min-width: 700px)');
const DESKTOP = matchMedia('(min-width: 1100px)');
/** Уже — широкой колонке осталось бы меньше 680px */
const THREE = matchMedia('(min-width: 1440px)');

/** Боковые колонки есть: блоки двигают внутри своей */
export const hasSides = () => DESKTOP.matches;

/** Поставить по порядку, не трогая то, что уже на месте: лента внутри не должна отмотаться */
function fill(box, nodes) {
    nodes.forEach((node, i) => {
        if (box.children[i] !== node) box.insertBefore(node, box.children[i] ?? null);
    });
}

export function createColumns() {
    const main = el('div', { className: 'colm' });
    const left = el('div', { className: 'colm' });
    const right = el('div', { className: 'colm' });
    const node = el('div', { className: 'colms' }, main);

    /** @type {{ node: HTMLElement, wide: boolean }[]} */
    let list = [];

    function draw() {
        // Скрытый у гостя пустой блок места не занимает
        const seen = list.filter((x) => !x.node.hidden);
        const wide = seen.filter((x) => x.wide);
        const slim = seen.filter((x) => !x.wide);

        const sides = !DESKTOP.matches || wide.length === 0 ? 0 : Math.min(slim.length, THREE.matches ? 2 : 1);
        const pairs = sides === 0 && TABLET.matches && slim.length > 1;
        // Узкому без пары — вся ширина
        const alone = pairs && slim.length % 2 === 1 ? slim.at(-1) : null;

        node.className = `colms -sides-${sides}`;
        main.classList.toggle('-pairs', pairs);

        for (const x of list) x.node.classList.toggle('-slim', !x.wide && x !== alone && (sides > 0 || pairs));

        const nodes = (items) => items.map((x) => x.node);
        const inMain = sides === 0 ? list : list.filter((x) => x.wide || x.node.hidden);

        fill(node, [[main], [main, right], [left, main, right]][sides]);
        fill(main, nodes(inMain));
        if (sides === 1) fill(right, nodes(slim));
        if (sides === 2) {
            fill(left, nodes(slim.filter((_, i) => i % 2 === 0)));
            fill(right, nodes(slim.filter((_, i) => i % 2 === 1)));
        }

        for (const x of [left, right]) if (x.children.length === 0) x.remove();
    }

    for (const media of [TABLET, DESKTOP, THREE]) media.addEventListener('change', draw);

    return {
        node,
        /** @param {typeof list} next - все блоки по порядку */
        place(next) { list = next; draw(); }
    };
}
