import { $ID, $ROOM, $RULES, $SHOWPLAYER } from "../watch.js";

/**
 * Тайтл уже открывали в этой вкладке или между тайтлами переходят чаще раза в 5 секунд —
 * заставку повторно не разыгрываем
 * @returns {boolean}
 */
function revisit() {
    try {
        const key = 'watch-loading', now = Date.now();
        const { ids = [], at = 0 } = JSON.parse(sessionStorage.getItem(key)) ?? {};
        const seen = ids.includes($ID) || now - at < 5000;
        sessionStorage.setItem(key, JSON.stringify({ ids: seen ? ids : [...ids, $ID], at: now }));
        return seen;
    } catch {
        return false;
    }
}

// Скрипт заставки не загрузился или упал — страница открывается без неё.
// Упавший `const $LOADING` недоступен даже для typeof, поэтому обращение в try
const Loading = (() => {
    try {
        if (typeof $LOADING !== 'undefined' && $LOADING) return $LOADING;
    } catch { }
    return {
        step() { },
        async finish() {
            document.body.classList.remove('loading');
            document.querySelector('.page-loading').style.display = 'none';
        },
    };
})();

class progress {
    #steps = 1

    constructor() {
        this.progress = 0;
        this.prcnt = 100 / this.#steps;
    }

    set steps(val) {
        this.#steps = val;
        this.prcnt = 100 / this.#steps;
    }

    get steps() {
        return this.#steps;
    }

    NewStep() {
        if (this.progress >= 100) {
            return;
        }
        this.progress += this.prcnt;
        Loading.step(this.progress / 100);
    }
}

class lTransition {
    /**@type {lTransition} */
    static #class;

    /**
     * @returns {lTransition}
     */
    static Init() {
        if (this.#class === undefined) {
            this.#class = new lTransition();
        }
        return this.#class;
    }

    constructor() {
        this.Progress = new progress();
        this.Loading = {
            keys: {
                "point-events": { key: "--s-events", value: `all` },
                "image": { key: "--image", value: undefined },
                "image-gradient": { key: "--i-gradient", value: `linear-gradient(rgba(16, 19, 24, 0.5), rgba(16, 19, 24, 0.9))` },
                "image-postion": { key: "--i-position", value: `center center` },
                "image-size": { key: "--i-size", value: `cover` },
                "image-repeat": { key: "--i-repeat", value: `no-repeat` },
                "progress-color": { key: "--p-bar", value: `#5fbff325` },
                "background": { key: "--background", value: `#101318` },
                "animation-display": { key: "--a-display", value: `none` },
                "animation-background": { key: "--a-background", value: `#000` },
            },

            /**
             * Устанавливает значение настройки для загрузки страницы
             * @param {"point-events" | "image" | "image-gradient" | "image-postion" | "image-size" | "image-repeat" | "progress-color" | "background" | "animation-display" | "animation-background" | Array<{name: "point-events" | "image" | "image-gradient" | "image-postion" | "image-size" | "image-repeat" | "progress-color" | "background" | "animation-display" | "animation-background", value: string}} name 
             * @param {string} value - значение
             */
            Parameters(name, value) {
                const element = $(`.page-loading`);
                if (Array.isArray(name)) {
                    // Если name является массивом, проходимся по каждому элементу
                    name.forEach(({ name, value }) => {
                        if (this.keys[name]) {
                            element.css(this.keys[name].key, value);
                        }
                    });
                } else {
                    // Если name - строка, устанавливаем одно значение
                    if (this.keys[name]) {
                        element.css(this.keys[name].key, value);
                    }
                }
            }
        }
        this.Image = {
            Load: (url, callback = () => { }) => {
                fetch(url).then(async (response) => {
                    const blob = await response.blob();
                    callback(URL.createObjectURL(blob));
                });
            }
        }
    }

    /**
     * Загрузка закончена: заставка открывает страницу, после чего вызывается e и событие "loaded".
     * При прямом переходе к плееру и повторном заходе заставка просто растворяется.
     * @param {Function} e - вызывается, когда страница открыта
     */
    async Loaded(e = () => { }) {
        await Loading.finish({
            quick: Boolean($SHOWPLAYER || $ROOM),
            revisit: revisit(),
            animation: $RULES?.animation,
        });
        e();
        this.#Dispatch("loaded", {});
        return true;
    }

    #callbacks = {
        "loaded": [],
    };

    /**
    * Добавляет обработчик события.
    * @param { "loaded" } event - Название события.
    * @param {Function} callback - Функция обработчик события.
    */
    on(event, callback) {
        if (typeof callback !== "function") return;
        if (this.#callbacks[event] === undefined) {
            this.#callbacks[event] = [];
        }
        this.#callbacks[event].push(callback);
    }

    #Dispatch(event, data) {
        if (this.#callbacks[event] === undefined) return;
        this.#callbacks[event].forEach(callback => callback(data));
    }
}

export const LTransition = lTransition.Init();