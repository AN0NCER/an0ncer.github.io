/**
 * @typedef {Object} Device
 * @property {'ios' | 'android' | 'other'} os
 * @property {number | null} version - Версия iOS из `Version/`; `iPhone OS …` в user agent застыл и не меняется
 * @property {'iphone' | 'ipad' | 'android' | 'desktop'} device
 * @property {'safari' | 'telegram' | 'webview' | 'chrome' | 'samsung' | 'firefox' | 'edge' | 'other'} browser
 * @property {boolean} inApp - Встроенный браузер приложения: поставить сайт из него нельзя
 * @property {'browser' | 'standalone' | 'fullscreen'} display
 */

/** @returns {Device} */
export function detect() {
    const ua = navigator.userAgent;
    const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    const ipad = /iPad/.test(ua) || touchMac;
    const ios = ipad || /iPhone|iPod/.test(ua);
    const android = /Android/i.test(ua);

    const version = ios ? parseFloat((ua.match(/Version\/(\d+(?:\.\d+)?)/) || [])[1]) || null : null;

    let browser = 'other';
    let inApp = false;

    if (ios) {
        if ('TelegramWebviewProxy' in window) {
            browser = 'telegram';
            inApp = true;
        } else if (/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/.test(ua)) {
            browser = 'other';
        } else if (window.webkit?.messageHandlers || !(/Mobile\/15E148/.test(ua) || touchMac)) {
            browser = 'webview';
            inApp = true;
        } else {
            browser = 'safari';
        }
    } else if (/SamsungBrowser/.test(ua)) {
        browser = 'samsung';
    } else if (/Edg(A|e)?\//.test(ua)) {
        browser = 'edge';
    } else if (/Firefox\//.test(ua)) {
        browser = 'firefox';
    } else if (/Chrome\//.test(ua)) {
        browser = 'chrome';
    }

    const display = matchMedia('(display-mode: fullscreen)').matches ? 'fullscreen'
        : (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) ? 'standalone'
            : 'browser';

    return {
        os: ios ? 'ios' : android ? 'android' : 'other',
        version,
        device: ipad ? 'ipad' : ios ? 'iphone' : android ? 'android' : 'desktop',
        browser,
        inApp,
        display
    };
}

/**
 * Сценарии установки. Берётся первая подходящая строка; если она выключена — ничего не предлагается.
 * `env` — какой экран установки показывать.
 */
const SCENARIOS = [
    { id: 'ios-safari', on: true, env: 'safari', match: (d) => d.os === 'ios' && d.browser === 'safari' && d.version >= 26 },
    { id: 'ios-telegram', on: true, env: 'tg', match: (d) => d.os === 'ios' && d.browser === 'telegram' && d.version >= 26 },
    { id: 'ios-inapp', on: true, env: 'inapp', match: (d) => d.os === 'ios' && d.inApp && d.version >= 26 },
    { id: 'ios-old', on: false, match: (d) => d.os === 'ios' },
    { id: 'android', on: false, match: (d) => d.os === 'android' },
    { id: 'desktop', on: false, match: (d) => d.device === 'desktop' }
];

/**
 * @param {Device} d
 * @returns {{ id: string, env: 'safari' | 'tg' | 'inapp' } | null}
 */
export function scenario(d) {
    const found = SCENARIOS.find((s) => s.match(d));
    return found?.on ? { id: found.id, env: found.env } : null;
}
