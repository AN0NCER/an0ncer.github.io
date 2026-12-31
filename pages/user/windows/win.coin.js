import { TSheet } from "/javascript/core/sheet/sheet.js";
import { bar } from "../blocks/block.ach.js";
import { METALS, coinFile } from "../coins/coin.data.js";
import { coin } from "../coins/coin.js";
import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";
import { leftOf, levelPicture } from "../modules/mod.level.js";
import { aboutLevel } from "../modules/mod.sets.js";

/**
 * Просмотр монеты уровня: крупно, её можно крутить; внизу — монеты остальных уровней.
 */

let opened = null;

/**
 * @param {object} item - достижение с уровнями из achievementsOf
 * @param {number} index - уровень с нуля
 */
export function openCoin(item, index) {
    opened ??= createWindow();
    return opened.open(item, index);
}

/** Рисунка монеты ещё нет: картинка уровня */
function picture(level) {
    const image = el('img', { src: levelPicture(level), alt: '', decoding: 'async' });
    image.addEventListener('error', () => image.remove());
    return el('span', { className: 'cn-pic' }, image);
}

function createWindow() {
    let item = null;
    let current = 0;

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const name = el('b', { id: 'cn-title' });
    const step = el('span');
    const stand = el('div', { className: 'cn-stand' });
    const title = el('b');
    const metal = el('span');
    const about = el('p');
    const state = el('div', { className: 'cn-state' });
    const body = el('div', { className: 'ts-body' }, stand, el('div', { className: 'cn-text' }, title, metal, about, state));
    const steps = el('div', { className: 'ts-cap cn-steps', role: 'group', ariaLabel: 'Уровни' });

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, name, step), close),
        body, el('div', { className: 'ts-dock -capsule' }, steps));
    const root = el('div', { className: 'tsheet cn-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'cn-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });

    function show(index) {
        current = index;

        const { id, levels, level, next, progress } = item;
        const [count, text] = levels[index];
        const got = index < level;
        const drawn = coinFile(id, index) !== null;

        step.textContent = `${index + 1}-й уровень из ${levels.length}`;
        stand.replaceChildren(drawn ? coin(id, index, { off: !got, big: true, rare: true }) : picture(levels[index]));
        stand.classList.toggle('-off', !got);
        title.textContent = text;
        metal.textContent = [drawn ? METALS[index].name : null, `${count}\u00a0аниме`].filter(Boolean).join(' · ');

        about.textContent = '';
        aboutLevel(id, index + 1).then((x) => {
            if (item.id !== id || current !== index) return;
            about.textContent = x;
            win.refresh();
        }, () => {});

        state.classList.toggle('-got', got);
        state.replaceChildren(...got ? [icon('check'), 'Получена']
            : index > level ? ['Ещё не получена']
                // До первого уровня пройденное неизвестно
                : [el('span', { textContent: leftOf(item) }), ...level && next ? [bar(progress), el('b', { textContent: `${progress}%` })] : []]);

        [...steps.children].forEach((x, i) => x.setAttribute('aria-pressed', String(i === index)));
        win.refresh();
    }

    close.addEventListener('click', () => win.hide());
    // Закрытое окно монету не крутит
    win.on('hide', () => {
        stand.replaceChildren();
        steps.replaceChildren();
    });

    return {
        async open(next, index) {
            if (win.showed) return;

            item = next;
            name.textContent = item.name;

            steps.hidden = item.levels.length < 2;
            steps.replaceChildren(...item.levels.map(([, title], i) => {
                const button = el('button', { type: 'button', title }, coin(item.id, i, { off: i >= item.level }));
                button.setAttribute('aria-label', `${i + 1}-й уровень, «${title}»`);
                button.addEventListener('click', () => { if (i !== current) show(i); });
                return button;
            }));

            show(index);
            body.scrollTop = 0;
            await win.show();
        }
    };
}
