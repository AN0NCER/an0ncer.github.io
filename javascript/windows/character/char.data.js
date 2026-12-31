import { Characters, GraphQl } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { resource } from "/javascript/modules/tun.resource.js";

/**
 * Что известно о персонаже: описание и роли, большой портрет и постеры его аниме, галерея.
 */

const DAY = 24 * 60 * 60 * 1000;
const KEEP = 7 * DAY;

/** Больше id Shikimori за один запрос не отдаёт */
const LIMIT = 50;

const GALLERY = 'https://api.tunime.app/v4/characters';
const GALLERY_WAIT = 15 * 1000;

const CLIPS = new Set(['pv', 'cm', 'music']);
const KINDS = ['tv', 'movie', 'ova', 'ona', 'special', 'tv_special'];

/** @typedef {{ id: number, title: string, year: string, kind: string, role: 'main' | 'side' | 'clip' }} TCharacterAnime */

/** Сериалы и фильмы раньше спешлов, внутри — по дате выхода @returns {TCharacterAnime[]} */
function toAnimes(list) {
    const weight = (x) => { const at = KINDS.indexOf(x.kind); return at < 0 ? KINDS.length : Math.max(0, at - 1); };

    return [...list]
        .sort((a, b) => weight(a) - weight(b) || (a.aired_on ?? '9').localeCompare(b.aired_on ?? '9'))
        .map((x) => ({
            id: x.id,
            title: x.russian || x.name,
            year: x.aired_on?.slice(0, 4) ?? '',
            kind: x.kind,
            role: CLIPS.has(x.kind) ? 'clip' : x.roles?.includes('Main') ? 'main' : 'side'
        }));
}

/** @param {number} id */
export const characterInfo = (id) => resource(`character:info:${id}`, {
    keep: KEEP,
    load: async () => {
        const x = await shiki(() => Characters.show(id).GET(), { priority: 9 });

        return {
            data: {
                title: x.russian || x.name,
                text: x.description?.trim() ?? '',
                mangas: x.mangas?.length ?? 0,
                animes: toAnimes(x.animes ?? [])
            }
        };
    }
});

const ANIME = ['id', 'score', { poster: ['mainUrl'] }, { studios: ['id', 'name', 'imageUrl'] }];
const PERSON = ['id', { poster: ['mainUrl', 'originalUrl'] }];

/** Портрет, постеры и оценки аниме, студии @param {number} id */
export const characterPictures = (id) => resource(`character:pictures:${id}`, {
    keep: KEEP,
    version: 2,
    load: async () => {
        const info = characterInfo(id);
        await info.check();
        if (!info.data) throw info.error;

        const ids = info.data.animes.map((x) => x.id);
        const parts = [];
        for (let i = 0; i < ids.length || i === 0; i += LIMIT) parts.push(ids.slice(i, i + LIMIT));

        const answers = await Promise.all(parts.map((part, i) => shiki(() => GraphQl.query({
            ...(i === 0 && { characters: { args: { ids: [id], limit: 1 }, fields: PERSON } }),
            ...(part.length > 0 && { animes: { args: { ids: `"${part.join(',')}"`, limit: part.length }, fields: ANIME } })
        }).POST(), { priority: 8 })));

        const animes = answers.flatMap((x) => x.data.animes ?? []);
        const poster = answers[0].data.characters?.[0]?.poster;
        const studios = new Map();

        for (const { id: sid, name, imageUrl } of animes.flatMap((x) => x.studios)) {
            const known = studios.get(sid) ?? { id: Number(sid), name, image: imageUrl ?? null, count: 0 };
            known.count++;
            studios.set(sid, known);
        }

        return {
            data: {
                image: poster?.mainUrl ?? null,
                large: poster?.originalUrl ?? null,
                posters: Object.fromEntries(animes.map((x) => [x.id, x.poster?.mainUrl ?? null])),
                scores: Object.fromEntries(animes.filter((x) => x.score > 0).map((x) => [x.id, x.score])),
                studios: [...studios.values()].sort((a, b) => b.count - a.count)
            }
        };
    }
});

/** Другие картинки персонажа @param {number} id @returns {{ data?: string[], watch: Function }} */
export const characterGallery = (id) => resource(`character:gallery:${id}`, {
    keep: KEEP,
    load: async () => {
        const response = await fetch(`${GALLERY}/${id}/pictures`, { signal: AbortSignal.timeout(GALLERY_WAIT) });

        // Такого персонажа там нет
        if (response.status === 404) return { data: [] };
        if (!response.ok) throw new Error(`Галерея: ${response.status}`);

        const { data } = await response.json();
        return { data: [...new Set((data ?? []).map((x) => x.jpg?.image_url).filter(Boolean))] };
    }
});
