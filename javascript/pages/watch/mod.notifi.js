import { TNotifi } from "../../modules/tun.notification.js";
import { $ID, Player } from "../watch.js";
import { DBAnime } from "./mod.db.js";
import { TEvents } from "./utils/util.event.js";

export const ANotifi = new class extends TEvents {
    #hasProcess = false;

    hasNotify(id = undefined) {
        if (id === undefined) {
            id = Player.selected?.id;
        }

        const save = DBAnime.get("notifications");

        return save.includes(id);
    }

    /**
     * @param {string} [id] результат Kodik; без него — озвучка плеера
     * @returns {Promise<boolean | null>} false — отказались, null — сервер не принял
     */
    async subscribe(id = undefined) {
        if (this.#hasProcess) return false;
        this.#hasProcess = true;

        try {
            if (id === undefined) {
                id = Player.selected?.id;
            }

            const permission = await TNotifi.request();
            if (permission !== 1) return false;

            const kodik = Player.results.get(id);
            const title = kodik.title ?? kodik.other_title ?? kodik.title_orig;
            const dub = kodik.translation.title;
            const type = kodik.translation.type === "voice" ? "в озвучке" : "с субтитрами";

            const anime_allowed = await TNotifi.requestWin(`Хотите получать уведомления, когда выйдет новый эпизод «${title}» ${type} ${dub}?`);
            if (anime_allowed !== 1) return false;

            const { Tunime } = await import('../../modules/api.tunime.js');

            /**@type {string[]} */
            const notifi_list = DBAnime.get("notifications", null);

            const response = await Tunime.api.device.notify.subscription("dubEpisode")
                .POST({ kodik_id: id, anime_id: $ID, last_episode: kodik.last_episode });

            if (response.status !== 200) {
                console.warn('Не удалось подписаться на аниме.', response);
                return null;
            }

            if (!notifi_list.includes(response.value.kodikId)) {
                notifi_list.push(response.value.kodikId);
                DBAnime.set("notifications", null, notifi_list);
            }

            this.trigger('subscribe', [response.value.kodikId]);
            return true;
        } finally {
            this.#hasProcess = false;
        }
    }

    /**
     * @param {string} [id] результат Kodik; без него — озвучка плеера
     * @returns {Promise<boolean | null>} null — сервер не принял
     */
    async unsubscribe(id = undefined) {
        if (this.#hasProcess) return false;
        this.#hasProcess = true;

        try {
            if (id === undefined) {
                id = Player.selected?.id;
            }

            const { Tunime } = await import('../../modules/api.tunime.js');

            const response = await Tunime.api.device.notify.subscription("dubEpisode").DELETE({ kodik_id: id });

            if (response.status !== 200) {
                console.warn('Не удалось отписаться от уведомления', response);
                return null;
            }

            const notifi_list = new Set(DBAnime.get("notifications", null));

            if (notifi_list.has(id)) {
                notifi_list.delete(id);
                DBAnime.set("notifications", null, [...notifi_list])
            }

            this.trigger('unsubscribe', [id]);
            return true;
        } finally {
            this.#hasProcess = false;
        }
    }

    /** @returns {Promise<boolean | null>} null — сервер не принял */
    async unsubscribeAll() {
        if (this.#hasProcess) return false;
        this.#hasProcess = true;

        try {
            const { Tunime } = await import('../../modules/api.tunime.js');

            const response = await Tunime.api.device.notify.subscription("dubEpisode").DELETE({ anime_id: $ID });

            if (response.status !== 200) {
                console.warn('Не удалось отписаться от всех уведомлений', response);
                return null;
            }

            const removed = DBAnime.get('notifications');
            DBAnime.set("notifications", null, []);

            this.trigger('unsubscribe', removed);
            return true;
        } finally {
            this.#hasProcess = false;
        }
    }
}();