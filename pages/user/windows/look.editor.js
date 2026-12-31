import { avatar, placeImage, startView } from "../header/header.avatar.js";
import { icon } from "../header/header.icons.js";
import { fillNick } from "../header/header.nick.js";
import { loadImage } from "../header/scene.picture.js";
import { el, p } from "../modules/mod.dom.js";
import { pickFile, shrink } from "../modules/mod.photo.js";
import { HEADER_VIEW, fitView } from "../modules/mod.view.js";
import { faceOf } from "./look.face.js";
import { iconButton } from "./look.parts.js";
import { pictureStage } from "./look.stage.js";

/**
 * Экран картинки: сверху — как получится, под ней приближение, в нижней панели — выбрать файл и удалить.
 * Выбранное сразу видно в шапке, на сервер уходит по «Сохранить».
 */

/**
 * @param {any} context
 * @param {{
 *   kind: 'header' | 'avatar', label: string, hint: string, preview: ReturnType<typeof headerPreview>,
 *   isOwn: (look: any) => boolean, use: () => void, drop: () => void, onView: (view: any) => void
 * }} options - use: своя картинка выбрана; drop: свою удалили, вместо неё нужно что-то другое
 */
function editor(context, { kind, label, hint, preview, isOwn, use, drop, onView }) {
    const view = pictureStage({ label, onChange: onView });
    const { stage, zoom } = view;
    stage.append(preview.node);

    const choose = async () => {
        const file = await pickFile();
        if (!file) return;

        context.say('Готовим картинку…', true);

        try {
            context.setOwn(kind, await shrink(file, kind));
            use();
        } catch (err) {
            context.say(err.message);
        }
    };

    const empty = el('button', { type: 'button', className: 'lk-empty' }, icon('folder'), el('b', { textContent: 'Выбрать картинку' }), el('small', { textContent: 'JPEG, PNG или WebP с этого устройства' }));
    empty.addEventListener('click', choose);

    const text = p(hint);
    const node = el('div', { className: 'lk-tab lk-editor' }, el('div', {}, stage, empty), zoom, text);

    const remove = iconButton('trash', 'Удалить картинку', () => {
        context.setOwn(kind, null);
        drop();
        context.closeEditor();
    });
    const name = el('span');
    const folder = el('button', { type: 'button', className: '-on' }, icon('folder'), name);
    folder.addEventListener('click', choose);
    const dock = el('div', { className: 'ts-cap' }, remove, folder);

    let turns = 0;

    return {
        node: () => node,
        choose,
        enter: () => {},
        name: (look) => isOwn(look) ? 'Своя картинка' : 'Положение картинки',
        /** Чужую картинку можно только подвинуть */
        dock: (look) => isOwn(look) ? dock : null,

        async sync(look) {
            const turn = ++turns;
            const own = context.draft.own[kind];
            const blank = isOwn(look) && !own;

            empty.hidden = !blank;
            stage.hidden = zoom.hidden = text.hidden = blank;
            remove.hidden = !own;
            name.textContent = own ? 'Другая картинка' : 'Выбрать картинку';

            if (blank) return;

            const ready = await preview.load(look, own);
            if (!ready || turn !== turns) return;

            const { aspect, view: at, ...target } = ready();
            view.show(target, aspect, at);
        }
    };
}

/** Шапка такой же формы, с аватаром и ником */
function headerPreview(context) {
    const { hero, source } = context;
    const image = el('img', { alt: '', draggable: false });
    const face = el('span', { className: 'avatar' });
    const nick = el('b', { className: 'nick' });
    const box = el('div', { className: 'lk-banner' }, image, el('div', {}, face, nick));

    const paint = (view, aspect) => {
        const { x, y, width, height } = fitView(view, aspect, box.clientWidth, box.clientHeight);
        Object.assign(image.style, { width: `${width}px`, height: `${height}px`, transform: `translate(${x}px, ${y}px)` });
    };

    return {
        node: box,
        async load(look, src) {
            const [picture, from] = await Promise.all([loadImage(src), faceOf(look, context)]);

            return picture && (() => {
                if (image.src !== picture.src) image.src = picture.src;
                box.style.setProperty('--ratio', hero.clientWidth / hero.clientHeight);
                Object.assign(box.dataset, { layout: look.layout, nick: look.nick, font: look.font });
                face.replaceChildren(avatar(look, from));
                fillNick(nick, source.head.data?.nickname ?? '', look.nick);

                return { frame: box, paint, aspect: picture.naturalWidth / picture.naturalHeight, view: look.focus ?? HEADER_VIEW };
            });
        }
    };
}

/** Аватар с обводкой и рамкой */
function avatarPreview(context) {
    const box = el('div', { className: 'lk-face' });
    let host = null;

    return {
        node: box,
        async load(look, src) {
            const { view, ...from } = await faceOf(look, context);

            return () => {
                if (host?.dataset.name !== look.frame) box.replaceChildren(host = context.frames.tile(look.frame));
                context.frames.draw(host, look, from);

                const svg = host.querySelector(':scope > svg');
                const own = look.avatar === 'own';
                return {
                    frame: host, aspect: from.aspect ?? 0, view: view ?? startView(look.shape, !own, from.aspect ?? 1),
                    paint: (at, aspect) => placeImage(svg, look.shape, { portrait: !own, view: at, aspect })
                };
            };
        }
    };
}

export const headerEditor = (context) => editor(context, {
    kind: 'header', label: 'Что видно в шапке', preview: headerPreview(context),
    hint: 'Подвиньте картинку. На телефоне и компьютере шапка разной ширины, края могут обрезаться по-разному.',
    isOwn: () => true,
    use: () => { context.kept.header = null; context.change({ scene: 'image', picture: 'own', focus: null }); },
    drop: () => { context.kept.header = null; context.change({ scene: 'rhombs', picture: null }); },
    onView: (focus) => context.change({ focus })
});

export const avatarEditor = (context) => editor(context, {
    kind: 'avatar', label: 'Что видно в аватаре', preview: avatarPreview(context),
    hint: 'Подвиньте или приблизьте картинку',
    isOwn: (look) => look.avatar === 'own' || look.avatar === null,
    use: () => context.change({ avatar: 'own', face: null }),
    drop: () => { context.kept.avatar = null; context.change({ avatar: null }); },
    onView: (face) => context.change({ face })
});
