import { OAuth } from "/javascript/core/main.core.js";
import { TDatabase } from "/javascript/modules/TDatabase.js";
import { clearLocal } from "/javascript/utils/auth.local.js";

/** Сколько ждать ссылку на Shikimori, мс */
const LINK_WAIT = 15000;

export const isDev = OAuth.isDev;

/** С чем пришли в адресе. Код одноразовый, поэтому из адреса он сразу убирается */
export const arrived = (() => {
    const url = new URL(location.href);
    const { code, error } = Object.fromEntries(url.searchParams);

    for (const key of ['code', 'error', 'error_description']) url.searchParams.delete(key);
    history.replaceState(null, '', url);

    return { code, error };
})();

/** Вход не получился; state — какое состояние страницы показать */
export class AuthError extends Error {
    constructor(state) {
        super(state);
        this.state = state;
    }
}

const noAnswer = () => new AuthError(navigator.onLine ? 'down' : 'offline');

/** Адрес страницы Shikimori, где разрешают доступ */
export async function linkToShikimori() {
    if (!navigator.onLine) throw noAnswer();

    let timer;
    const late = new Promise((_, reject) => { timer = setTimeout(reject, LINK_WAIT); });

    try {
        return await Promise.race([OAuth.events.genLink(), late]);
    } catch {
        throw noAnswer();
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Войти по коду с Shikimori
 * @returns {Promise<{nickname: string, image?: Object<string, string>}>}
 */
export async function signIn(code) {
    if (!navigator.onLine) throw noAnswer();

    try {
        await OAuth.requests.authorizate(code);
    } catch (res) {
        throw new AuthError(reason(res));
    }

    // Данные прежнего аккаунта. База, открытая в другой вкладке, удалится, когда ту закроют
    clearLocal();
    await TDatabase.Delete('tun-cache').catch(() => { });

    return OAuth.user;
}

function reason(res) {
    if (res?.value?.msg === 'DEVICE_BLOCKED') return 'block';
    if (res?.value?.code === 'SHIKI_UNAVAILABLE') return 'fail';
    if (res?.parsed) return 'deny';
    return noAnswer().state;
}
