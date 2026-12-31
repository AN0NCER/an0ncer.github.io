/** Тексты людей вставляются только как текст, не как разметка */
export function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.flat().filter((x) => x !== null && x !== undefined && x !== ''));
    return node;
}
