// Окно «Озвучка на всю франшизу» (TSheet, data-sheet="dub-plan"): открывается поверх окна «Озвучки».

import { TSheet } from "../../../core/sheet/sheet.core.js";
import { Island } from "../../../modules/tun.island.js";
import { $ID } from "../../watch.js";
import { IPlayer } from "../mod_player.js";
import { WatchLog } from "../mod.watchlog.js";
import { Trial } from "../mod.trial.js";
import createGlide from "../utils/util.glide.js";
import { franDub, setFranDub, startedParts } from "./mod.frandub.js";
import { mineOf, planFootHTML, planHTML, planParts, rankStudios } from "./mod.plan.js";

/**
 * @typedef {object} PlanData
 * @property {import('./mod.franchise.js').DubFranchise | null} fran
 * @property {import('./mod.list.js').DubItem[]} items
 */

/**
 * @param {object} o
 * @param {() => PlanData} o.data части франшизы и озвучки этой части
 * @param {() => void} o.changed выбор записан или забыт: перерисовать окна
 * @param {() => void} o.done озвучка выбрана
 */
export function PlanWindow({ data, changed, done }) {
    const Player = IPlayer.Init();
    const win = new TSheet('[data-sheet="dub-plan"]', {
        // Боком: заголовок и кнопка — колонка слева
        land: 'aside',
        desk: 'dialog',
    });
    const $ = (s) => win.root.querySelector(s);

    /** Показать все озвучки */
    let all = false;
    /** Прокрутка ряда частей колесом мыши @type {ReturnType<typeof createGlide> | null} */
    let glide = null;
    /** Студия, выбранная в окне; null — та, что выбрана раньше или в плеере @type {number | null} */
    let picked = null;

    /** Озвучки, выбранная из них и что с ней включится в каждой части; null — франшизу никто не озвучил */
    const state = () => {
        const { fran, items } = data();
        const ranked = rankStudios(fran, items);
        if (!ranked.length) return null;
        const mine = mineOf(fran, items);
        const now = mine && !mine.d.subs ? mine.d.studio : null;
        const by = (id) => (id == null ? undefined : ranked.find((x) => x.id === id));
        const set = franDub($ID)?.studio ?? null;
        const s = by(picked) ?? by(set) ?? by(now) ?? ranked[0];
        return { fran, ranked, now, set, s, parts: planParts(fran, ranked, s) };
    };

    /** Запись выбора: какая озвучка в какой части @param {NonNullable<ReturnType<typeof state>>} st */
    const record = ({ fran, s, parts }) => ({
        studio: s.id,
        name: s.name,
        parts: Object.fromEntries(fran.parts.map((p) => {
            const x = parts.get(p.id);
            return [p.id, x ? /** @type {[number, string]} */ ([x.s.id, x.s.name]) : null];
        })),
    });

    /** Эту часть уже смотрят: её озвучку не меняем */
    const begun = () => !Trial.active && (Player.VData.time > 0 || startedParts([String($ID)]).size > 0 || WatchLog.begun());

    /** Включить озвучку в плеере. Место просмотра при этом не записывается @param {number | undefined} tr */
    const play = (tr) => {
        if (tr) Player.CTranslation.Select({ id: tr });
    };

    const render = () => {
        const body = $('.ds-plan-body');
        const foot = $('.ds-plan-foot');
        const st = state();
        if (!st) {
            body.innerHTML = '<p class="ds-empty">Эту франшизу пока никто не озвучил</p>';
            foot.innerHTML = '';
            return;
        }

        const { fran, ranked, s, parts, now, set } = st;
        const left = body.querySelector('.ds-parts')?.scrollLeft ?? 0;
        const started = startedParts(fran.parts.map((p) => p.id));
        if (begun()) started.add(String($ID));
        body.innerHTML = planHTML(fran, ranked, { s, parts, now, started, all });
        const row = body.querySelector('.ds-parts');
        row.scrollLeft = left;
        glide = createGlide(row);
        const other = fran.parts.some((p) => parts.has(p.id) && !parts.get(p.id).mine && !started.has(p.id));
        foot.innerHTML = planFootHTML(s, set === s.id, other);
        if (win.open) win.refresh();
    };

    /** Перерисовать по нажатию и вернуть фокус @param {string} sel */
    const redraw = (sel) => {
        render();
        $(sel)?.focus({ preventScroll: true });
    };

    /** «Смотреть все части в озвучке …» */
    const choose = () => {
        const st = state();
        if (!st) return;

        const was = { rec: franDub($ID), tr: Player.CTranslation.id };
        const here = st.parts.get(String($ID))?.s;
        // Нужная студия уже в плеере — её ветку не меняем
        const same = !here || here.id === st.now;
        // В комнате озвучку выбирает хозяин
        const keep = !same && (!Player.isOwner || begun());
        setFranDub($ID, record(st));
        if (!same && !keep) play(here.here?.tr);
        changed();
        win.hide();
        done();

        Island.show({
            tone: 'ok', icon: 'check', title: st.s.name, info: keep ? 'Для ещё не начатых частей' : 'Выбрана для всех частей', timeout: 8000,
            actions: [{
                label: 'Отменить', icon: 'undo', quiet: true,
                run: () => {
                    setFranDub($ID, was.rec);
                    picked = null;
                    if (!same && !keep && !begun()) play(was.tr);
                    changed();
                },
            }],
        });
    };

    win.on('hide', () => { picked = null; });

    win.root.addEventListener('click', (e) => {
        const el = /** @type {HTMLElement} */ (e.target).closest('[data-ds]');
        const act = el?.dataset.ds;
        if (act === 'close') win.hide();
        else if (act === 'planall') {
            all = !all;
            redraw('[data-ds="planall"]');
        }
        else if (act === 'planpick') {
            picked = Number(el.dataset.studio);
            redraw(`[data-studio="${picked}"]`);
        }
        else if (act === 'planset') choose();
        else if (act === 'planoff') {
            setFranDub($ID, null);
            changed();
            redraw('[data-ds="planset"]');
        }
    });

    return {
        /**
         * @param {number} [tr] озвучка, с листа которой открыли: она и выбрана
         * @param {HTMLElement} [anchor] куда вернуть фокус
         */
        open(tr, anchor) {
            const { fran, items } = data();
            if (!fran) return;
            const d = items.find((x) => x.id === tr);
            picked = d && !d.subs ? d.studio : null;
            all = false;
            render();

            win.anchor = anchor ?? null;
            win.show();
            win.body.scrollTop = 0;
            // Открытое аниме — по центру, соседние части видны с обеих сторон
            const cur = $('.ds-part.-cur');
            const row = cur?.parentElement;
            if (row) glide.to(cur.offsetLeft - row.offsetLeft - (row.clientWidth - cur.offsetWidth) / 2, false);
        },

        /** Озвучки или франшиза изменились */
        update() {
            if (win.open && data().fran) render();
        },

        /** Части вышли или у озвучек появились новые: обновить записанный выбор */
        refresh() {
            const rec = franDub($ID);
            const st = rec && state();
            if (!st || st.s.id !== rec.studio) return;
            const next = record(st);
            if (JSON.stringify(next.parts) !== JSON.stringify(rec.parts)) setFranDub($ID, next);
        },
    };
}
