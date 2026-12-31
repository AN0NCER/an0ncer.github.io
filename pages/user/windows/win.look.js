import { TSheet } from "/javascript/core/sheet/sheet.js";
import { Island } from "/javascript/modules/tun.island.js";
import { icon, lineIcon } from "../header/header.icons.js";
import { blockTitle } from "../modules/mod.blocks.js";
import { el } from "../modules/mod.dom.js";
import { lookOf } from "../modules/mod.look.js";
import { avatarScreens } from "./look.avatar.js";
import { avatarEditor, headerEditor } from "./look.editor.js";
import { COLORS, FONTS, FRAMES, HEIGHTS, NICKS, PRESETS, SCENES, SHAPES, VOLUMES } from "./look.options.js";
import { nickScreens, placeScreens } from "./look.person.js";
import { screen } from "./look.parts.js";
import { colorScreens, presetsScreens, sceneScreens } from "./look.scene.js";
import { FrameThumbs, SceneThumbs } from "./look.thumbs.js";

/**
 * Окно «Оформление»: список разделов, в разделе один вопрос на экран. Выбранное сразу видно в шапке, сохраняется по кнопке.
 */

/** Высота окна на телефоне, пока его не растянули: px и доля экрана, что меньше */
const HEIGHT = 430;
const PART = .54;

/** Ширина экрана, с которой окно стоит сбоку от страницы */
const SIDE_MIN = 900;

/** Отступ от верха экрана до аватара, когда страница подстраивается под окно */
const ABOVE = 64;

/** На экране ниже картинка с приближением в небольшое окно не помещается */
const SHORT = 700;

/** Промежуток между окном сбоку и кнопкой «Фон» */
const GAP = 16;

let opened = null;

/**
 * @param {ReturnType<import('../modules/mod.source.js').profileSource>} source
 * @param {ReturnType<import('../header/header.js').renderHeader>} header
 */
export function openLook(source, header) {
    opened ??= createLook(source, header);
    return opened.open();
}

/** Одно и то же оформление: образ — только подпись, откуда оно взялось */
const sameLook = (a, b) => JSON.stringify({ ...a, preset: null }) === JSON.stringify({ ...b, preset: null });

/* ---------- что выбрано сейчас: вторая строка в списке ---------- */

const low = (text) => text[0].toLowerCase() + text.slice(1);

const PICTURES = { wall: 'Мои герои', own: 'Своя картинка' };
const PLACES = { left: 'аватар слева', center: 'всё по центру', huge: 'крупный ник', line: 'в одну строку', mag: 'обложка журнала', spine: 'вертикальный ник' };
const FRAME_NAMES = Object.assign({}, FRAMES, ...Object.values(VOLUMES));

const NOW = {
    presets: ({ preset }) => PRESETS.find((x) => x.id === preset)?.name ?? 'Собран вручную',
    scene: ({ scene, picture }) => scene === 'image' ? PICTURES[picture] : SCENES[scene],
    colors: ({ colors }) => COLORS.find(([, ...pair]) => String(pair) === String(colors))?.[0] ?? 'Свои цвета',
    avatar: ({ shape, frame }) => `${SHAPES[shape]}, ${frame === 'none' ? 'без рамки' : `рамка «${FRAME_NAMES[frame]}»`}`,
    nick: ({ font, nick }) => `${FONTS[font]} шрифт, ${low(NICKS[nick])}`,
    place: ({ height, layout }) => `${HEIGHTS[height]}${height === 'full' ? '' : ' шапка'}, ${PLACES[layout]}`
};

function createLook(source, header) {
    /**
     * own — свои картинки, которые показываем: сохранённые или только что выбранные,
     * files — что с ними сделать при сохранении: файл — поставить, null — удалить
     * @type {{ look: any, status: string, own: { header: string | null, avatar: string | null }, files: { header?: Blob | null, avatar?: Blob | null } }}
     */
    let saved = null;
    let draft = null;
    let saving = false;
    let done = false;

    /* ---------- разметка ---------- */

    const cancel = el('button', { type: 'button', className: 'ts-tb', textContent: 'Отмена' });
    const back = el('button', { type: 'button', className: 'ts-x lk-back', title: 'Назад', hidden: true }, lineIcon('back'));
    const go = el('button', { type: 'button', className: 'ts-go', textContent: 'Сохранить', disabled: true });
    const title = el('b', { id: 'lk-title', textContent: 'Оформление' });
    const note = el('p', { className: 'lk-note' });
    const body = el('div', { className: 'ts-body' });
    const head = el('div', { className: 'ts-head -edit' }, cancel, back, el('div', { className: 'ts-mid' }, title), go);
    const bar = el('div', { className: 'ts-cap lk-parts' });
    const dock = el('div', { className: 'ts-dock', hidden: true });
    const panel = el('section', { className: 'ts-panel' }, el('i', { className: 'ts-grab' }), head, note, body, dock);
    const root = el('div', { className: 'tsheet lk-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    note.setAttribute('role', 'alert');
    back.setAttribute('aria-label', 'Назад к разделам');
    bar.setAttribute('role', 'tablist');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'lk-title');
    document.body.append(root);

    // Шапка за окном должна быть видна: без затемнения, страница не уходит назад
    const height = () => Math.min(HEIGHT, root.clientHeight * PART);
    const win = new TSheet(root, {
        size: 'tall', desk: 'side', land: 'side',
        start: height,
        modules: { backdrop: false, pageback: false, swipe: false }
    });

    // Нажатие на шапку окна — то же, что потянуть за неё
    panel.addEventListener('click', (e) => {
        if (win.view !== 'phone' || !e.target.closest('.ts-grab, .ts-head') || e.target.closest('button')) return;
        win.snapTo(win.state === 'full' ? 'mid' : 'full');
    });

    /* ---------- изменения ---------- */

    /** Выбранный файл отправляется, только если картинка пригодилась; удаление — всегда */
    const changedFiles = ({ look, files }) => Object.entries(files)
        .filter(([kind, file]) => file === null || (kind === 'header' ? look.picture : look.avatar) === 'own');

    const dirty = () => !sameLook(draft.look, saved.look) || draft.status.trim() !== saved.status || changedFiles(draft).length > 0;

    const say = (text, calm = false) => {
        note.textContent = text;
        note.classList.toggle('-calm', calm);
    };

    const draw = () => {
        header.preview(draft);
        go.disabled = saving || !dirty();
        keep();
        sync();
        place();
    };

    /** Как стояли свои картинки и какая рамка была у каждой формы: вернутся, если выбрать их снова */
    const kept = { header: null, avatar: null, frames: {} };
    const keep = () => {
        const { look } = draft;
        if (look.picture === 'own') kept.header = look.focus;
        if (look.avatar === 'own') kept.avatar = look.face;
        kept.frames[look.shape] = look.frame;
    };

    const change = (patch) => {
        say('');

        const look = { ...draft.look, preset: 'custom', ...patch };
        // Видимая часть относится к своей картинке: без неё хранить нечего
        if (look.picture !== 'own') look.focus = null;
        if (look.avatar === null) look.face = null;

        draft.look = look;
        draw();
    };

    /** @param {'header' | 'avatar'} kind @param {Blob | null} file - null: удалить */
    const setOwn = (kind, file) => {
        const files = { ...draft.files, [kind]: file };
        // Удалять на сервере нечего
        if (!file && !saved.own[kind]) delete files[kind];

        draft = { ...draft, files, own: { ...draft.own, [kind]: file && URL.createObjectURL(file) } };
    };

    /** Телефон: часть страницы над окном показывает шапку, и аватар с ником не прячутся */
    /** Окно сбоку может закрывать край шапки: кнопка «Фон» встаёт левее. Ширина шапки меняется и после открытия окна */
    new ResizeObserver(() => cover()).observe(header.hero);
    const cover = () => {
        if (!win.showed) return;
        const beside = win.view !== 'phone' && !root.classList.contains('-below');
        const covered = beside ? Math.max(0, header.hero.getBoundingClientRect().right - panel.offsetLeft + GAP) : 0;
        header.hero.style.setProperty('--covered', `${covered}px`);
    };

    const place = () => {
        if (!win.showed) return;
        cover();

        const below = win.view === 'phone' || root.classList.contains('-below');
        const hero = header.hero.getBoundingClientRect();
        const free = win.view === 'phone' ? root.clientHeight - height() : innerHeight - panel.offsetHeight;
        const top = below ? Math.min(hero.bottom - free, header.person.getBoundingClientRect().top - ABOVE) : 0;

        scrollTo({ top: below ? Math.max(0, scrollY + top) : 0, behavior: win.cfg.reduced ? 'auto' : 'smooth' });
    };

    /** Листает только содержимое окна: scrollIntoView сдвинул бы и само окно */
    const reveal = (node) => {
        const top = body.scrollTop + node.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
        body.scrollTo({ top, behavior: win.cfg.reduced ? 'auto' : 'smooth' });
    };

    /* ---------- разделы ---------- */

    const scenes = new SceneThumbs();
    const frames = new FrameThumbs(body);
    const context = { get look() { return draft.look; }, get draft() { return draft; }, change, draw, setOwn, say, reveal, source, scenes, frames, kept, hero: header.hero, openEditor: (choose) => openEditor(choose), closeEditor: () => openTopic(topic) };

    /** keys — что в оформлении относится к разделу, file — его картинка, editor — её экран, screens — вопросы раздела */
    const topics = {
        presets: { title: 'Готовый образ', screens: presetsScreens(context) },
        scene: {
            title: 'Фон шапки', file: 'header', screens: sceneScreens(context), editor: headerEditor(context),
            keys: ['scene', 'picture', 'focus', 'filter', 'parts', 'speed', 'power', 'react']
        },
        colors: { title: 'Цвета', screens: colorScreens(context), keys: ['colors'] },
        avatar: { title: 'Аватар', file: 'avatar', screens: avatarScreens(context), editor: avatarEditor(context), keys: ['avatar', 'face', 'frame', 'shape', 'ring'] },
        nick: { title: 'Ник и подпись', screens: nickScreens(context), keys: ['font', 'nick'] },
        place: { title: 'Расположение', screens: placeScreens(context), keys: ['height', 'layout', 'edge'] }
    };

    /** Открытый раздел, null — список */
    let topic = null;
    /** Открыт экран картинки */
    let editing = false;
    /** Окно растянули ради него */
    let stretched = false;
    /** На каком вопросе остановились в каждом разделе */
    let asked = {};

    const list = screen('Оформление', (_, onSync) => listScreen(topics, source, openTopic, onSync), context);
    const undo = el('button', { type: 'button', className: 'button -plain -wide lk-undo' }, lineIcon('undo'), 'Вернуть, как было');

    const partOf = (id) => asked[id] ?? Object.keys(topics[id].screens)[0];
    const current = () => !topic ? list : editing ? topics[topic].editor : topics[topic].screens[partOf(topic)];

    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const changed = (id) => {
        const { keys, file } = topics[id];
        return !!keys && (keys.some((x) => !same(draft.look[x], saved.look[x])) || file in draft.files || id === 'nick' && draft.status.trim() !== saved.status);
    };

    const sync = () => {
        current().sync(draft.look);
        undo.hidden = !topic || editing || !changed(topic);
        drawDock();
    };

    /** Внизу — вопросы раздела, у своей картинки — папка и корзина */
    const drawDock = () => {
        const content = !topic ? null : editing ? topics[topic].editor.dock(draft.look) : bar.childElementCount > 1 ? bar : null;
        if (dock.firstChild === content) return;

        dock.replaceChildren(...content ? [content] : []);
        dock.hidden = !content;
        root.classList.toggle('-docked', !!content);
        if (win.showed) win.refresh();
    };

    /** Выбранное сразу видно, даже если оно далеко в списке */
    const toChosen = () => {
        body.scrollTop = 0;
        const chosen = body.querySelector('.lk-tile[aria-pressed="true"]');
        if (!chosen?.offsetHeight) return;

        const box = body.getBoundingClientRect();
        const { top, bottom, height: size } = chosen.getBoundingClientRect();
        const seen = Math.min(box.bottom, root.clientHeight);
        if (bottom > seen) body.scrollTop = top - box.top - (seen - box.top - size) / 2;
    };

    const show = () => {
        body.replaceChildren(current().node(), undo);
        current().enter();
        sync();
        toChosen();
    };

    /** @param {string | null} id - раздел, null: список @param {string} [part] - сразу этот вопрос */
    const openTopic = (id, part) => {
        const from = topic;
        topic = id;
        editing = false;
        if (stretched && win.showed && win.state === 'full') win.snapTo('mid');
        stretched = false;
        if (part) asked[id] = part;

        head.classList.toggle('-in', !!id);
        cancel.hidden = !!id;
        back.hidden = !id;
        title.textContent = id ? topics[id].title : 'Оформление';

        const screens = id ? Object.entries(topics[id].screens) : [];
        bar.replaceChildren(...screens.map(([key, { name }]) => {
            const button = el('button', { type: 'button', textContent: name });
            button.setAttribute('role', 'tab');
            button.classList.toggle('-on', key === partOf(id));
            button.setAttribute('aria-selected', String(key === partOf(id)));
            button.addEventListener('click', () => { openTopic(id, key); bar.querySelector('[aria-selected="true"]').focus({ preventScroll: true }); });
            return button;
        }));

        show();
        if (!win.showed) return;
        if (id && id !== from) back.focus({ preventScroll: true });
        else if (!id && from) body.querySelector(`[data-topic="${from}"]`)?.focus({ preventScroll: true });
    };

    /** @param {boolean} [choose] - сразу выбрать файл: пока идёт нажатие, браузер это разрешает */
    const openEditor = (choose = false) => {
        const { editor } = topics[topic];
        if (choose) editor.choose();

        editing = true;
        if (win.view === 'phone' && win.state === 'mid' && root.clientHeight < SHORT) {
            stretched = true;
            win.snapTo('full');
        }
        title.textContent = choose ? 'Своя картинка' : editor.name(draft.look);
        show();
        back.focus({ preventScroll: true });
    };

    back.addEventListener('click', () => openTopic(editing ? topic : null));

    /** Вернуть сохранённое только в этом разделе */
    undo.addEventListener('click', () => {
        const { keys, file, title: name } = topics[topic];
        const before = draft;
        const files = { ...draft.files };
        delete files[file];

        const look = { ...draft.look, ...Object.fromEntries(keys.map((x) => [x, saved.look[x]])) };
        look.preset = sameLook(look, saved.look) ? saved.look.preset : 'custom';
        const next = draft = {
            look, files,
            status: topic === 'nick' ? saved.status : draft.status,
            own: file ? { ...draft.own, [file]: saved.own[file] } : draft.own
        };

        say('');
        draw();
        toChosen();
        back.focus({ preventScroll: true });

        Island.show({
            tone: 'ok', icon: 'undo', title: 'Снова как было', info: name, timeout: 6000,
            actions: [{ label: 'Отменить', icon: 'undo', run: () => { if (win.showed && draft === next) { draft = before; draw(); } } }]
        });
    });

    /* ---------- сохранить и отменить ---------- */

    /** Предложить вернуться к несохранённому */
    const offer = (text, tone, lost) => Island.show({
        tone, icon: tone === 'warn' ? 'alert' : 'undo', title: text, info: 'Оформление профиля',
        actions: [{ label: 'Вернуть', icon: 'undo', run: () => { open(lost); } }]
    });

    const save = async () => {
        const sent = { ...draft, status: draft.status.trim() };
        const files = changedFiles(sent);
        const parts = {
            ...!sameLook(sent.look, saved.look) && { look: sent.look },
            ...sent.status !== saved.status && { status: sent.status }
        };

        saving = true;
        go.disabled = true;
        go.textContent = 'Сохраняем…';
        say(files.some(([, file]) => file) ? 'Проверяем картинку. Обычно это несколько секунд.' : '', true);

        /** Уже сделанное при повторе не повторяется */
        const send = async ([kind, file]) => {
            try {
                await source.picture(kind, file);
            } catch (err) {
                throw Object.assign(err, { part: kind === 'header' ? ['scene', 'pic'] : ['avatar', 'face'] });
            }

            const link = (kind === 'header' ? source.hub.data.banner : source.hub.data.avatar)?.link ?? null;
            saved.own = { ...saved.own, [kind]: link };
            for (const x of [sent, draft]) if (x.files[kind] === file) delete x.files[kind];
        };

        try {
            // Сначала картинка, потом оформление с ней. Удаляется она, когда уже не нужна
            for (const x of files.filter(([, file]) => file)) await send(x);
            if (Object.keys(parts).length > 0) await source.save(parts);
            for (const x of files.filter(([, file]) => !file)) await send(x);

            done = true;
            Island.show({ tone: 'ok', icon: 'check', title: 'Сохранено', info: 'Оформление профиля', timeout: 3000 });
            if (win.showed) await win.hide();
            else header.preview(null);
        } catch (err) {
            console.error('[look]', err);
            if (!win.showed) {
                header.preview(null);
                return offer('Не сохранилось', 'warn', sent);
            }

            if (err.errors?.some((x) => x.field === 'status')) openTopic('nick', 'status');
            else if (err.part) {
                openTopic(...err.part);
                openEditor();
            }

            say(err.errors?.length
                ? err.errors.map((x) => x.msg).join(' ')
                : 'Не сохранилось. Проверьте связь и попробуйте ещё раз.');
        } finally {
            saving = false;
            go.textContent = 'Сохранить';
            go.disabled = !dirty();
        }
    };

    go.addEventListener('click', save);
    cancel.addEventListener('click', () => win.hide());

    win.on('hide', () => {
        // Закрыли, пока сохраняется: чем кончилось, решает save
        if (saving && !done) return;

        if (!done && dirty()) offer('Не сохранено', 'ask', draft);
        header.preview(null);
    });
    win.on('hide', () => {
        header.edit(null);
        // Кнопка, с которой открыли, была спрятана: окно не смогло вернуть на неё фокус
        if (win.view === 'desk' && (document.activeElement === document.body || root.contains(document.activeElement))) {
            header.hero.querySelector('.actions button')?.focus({ preventScroll: true });
        }
    });

    win.on('animhide', () => scenes.close());
    // Планшет вертикально: сбоку окно закрыло бы половину шапки, поэтому оно снизу
    const fold = () => root.classList.toggle('-below', win.view === 'desk' && innerWidth < SIDE_MIN);
    win.on('show', fold);
    win.on('view', () => { fold(); place(); });
    addEventListener('resize', () => { fold(); place(); });

    async function open(restored = null) {
        if (win.showed) return;

        const { data } = source.hub;
        saved = {
            look: lookOf(data), status: data.status ?? '',
            own: { header: data.banner?.link ?? null, avatar: data.avatar?.link ?? null }, files: {}
        };
        draft = restored ? { ...restored, files: { ...restored.files } } : { ...saved, files: {} };
        done = false;
        say('');

        // Вернулись к несохранённому — туда же, где остановились
        if (!restored) asked = {};
        openTopic(restored ? topic : null);

        const shown = win.show();
        header.edit(openTopic);
        draw();
        await shown;
    }

    return { open };
}

/** Список разделов: в каждой строке видно, что выбрано сейчас */
function listScreen(topics, source, open, onSync) {
    const row = (sign, name, run) => {
        const small = el('small');
        const button = el('button', { type: 'button' }, el('i', {}, lineIcon(sign)), el('span', {}, name, small), icon('next'));
        button.dataset.topic = sign;
        button.addEventListener('click', run);
        return { button, small };
    };

    const rows = Object.entries(topics).map(([id, { title }]) => {
        const { button, small } = row(id, title, () => open(id));
        onSync((look) => { small.textContent = NOW[id](look); });
        return button;
    });

    // У блоков своё окно: оно сохраняет само
    const blocks = row('blocks', 'Блоки страницы', () => import('./win.blocks.js').then(({ openBlocks }) => openBlocks(source)));
    source.hub.watch(({ data }) => {
        const known = data?.blocks.filter((x) => blockTitle(x.id)) ?? [];
        blocks.small.textContent = `Показано ${known.filter((x) => x.on !== false).length} из ${known.length}`;
    });

    return [el('nav', { className: 'lk-topics' }, rows, blocks.button)];
}
