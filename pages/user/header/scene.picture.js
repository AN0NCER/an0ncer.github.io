import { sUrl } from "/javascript/core/main.core.js";
import { personOf } from "../modules/mod.character.js";
import { ROM, ROM_INNER } from "./paint.js";

/**
 * Картинка вместо живого фона: своя картинка или стена из любимых персонажей.
 */

/** @returns {Promise<HTMLImageElement | null>} null — не загрузилась или сайт не разрешил её обрабатывать */
export const loadImage = (src, cors = false) => new Promise((resolve) => {
    const image = new Image();
    if (cors) image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
});

/** Портреты, которые уже нашлись или ищутся @type {Map<number, Promise<HTMLImageElement | null>>} */
const portraits = new Map();

/** У новых персонажей картинки по номеру нет: адрес постера знает только сам Shikimori */
async function findPortrait(id) {
    const image = await loadImage(`${sUrl}/system/characters/original/${id}.jpg`);
    if (image) return image;

    const { large, image: small } = await personOf(id);
    const src = large ?? small;
    return src ? loadImage(src) : null;
}

/** Портрет персонажа */
export function loadPortrait(id) {
    if (!portraits.has(id)) {
        portraits.set(id, findPortrait(id).then((image) => {
            // Не загрузился — в следующий раз попробуем снова
            if (!image) portraits.delete(id);
            return image;
        }));
    }

    return portraits.get(id);
}

/**
 * Что стоит вместо аватара Shikimori: своя картинка или персонаж
 * @param {{ avatar: number | 'own' | null }} look
 * @param {string | null} own
 * @returns {Promise<HTMLImageElement | null>}
 */
export async function loadFace({ avatar }, own) {
    if (!avatar || (avatar === 'own' && !own)) return null;
    return avatar === 'own' ? loadImage(own) : loadPortrait(avatar);
}

/**
 * @param {import('../modules/mod.look.js').TLook} look
 * @param {{ banner: string | null, characters: number[] }} from
 * @returns {{ key: string, load: () => Promise<{ texture: HTMLImageElement } | { node: HTMLElement } | null> } | null}
 *   texture — картинку рисует шейдер вместе с фильтром, node — ставится как есть
 */
export function pictureOf(look, { banner, characters }) {
    if (look.scene !== 'image') return null;

    if (look.picture === 'own') {
        return banner ? { key: banner, load: () => either(banner) } : null;
    }

    return characters.length > 0 ? { key: `wall:${characters}`, load: async () => ({ node: await wall(characters) }) } : null;
}

async function either(src) {
    const texture = await loadImage(src, true);
    return texture ? { texture } : plain(src);
}

async function plain(src) {
    const node = await loadImage(src);
    if (node) node.alt = '';
    return node && { node };
}

const SIZE = [1760, 860];
const SCALE = .86;

/** Ромбики с любимыми персонажами по всей ширине */
async function wall(ids) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = SIZE;

    const g = canvas.getContext('2d');
    const outer = new Path2D(ROM);
    const inner = new Path2D(ROM_INNER);
    const stepX = 196 * SCALE;
    const stepY = stepX * .8660254;

    const images = await Promise.all(ids.slice(0, 40).map(loadPortrait));
    let i = 0;

    g.fillStyle = '#101318';
    g.fillRect(0, 0, ...SIZE);

    for (let y = -1; y < 7; y++) {
        for (let x = -1; x < 12; x++) {
            const image = images[i++ % images.length];
            const bright = i % 5 === 0;

            const rim = g.createLinearGradient(0, 211, 186, 0);
            rim.addColorStop(0, bright ? '#2393F1' : '#3E4147');
            rim.addColorStop(1, bright ? '#EBC709' : '#4A4E56');

            g.save();
            g.translate(x * stepX + (y & 1) * stepX / 2, y * stepY);
            g.scale(SCALE, SCALE);
            g.fillStyle = rim;
            g.fill(outer);
            g.fillStyle = '#101318';
            g.fill(inner);
            g.clip(inner);
            if (image) g.drawImage(image, 0, -4, 186, Math.max(211, 186 * image.naturalHeight / image.naturalWidth));
            g.restore();
        }
    }

    return canvas;
}
