import { UserRates } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { Island } from "/javascript/modules/tun.island.js";
import { resource } from "/javascript/modules/tun.resource.js";
import { icon } from "../header/header.icons.js";
import { el } from "./mod.dom.js";

/**
 * Аниме в списке того, кто смотрит профиль: круглая кнопка «Посмотрю», а если аниме уже в списке — значок статуса.
 */

/** @type {Map<string, HTMLElement>} */
const nodes = new Map();

const pick = (rate) => rate ? { status: rate.status, episodes: rate.episodes ?? 0 } : null;

const rateOf = (viewer, aid) => resource(`rate:${viewer}:${aid}`, {
    keep: 0,
    load: async () => {
        const [rate] = await shiki(() => UserRates.list({ user_id: viewer, target_id: aid, target_type: 'Anime' }).GET(true), { priority: 4 });
        return { data: pick(rate) };
    }
});

/** Значок и подпись статуса */
const STATUS = {
    planned: ['bookmark', 'Уже у вас в планах'],
    completed: ['check', 'Вы это посмотрели'],
    on_hold: ['pause', 'У вас отложено'],
    dropped: ['close', 'У вас брошено']
};

/** Нажать нельзя: статус здесь только виден */
function mark({ status, episodes }) {
    const [sign, text] = STATUS[status] ?? ['play', episodes > 0 ? `Вы тоже смотрите, серий: ${episodes}` : 'Вы тоже смотрите'];
    const node = el('span', { className: `now-rate -${status}`, title: text }, icon(sign));

    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', text);
    return node;
}

/**
 * @param {string} viewer
 * @param {number} aid
 */
export function planButton(viewer, aid) {
    const key = `${viewer}:${aid}`;
    if (nodes.has(key)) return nodes.get(key);

    const rate = rateOf(viewer, aid);
    const node = el('div', { className: 'now-plan' }, el('span', { className: 'now-rate blank' }));
    const note = el('p', { className: 'now-note' });
    const button = el('button', { type: 'button', className: 'button -plain -round', title: 'Добавить в «Посмотрю»' }, icon('bookmark'));

    note.setAttribute('role', 'status');
    button.setAttribute('aria-label', 'Добавить в «Посмотрю»');

    button.addEventListener('click', async () => {
        note.textContent = '';

        try {
            await rate.edit({ status: 'planned', episodes: 0 }, async () => {
                const saved = await shiki(() => UserRates.list().POST({
                    user_rate: { user_id: viewer, target_id: aid, target_type: 'Anime', status: 'planned' }
                }), { priority: 10 });

                return { data: pick(saved) };
            });

            Island.show({ tone: 'ok', icon: 'check', title: 'Добавлено', info: 'Аниме у вас в планах', timeout: 3000 });
        } catch (err) {
            console.error('[rate]', err);
            note.textContent = 'Не добавилось. Попробуйте ещё раз.';
        }
    });

    rate.watch(({ data }) => {
        // Неизвестно, есть ли аниме в списке: предлагать нечего
        node.hidden = data === undefined;
        node.replaceChildren(...data ? [mark(data)] : [button, note]);
    });

    nodes.set(key, node);
    return node;
}
