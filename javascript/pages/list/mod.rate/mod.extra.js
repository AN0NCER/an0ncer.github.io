// Данные аниме для заметки: персонажи, франшиза, студии и названия для меток. Загружаются, когда нужны.

import { GraphQl } from "../../../modules/api.shiki.js";
import { getStudio } from "../../../modules/dubs/api.dubs.js";
import { Sleep } from "../../../modules/functions.js";
import { setNoteNames } from "../../watch/mod.note.js";

/**
 * @typedef {Object} Extra
 * @property {number} [duration] минут в серии
 * @property {object[]} [characterRoles]
 * @property {object[]} [chronology]
 * @property {object[]} [studios]
 */

const FIELDS = [
    'duration',
    { characterRoles: ['rolesEn', { character: ['id', 'russian', 'name', { poster: ['previewUrl'] }] }] },
    { chronology: ['id', 'russian', 'name', 'kind', { airedOn: ['year'] }, { poster: ['previewUrl'] }] },
    { studios: ['id', 'name'] }
];

/** @type {Map<string, Promise<Extra>>} */
const loaded = new Map();
/** Названия для меток с id: «dub610» → «AniLibria» @type {Map<string, string>} */
const names = new Map();

const KIND = { dub: 'озвучка', anime: 'аниме', studio: 'студия' };

/** Название озвучки, аниме или студии из метки; пока не загружено — что это */
export const refName = (kind, id) => names.get(kind + id) ?? KIND[kind];

setNoteNames((kind, id) => names.get(kind + id));

async function load(id, retry = true) {
    const response = await GraphQl.animes({ ids: `"${id}"`, limit: 1 }).POST(FIELDS);

    if (response.failed && response.status === 429 && retry) {
        await Sleep(1000);
        return load(id, false);
    }

    const anime = response.data?.animes?.[0];
    if (!anime) {
        // Следующее открытие попробует ещё раз
        loaded.delete(id);
        return {};
    }

    for (const x of anime.chronology ?? []) names.set(`anime${x.id}`, x.russian || x.name);
    for (const x of anime.studios ?? []) names.set(`studio${x.id}`, x.name);
    return anime;
}

/**
 * @param {string} id id аниме
 * @returns {Promise<Extra>} пусто, если не загрузилось
 */
export function extraOf(id) {
    id = String(id);
    if (!loaded.has(id)) loaded.set(id, load(id));
    return loaded.get(id);
}

/**
 * Загрузить названия для меток заметки
 * @param {import("../../watch/mod.note.js").NoteNode[]} note
 * @param {string} id id аниме
 */
export async function loadNames(note, id) {
    const refs = note.flatMap(n => n.t === 'spoiler' ? n.children : [n]).filter(n => n.t === 'ref' || (n.t === 'time' && n.dub));
    const dubs = new Set(refs.map(n => n.t === 'time' ? n.dub : n.kind === 'dub' ? n.id : 0));

    const jobs = [...dubs].filter(x => x && !names.has(`dub${x}`)).map(async (dub) => {
        const studio = await getStudio(dub).catch(() => null);
        const branch = studio?.members?.find(x => x.id === dub);
        if (studio) names.set(`dub${dub}`, branch?.name ?? studio.name);
    });
    if (refs.some(n => n.kind === 'anime' || n.kind === 'studio')) jobs.push(extraOf(id));

    await Promise.all(jobs);
}
