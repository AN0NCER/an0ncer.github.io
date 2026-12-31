/**
 * Место просмотра словами: серия, остановка, что дальше.
 */

export const INFO = 'Кто видит, что вы смотрите';

/** Осталось меньше — это титры, серию считаем досмотренной */
const CREDITS = 120;

/** Титры идут не дольше: потом видео уже не идёт, даже если об этом не сообщили */
const AFTER = 3 * 60 * 1000;

/** Отметка «видео идёт» не бывает старше */
const LIVE_MAX = 6 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');

function clock(seconds) {
    const all = Math.floor(seconds), hours = Math.floor(all / 3600), minutes = Math.floor(all / 60) % 60;
    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(all % 60)}` : `${minutes}:${pad(all % 60)}`;
}

function minutesLeft(seconds) {
    const n = Math.max(1, Math.round(seconds / 60)), a = n % 100, b = n % 10;
    if (b === 1 && a !== 11) return `осталась ${n} минута`;
    return `осталось ${n} ${b > 1 && b < 5 && (a < 10 || a > 20) ? 'минуты' : 'минут'}`;
}

/** «сегодня», «вчера», «12 декабря», «12 декабря 2025 г.» */
export function dayOf(at, now = new Date()) {
    const date = new Date(at);
    const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((start(now) - start(date)) / 864e5);

    if (days <= 0) return 'сегодня';
    if (days === 1) return 'вчера';
    return date.toLocaleDateString('ru', { day: 'numeric', month: 'long', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
}

export const watchUrl = (id, resume) => `/watch.html?id=${id}${resume ? '&player=true' : ''}`;

const FORMATS = { tv: 'ТВ-сериал', movie: 'Фильм', ova: 'OVA', ona: 'ONA', special: 'Спецвыпуск', tv_special: 'Спецвыпуск', music: 'Клип' };

/** «ТВ-сериал», «Фильм» */
export const formatOf = ({ kind }) => FORMATS[kind] ?? '';

/** Досмотрели последнюю вышедшую серию, а аниме ещё не кончилось */
const waits = (ep, { episodes, aired, loading }) => !loading && aired > 0 && ep >= aired && ep !== episodes;

export const studioUrl = (id) => `/studio.html?id=${id}`;

export const dubsTitle = (mine) => mine ? 'Мои любимые озвучки' : 'Любимые озвучки';

/** Что будет, если нажать: для владельца */
function nextOf({ ep, done, pos }, anime) {
    const { episodes, aired, loading } = anime;

    if (episodes === 1) return done ? 'Открыть аниме' : 'Продолжить просмотр';
    if (!done) return `${pos === 0 ? 'Включить' : 'Продолжить'} ${ep}-ю серию`;
    if (loading || !aired) return 'Продолжить просмотр';
    return ep < aired ? `Включить ${ep + 1}-ю серию` : 'Открыть аниме';
}

/**
 * @param {{ ep: number, done: boolean, pos: number | null, dur: number | null, at: number | null, live: boolean }} last - pos и at null: время закрыто
 * @param {{ episodes: number, aired: number, loading?: boolean }} anime
 * @param {number} got - когда пришёл ответ
 * @returns {{ playing: boolean, series: string, short: string, state: string, side: string, part: number | null, next: string }}
 *  short — серия для строки списка, side — справа на кадре, part — сколько просмотрено, от 0 до 1
 */
export function placeOf(last, anime, got, now = Date.now()) {
    const { ep, done, pos, dur, at, live } = last;
    const passed = live ? Math.min(LIVE_MAX, Math.max(0, got - (at ?? got))) + (now - got) : 0;
    const place = pos === null ? null : done ? dur : Math.min(dur || Infinity, pos + passed / 1000);
    const left = !done && place !== null && dur ? dur - place : null;

    const playing = live && (done ? passed < AFTER : left !== 0);
    const over = done || (left !== null && left < CREDITS && place > dur * .8);

    const film = anime.episodes === 1;
    const series = film ? '' : `${ep}-я серия${anime.episodes ? ` из ${anime.episodes}` : ''}`;
    const short = film ? '' : anime.episodes ? `${ep}-я из ${anime.episodes}` : series;

    let state = '', side = '';

    if (playing) {
        state = 'Смотрит сейчас';
        side = over ? 'конец серии' : left === null ? '' : minutesLeft(left);
    } else if (over) {
        state = film ? 'Досмотрено' : 'Серия досмотрена';
        side = waits(ep, anime) ? `${ep + 1}-я ещё не вышла` : '';
    } else {
        // Серию только открыли: места ещё нет
        state = !place ? '' : dur ? `${clock(place)} из ${clock(dur)}` : clock(place);
        side = !place || left === null ? '' : minutesLeft(left);
    }

    return {
        playing, series, short, state, side,
        part: done || (over && !playing) ? 1 : left === null || place === 0 ? null : place / dur,
        next: nextOf(last, anime)
    };
}
