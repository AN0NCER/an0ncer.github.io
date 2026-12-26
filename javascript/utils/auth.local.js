const KEYS = ["access_token", "access_whoami"];
const ANIME = "anime-db";

/**
 * Очищает данные аккаунта на устройстве.
 * В anime-db остаётся только fplay — озвучка, предложенная для частей франшизы
 */
export function clearLocal() {
    KEYS.forEach((key) => localStorage.removeItem(key));

    let kept = [];
    try {
        kept = Object.entries(JSON.parse(localStorage.getItem(ANIME)) ?? {})
            .filter(([, x]) => x?.fplay)
            .map(([id, { fplay }]) => [id, { fplay }]);
    } catch (err) {
        console.warn(`[auth.local] - ${err.message}`);
    }

    // Сначала удаляем: данные аккаунта не должны остаться, даже если запись не удастся
    localStorage.removeItem(ANIME);
    if (kept.length) localStorage.setItem(ANIME, JSON.stringify(Object.fromEntries(kept)));
}
