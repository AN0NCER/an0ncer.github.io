import { UserRates } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { charactersFrom, findCharacters } from "../modules/mod.character.js";
import { createPicker } from "../modules/mod.picker.js";

/**
 * Окно «Добавить персонажей»: герои аниме, которое человек смотрит, потом последних просмотренных, и поиск.
 */

/** По сколько аниме спрашивать за раз и сколько всего */
const PART = 4;
const ANIMES = 40;

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openAddCharacters(source) {
    opened ??= createPicker({
        title: 'Добавить персонажей',
        hint: 'Персонаж или аниме',
        mine: () => new Set((source.fav.data?.characters ?? []).map((x) => x.id)),
        offer: () => offer(source),
        search: findCharacters,
        save: (list) => source.like(list, true),
        words: {
            wait: 'Загружаем персонажей…',
            failed: 'Персонажи не загрузились.',
            none: 'Никого не нашлось. Попробуйте другое имя или название аниме.',
            start: 'Напишите имя персонажа или название аниме.',
            had: 'Уже в любимых',
            add: (n) => `Добавить ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'персонажа' : 'персонажей'}`,
            many: (n) => `Персонажей: ${n}`,
            what: 'Любимые персонажи'
        }
    });
    return opened.open();
}

/** Аниме из списка с этим статусом, изменённые последними — первые. Не ответил — обойдёмся без них */
async function rated(viewer, status) {
    try {
        const rates = await shiki(() => UserRates.list({ user_id: viewer, target_type: 'Anime', status }).GET(true), { priority: 8 });
        return rates.filter((x) => x.target_id).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((x) => x.target_id);
    } catch (err) {
        console.log('[characters]', status, err);
        return [];
    }
}

/** Из каких аниме предлагать: одно, которое смотрит, и последние просмотренные */
async function animesOf(source) {
    const { now, recent = [] } = source.live.data ?? {};
    const places = [now, ...recent].filter(Boolean).map((x) => x.aid);

    const completed = await rated(source.viewer, 'completed');
    const done = new Set(completed);
    const watching = places.find((id) => !done.has(id)) ?? (await rated(source.viewer, 'watching'))[0];

    /** @type {Map<number, string>} */
    const about = new Map();
    const add = (ids, text) => { for (const id of ids) if (!about.has(id)) about.set(id, text); };

    if (watching) add([watching], 'Смотрите сейчас');
    add(completed, 'Просмотрено');

    if (completed.length === 0) {
        add(places, 'Недавно смотрели');
        add((source.fav.data?.animes ?? []).map((x) => x.id), 'В любимых');
    }

    return [...about].slice(0, ANIMES);
}

async function offer(source) {
    const animes = await animesOf(source);
    const shown = new Set();

    const part = async (from) => {
        const list = new Map(animes.slice(from, from + PART));
        const next = from + PART < animes.length ? () => part(from + PART) : null;
        const groups = list.size > 0 ? await charactersFrom([...list.keys()], shown) : [];

        // Одни продолжения — сразу дальше
        if (groups.length === 0 && next) return next();
        return { groups: groups.map((x) => ({ ...x, about: list.get(x.id) })), next };
    };

    return part(0);
}
