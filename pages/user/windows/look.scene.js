import { icon } from "../header/header.icons.js";
import { loadImage, pictureOf } from "../header/scene.picture.js";
import { el, p } from "../modules/mod.dom.js";
import { CALM, COLORS, FILTERS, PARTS, PRESETS, SCENES, randomLook } from "./look.options.js";
import { ask, group, press, screen, settled, slider, tile, tiles } from "./look.parts.js";

/** Разделы «Готовый образ», «Фон шапки» и «Цвета» */

/** Столько эффектов может быть в шапке сразу */
const MAX = 3;

export const presetsScreens = (context) => ({ all: screen('Готовый образ', presets, context) });

export const sceneScreens = (context) => ({
    pic: screen('Рисунок', pictureScreen, context),
    fly: screen('Частицы', partsScreen, context),
    filter: screen('Фильтр', filterScreen, context),
    move: screen('Движение', moveScreen, context)
});

export const colorScreens = (context) => ({ all: screen('Цвета', colorScreen, context) });

/** Стена персонажей: рисуется, когда известны любимые */
function wallTile(source, run) {
    const holder = el('span', { className: 'lk-pic' });
    const button = tile('Мои герои', holder, run);

    source.fav.watch(async ({ data }) => {
        const ids = (data?.characters ?? []).map((x) => x.id);
        button.hidden = ids.length === 0;
        if (button.hidden || holder.dataset.ids === String(ids)) return;

        holder.dataset.ids = ids;
        const picture = await pictureOf({ scene: 'image', picture: 'wall' }, { banner: null, characters: ids }).load();
        holder.replaceChildren(picture.node);
    });

    return button;
}

function presets({ change, source, scenes, look: first }, onSync) {
    const random = el('button', { type: 'button', className: 'button -plain -wide' }, icon('dice'), 'Собрать случайный образ');
    let look = first;
    random.addEventListener('click', () => change(randomLook(look)));
    onSync((next) => { look = next; });

    const list = PRESETS.map((x) => {
        const run = () => change(x.look);
        if (x.look.picture === 'wall') return [x, wallTile(source, run)];

        const canvas = scenes.canvas();
        scenes.draw(canvas, x.look);
        return [x, tile(x.name, canvas, run)];
    });

    onSync((next) => { for (const [x, button] of list) press(button, next.preset === x.id); });
    return [ask('Меняет всю шапку сразу: фон, рамку, ник и расположение'), tiles(list.map(([, button]) => button)), random];
}

function pictureScreen(context, onSync) {
    const { change, source, scenes } = context;

    const list = Object.entries(SCENES).map(([scene, name]) => {
        const canvas = scenes.canvas();
        return { scene, canvas, button: tile(name, canvas, () => change({ picture: null, scene })) };
    });
    const kind = (calm) => tiles(list.filter((x) => CALM.includes(x.scene) === calm).map((x) => x.button));

    onSync(settled(({ colors }) => {
        for (const { scene, canvas } of list) scenes.draw(canvas, { scene, filter: 'none', colors });
    }));

    const wall = wallTile(source, () => change({ picture: 'wall', scene: 'image' }));

    const holder = el('span', { className: 'lk-pic' });
    const own = tile('Своя картинка', holder, () => {
        if (!context.draft.own.header) return context.openEditor(true);
        if (context.look.picture !== 'own') change({ scene: 'image', picture: 'own', focus: context.kept.header });
        context.openEditor();
    });
    const hint = own.appendChild(el('small'));

    onSync((look) => {
        const picture = look.scene === 'image' ? look.picture : null;

        for (const { scene, button } of list) press(button, look.scene === scene);
        press(wall, picture === 'wall');
        press(own, picture === 'own');

        const { header } = context.draft.own;
        if (holder.dataset.src === String(header)) return;

        holder.dataset.src = String(header);
        holder.classList.toggle('-add', !header);
        holder.replaceChildren(header ? el('img', { src: header, alt: '' }) : icon('folder'));
        hint.textContent = header ? 'Подвинуть или заменить' : 'Выбрать с устройства';
    });

    const mine = tiles(own, wall);
    mine.classList.add('-two');
    return [mine, group('Яркие', kind(false)), group('Спокойные', kind(true))];
}

function colorScreen({ change, look: first }, onSync) {
    let look = first;

    const list = COLORS.map(([name, a, b]) => {
        const picture = el('span', { className: 'lk-duo' });
        picture.style.background = `linear-gradient(135deg, ${a} 50%, ${b} 50%)`;
        return { button: tile(name, picture, () => change({ colors: [a, b] })), key: String([a, b]) };
    });

    const inputs = ['Первый цвет', 'Второй цвет'].map((name, i) => {
        const input = el('input', { type: 'color' });
        input.addEventListener('input', () => change({ colors: look.colors.map((x, j) => i === j ? input.value.toUpperCase() : x) }));
        return { input, node: el('label', { className: 'lk-color' }, input, el('span', { textContent: name })) };
    });

    onSync((next) => {
        look = next;
        for (const { button, key } of list) press(button, key === String(look.colors));
        inputs.forEach(({ input }, i) => { input.value = look.colors[i].toLowerCase(); });
    });

    const grid = tiles(list.map((x) => x.button));
    grid.classList.add('-four');
    return [grid, group('Свои цвета', el('div', { className: 'lk-two' }, inputs.map((x) => x.node)))];
}

/** До трёх вариантов сразу: когда набралось, остальные не нажимаются */
function partsScreen({ change }, onSync) {
    let value = [];

    const buttons = Object.entries(PARTS).map(([id, text]) => {
        const button = el('button', { type: 'button' }, text, icon('check'));
        button.addEventListener('click', () => change({ parts: value.includes(id) ? value.filter((x) => x !== id) : [...value, id] }));
        return [id, button];
    });

    onSync(({ parts }) => {
        value = parts;
        for (const [id, button] of buttons) {
            press(button, value.includes(id));
            button.disabled = value.length >= MAX && !value.includes(id);
        }
    });

    return [ask('Что летает по шапке. Можно выбрать до трёх'), el('div', { className: 'lk-checks' }, buttons.map(([, button]) => button))];
}

function filterScreen(context, onSync) {
    const { change, scenes } = context;

    const list = Object.entries(FILTERS).map(([filter, name]) => {
        const canvas = scenes.canvas();
        return { filter, canvas, button: tile(name, canvas, () => change({ filter })) };
    });
    const filters = tiles(list.map((x) => x.button));
    const off = p('На «Моих героев» фильтры не действуют. Выберите другой рисунок.');

    let turn = 0;
    const paint = async (look) => {
        const turned = ++turn;
        const image = look.scene === 'image';
        const { header } = context.draft.own;
        const texture = image && look.picture === 'own' && header ? await loadImage(header, true) : null;
        if (turned !== turn) return;

        filters.hidden = image && !texture;
        off.hidden = !filters.hidden;
        if (filters.hidden) return;

        for (const { filter, canvas } of list) scenes.draw(canvas, { scene: look.scene, filter, colors: look.colors, texture, focus: look.focus });
    };

    onSync(settled(paint));
    onSync((look) => { for (const { filter, button } of list) press(button, look.filter === filter); });
    return [filters, off];
}

function moveScreen(context, onSync) {
    const react = el('button', { type: 'button', className: 'lk-switch' },
        el('span', {}, 'Шапка отвечает на касания', el('small', { textContent: 'Следует за курсором, от нажатия идёт волна' })), el('i'));
    react.setAttribute('role', 'switch');
    react.addEventListener('click', () => context.change({ react: react.getAttribute('aria-checked') !== 'true' }));
    onSync((look) => react.setAttribute('aria-checked', String(look.react)));

    return [el('div', {},
        slider('Скорость фона', 'speed', [0, 2.5, .1], context, onSync),
        slider('Яркость фона', 'power', [.3, 1, .05], context, onSync),
        react)];
}
