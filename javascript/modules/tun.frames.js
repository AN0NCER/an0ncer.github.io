import { Rip } from "./api.rip.js";
import { GraphQl } from "./api.shiki.js";
import { shiki } from "./shiki.queue.js";
import { resource } from "./tun.resource.js";

/**
 * Кадры аниме с их номерами и обложка.
 */

const DAY = 24 * 60 * 60 * 1000;
const FIELDS = ['id', { poster: ['mainUrl'] }, { screenshots: ['id', 'originalUrl', 'x332Url'] }];

/** @typedef {{ id: number, src: string, thumb: string }} TShot */
/** @typedef {{ poster: string | null, shots: TShot[] }} TFrames */

/** @param {number} id */
export const framesOf = (id) => resource(`anime:${id}:frames`, {
    keep: 7 * DAY,
    load: async () => {
        const { data } = await shiki(() => GraphQl.animes({ ids: `"${id}"`, limit: 1 })
            .POST(FIELDS), { priority: 8 });
        const anime = data.animes[0] ?? (await Rip.animes([id], FIELDS))[0];

        return {
            data: {
                poster: anime?.poster?.mainUrl ?? null,
                shots: (anime?.screenshots ?? []).map((x) => ({ id: Number(x.id), src: x.originalUrl, thumb: x.x332Url }))
            }
        };
    }
});

/**
 * Какой кадр показать у совета
 * @param {TFrames} frames
 * @param {number | null | undefined} shot - выбранный; не выбран или его уже нет — первый
 * @returns {TShot | null} null — обложка
 */
export const pickShot = ({ shots }, shot) => shot === 0 ? null : shots.find((x) => x.id === shot) ?? shots[0] ?? null;

const watched = new Set();
const watchers = new Set();

/** Кадры для блоков страницы: подписка одна на все аниме */
export const frames = {
    /** @param {number} id @returns {{ data: TFrames | undefined, error: any }} */
    of(id) {
        const item = framesOf(id);

        if (!watched.has(id)) {
            watched.add(id);

            // Уже известное вызвавший получит из ответа
            let known = true;
            item.watch(() => { if (!known) for (const callback of [...watchers]) callback({ data: watched, error: null }); });
            known = false;
        }

        return { data: item.data, error: item.error };
    },

    watch(callback) {
        watchers.add(callback);
        return () => watchers.delete(callback);
    }
};
