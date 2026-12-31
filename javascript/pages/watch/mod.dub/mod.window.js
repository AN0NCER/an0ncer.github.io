// Окно «Озвучки» (TSheet) и кнопка выбора озвучки под плеером.

import { TSheet } from "../../../core/sheet/sheet.core.js";
import { getTitlesDubs } from "../../../modules/dubs/api.dubs.js";
import { $ID } from "../../watch.js";
import { $FRANCHISE } from "../mod.chronology.js";
import { $ANIME } from "../mod.resource.js";
import { IPlayer } from "../mod_player.js";
import { TNotifi } from "../../../modules/tun.notification.js";
import { Popup } from "../../../modules/tun.popup.js";
import { DBAnime } from "../mod.db.js";
import { ANotifi } from "../mod.notifi.js";
import { DubVoice } from "./mod.voice.js";
import { avatar, hereOf, renderList, toItems } from "./mod.list.js";
import { toFranchise } from "./mod.franchise.js";
import { animeDubs, fplayOf, franDub } from "./mod.frandub.js";
import { mineOf, rankStudios, tipHTML } from "./mod.plan.js";
import { PlanWindow } from "./mod.plan.win.js";
import { ReportWindow } from "./mod.report.js";

const SUB_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-subtitles"></use></svg>';

/** @typedef {'all' | 'fav' | 'fran' | 'subs'} DubFilter */

/** @type {Record<DubFilter, (d: import('./mod.list.js').DubItem) => boolean>} */
const FILTERS = {
    all: () => true,
    fav: (d) => d.fav,
    fran: (d) => !!d.fr?.all,
    subs: (d) => d.subs,
};

/** Пустой список под фильтром */
const EMPTY = {
    all: 'Озвучек пока нет',
    fav: 'Здесь будут избранные озвучки. Добавить — «⋯» у озвучки → «В избранное»',
    fran: 'Всю франшизу целиком пока никто не озвучил',
    subs: 'Субтитров пока нет',
};

export function InitDub() {
    const Player = IPlayer.Init();
    const win = new TSheet('[data-sheet="dub"]', {
        closable: true,
        // Боком: шапка с фильтрами и панелью — колонка слева, список во всю высоту
        land: 'aside',
        desk: 'dialog',
        verification: () => true,
    });
    const $ = (s) => win.root.querySelector(s);
    const btn = /** @type {HTMLButtonElement} */ (document.querySelector('.dub-open'));
    const favBtn = /** @type {HTMLButtonElement} */ (document.querySelector('.dub-open-b[data-dub="fav"]'));
    const bellBtn = /** @type {HTMLButtonElement} */ (document.querySelector('.dub-open-b[data-dub="bell"]'));

    let anime = null;
    /** Студии и состояния из API озвучек; нет ответа — список только по Kodik @type {import('./mod.list.js').DubApi | null} */
    let api = null;
    /** Части франшизы (больше одной) и кто что озвучил @type {import('./mod.franchise.js').DubFranchise | null} */
    let fran = null;
    /** @type {import('./mod.list.js').DubItem[]} */
    let items = [];
    /** @type {DubFilter} */
    let filter = 'all';
    /** Озвучка, по которой ждём ответ об уведомлениях (id результата Kodik) @type {string | null} */
    let busy = null;
    /** @type {ReturnType<typeof DubVoice> | null} */
    let voice = null;

    // ─── Данные ───────────────────────────────────────────────

    const fill = () => {
        if (!anime || !Player.inited) return;

        items = toItems(Player.resultsVoice, anime, {
            sel: Player.CTranslation.id,
            fav: Player.CTranslation.saved,
            bell: new Set(DBAnime.get('notifications') || []),
        }, api, fran);
        offer();
        counts();
        list();
        current();
        dock();
        tip();
        plan.update();
        voice?.update();
        if (fran && api) plan.refresh();
    };

    /** Отметить озвучку, предложенную для этой части; у студии с несколькими ветками — ту, что включается */
    const offer = () => {
        const set = fplayOf($ID);
        const tr = set?.studio == null ? undefined : hereOf(items, false).get(set.studio)?.tr;
        for (const d of items) {
            d.offer = d.id !== tr ? null
                : set.studio === set.all.studio ? 'Выбрана для всех частей' : `Вместо ${set.all.name}: её здесь нет`;
        }
    };

    /** Список под выбранным фильтром; «Ещё» — только у «Все» */
    const list = () => {
        const el = $('.ds-list');
        const shown = items.filter(FILTERS[filter]);
        if (shown.length) renderList(el, shown, anime);
        else el.innerHTML = `<p class="ds-empty">${EMPTY[filter]}</p>`;
        $('.ds-more').hidden = !fran || fran.parts.length < 2 || filter !== 'all';
    };

    /** @param {DubFilter} f */
    const setFilter = (f) => {
        filter = f;
        win.root.querySelectorAll('[data-ds-filter]').forEach((b) => {
            const on = b.dataset.dsFilter === f;
            b.classList.toggle('-on', on);
            b.setAttribute('aria-pressed', String(on));
        });
        list();
        win.body.scrollTop = 0;
    };

    /** «Ещё» и кнопка «Франшиза» в панели */
    const tip = () => {
        const on = !!fran && fran.parts.length > 1;
        $('.ds-plan-btn').hidden = !on;
        if (!on) return;

        const mine = mineOf(fran, items);
        $('.ds-tip').innerHTML = tipHTML(fran, rankStudios(fran, items), mine);
        $('.ds-plan-n').textContent = mine ? `${mine.st.on.size}/${mine.st.n}` : String(fran.parts.length);
    };

    /** Окно «Озвучка на всю франшизу» */
    const plan = PlanWindow({
        data: () => ({ fran, items }),
        changed: () => fill(),
        done: () => win.hide(),
    });

    /** Числа на фильтрах */
    const counts = () => {
        const subs = items.filter((d) => d.subs).length;
        $('[data-ds-filter="all"] i').textContent = String(items.length);
        $('[data-ds-filter="fav"] i').textContent = String(items.filter((d) => d.fav).length);
        $('[data-ds-filter="subs"] i').textContent = String(subs);
        $('[data-ds-filter="subs"]').hidden = !subs;
        $('[data-ds-filter="fran"] i').textContent = String(items.filter(FILTERS.fran).length);
        $('[data-ds-filter="fran"]').hidden = !fran || fran.parts.length < 2;
        // Фильтр пропал (у тайтла нет субтитров или франшизы) — снова «Все»
        if ($(`[data-ds-filter="${filter}"]`).hidden) setFilter('all');
    };

    /** Выбранная озвучка — в шапке окна и на кнопке под плеером */
    const current = () => {
        const d = items.find((x) => x.sel);

        const head = $('.ds-cur');
        head.querySelector('.ds-av').outerHTML = d ? avatar(d, '-lg') : '<i class="ds-av -lg" aria-hidden="true"></i>';
        head.querySelector('.ds-lbl').textContent = d?.subs ? 'Субтитры' : 'Озвучка';
        head.querySelector('.ds-name span').textContent = d ? d.name : 'Не выбрана';

        btn.querySelector('.ds-av').outerHTML = d ? avatar(d) : '<i class="ds-av" aria-hidden="true"></i>';
        btn.querySelector('.dub-open-t').textContent = d ? d.name : 'Озвучка не выбрана';
        const n = btn.querySelector('.dub-open-n');
        n.textContent = !d || d.film ? '' : d.full ? `${d.ep} EP` : `${d.ep}/${d.total} EP`;
        n.classList.toggle('-warn', !!d && !d.full);
        const k = /** @type {HTMLElement} */ (btn.querySelector('.dub-open-k'));
        k.classList.toggle('-sub', !!d?.subs);
        k.innerHTML = d?.subs ? SUB_ICON : 'DUB';
        k.title = d?.subs ? 'Субтитры' : 'Озвучка';

        press(favBtn, !!d?.fav, 'В избранное', 'Убрать из избранного');
        bellShow();
    };

    /** Другие озвучки, где серий больше всего; без озвучек — субтитры */
    const lucky = () => {
        const dubs = items.filter((d) => !d.subs);
        const from = dubs.length ? dubs : items;
        const max = Math.max(...from.map((d) => d.ep));
        return from.filter((d) => d.ep === max && !d.sel);
    };

    /** Кнопки нижней панели */
    const dock = () => {
        $('[data-ds="random"]').disabled = !lucky().length;
        $('.ds-unbell').disabled = !DBAnime.get('notifications')?.length;
    };

    /** Состояние и подпись кнопки @param {HTMLButtonElement} b @param {boolean} on @param {string} off подпись выключенной @param {string} undo — включённой */
    const press = (b, on, off, undo) => {
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', on ? undo : off);
        b.title = on ? undo : off;
    };

    /** Уведомлять есть о чём: новые серии ещё будут или подписка уже есть */
    const hasNews = async (dub) => {
        if (!dub) return false;
        if (ANotifi.hasNotify(dub.id)) return true;
        // У фильма серий нет
        return dub.last_episode !== undefined && dub.last_episode !== (await $ANIME)?.episodes;
    };

    /** Браузер не даёт показывать уведомления: запрещены для сайта или не поддерживаются */
    const bellDenied = () => TNotifi.getSysPermision() === -1;

    /** Почему уведомления не включить */
    const deniedText = () => {
        if ('Notification' in window) return 'Разрешите уведомления для Tunime в настройках браузера';
        // Есть только в Safari на iPhone и iPad
        if (navigator.standalone === false) return 'Уведомления работают в Tunime с экрана «Домой»';
        return 'Этот браузер не поддерживает уведомления';
    };

    /** Колокольчик под плеером */
    const bellShow = async () => {
        const dub = Player.selected;
        press(bellBtn, !!dub && ANotifi.hasNotify(dub.id), 'Уведомлять о новых сериях', 'Не уведомлять о новых сериях');
        bellBtn.setAttribute('aria-busy', String(!!dub && busy === dub.id));
        const can = TNotifi.getUIState() !== -1 && await hasNews(dub);
        // Пока ждали, могли выбрать другую озвучку
        if (dub === Player.selected) bellBtn.hidden = !can;
    };

    /** Включить или выключить уведомления озвучки: одна логика для кнопки под плеером, листа и меню */
    const toggleBell = async (dub) => {
        if (!dub || busy) return;
        if (bellDenied()) {
            new Popup('dub-notify', deniedText());
            return;
        }
        // Раньше отказались от уведомлений — нажали, значит спрашиваем снова
        if (TNotifi.getStore().win === -1) TNotifi.resetWin();

        const wait = (id) => {
            busy = id;
            bellShow();
            voice?.update();
        };
        wait(dub.id);
        try {
            const done = await (ANotifi.hasNotify(dub.id) ? ANotifi.unsubscribe(dub.id) : ANotifi.subscribe(dub.id));
            if (done === null) throw new Error('сервер не принял запрос');
        } catch (err) {
            console.warn(`[mod.window] - ${err.message}`);
            new Popup('dub-notify', 'Не получилось изменить уведомления');
        } finally {
            wait(null);
        }
    };

    /** Отписаться от всех озвучек этого аниме */
    const unbell = async () => {
        if (busy) return;
        if (await TNotifi.requestWin('Отписаться от уведомлений всех озвучек этого аниме?') !== 1) return;
        try {
            if (await ANotifi.unsubscribeAll() === null) throw new Error('сервер не принял запрос');
        } catch (err) {
            console.warn(`[mod.window] - ${err.message}`);
            new Popup('dub-notify', 'Не получилось изменить уведомления');
        }
    };

    $ANIME.then((a) => {
        anime = a;
        fill();
    });
    Player.on('inited', fill);

    // Студии, сокращения и состояния; франшиза — когда известны её части
    animeDubs($ID).then((res) => {
        api = res;
        fill();
    }).catch(() => { });
    $FRANCHISE.then((parts) => {
        if (parts.length < 2) return;
        return getTitlesDubs(parts.map((x) => x.id)).then((res) => {
            fran = toFranchise(parts, res, $ID);
            fill();
        });
    }).catch(() => { });
    Player.CTranslation.on('selected', fill);
    Player.CTranslation.on('favorite', fill);
    ANotifi.on('subscribe', fill);
    ANotifi.on('unsubscribe', fill);
    TNotifi.on('state', () => {
        bellShow();
        voice?.update();
    });

    // ─── Кнопка под плеером ───────────────────────────────────

    btn.addEventListener('click', () => {
        win.anchor = btn;
        win.show();
    });

    favBtn.addEventListener('click', () => {
        if (Player.CTranslation.id) Player.CTranslation.Favorites(Player.CTranslation.id);
    });

    bellBtn.addEventListener('click', () => toggleBell(Player.selected));

    // ─── Нажатия в окне ───────────────────────────────────────

    /**
     * Включить озвучку в плеере и закрыть окно. Серия остаётся та же
     * @param {number} tr
     * @returns {boolean} false — выбрать нельзя
     */
    const pick = (tr) => {
        if (!Player.isOwner) {
            new Popup('dub-pick', 'Озвучку в комнате выбирает хозяин');
            return false;
        }
        // Выбор перерисует список вместе с нажатой строкой, а вернуть фокус на кнопку можно только из окна
        if (win.view === 'desk') win.panel.focus({ preventScroll: true });
        win.hide();
        Player.CTranslation.Select({ id: tr, user_handler: true, chosen: true });
        return true;
    };

    /** Действия с выбранной озвучкой — по нажатию на неё в шапке @param {HTMLElement} el */
    const about = (el) => {
        if (!items.some((d) => d.sel)) return;
        // Под фильтром её строки может не быть
        if (!$('.ds-voice.-sel')) setFilter('all');
        const r = el.getBoundingClientRect();
        voice.open($('.ds-voice.-sel'), r.left, r.bottom + 6);
    };

    // Фильтры: один за раз, повторное нажатие — снова «Все»
    $('.ds-chips').addEventListener('click', (e) => {
        const b = /** @type {HTMLElement} */ (e.target).closest('[data-ds-filter]');
        if (!b) return;
        const f = /** @type {DubFilter} */ (b.dataset.dsFilter);
        setFilter(f === filter ? 'all' : f);
    });

    win.root.addEventListener('click', (e) => {
        const el = /** @type {HTMLElement} */ (e.target).closest('[data-ds]');
        const act = el?.dataset.ds;
        if (act === 'close') win.hide();
        else if (act === 'pick') pick(Number(el.closest('.ds-voice').dataset.id));
        else if (act === 'voice') about(el);
        else if (act === 'random') {
            const from = lucky();
            pick(from[Math.floor(Math.random() * from.length)].id);
        }
        else if (act === 'unbell') unbell();
        else if (act === 'plan') plan.open(undefined, el);
        else if (act === 'dead') {
            const grp = e.target.closest('.ds-grp');
            const open = grp.classList.toggle('-open');
            e.target.closest('[data-ds]').setAttribute('aria-expanded', String(open));
        }
    });

    /** Окно «Проблема с озвучкой» */
    const report = ReportWindow({ items: () => items, anime: () => anime, pick });

    // Лист и меню озвучки: «Смотреть с ней все части» открывает окно франшизы с ней
    voice = DubVoice($('.ds-main'), {
        pick,
        plan: (tr) => plan.open(tr, $(`.ds-voice[data-id="${tr}"] .ds-act`)),
        report: (tr) => report.open(tr, $(`.ds-voice[data-id="${tr}"] .ds-act`)),
        bell: (tr) => {
            const dub = Player.resultsVoice.get(tr);
            return {
                on: !!dub && ANotifi.hasNotify(dub.id),
                busy: !!dub && busy === dub.id,
                denied: bellDenied(),
                news: hasNews(dub),
            };
        },
        toggleBell: (tr) => toggleBell(Player.resultsVoice.get(tr)),
        fav: (tr) => Player.CTranslation.saved.has(tr),
        toggleFav: (tr) => Player.CTranslation.Favorites(tr),
        // Обобщённые подписи («Субтитры») — не студия
        studio: (tr) => {
            const id = items.find((x) => x.id === tr)?.studio ?? null;
            return id == null || api?.studios[id]?.kind === 'generic' ? null : id;
        },
        parts: (tr) => {
            const d = items.find((x) => x.id === tr);
            if (!fran || !d?.fr) return null;
            const { on, n } = d.fr;
            return {
                covers: fran.parts.filter((p) => on.has(p.id)).map((p) => p.poster),
                n,
                set: !d.subs && franDub($ID)?.studio === d.studio,
            };
        },
    });

    return win;
}
