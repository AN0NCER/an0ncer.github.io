/**
 * Блок «Время просмотра»: когда аниме начали, когда закончили и сколько прошло.
 * Состояние считается из журнала просмотра, записи списка и данных тайтла.
 */

/**
 * @typedef {import("./mod.watchlog.js").WatchJournal} WatchJournal
 * @typedef {import("./mod.watchlog.js").WatchPast} WatchPast
 *
 * @typedef {'' | 'wait' | 'warn' | 'ok'} Tone
 *
 * @typedef {Object} ViewSide
 * @property {string} label
 * @property {string} date
 * @property {string} sub
 *
 * @typedef {Object} ViewTime
 * @property {'open' | 'pause' | 'stop' | 'done' | 'empty'} kind
 * @property {boolean} [approx] - начало не записано, отсчёт от добавления в список
 * @property {ViewSide} [from]
 * @property {ViewSide} [to]
 * @property {[string, string]} [length] - число и единица
 * @property {{tone: Tone, lead: string, text: string}} [foot]
 * @property {string} [title] - для 'empty'
 * @property {string} [text] - для 'empty'
 */

const DAY = 864e5;

/** Столько дней без серий — пауза */
const PAUSE_DAYS = 21;
/** С этого числа дней длительность считается в месяцах */
const MONTHS_FROM = 90;
const MONTH_DAYS = 30.44;

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WEEK = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

const capital = (s) => s[0].toUpperCase() + s.slice(1);

export function plural(n, one, few, many) {
    const d = n % 10, h = n % 100;

    if (d === 1 && h !== 11) return one;
    return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}

const days = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const episodes = (n) => `${n} ${plural(n, 'серия', 'серии', 'серий')}`;

const clock = (d) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Календарных дней между датами */
const diff = (a, b) => Math.round((new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0)) / DAY);

/** «2 Ноября», для другого года — «2 Ноя 2025» */
function bigDate(d, now) {
    return d.getFullYear() === now.getFullYear()
        ? `${d.getDate()} ${capital(MONTHS[d.getMonth()])}`
        : `${d.getDate()} ${capital(MONTHS_SHORT[d.getMonth()])} ${d.getFullYear()}`;
}

/** «2 ноября», для другого года — «2 ноября 2025» */
function textDate(d, now) {
    const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`;
    return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

/** «сб, 21 ноября» */
const weekDate = (d) => `${WEEK[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;

function inDays(n) {
    return n === 0 ? 'сегодня' : n === 1 ? 'завтра' : `через ${days(n)}`;
}

function ago(d, now) {
    const n = diff(d, now);

    if (n <= 0) return 'сегодня';
    if (n === 1) return 'вчера';
    if (n < 45) return `${days(n)} назад`;

    const months = Math.round(n / MONTH_DAYS);
    if (months < 12) return `${months} ${plural(months, 'месяц', 'месяца', 'месяцев')} назад`;

    const years = Math.round(months / 12);
    return `${years} ${plural(years, 'год', 'года', 'лет')} назад`;
}

/**
 * Длительность: часы, если закончили в пределах суток, от 90 дней — месяцы, от года — годы
 * @returns {[string, string]}
 */
function lengthOf(from, to, finished) {
    if (finished && to - from < DAY) return [String(Math.max(1, Math.round((to - from) / 36e5))), 'ч'];

    const n = Math.max(1, diff(from, to));

    if (n < MONTHS_FROM) return [String(n), plural(n, 'день', 'дня', 'дней')];

    const months = Math.round(n / MONTH_DAYS);
    if (months < 12) return [String(months), 'мес.'];

    const years = Math.floor(months / 12), rest = months % 12;
    return rest ? [`${years} г. ${rest}`, 'мес.'] : [String(years), plural(years, 'год', 'года', 'лет')];
}

/**
 * Темп: «≈ 2 серии в день» или «серия примерно в 4 дня», коротко — «≈ 2 в день» и «1 в 4 дня»
 * @param {boolean} [short]
 */
function pace(eps, from, to, short = false) {
    const perDay = eps / Math.max(1, diff(from, to));

    if (perDay >= 1) return `≈ ${short ? Math.round(perDay) : episodes(Math.round(perDay))} в день`;

    const every = Math.round(1 / perDay);
    const period = every === 1 ? 'день' : days(every);

    return short ? `1 в ${period}` : `серия примерно в ${period}`;
}

/** @returns {Date | null} */
function toDate(value) {
    if (!value) return null;

    const d = new Date(value);
    return isNaN(d) ? null : d;
}

const moment = (label, d, now) => ({ label, date: bigDate(d, now), sub: `${WEEK[d.getDay()]}, ${clock(d)}` });
const today = (now) => ({ label: 'Сейчас', date: bigDate(now, now), sub: `${WEEK[now.getDay()]}, сегодня` });
const listedOn = (d, now) => ({ label: 'В списке с', date: bigDate(d, now), sub: 'начало не записано' });

const empty = (title, text) => ({ kind: 'empty', title, text });

/** Сколько серий просмотрено: по списку, без записи — по месту остановки */
function seen(rate, last) {
    if (rate) return rate.episodes ?? 0;
    return last ? (last.done ? last.ep : last.ep - 1) : 0;
}

/**
 * @param {Object} data
 * @param {WatchJournal | null | undefined} data.journal - undefined: журнал не загрузился
 * @param {object | null} data.rate - запись списка
 * @param {object | null} data.anime - данные тайтла
 * @param {Date} [data.now]
 * @returns {ViewTime}
 */
export function viewTime({ journal, rate, anime, now = new Date() }) {
    if (journal === undefined) {
        return empty('Даты не загрузились', 'Нет связи с сервером или вход не подтверждён.');
    }

    const started = toDate(journal?.started_at);
    const finished = toDate(journal?.finished_at);
    const listed = toDate(rate?.created_at);
    const last = journal?.last ?? null;
    const lastAt = toDate(last?.at);

    const status = rate?.status;
    const released = anime?.status === 'released';
    const aired = (released ? anime?.episodes : anime?.episodesAired) || 0;
    const eps = seen(rate, last);

    if (finished) {
        const from = started ?? (listed && listed < finished ? listed : null);

        if (!from) return empty(`Финиш — ${bigDate(finished, now)}`, 'Начало не записано.');

        const count = eps || aired;
        const rest = [count > 1 && pace(count, from, finished, true), ago(finished, now)];

        return {
            kind: 'done',
            approx: !started,
            from: started ? moment('Старт', started, now) : listedOn(from, now),
            to: moment('Финиш', finished, now),
            length: lengthOf(from, finished, true),
            foot: { tone: 'ok', lead: count ? episodes(count) : 'Просмотрено', text: rest.filter(Boolean).join(' · ') }
        };
    }

    if (status === 'completed' || status === 'rewatching') {
        return empty(
            started ? 'Финиш не записан' : 'Даты не записаны',
            started ? `Старт — ${bigDate(started, now)}.` : 'Первый просмотр прошёл не здесь.'
        );
    }

    const begun = (eps > 0 || last) && status !== 'planned';
    const from = started ?? (begun ? listed : null);

    if (!from) {
        return empty('Отсчёт начнётся с первой серии', 'Дата запишется, когда серия пойдёт в плеере или её отметят.');
    }

    const approx = !started;
    const of = aired ? `${eps} из ${aired}${released ? '' : ' вышедших'}` : episodes(eps);

    const base = {
        approx,
        from: approx ? listedOn(from, now) : moment('Старт', from, now),
        to: today(now),
        length: lengthOf(from, now, false)
    };

    if (status === 'dropped') {
        const foot = { tone: 'warn', lead: 'Заброшено', text: of };

        return lastAt && lastAt > from
            ? { ...base, kind: 'stop', to: moment('Последний раз', lastAt, now), length: lengthOf(from, lastAt, false), foot }
            : { ...base, kind: 'pause', foot };
    }

    const idle = lastAt ? diff(lastAt, now) : 0;
    const left = aired - eps;

    if (status === 'on_hold' || (idle >= PAUSE_DAYS && left > 0)) {
        const held = status === 'on_hold';
        const lead = held ? 'Отложено' : `${days(idle)} без серий`;

        // Отложенное не идёт: отсчёт стоит на последней серии
        const stop = held && lastAt > from
            ? { to: moment('Последний раз', lastAt, now), length: lengthOf(from, lastAt, false) }
            : {};

        return { ...base, ...stop, kind: 'pause', foot: { tone: 'warn', lead, text: left > 0 ? `${of} · осталось ${left}` : of } };
    }

    if (!released && aired > 0 && left <= 0) {
        const next = toDate(anime?.nextEpisodeAt);
        const text = next && next > now
            ? `${aired + 1}-я — ${weekDate(next)}, ${inDays(diff(now, next))}`
            : `${aired + 1}-я ещё не вышла`;

        return { ...base, kind: 'open', foot: { tone: 'wait', lead: 'Выход догнан', text } };
    }

    if (approx) {
        return { ...base, kind: 'open', foot: { tone: '', lead: '', text: `${of} · дни — от добавления в список` } };
    }

    const speed = eps > 0 ? ` · ${pace(eps, from, now)}` : '';
    return { ...base, kind: 'open', foot: { tone: '', lead: '', text: of + speed } };
}

/**
 * Прошлый просмотр, который можно вернуть: последний с датой начала, про который ещё не ответили
 * @param {Object} data
 * @param {WatchJournal | undefined} data.journal
 * @param {object | null} data.rate - запись списка
 * @returns {{from: number, past: WatchPast} | null}
 */
export function pastView({ journal, rate }) {
    const from = Object.keys(journal?.archive ?? {})
        .map(Number)
        .filter((key) => key > (journal.asked ?? 0) && journal.archive[key].started_at)
        .sort((a, b) => b - a)[0];

    if (!from || !rate) return null;

    const past = journal.archive[from];

    // Досмотренное возвращается обеими датами, поэтому только к досмотренному
    const fits = past.finished_at
        ? rate.status === 'completed' || rate.status === 'rewatching'
        : rate.status !== 'planned';

    return fits ? { from, past } : null;
}

// ─── Отрисовка ───────────────────────────────────────────

function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}

function side({ label, date, sub }) {
    const node = el('div', 'vt-side');
    node.append(el('span', 'vt-label', label), el('b', 'vt-date', date), el('span', 'vt-sub', sub));
    return node;
}

/**
 * @param {ReturnType<typeof pastView>} view
 * @param {HTMLElement} host
 */
export function renderPast(view, host, now = new Date()) {
    host.hidden = !view;
    if (!view) return;

    const { started_at, finished_at, last } = view.past;
    const bold = (time) => el('b', '', textDate(new Date(time), now));

    const text = [];

    if (finished_at) {
        text.push('Раньше досмотрели: ', bold(started_at));
        if (diff(started_at, finished_at) > 0) text.push(' — ', bold(finished_at));
    } else {
        text.push('Раньше начинали ', bold(started_at));
        if (last) text.push(last.done ? ', остановились после ' : ', остановились на ', el('b', '', `${last.ep}-й серии`));
    }

    host.querySelector('.as-past-text').replaceChildren(...text);
    host.querySelector('[data-as="past-yes"]').textContent = finished_at ? 'Вернуть даты' : 'Вернуть начало';
}

/**
 * @param {ViewTime} view
 * @param {HTMLElement} host
 */
export function renderViewTime(view, host) {
    host.className = 'as-time';
    host.dataset.kind = view.kind;
    host.classList.toggle('-approx', !!view.approx);

    if (view.kind === 'empty') {
        const icon = el('span', 'vt-ico');
        icon.innerHTML = '<svg viewBox="0 0 640 640" aria-hidden="true"><use href="#i-calendar"></use></svg>';

        const text = el('div', 'vt-text');
        text.append(el('b', '', view.title), el('span', '', view.text));

        host.replaceChildren(icon, text);
        return;
    }

    const sides = el('div', 'vt-sides');
    sides.append(side(view.from), side(view.to));

    const pill = el('span', 'vt-pill');
    pill.append(el('b', '', `${view.approx ? '≈ ' : ''}${view.length[0]}`), el('span', '', view.length[1]));

    const line = el('div', 'vt-line');
    line.append(el('i', 'vt-dot'), el('i', 'vt-bar'), pill, el('i', 'vt-bar'), el('i', 'vt-dot'));

    const { tone, lead, text } = view.foot;
    const foot = el('div', 'vt-foot');
    foot.dataset.tone = tone;
    if (lead) foot.append(el('b', '', lead), ' · ');
    foot.append(text);

    host.replaceChildren(sides, line, foot);
}
