// Окно «Проблема с озвучкой» (TSheet, data-sheet="dub-report"): серия, что не так, время и описание.
// Открывается из листа и меню озвучки поверх окна «Озвучки». Гостю вместо формы предлагает войти.

import { OAuth } from "../../../core/main.core.js";
import { TSheet } from "../../../core/sheet/sheet.core.js";
import { Tunime } from "../../../modules/api.tunime.js";
import { plural } from "../../../modules/dubs/dubs.format.js";
import { Popup } from "../../../modules/tun.popup.js";
import { $ID } from "../../watch.js";
import { IPlayer } from "../mod_player.js";
import createGlide from "../utils/util.glide.js";
import { avatar } from "./mod.list.js";

/** Серий больше — вместо сетки одна строка с прокруткой */
const GRID_MAX = 24;
/** Самое короткое описание для «Другое» */
const TEXT_MIN = 10;

/**
 * @typedef {object} Issue
 * @property {string} id
 * @property {string} name
 * @property {string} about
 * @property {string} hint подсказка в поле «Описание»
 * @property {boolean} [timed] у проблемы есть место в серии
 */

/** @type {{ voice: Issue[], subs: Issue[] }} */
const ISSUES = {
    voice: [
        { id: 'sync', name: 'Звук не совпадает', about: 'отстаёт или спешит', hint: 'Например: голос отстаёт примерно на секунду', timed: true },
        { id: 'silent', name: 'Нет звука', about: 'пропадает или тишина', hint: 'Например: после опенинга звук пропадает', timed: true },
        { id: 'wrong', name: 'Не та озвучка', about: 'другая студия или оригинал', hint: 'Какая озвучка на самом деле, если знаете' },
        { id: 'ep', name: 'Не та серия', about: 'звук от другой серии', hint: 'Какая серия на самом деле, если знаете' },
        { id: 'bad', name: 'Плохой звук', about: 'тихо, шумы, эхо', hint: 'Например: голоса тише музыки', timed: true },
        { id: 'cut', name: 'Озвучено не всё', about: 'куски без перевода', hint: 'Например: эндинг и превью без перевода', timed: true },
        { id: 'other', name: 'Другое', about: 'опишите ниже', hint: 'Что случилось', timed: true },
    ],
    subs: [
        { id: 'sync', name: 'Не совпадают по времени', about: 'раньше или позже реплик', hint: 'Например: отстают примерно на секунду', timed: true },
        { id: 'miss', name: 'Пропадают', about: 'часть реплик без текста', hint: 'Например: нет надписей на экране', timed: true },
        { id: 'err', name: 'Ошибки в переводе', about: 'опечатки, не тот смысл', hint: 'Например: «он» вместо «она»', timed: true },
        { id: 'ep', name: 'Не та серия', about: 'текст от другой серии', hint: 'Какая серия на самом деле, если знаете' },
        { id: 'other', name: 'Другое', about: 'опишите ниже', hint: 'Что случилось', timed: true },
    ],
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Время, набранное без двоеточий: 812 → 8:12 @param {string} v */
function toTime(v) {
    if (!v || v.includes(':')) return v;
    if (v.length <= 2) return `0:${v.padStart(2, '0')}`;
    if (v.length <= 4) return `${v.slice(0, -2)}:${v.slice(-2)}`;
    return `${v.slice(0, -4)}:${v.slice(-4, -2)}:${v.slice(-2)}`;
}

/** @param {string} v @returns {number | null} секунды; null — пусто, NaN — не время */
function toSec(v) {
    if (!v) return null;
    const m = toTime(v).match(/^(?:(\d+):)?(\d{1,3}):(\d{2})$/);
    if (!m || +m[3] > 59 || (m[1] && +m[2] > 59)) return NaN;
    return (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3];
}

/** @param {number} sec */
function clock(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(Math.floor(sec % 60)).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** «4 серия», «серии 2–5», «7 серий» @param {Set<number>} eps @param {boolean} film @param {boolean} [acc] «4 серию» */
function epsText(eps, film, acc = false) {
    if (film) return 'фильм';
    const a = [...eps].sort((x, y) => x - y), n = a.length;
    if (n === 1) return `${a[0]} ${acc ? 'серию' : 'серия'}`;
    if (a[n - 1] - a[0] === n - 1) return `серии ${a[0]}–${a[n - 1]}`;
    return n > 4 ? `${n} ${plural(n, [acc ? 'серию' : 'серия', 'серии', 'серий'])}` : `серии ${a.join(', ')}`;
}

/** Почему сообщение не принято: по статусу ответа @param {import('../../../core/hub.core.js').tResponse} r */
function reason(r) {
    if (r.status === 403) return 'Не получилось проверить аккаунт. Попробуйте позже';
    // После нескольких попыток вместо статуса приходит текст ошибки
    if (r.status === 429 || /429/.test(r.err ?? '')) return 'Слишком много сообщений. Попробуйте позже';
    return 'Не получилось отправить сообщение';
}

/**
 * @param {object} o
 * @param {() => import('./mod.list.js').DubItem[]} o.items озвучки этого аниме
 * @param {() => any} o.anime
 * @param {(tr: number) => boolean} o.pick включить озвучку в плеере
 */
export function ReportWindow({ items, anime, pick }) {
    const Player = IPlayer.Init();
    const win = new TSheet('[data-sheet="dub-report"]', { size: 'fit', desk: 'dialog' });
    const $ = (s) => win.root.querySelector(s);

    const eps = $('.rp-eps');
    const types = $('.rp-types');
    const from = /** @type {HTMLInputElement} */ ($('[data-rp="from"]'));
    const to = /** @type {HTMLInputElement} */ ($('[data-rp="to"]'));
    const text = /** @type {HTMLTextAreaElement} */ ($('[data-rp="text"]'));
    const sendBtn = /** @type {HTMLButtonElement} */ ($('[data-rp="send"]'));
    const glide = createGlide(eps);

    /**
     * Что заполнено; закрыли окно — остаётся черновиком для той же озвучки
     * @type {{ d: import('./mod.list.js').DubItem, eps: Set<number>, type: string | null, whole: boolean } | null}
     */
    let form = null;
    /** Серия в плеере */
    let now = 0;
    let busy = false;

    const playerName = () => Player.name === 'tunime' ? 'Tunime' : 'Kodik';
    const issues = () => ISSUES[form.d.subs ? 'subs' : 'voice'];
    const issue = () => issues().find((x) => x.id === form.type);
    /** Время указывают для одной серии */
    const single = () => form.d.film || form.eps.size === 1;
    const timed = () => !!issue()?.timed && !form.whole && single();

    /** Секунда в плеере, если там выбранная серия этой озвучки; иначе 0 */
    const playing = () => {
        const { d } = form;
        if (!d.sel || !(d.film || (form.eps.size === 1 && form.eps.has(now)))) return 0;
        return Math.floor(Player.VData.time || 0);
    };

    /** Чего не хватает; пусто — можно отправлять */
    const missing = () => {
        if (!form.d.film && !form.eps.size) return 'Выберите серию';
        if (!issue()) return 'Выберите, что не так';
        if (form.type === 'other' && text.value.trim().length < TEXT_MIN) return 'Опишите проблему — хотя бы пару слов';
        if (timed()) {
            const a = toSec(from.value), b = toSec(to.value);
            if (Number.isNaN(a) || Number.isNaN(b)) return 'Время — в виде 12:34';
            if (a != null && b != null && b <= a) return '«До» должно быть позже «С»';
        }
        return '';
    };

    /** «4 серия · звук не совпадает · с 8:12 до 9:30» */
    const summary = () => {
        const a = timed() && toTime(from.value), b = timed() && toTime(to.value);
        const when = [a && `с ${a}`, b && `до ${b}`].filter(Boolean).join(' ');
        return [cap(epsText(form.eps, form.d.film)), issue().name.toLowerCase(), when].filter(Boolean).join(' · ');
    };

    const foot = () => {
        const no = missing();
        const hint = $('.rp-hint');
        hint.textContent = no || summary();
        hint.classList.toggle('-ok', !no);
        sendBtn.disabled = !!no || busy;
        sendBtn.setAttribute('aria-busy', String(busy));
        $('.rp-count').textContent = `${text.value.length}/${text.maxLength}`;
    };

    /** Нажатые кнопки и разделы, которые зависят от выбора */
    const sync = () => {
        const { d } = form;
        const type = issue();
        for (const b of eps.children) b.setAttribute('aria-pressed', String(form.eps.has(Number(b.dataset.n))));
        for (const b of types.children) b.setAttribute('aria-pressed', String(b.dataset.type === form.type));
        $('[data-rp="all"]').textContent = form.eps.size === d.ep ? 'Снять все' : 'Все';

        $('.rp-when').hidden = !type?.timed;
        $('.rp-time').hidden = $('.rp-quick').hidden = !single();
        $('.rp-many').hidden = single();
        from.disabled = to.disabled = form.whole;
        const sec = playing();
        const nowBtn = $('[data-rp="now"]');
        nowBtn.hidden = !sec || form.whole;
        nowBtn.querySelector('span').textContent = `Сейчас в плеере · ${clock(sec)}`;
        $('[data-rp="whole"]').setAttribute('aria-pressed', String(form.whole));

        text.placeholder = type?.hint ?? 'Что случилось';
        $('.rp-need').textContent = form.type === 'other' ? 'обязательно' : 'не обязательно';
        foot();
        if (win.open) win.refresh();
    };

    /** Всё, что зависит только от озвучки */
    const fill = () => {
        const { d } = form;
        const title = d.subs ? 'Проблема с субтитрами' : 'Проблема с озвучкой';
        const a = anime();
        const name = a?.russian || a?.name || '';

        win.panel.setAttribute('aria-label', title);
        $('.rp-head .ds-av').outerHTML = avatar(d, '-lg');
        $('.rp-head b').textContent = title;
        $('.rp-head span').textContent = [d.name, name].filter(Boolean).join(' · ');

        $('.rp-episodes').hidden = d.film;
        $('.rp-has').textContent = d.full ? 'можно несколько' : `${d.subs ? 'есть' : 'озвучено'} ${d.ep} из ${d.total}`;
        $('[data-rp="all"]').hidden = d.ep < 2;
        eps.classList.toggle('-row', d.ep > GRID_MAX);
        eps.innerHTML = d.film ? '' : Array.from({ length: d.ep }, (_, i) => i + 1)
            .map((n) => `<button type="button" data-n="${n}"${n === now ? ' class="-now" aria-label="' + n + ', сейчас в плеере"' : ''}>${n}</button>`).join('');
        $('.rp-note').hidden = d.film || !(now >= 1 && now <= d.ep);

        types.innerHTML = issues()
            .map((x) => `<button type="button" data-type="${x.id}"><b>${x.name}</b><small>${x.about}</small></button>`).join('');
        from.placeholder = to.placeholder = d.film ? 'ч:мм:сс' : 'мм:сс';
        $('[data-rp="whole"]').textContent = d.film ? 'Весь фильм' : 'Всю серию';

        const info = {
            'Аниме': name,
            [d.subs ? 'Субтитры' : 'Озвучка']: d.name,
            'Плеер': playerName(),
            'Устройство': 'браузер, система и версия сайта',
            'Аккаунт': OAuth.user?.nickname ?? 'Shikimori',
        };
        $('.rp-info dl').innerHTML = Object.entries(info).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
    };

    /** Экран «Спасибо, передали»: что проверят и чем заменить озвучку */
    const done = () => {
        const { d } = form;
        $('.rp-thanks').textContent = `Проверим ${epsText(form.eps, d.film, true)} ${d.subs ? 'в субтитрах' : 'в озвучке'} «${d.name}».`;

        const full = d.subs ? [] : items().filter((x) => !x.subs && x.full && x.id !== d.id);
        const alt = full.find((x) => x.fav) ?? full.sort((x, y) => (y.fr?.on.size ?? 0) - (x.fr?.on.size ?? 0))[0];
        const box = $('.rp-alt');
        box.hidden = !alt;
        if (alt) {
            box.dataset.tr = String(alt.id);
            box.querySelector('.ds-av').outerHTML = avatar(alt);
            box.querySelector('b').textContent = alt.name;
        }
        win.setScreen('done');
    };

    const submit = async () => {
        if (busy || missing()) return;
        const sent = form;
        const { d } = sent;
        const a = anime();
        const start = timed() ? toSec(from.value) : null;
        const end = timed() ? toSec(to.value) : null;

        busy = true;
        foot();
        const response = await Tunime.dubs.report({
            aid: $ID,
            dub: d.id,
            kind: d.subs ? 'subs' : 'voice',
            type: sent.type,
            eps: [...sent.eps].sort((x, y) => x - y).join(','),
            ...(start != null && { from: start }),
            ...(end != null && { to: end }),
            text: text.value.trim(),
            title: a?.russian || a?.name || '',
            name: d.name,
            player: playerName(),
            nick: OAuth.user?.nickname ?? '',
        });
        busy = false;
        foot();

        if (!response.complete) {
            new Popup('dub-report', reason(response));
            return;
        }
        // Пока отправляли, окно закрыли или открыли для другой озвучки
        if (form !== sent || !win.open) {
            if (form === sent) form = null;
            new Popup('dub-report', 'Сообщение отправлено');
            return;
        }
        done();
        form = null;
    };

    // ─── Нажатия и ввод ───────────────────────────────────────

    eps.addEventListener('click', (e) => {
        const n = Number(/** @type {HTMLElement} */ (e.target).closest('button')?.dataset.n);
        if (!n) return;
        if (!form.eps.delete(n)) form.eps.add(n);
        sync();
    });

    types.addEventListener('click', (e) => {
        const b = /** @type {HTMLElement} */ (e.target).closest('button');
        if (!b) return;
        form.type = b.dataset.type;
        sync();
    });

    win.root.addEventListener('click', (e) => {
        const el = /** @type {HTMLElement} */ (e.target).closest('button[data-rp]');
        switch (el?.dataset.rp) {
            case 'close':
                win.hide();
                break;
            case 'all':
                form.eps = new Set(form.eps.size === form.d.ep ? [] : Array.from({ length: form.d.ep }, (_, i) => i + 1));
                sync();
                break;
            case 'now':
                from.value = clock(playing());
                sync();
                break;
            case 'whole':
                form.whole = !form.whole;
                sync();
                break;
            case 'info': {
                const open = $('.rp-info').classList.toggle('-open');
                el.setAttribute('aria-expanded', String(open));
                win.refresh();
                break;
            }
            case 'send':
                submit();
                break;
            case 'alt':
                if (pick(Number($('.rp-alt').dataset.tr))) win.hide();
                break;
        }
    });

    for (const field of [from, to]) {
        field.addEventListener('input', () => {
            field.value = field.value.replace(/[^\d:]/g, '');
            foot();
        });
        field.addEventListener('change', () => {
            field.value = toTime(field.value);
            foot();
        });
    }
    text.addEventListener('input', foot);

    return {
        /**
         * @param {number} tr
         * @param {HTMLElement} [anchor] куда вернуть фокус
         */
        open(tr, anchor) {
            const d = items().find((x) => x.id === tr);
            if (!d) return;

            now = Number(Player.CEpisodes.selected) || 0;
            const draft = form?.d.id === tr && (form.type || text.value);
            if (draft) form.d = d;
            else {
                form = { d, eps: new Set(!d.film && now >= 1 && now <= d.ep ? [now] : []), type: null, whole: false };
                from.value = to.value = text.value = '';
            }
            fill();
            sync();
            win.setScreen(OAuth.auth ? 'form' : 'login');

            win.anchor = anchor ?? null;
            win.show();
            win.body.scrollTop = 0;
            glide.center(eps.querySelector('.-now'), { animated: false });
        },
    };
}
