/**
 * Общая очередь запросов в Shikimori. Он принимает не больше 5 запросов в секунду и 90 в минуту,
 * а на лишние отвечает 429. Тогда ждёт вся очередь, а не каждый запрос сам по себе.
 *
 *   const user = await shiki(() => Users.show(1).GET(), { priority: 1 });
 */

const LIMITS = {
    PARALLEL: 3,
    SECOND: 5,
    // С запасом: страница делает запросы и мимо очереди
    MINUTE: 80
};

/** Сколько раз повторять: просит подождать / не ответил или сломался */
const TRIES = { BUSY: 5, FAIL: 1 };

const PAUSE_MAX = 10 * 1000;

export class ShikiError extends Error {
    /** @param {number} status - 0: нет связи @param {any} [details] */
    constructor(status, details) {
        super(status ? `Shikimori: ${status}` : 'Shikimori: нет связи');
        this.name = 'ShikiError';
        this.status = status;
        this.details = details;
    }
}

/** @type {Array<{ run: Function, priority: number | (() => number), signal?: AbortSignal, busy: number, fails: number, resolve: Function, reject: Function }>} */
const waiting = [];

/** Когда начинались запросы за последнюю минуту */
let starts = [];

let active = 0;
let pausedTill = 0;
let pauses = 0;
let timer = null;

const rank = ({ priority }) => typeof priority === 'function' ? priority() : priority;

/** Самый важный; среди равных — кто раньше встал */
function next() {
    let best = 0;
    for (let i = 1; i < waiting.length; i++) {
        if (rank(waiting[i]) > rank(waiting[best])) best = i;
    }
    return waiting.splice(best, 1)[0];
}

/** Через сколько миллисекунд можно начать следующий запрос */
function delay(now) {
    starts = starts.filter((t) => now - t < 60_000);

    const free = (limit, span) => starts.length < limit ? 0 : starts[starts.length - limit] + span - now;
    return Math.max(0, pausedTill - now, free(LIMITS.SECOND, 1000), free(LIMITS.MINUTE, 60_000));
}

function pump() {
    clearTimeout(timer);

    while (waiting.length > 0 && active < LIMITS.PARALLEL) {
        const wait = delay(Date.now());

        if (wait > 0) {
            timer = setTimeout(pump, wait);
            return;
        }

        start(next());
    }
}

async function start(job) {
    starts.push(Date.now());
    active++;

    let response;
    try {
        response = await job.run();
    } catch (err) {
        response = { failed: true, error: err };
    }

    active--;
    finish(job, response);
    pump();
}

function finish(job, response) {
    if (!response?.failed) {
        pauses = 0;
        job.resolve(response);
        return;
    }

    // Нет связи: Fetch отдаёт status 404 вместе с самой ошибкой
    const status = response.error ? 0 : response.status;

    if (job.signal?.aborted) return;

    if (status === 429 && job.busy++ < TRIES.BUSY) {
        // Несколько отказов подряд от запросов, ушедших вместе, — одна пауза
        if (Date.now() >= pausedTill) pausedTill = Date.now() + Math.min(1000 * 2 ** pauses++, PAUSE_MAX);
        waiting.unshift(job);
        return;
    }

    if ((status === 0 || status >= 500) && navigator.onLine !== false && job.fails++ < TRIES.FAIL) {
        setTimeout(() => {
            if (job.signal?.aborted) return;
            waiting.unshift(job);
            pump();
        }, 1000);
        return;
    }

    job.reject(new ShikiError(status, response.details));
}

/**
 * @template T
 * @param {() => Promise<T>} run - сам запрос: из api.shiki.js или Fetch
 * @param {{ priority?: number | (() => number), signal?: AbortSignal }} [options]
 *  priority — чем больше, тем раньше; функция спрашивается перед каждым запросом, поэтому блок, до которого докрутили, обгонит остальные
 * @returns {Promise<T>} ответ; ошибка — ShikiError, отмена — причина из signal
 */
export function shiki(run, { priority = 0, signal } = {}) {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(signal.reason);

        const job = { run, priority, signal, busy: 0, fails: 0, resolve, reject };

        signal?.addEventListener('abort', () => {
            const i = waiting.indexOf(job);
            if (i !== -1) waiting.splice(i, 1);
            reject(signal.reason);
        }, { once: true });

        waiting.push(job);
        pump();
    });
}
