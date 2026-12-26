import tmpl from "../../library/tmpl.lib.js";
import { Kodik } from "../../modules/api.kodik.js";
import { getTitles } from "../../modules/dubs/api.dubs.js";
import { $ID, $MOD, Player } from "../watch.js";
import { franDub, onFranDub, startedParts } from "./mod.dub/mod.frandub.js";

let inited = false;
/**@type {Map<string, tmpl>} */
const listChronology = new Map();
/**
 * Тайтл франшизы → выбранная озвучка → translation.id ветки, которой она есть на тайтле (false — нет)
 * @type {Map<string, Map<number, number | false>>}
 */
const listVoiceAnimeAvailble = new Map();
const chrType = $PARAMETERS.watch.typefrc ?? ["TV Сериал", "Фильм", "ONA", "OVA"];
const allShow = false;

/** @type {[] | [number]} Последовательность просмотра */
export let watchSequence = [];

const franchise = Promise.withResolvers();
/** Части франшизы, которые видны в блоке (по типу и без скрытых системой), — для окна «Озвучки» */
export const $FRANCHISE = franchise.promise;

export const ChronologyBlock = new class {
    constructor() {
        this.modPromise = undefined;
        // Все системные блокировки
        this.blockList = new Set();
        // Блокировки от пользователя
        this.hideList = new Set();
    }

    /**
     * Блокировка определенных франщиз для аниме
     * @param {[string|number] | string | number} value 
     * @param {"user"|"system"} [type="user"] type 
     */
    block(value, type = "user") {
        const isArray = Array.isArray(value);
        const isSystem = type === "system";
        value = isArray ? value.map(id => String(id)) : String(value);

        const list = isSystem ? this.blockList : this.hideList;

        if (isArray) {
            value.forEach(id => {
                list.add(id);

                if (inited) {
                    if (isSystem) {
                        listChronology.get(id)?.remove();
                        listChronology.delete(id);
                    }
                }
            });
        } else {
            list.add(value);

            if (inited) {
                if (isSystem) {
                    listChronology.get(value)?.remove();
                    listChronology.remove(value);
                }
            }
        }
    }
}

export async function tChronology(data) {
    await $MOD;

    const tpl = tmpl('#tpl-chronology');

    data.forEach(({ id, russian, name, status, kind, airedOn: { year }, score, userRate }) => {
        kind = getLangKind(kind);
        watchSequence.push(id);

        let hideClass = "-show";

        if ($ID !== id) {
            if (!allShow && !chrType.includes(kind))
                hideClass = '-hide';

            if (ChronologyBlock.blockList.has(id))
                return;
        }

        const card = tpl.clone({
            title: russian ?? name,
            status: getLangStatus(status),
            kind, year, score, id,
            uStatus: userRate?.status
        });

        listChronology.set(id, card);
        listVoiceAnimeAvailble.set(id, new Map());

        card.appendTo(".list-franchise");
        card.el.classList.add(hideClass);
    });

    listVoiceAnimeAvailble.delete($ID);

    franchise.resolve(data.filter(({ id, kind }) =>
        id === $ID || (chrType.includes(getLangKind(kind)) && !ChronologyBlock.blockList.has(id))));

    if (listChronology.size > 0) {
        $(`.list-franchise`).show();
        $(`.franchise-title`).show();
        listChronology.get($ID)?.el.classList.add('-select');
    }

    inited = true;
}

export async function tChronologyVoice() {
    tUpdate()
    onFranDub(() => updateDubUi(Player.CTranslation.id));
    Player.CTranslation.on("selected", () => {
        $('.container-l').show();
        $(`.icon-info > .voice`).addClass('none');
        tUpdate();
    })
}

export async function tReload(data) {
    const cache = new (await import('../../modules/tun.cache.js')).TCache();

    data.forEach(async ({ userRate, id }) => {
        const tpl = listChronology.get(id);
        const key = `anime-${id}`;

        if (tpl) {
            tpl.update({
                uStatus: userRate?.status
            });
        }

        const anime = await cache.get("metadata", key);

        if (anime) {
            anime["chronology"] = data;
            cache.put("metadata", key, anime, parseInt($PARAMETERS.anime.anicachlive) * 24 * 60 * 60 * 1000);
        }
    });

    console.log(`[mod.chronology] - reload`);
}

async function tUpdate() {
    const dubID = Player.CTranslation.id;

    if (!dubID) return;

    const ids = new Map(
        [...listVoiceAnimeAvailble]
            .filter(([k, v]) => !v.has(dubID))
    );

    if (ids.size > 0) {
        try {
            await checkByDubApi(ids, dubID);
        } catch (err) {
            console.warn(`[mod.chronology] - dub api: ${err.message}`);
            await checkByKodik(ids, dubID);
        }
    }

    // Пока шёл запрос, пользователь мог выбрать другую озвучку
    if (Player.CTranslation.id !== dubID) return;

    hideLoad();
    updateDubUi(dubID);
}

/**
 * Какую озвучку передать при переходе на тайтл франшизы: ветку той же студии на нём,
 * если она уже известна, иначе — текущую озвучку.
 * @param {string} id - shikimori id тайтла
 * @returns {number | undefined}
 */
export function franchiseDub(id) {
    const dubID = Player.CTranslation.id;
    if (!dubID) return undefined;

    const branch = listVoiceAnimeAvailble.get(String(id))?.get(dubID);
    if (branch === false) return undefined;
    return branch ?? dubID;
}

/**
 * Вся франшиза одним запросом. Озвучка есть на тайтле, если на нём есть этот translation.id,
 * а с параметром «Ветки озвучек» — любая ветка той же студии (совместные озвучки не считаются).
 * Сохраняется найденная ветка: тот же translation.id важнее других веток.
 * @param {Map<string, Map<number, number | false>>} ids
 * @param {number} dubID
 */
async function checkByDubApi(ids, dubID) {
    const { studio, items } = await getTitles([...ids.keys()], dubID);
    const found = new Map(items.map(item => [String(item.id), item]));

    const accepted = new Set([dubID]);
    if ($PARAMETERS.watch.dubbranches) {
        (studio?.members ?? [])
            .filter(member => member.type !== 'subtitles')
            .forEach(member => accepted.add(member.id));
    }

    ids.forEach((map, key) => {
        const branches = found.get(String(key))?.studio?.branches ?? [];
        const branch = branches.find(b => b.id === dubID) ?? branches.find(b => accepted.has(b.id));
        map.set(dubID, branch ? branch.id : false);
    });
}

/**
 * Запасной путь: запрос в Kodik на каждый тайтл.
 * @param {Map<string, Map<number, number | false>>} ids
 * @param {number} dubID
 */
async function checkByKodik(ids, dubID) {
    await Promise.all([...ids].map(async ([key, map]) => {
        const { results } = await Kodik.Search({ shikimori_id: key, translation_id: dubID });
        if (Array.isArray(results)) map.set(dubID, results.length > 0 ? dubID : false);
    }));
}

function updateDubUi(dubID) {
    const className = '-availble';

    // Озвучка выбрана для всех частей: на карточке — та, что включится
    const set = franDub($ID);
    const started = set ? startedParts([...listChronology.keys()]) : null;

    listChronology.forEach((tpl, id) => {
        const cur = id === $ID;
        const known = !!set && !cur && !started.has(id) && id in set.parts;
        const part = known ? set.parts[id] : null;

        tpl.el.querySelector('.--dub-status').classList
            .toggle(className, cur || (known ? !!part : !!listVoiceAnimeAvailble.get(id)?.get(dubID)));

        const name = tpl.el.querySelector('.--a-dub');
        name.textContent = set && cur ? Player.CTranslation.name ?? '' : known ? part?.[1] ?? 'Озвучки нет' : '';
        name.classList.toggle('-other', !!part && part[0] !== set.studio);
        name.classList.toggle('-none', known && !part);
    });
}

function hideLoad() {
    $('.container-l').hide();
}

function getLangKind(kind) {
    const kinds_ru = {
        "tv": "TV Сериал",
        "movie": "Фильм",
        "ova": "OVA",
        "ona": "ONA",
        "special": "Спецвыпуск",
        "tv_special": "TV Спецвыпуск"
    };

    return kinds_ru[kind] ?? '';
}

function getLangStatus(status) {
    const status_ru = {
        "anons": "анонс",
        "ongoing": "онгоинг"
    }

    return status_ru[status] ?? '';
}