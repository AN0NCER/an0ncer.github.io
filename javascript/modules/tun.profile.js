import { Tunime } from "./api.tunime.js";
import { resource } from "./tun.resource.js";

/**
 * Свой профиль на Tunime: оформление, главный герой, кадры персонажей.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Отказ хаба. errors — что не так с каждым текстом */
export class ProfileError extends Error {
    constructor(response) {
        super(response.value?.msg ?? 'Профиль недоступен');
        this.name = 'ProfileError';
        this.status = response.status;
        this.errors = response.value?.errors ?? [];
    }
}

export const answered = (response) => {
    if (!response.complete || !response.parsed) throw new ProfileError(response);
    return response.value;
};

/** Данные профиля; `null` — человек не пользуется Tunime @param {string} uid */
export const ownProfile = (uid) => resource(`profile:${uid}:${uid}:hub`, {
    keep: 30 * DAY,
    eager: true,
    load: async ({ rev }) => {
        const value = answered(await Tunime.api.profile(uid).GET(rev));
        return value.modified ? { data: value.data, rev: value.rev } : { same: true };
    }
});

/**
 * Сохранить части профиля: `{ look, blocks, watch, status, about, hero }`. Видно сразу
 * @param {string} uid
 * @param {Record<string, any>} parts
 * @returns {Promise<void>} отказ — ProfileError, всё как было
 */
export function saveProfile(uid, parts) {
    const profile = ownProfile(uid);

    return profile.edit({ ...profile.data, ...parts }, async () => {
        const { data, rev } = answered(await Tunime.api.profile(uid).PATCH(parts));
        return { data, rev };
    });
}

/**
 * @typedef {{ x: number, y: number, link: string | null }} TFrame - link: другая картинка, null — обычная;
 *  x, y — сдвиг в пикселях рамки FRAME (char.hex.js)
 */

/**
 * Картинка персонажа в своём профиле
 * @param {string} uid
 * @param {number} id
 * @param {TFrame | null} frame - null: обычная
 */
export function setFrame(uid, id, frame) {
    const profile = ownProfile(uid);
    const { [id]: _, ...rest } = profile.data?.character ?? {};

    return profile.edit({ ...profile.data, character: frame ? { ...rest, [id]: frame } : rest }, async () => {
        const request = Tunime.api.user(uid);
        const { x, y, link } = frame ?? {};

        const value = answered(await (frame
            ? request.PATCH({ character: { id, x, y, ...(link && { img: link }) } })
            : request.DELETE({ character: [id] })));

        if (value.data?.error?.count > 0) throw new Error(value.data.error.msg[0]?.msg ?? 'Кадр не сохранился');
    });
}
