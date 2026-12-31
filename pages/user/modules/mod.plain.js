import { failed, section } from "./mod.dom.js";

/**
 * Оформление и блоки не загрузились: сообщение вместо них
 * @param {HTMLElement} host
 * @param {ReturnType<import('./mod.source.js').profileSource>} source
 */
export function renderFailure(host, source) {
    const { node, draw } = section('hub');
    host.append(node);
    draw();

    source.hub.watch(({ data, error }) => {
        draw(data === undefined && error ? failed('Оформление и блоки не загрузились.', () => source.hub.retry()) : null);
    });
}
