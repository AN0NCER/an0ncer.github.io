import { Characters, GraphQl } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { withHidden } from "/javascript/modules/tun.hidden.js";
import { resource } from "/javascript/modules/tun.resource.js";
import { FRAME, isWide } from "/javascript/windows/character/char.hex.js";
import { el } from "./mod.dom.js";
import { lookup } from "./mod.titles.js";

/**
 * Персонажи: портреты, из какого аниме, поиск и ромбик с портретом.
 */

const DAY = 24 * 60 * 60 * 1000;

const FIELDS = ['id', 'russian', 'name', { poster: ['mainUrl', 'originalUrl'] }];

const pick = (x) => ({ title: x.russian || x.name, image: x.poster?.mainUrl ?? null, large: x.poster?.originalUrl ?? null });
const toPerson = (x) => ({ id: Number(x.id), ...pick(x) });

/** Имена и портреты по id */
export const people = lookup({
    key: 'character:portraits',
    name: 'Персонаж',
    blank: { image: null, large: null },
    pick,
    ask: async (ids) => {
        const { data } = await shiki(() => GraphQl.query({ characters: { args: { ids, limit: ids.length }, fields: FIELDS } }).POST(), { priority: 5 });
        return data.characters;
    }
});

/** То же, но дождаться ответа @param {number} id */
export const personOf = (id) => new Promise((resolve) => {
    const found = people.of(id);
    if (!found.loading) return resolve(found);

    const stop = people.watch(() => {
        const person = people.of(id);
        if (person.loading) return;
        stop();
        resolve(person);
    });
});

const KINDS = ['tv', 'movie', 'ova', 'ona'];

/** Столько аниме персонажа помнить: у давних героев их десятки */
const HOMES = 7;

/** Откуда персонаж: сначала сериалы, среди них — с главной ролью, потом самое раннее. Ролики и клипы — если больше ничего нет */
function toAbout({ animes = [] }) {
    const kind = (x) => KINDS.indexOf(x.kind) + 1 || KINDS.length + 1;
    const weight = (x) => kind(x) * 2 + (x.roles?.includes('Main') ? 0 : 1);
    const list = [...animes]
        .sort((a, b) => weight(a) - weight(b) || (a.aired_on ?? '9').localeCompare(b.aired_on ?? '9'))
        .slice(0, HOMES)
        .map((x) => ({ id: x.id, title: x.russian || x.name }));

    return { anime: list[0] ?? null, animes: list };
}

/** @param {number} id @returns {{ watch: Function, data?: { anime: { id: number, title: string } | null, animes: { id: number, title: string }[] } }} */
export const aboutCharacter = (id) => resource(`character:${id}`, {
    keep: 30 * DAY,
    version: 2,
    load: async () => ({ data: toAbout(await shiki(() => Characters.show(id).GET(), { priority: 4 })) })
});

/* ---------- поиск ---------- */

const ROLES = ['id', 'russian', 'name', { characterRoles: ['rolesEn', { character: FIELDS }] }];

/** Сколько героев показывать из одного аниме */
const CAST = 12;
const CAST_FOUND = 18;

const isMain = (x) => x.rolesEn.includes('Main');

/** Сначала главные роли; без портрета не показываем */
const castOf = (anime) => anime.characterRoles
    .filter((x) => x.character?.poster)
    .sort((a, b) => isMain(b) - isMain(a));

const group = (anime, cast) => ({ title: anime.russian || anime.name, list: cast.map((x) => toPerson(x.character)) });

/** Персонажи по имени и из аниме с таким названием @param {string} text */
export async function findCharacters(text) {
    const search = JSON.stringify(text);
    const { data } = await shiki(() => GraphQl.query({
        characters: { args: { search, limit: 50 }, fields: FIELDS },
        animes: { args: { search, limit: 2, order: 'popularity' }, fields: ROLES }
    }).POST(), { priority: 8 });

    return [
        { title: 'По имени', list: data.characters.filter((x) => x.poster).map(toPerson) },
        ...data.animes.map((x) => group(x, castOf(x).slice(0, CAST_FOUND)))
    ].filter((x) => x.list.length > 0);
}

/**
 * Герои нескольких аниме, в том же порядке. У продолжений герои те же: аниме, все главные герои которого уже показаны, пропускается
 * @param {number[]} ids
 * @param {Set<number>} shown - кого уже показали; дополняется
 * @returns {Promise<{ id: number, title: string, list: ReturnType<typeof toPerson>[] }[]>}
 */
export async function charactersFrom(ids, shown) {
    const response = await shiki(() => GraphQl.animes({ ids: `"${ids.join(',')}"`, limit: ids.length }).POST(ROLES), { priority: 8 });
    const { data } = await withHidden(response, ids, ROLES);
    const found = new Map(data.animes.map((x) => [Number(x.id), x]));
    const groups = [];

    for (const id of ids) {
        const all = found.has(id) ? castOf(found.get(id)) : [];
        const main = all.filter(isMain);
        const fresh = all.filter((x) => !shown.has(Number(x.character.id))).slice(0, CAST);

        if (fresh.length === 0 || (main.length > 0 && main.every((x) => shown.has(Number(x.character.id))))) continue;

        for (const x of fresh) shown.add(Number(x.character.id));
        groups.push({ id, ...group(found.get(id), fresh) });
    }

    return groups;
}

const NOTED = ['id', { characterRoles: ['rolesEn', { character: [...FIELDS, 'description'] }] }];

/** Второстепенных Shikimori отдаёт как попало: заметные — те, о ком больше написано */
async function loadCast(id) {
    const response = await shiki(() => GraphQl.animes({ ids: `"${id}"`, limit: 1 }).POST(NOTED), { priority: 3 });
    const { data } = await withHidden(response, [id], NOTED);
    const noted = (x) => x.character.description?.length ?? 0;

    return (data.animes[0] ? castOf(data.animes[0]) : [])
        .sort((a, b) => isMain(b) - isMain(a) || noted(b) - noted(a))
        .slice(0, CAST)
        .map((x) => toPerson(x.character));
}

/** Герои одного аниме: главные, потом заметные @param {number} id */
export async function castOfAnime(id) {
    const cast = resource(`cast:${id}`, { keep: 7 * DAY, load: async () => ({ data: await loadCast(id) }) });

    await cast.ready();
    if (!cast.data) await cast.check();
    if (!cast.data) throw cast.error;
    return cast.data;
}

/* ---------- ромбик ---------- */

/**
 * Портрет в ромбике
 * @param {string | null} src
 * @param {{ x?: number, y?: number } | null} [place] - сдвиг своего кадра
 */
export function hexagon(src, place = null) {
    const node = el('span', { className: 'rom' }, el('i'));
    const inner = node.appendChild(el('span'));
    if (!src) return node;

    const img = inner.appendChild(el('img', { src, alt: '', decoding: 'async', loading: 'lazy' }));
    img.addEventListener('error', () => img.remove());

    if (typeof place?.x === 'number' && typeof place.y === 'number') {
        img.addEventListener('load', () => {
            img.className = isWide(img.naturalWidth, img.naturalHeight) ? '-wide' : '-tall';
            img.style.left = `${place.x / FRAME[0] * 100}%`;
            img.style.top = `${place.y / FRAME[1] * 100}%`;
        }, { once: true });
    }

    return node;
}

/** Портрет персонажа: свой кадр владельца или обычный @param {{ image: string | null, large: string | null }} person */
export function portrait(person, frame, large = false) {
    return hexagon(frame?.link ?? (large ? person.large : null) ?? person.image, frame);
}
