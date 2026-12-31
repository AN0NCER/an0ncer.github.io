/**
 * Оформление профиля: значения по умолчанию и цвета страницы.
 */

/** Чего нет в ответе, берётся отсюда */
const DEFAULTS = {
    scene: 'rhombs', filter: 'none', layout: 'left', height: 'mid', edge: 'hex',
    nick: 'none', font: 'manrope', shape: 'rom', ring: 'gold', rim: 'own',
    picture: null, colors: ['#2393F1', '#EBC709'], parts: [],
    speed: 1, power: 1, react: true, focus: null, avatar: null, face: null, frame: 'vfox'
};

/** @typedef {typeof DEFAULTS} TLook */

/**
 * @param {{ look: Partial<TLook> } | null | undefined} profile - null: человек не пользуется Tunime, рамки у него нет
 * @returns {TLook}
 */
export function lookOf(profile) {
    if (!profile) return { ...DEFAULTS, frame: 'none' };

    const { shot, ...look } = { ...DEFAULTS, ...profile.look };
    // Кадры из аниме в шапке не показываются
    return look.picture === 'shot' ? { ...look, scene: DEFAULTS.scene, picture: null } : look;
}

/** Тёмный текст на светлом цвете, белый — на остальных */
function inkOn(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return r * .3 + g * .59 + b * .11 > 140 ? '#101318' : '#fff';
}

/** Два цвета профиля — для всей страницы */
export function paintPage({ colors: [a, b] }) {
    const { style } = document.documentElement;
    style.setProperty('--a', a);
    style.setProperty('--b', b);
    style.setProperty('--on-a', inkOn(a));
}
