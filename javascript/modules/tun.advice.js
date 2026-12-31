import { Collections } from "./api.tunime.js";
import { answered } from "./tun.profile.js";
import { resource } from "./tun.resource.js";

/**
 * Советы посмотреть аниме: видны в профиле. Слова и кадр есть только у последнего.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Сколько аниме можно посоветовать */
export const ADVICE_MAX = 20;

/** Сколько знаков в словах к совету */
export const WORDS_MAX = 120;

/** @typedef {{ id: number, comment: string | null, shot: number | null, at: string }} TAdvice - shot: id кадра, 0 — обложка, null — кадр не выбран */

/** @returns {TAdvice} */
const toAdvice = (x) => ({ id: x.animeId, comment: x.comment ?? null, shot: x.shot ?? null, at: x.createdAt });

/** Совет становится последним, у прежних слова и кадр стираются */
const onTop = (list, advice) => [advice, ...list.filter((x) => x.id !== advice.id).map((x) => ({ ...x, comment: null, shot: null }))];

/**
 * Советы человека, новые сверху
 * @param {string} uid - чьи
 * @param {{ viewer?: string, keep?: number }} [options] - viewer: кто смотрит
 */
export const advicesOf = (uid, { viewer = uid, keep = 30 * DAY } = {}) => resource(`profile:${viewer}:${uid}:recs`, {
    keep,
    // Свои могли изменить с другого устройства
    eager: viewer === uid,
    load: async () => ({ data: answered(await Collections.user(uid).recommends()).data.map(toAdvice) })
});

/** Порядок меняют несколько раз подряд: ждём следующей перестановки */
const PAUSE = 700;

/** Перестановка, которая ещё не дошла до сервера */
let moving = null;

async function loaded(advices) {
    if (!advices.data) await advices.retry();
    if (!advices.data) throw advices.error;
    return advices.data;
}

/**
 * Посоветовать аниме, посоветовать снова или поменять слова и кадр: видно сразу
 * @param {string} uid
 * @param {{ id: number, comment: string, shot?: number }} advice - shot: нет — не менять
 * @returns {Promise<void>} отказ — ProfileError, всё как было
 */
export async function saveAdvice(uid, { id, comment, shot }) {
    const advices = advicesOf(uid);
    const [last] = await loaded(advices);
    const same = last?.id === id;

    const next = { id, comment: comment || null, shot: shot ?? (same ? last.shot : null), at: same ? last.at : new Date().toISOString() };

    await advices.edit(onTop(advices.data, next), async () => {
        await orderSent();
        const { data } = answered(await Collections.advice(id).PUT({ comment, shot }));
        return { data: onTop(advices.data, toAdvice(data)) };
    });
    collectionsChanged();
}

/** Удалить совет: видно сразу @param {string} uid @param {number} id */
export async function dropAdvice(uid, id) {
    const advices = advicesOf(uid);
    const list = await loaded(advices);

    await advices.edit(list.filter((x) => x.id !== id), async () => {
        await orderSent();
        answered(await Collections.advice(id).DELETE());
    });
    collectionsChanged();
}

/**
 * Переставить советы: видно сразу, перестановки подряд отправляются вместе
 * @param {string} uid
 * @param {TAdvice[]} next - те же советы в новом порядке; слова и кадр есть только у первого
 * @returns {Promise<void>} отказ — ProfileError, порядок как был
 */
export async function orderAdvices(uid, next) {
    const before = moving;
    before?.drop();

    const wait = {};
    const paused = new Promise((resolve) => {
        wait.send = () => resolve(true);
        wait.drop = () => resolve(false);
    });
    const timer = setTimeout(wait.send, PAUSE);
    moving = wait;

    wait.task = advicesOf(uid).edit(next, async () => {
        const last = await paused;
        clearTimeout(timer);
        // Поверх переставили снова: уйдёт тот порядок
        if (!last) return;

        await before?.task.catch(() => null);
        const { data } = answered(await Collections.adviceOrder(next.map((x) => x.id), { comment: next[0].comment ?? '', shot: next[0].shot }));
        return { data: data.map(toAdvice) };
    }).finally(() => { if (moving === wait) moving = null; });

    await wait.task;
    collectionsChanged();
}

/** Отправить перестановку, не дожидаясь паузы. Не удалась — об этом узнает тот, кто переставлял */
function orderSent() {
    moving?.send();
    return moving?.task.catch(() => null);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) orderSent(); });

/** Страница коллекций сверяется с сервером не чаще раза в минуту: пусть сверится при следующем открытии */
export function collectionsChanged() {
    try {
        localStorage.removeItem('tun-collections-sync');
    } catch (err) {
        console.log('[advice] collections', err);
    }
}
