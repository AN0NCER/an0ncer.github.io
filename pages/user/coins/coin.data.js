/** Монеты: металлы уровней и у каких достижений уже есть рисунок */

/**
 * rim — цвет ребра, shades — пять оттенков от тёмного к светлому, ice — переливы
 * @typedef {{ name: string, rim: string, shades: string[], ice?: number }} TMetal
 */

/** По уровням, с первого @type {TMetal[]} */
export const METALS = [
    { name: 'Медная монета', rim: '#C8632F', shades: ['#72281F', '#9B3E27', '#CA6539', '#DB7641', '#F59A5B'] },
    { name: 'Серебряная монета', rim: '#A9B2BA', shades: ['#44505B', '#78848E', '#A3ADB3', '#BCC5CA', '#DDE4E7'] },
    { name: 'Золотая монета', rim: '#EDB420', shades: ['#9B5D16', '#CD8C1B', '#EBB32A', '#F6CE3E', '#FFE86E'] },
    { name: 'Алмазная монета', rim: '#9BD3E4', shades: ['#3E5974', '#74A0B8', '#A6D1DC', '#B4DDE6', '#D8F6F8'], ice: .6 }
];

/** Своя монета у каждого уровня, с оборотом: <достижение>-<уровень>.png */
const FULL = [
    'comedy', 'dementia_psychological', 'detektiv', 'drama', 'fantasy', 'historical', 'horror_thriller', 'mecha',
    'military', 'music', 'romance', 'scifi', 'slice_of_life', 'space', 'sports', 'supernatural',
    'gar', 'genki', 'josei', 'kids', 'kuudere', 'longshounen', 'mahou_shoujo', 'moe', 'oldfag', 'oniichan', 'otaku',
    'shortie', 'sovietanime', 'stop_motion', 'tsundere', 'world_masterpiece_theater', 'yandere'
];

/** Перерисованные монеты: у них другое имя файла, прежнее осталось бы в кэше @type {Record<string, string>} */
const REDRAWN = { comedy: 'comedy-v2' };

/** Имя рисунка; null — рисунка ещё нет @param {string} id @param {number} index - уровень с нуля */
export const coinFile = (id, index) => FULL.includes(id) ? `${REDRAWN[id] ?? id}-${index + 1}` : null;
