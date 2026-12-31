import { avatar } from "../header/header.avatar.js";
import { icon, lineIcon } from "../header/header.icons.js";
import { hexagon } from "../modules/mod.character.js";
import { el } from "../modules/mod.dom.js";
import { FRAMES, RINGS, SHAPES, SHAPE_CHANGES, VOLUMES, VOLUME_TITLES, fits } from "./look.options.js";
import { faceOf } from "./look.face.js";
import { group, pictures, press, screen, settled, tile, tiles } from "./look.parts.js";

/** Раздел «Аватар» */

/** Меньше на маленькой картинке не видно */
const LEVEL_MIN = 60;

export const avatarScreens = (context) => ({
    frame: screen('Рамка', frameScreen, context),
    face: screen('Картинка', faceScreen, context),
    shape: screen('Форма', shapeScreen, context),
    ring: screen('Обводка', ringScreen, context)
});

/* ---------- рамка ---------- */

function frameScreen(context, onSync, onEnter) {
    const { change, frames } = context;
    const cards = [];
    /** Что открыли или закрыли сами */
    const folded = {};

    const card = (frame, name, shape) => {
        const host = frames.tile(frame);
        const button = tile(name, el('span', { className: 'lk-frame' }, host), () => change({ frame, ...shape && { shape } }));
        cards.push({ frame, shape, host, button });
        return button;
    };

    const fold = (id, title, hint, names, shape) => {
        const list = tiles(Object.entries(names).map(([frame, name]) => card(frame, name, shape)));
        const small = el('small', { textContent: hint });
        const head = el('button', { type: 'button', className: 'lk-fold' }, el('span', {}, title, small),
            el('em', { textContent: Object.keys(names).length }), icon('next'));

        const set = (open) => {
            list.hidden = !open;
            head.setAttribute('aria-expanded', String(open));
        };
        head.addEventListener('click', () => {
            folded[id] = list.hidden;
            set(list.hidden);
            if (!list.hidden) context.reveal(head);
        });

        return { id, names, shape, list, small, set, node: el('section', {}, head, list) };
    };

    const none = card('none', FRAMES.none, null);
    const { none: _, ...drawn } = FRAMES;
    const volumes = Object.entries(VOLUMES).map(([shape, names]) => fold(shape, VOLUME_TITLES[shape], SHAPE_CHANGES[shape], names, shape));
    const painted = fold('drawn', 'Рисованные', 'Подходят к любой форме', drawn, null);
    const box = el('div', { className: 'lk-folds' });

    // Сверху подходящие к форме, остальные закрыты. Порядок не меняется, пока экран открыт
    onEnter(({ shape, frame }) => {
        const own = volumes.find((x) => x.shape === shape);
        own.list.prepend(none);

        const order = [own, painted, ...volumes.filter((x) => x !== own)];
        for (const x of order) x.set(folded[x.id] ?? (x === own || frame in x.names));
        box.replaceChildren(...order.map((x) => x.node));
    });

    let look = context.look;
    onSync((next) => {
        look = next;
        for (const { small, shape } of volumes) small.hidden = next.shape === shape;
        for (const { frame, button } of cards) press(button, next.frame === frame);
    });

    onSync(settled(async (next) => {
        const face = await faceOf(next, context);
        if (next !== look) return;

        // Вращение обводки в каждой картинке ни к чему
        const ring = next.ring === 'spin' ? 'duo' : next.ring;
        for (const { host, shape } of cards) frames.draw(host, { shape: shape ?? next.shape, ring, colors: next.colors }, face);
    }));

    return [box];
}

/* ---------- картинка ---------- */

/** Откуда картинка: из профиля Shikimori или своя. Ниже — любимые персонажи */
function faceScreen(context, onSync) {
    const { change, source } = context;
    let look = context.look;

    const kind = (text, hint, run) => {
        const picture = el('span', { className: 'lk-kind' });
        const button = tile(text, picture, run);
        const small = button.appendChild(el('small', { textContent: hint }));
        return { button, picture, small };
    };

    const profile = kind('Из профиля', 'Аватар с Shikimori', () => change({ avatar: null }));
    const own = kind('Своя картинка', '', () => {
        if (!context.draft.own.avatar) return context.openEditor(true);
        if (look.avatar !== 'own') change({ avatar: 'own', face: context.kept.avatar });
        context.openEditor();
    });

    const move = el('button', { type: 'button', className: 'lk-move' }, lineIcon('pen'), 'Подвинуть');
    move.addEventListener('click', () => context.openEditor());

    const faces = el('div', { className: 'lk-faces' });
    const heroes = group('Любимые персонажи', faces);
    heroes.firstChild.append(move);

    let drawn = '';

    const drawFaces = () => {
        const list = (source.fav.data?.characters ?? []).map((x) => ({ ...x, image: source.people.of(x.id).image }));
        heroes.hidden = list.length === 0;

        const key = JSON.stringify(list.map((x) => [x.id, x.image]));
        if (key !== drawn) {
            drawn = key;
            faces.replaceChildren(...list.map(({ id, title, image }) => {
                const button = el('button', { type: 'button', title }, hexagon(image));
                button.dataset.id = id;
                button.setAttribute('aria-label', title);
                button.addEventListener('click', () => { if (look.avatar !== id) change({ avatar: id, face: null }); });
                return button;
            }));
        }

        for (const button of faces.children) press(button, look.avatar === Number(button.dataset.id));
    };

    const drawKinds = () => {
        const { avatar: src } = context.draft.own;

        profile.picture.replaceChildren(hexagon(source.head.data?.avatar ?? null));
        press(profile.button, look.avatar === null);

        own.picture.classList.toggle('-add', !src);
        own.picture.replaceChildren(src ? hexagon(src) : icon('folder'));
        own.small.textContent = src ? 'Подвинуть или заменить' : 'Выбрать с устройства';
        press(own.button, look.avatar === 'own');
    };

    onSync((next) => {
        look = next;
        move.hidden = typeof look.avatar !== 'number';
        drawKinds();
        drawFaces();
    });
    source.fav.watch(({ data }) => { if (data) drawFaces(); });
    source.people.watch(drawFaces);

    const kinds = tiles(profile.button, own.button);
    kinds.classList.add('-two');
    return [kinds, heroes];
}

/* ---------- форма и обводка ---------- */

/** Аватар в каждом варианте: options — чем он отличается от выбранного */
function samples(context, onSync, options) {
    const hosts = Object.fromEntries(Object.keys(options).map((x) => [x, el('span', { className: 'avatar' })]));
    let look = context.look;
    let drawn = '';

    onSync((next) => { look = next; });
    onSync(settled(async (next) => {
        const face = await faceOf(next, context);
        const key = JSON.stringify([next.shape, next.ring, face]);
        if (next !== look || key === drawn) return;
        drawn = key;

        for (const [value, patch] of Object.entries(options)) {
            const { shape, ring } = { ...next, ...patch };
            const svg = avatar({ shape, ring }, { ...face, progress: Math.max(LEVEL_MIN, face.progress) });
            hosts[value].dataset.shape = shape;
            hosts[value].dataset.sample = ring;
            hosts[value].replaceChildren(svg);
            // Образцы стоят на месте
            svg.pauseAnimations();
        }
    }));

    return (value) => el('span', { className: 'lk-frame' }, hosts[value]);
}

const each = (options, key) => Object.fromEntries(Object.keys(options).map((x) => [x, { [key]: x }]));

function shapeScreen(context, onSync) {
    /** Объёмная рамка сделана под одну форму, при смене берётся последняя подходящая */
    const patch = (shape) => {
        if (fits(context.look.frame, shape)) return { shape };
        const before = context.kept.frames[shape];
        return { shape, frame: before && fits(before, shape) ? before : Object.keys(VOLUMES[shape])[0] };
    };

    return [pictures(SHAPES, 'shape', samples(context, onSync, each(SHAPES, 'shape')), context, onSync, patch)];
}

const ringScreen = (context, onSync) => [pictures(RINGS, 'ring', samples(context, onSync, each(RINGS, 'ring')), context, onSync)];
