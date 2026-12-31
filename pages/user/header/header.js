import { Island } from "/javascript/modules/tun.island.js";
import { el, time } from "../modules/mod.dom.js";
import { lookOf, paintPage } from "../modules/mod.look.js";
import { tasteCard } from "../modules/mod.taste.js";
import { isVolume, openFrame } from "./frame.js";
import { avatar, placeImage } from "./header.avatar.js";
import { icon, lineIcon } from "./header.icons.js";
import { levelProgress, numbers, outline, pins, pinsOutline } from "./header.numbers.js";
import { fillNick } from "./header.nick.js";
import { loadFace, pictureOf } from "./scene.picture.js";

/**
 * Шапка профиля: живой фон, аватар, ник, состояние, подпись, кнопки и карточка с числами.
 * Каждая часть появляется, когда пришли её данные; до этого на её месте очертания.
 */

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 700px)');
const desktop = matchMedia('(min-width: 1100px)');

/** Экраны с частотой выше 60 Гц: чаще рисовать незачем */
const FRAME_MIN = 14;

/** Мельче ник не читается: он переносится на вторую строку */
const NICK_MIN = 20;

/** Промежуток между кнопками в углу и аватаром или ником; рамка выступает за аватар */
const CLEAR = 8;
const CLEAR_FRAME = 24;

/** Пустое место над буквами в крупном нике, доля размера */
const CAP = .16;

/** Вертикальный ник: наибольший размер в долях высоты шапки и сколько ширины остаётся тексту сбоку, px */
const UPRIGHT = .31;
const TEXT_ROOM = 260;
const TEXT_ROOM_PHONE = 74;

/** Сколько кнопка ждёт подтверждения */
const CONFIRM = 4000;

/**
 * @param {HTMLElement} main
 * @param {ReturnType<import('../modules/mod.source.js').profileSource>} source
 * @param {{ uid: string, onEdit: () => Promise<void>, onReport: () => Promise<void> }} options
 * @returns {{ hero: HTMLElement, person: HTMLElement, preview: (draft: { look: import('../modules/mod.look.js').TLook, status: string, own: { header: string | null, avatar: string | null } } | null) => void, edit: (pick: ((topic: 'scene' | 'avatar' | 'nick') => void) | null) => void }}
 *   preview — показать оформление, не сохраняя; null — вернуть сохранённое.
 *   edit — оформление открыто: нажатие на фон, аватар или ник выбирает его; null — закрыто
 */
export function renderHeader(main, source, { uid, onEdit, onReport }) {
    const scene = el('div', { className: 'scene' });
    const pen = el('button', { type: 'button', className: 'hero-pen', title: 'Изменить аватар', hidden: true }, lineIcon('pen'));
    const face = el('div', { className: 'avatar' }, pen);
    const nick = el('h1', { className: 'nick blank' });
    const state = el('p', { className: 'state' });
    const status = el('p', { className: 'status' });
    const who = el('div', { className: 'who' }, nick, state, status);
    const row = el('div', { className: 'person' }, face, who);
    const inner = el('div', { className: 'hero-inner' }, row);
    const down = button('down', '', '-round -down', () => card.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }));
    const corner = tools(source, uid, onReport);
    const toScene = el('button', { type: 'button', className: 'button hero-scene', hidden: true }, lineIcon('pen'), 'Фон');
    const hero = el('header', { className: 'hero' }, scene, inner, corner, toScene, down);

    const pinned = el('ul', { className: 'pins' }, pinsOutline());
    const numbersCard = el('section', { className: 'numbers' }, outline(), pinned);
    /** На телефоне — карточка под кнопкой друзей, шире — рядом с кнопкой в шапке */
    const taste = source.taste && !source.mine ? tasteCard(source, () => { if (taste.parentNode === actions) fit(); }) : null;
    const card = el('div', { className: 'under' }, wide.matches ? null : taste, numbersCard);
    const actions = el('div', { className: 'actions' });
    /** Рядом с «Оформить профиль» */
    const below = el('div', { className: 'edit-below' });

    down.setAttribute('aria-label', 'Листать к профилю');
    pen.setAttribute('aria-label', pen.title);
    toScene.setAttribute('aria-label', 'Изменить фон шапки');
    hero.dataset.part = 'head';
    card.dataset.part = 'numbers';
    main.before(hero, card);

    const note = el('p', { className: 'note' });
    note.setAttribute('role', 'status');

    const live = motion({ hero, scene, face, source });

    let look = lookOf(null);
    let user = null;
    let draft = null;

    /* ---------- оформление ---------- */

    let shown = '';

    const drawLook = (next) => {
        const key = JSON.stringify(next);
        if (key === shown) return;

        shown = key;
        look = next;

        paintPage(look);
        for (const name of ['layout', 'edge', 'height', 'nick', 'font', 'shape', 'ring']) hero.dataset[name] = look[name];
        hero.dataset.frame = look.frame === 'none' ? 'none' : isVolume(look.frame) ? 'volume' : 'drawn';

        drawFace();
        drawNick();
        place();
    };

    const drawProfile = () => {
        const { data } = source.hub;

        const own = draft?.own ?? { header: data?.banner?.link ?? null, avatar: data?.avatar?.link ?? null };

        ownFace = own.avatar;
        drawLook(draft?.look ?? lookOf(data));
        // Свою картинку могли заменить, а оформление осталось прежним
        drawFace();
        live.show(look, own.header);
        status.textContent = (draft ?? data)?.status ?? '';
        drawState();
    };

    /** Кнопки: на телефоне у гостя над карточкой, у владельца под ней; на широком экране — в шапке, у владельца на ПК — в её углу */
    const place = () => {
        if (taste) (wide.matches ? actions : card).prepend(taste);

        if (desktop.matches && source.mine) corner.prepend(actions);
        else if (wide.matches || look.height === 'full' && !source.mine) row.append(actions);
        else if (source.mine) card.append(actions);
        else card.prepend(actions);
    };

    for (const query of [wide, desktop]) query.addEventListener('change', () => { place(); fit(); });

    /* ---------- что изменить: пока открыто оформление ---------- */

    let picked = null;
    for (const [node, topic] of [[toScene, 'scene'], [face, 'avatar'], [who, 'nick']]) node.addEventListener('click', () => picked?.(topic));

    const edit = (pick) => {
        picked = pick;
        pen.hidden = toScene.hidden = !pick;
        hero.classList.toggle('-editing', !!pick);
    };

    /* ---------- человек ---------- */

    let faced = '';
    let ownFace = null;
    /** Картинка, которая сейчас стоит вместо аватара */
    let placed = null;

    const drawFace = async () => {
        const progress = user ? levelProgress(user.anime) : 0;
        const wanted = look.avatar === 'own' ? ownFace : look.avatar;

        // Обводка движется: без нужды заново не начинается, а картинка сдвигается на месте
        const key = JSON.stringify([look.shape, look.ring, wanted, user?.avatar, progress]);
        if (key === faced) {
            if (placed) placeImage(face.querySelector(':scope > svg'), look.shape, { ...placed, view: look.face });
            return;
        }
        faced = key;

        const show = (from) => {
            face.querySelector(':scope > svg')?.remove();
            face.prepend(avatar(look, { progress, ...from }));
        };

        face.classList.toggle('-loading', !user);

        // Та же картинка в другой форме меняется сразу, без аватара на мгновение
        if (placed?.wanted !== wanted) {
            placed = null;
            show({ src: user?.avatar ?? null, portrait: false });
        }

        // Картинки нет — остаётся аватар
        const image = await loadFace(look, ownFace);
        if (key !== faced || !image) return;

        placed = { src: image.src, wanted, portrait: look.avatar !== 'own', aspect: image.naturalWidth / image.naturalHeight };
        show({ ...placed, view: look.face });
    };

    const drawNick = () => {
        if (!user) return;

        nick.classList.remove('blank');
        nick.setAttribute('aria-label', user.nickname);
        fillNick(nick, user.nickname, look.nick);
        fit();
    };

    /** Длинный ник сжимается до ширины шапки. «Крупный ник» и «Обложка» растягивают его на неё, «Вертикальный ник» — на высоту */
    const fit = () => {
        if (!user) return;

        const huge = ['huge', 'mag'].includes(look.layout);
        const upright = look.layout === 'spine';
        for (const name of ['--grow', '--nick', '--room']) hero.style.removeProperty(name);
        nick.style.fontSize = huge || upright ? '100px' : '';
        nick.classList.remove('-long');

        const range = document.createRange();
        range.selectNodeContents(nick);
        const box = range.getBoundingClientRect();

        const across = () => {
            const room = huge ? row.clientWidth : Math.min(row.clientWidth, who.clientWidth);
            return huge
                ? Math.min(100 * room * .97 / box.width, hero.offsetHeight * (wide.matches ? .42 : .3))
                : parseFloat(getComputedStyle(nick).fontSize) * Math.min(1, room / box.width * .98);
        };

        const up = () => {
            const room = hero.offsetHeight - parseFloat(getComputedStyle(inner).paddingBottom) - corner.offsetTop - CLEAR;
            hero.style.setProperty('--room', `${room}px`);

            const { marginLeft, marginRight } = getComputedStyle(face);
            const beside = face.offsetWidth + parseFloat(marginLeft) + parseFloat(marginRight) + parseFloat(getComputedStyle(row).columnGap);
            const most = Math.max(NICK_MIN, row.clientWidth - beside - (wide.matches ? TEXT_ROOM : TEXT_ROOM_PHONE));
            return Math.min(hero.offsetHeight * UPRIGHT, most, 100 * room * .97 / box.height);
        };

        const size = upright ? up() : across();
        const pixels = `${Math.max(NICK_MIN, size)}px`;

        nick.style.fontSize = pixels;
        hero.style.setProperty('--nick', pixels);
        nick.classList.toggle('-long', size < NICK_MIN);
        clear();
    };

    /** Ник срезан сверху или кнопки в углу задевают аватар и ник — шапка становится выше ровно на столько, сколько не хватает */
    const clear = () => {
        const range = document.createRange();
        range.selectNodeContents(nick);

        const buttons = corner.getBoundingClientRect();
        const bottom = corner.offsetTop + corner.offsetHeight;
        const beside = (box, gap) => box.right > buttons.left - gap && box.left < buttons.right;
        const near = (box, gap) => actions.parentNode === corner && beside(box, gap);

        // «Обложка» начинается с ника: он не заходит ни под вырез экрана, ни под кнопки
        const cover = look.layout === 'mag';
        const highest = cover ? corner.offsetTop : 0;
        const nickBox = range.getBoundingClientRect();
        const nickNear = cover ? beside(nickBox, CLEAR) : near(nickBox, CLEAR);
        const above = cover ? parseFloat(nick.style.fontSize) * CAP : 0;
        const frameGap = look.frame === 'none' ? CLEAR : CLEAR_FRAME;
        const faceBox = face.getBoundingClientRect();
        const faceNear = look.layout === 'spine' ? beside(faceBox, frameGap) : near(faceBox, frameGap);

        // Содержимое бывает по центру шапки: тогда сдвигается только на половину прибавки
        for (let grow = 0, step = 0; step < 4; step++) {
            const top = topIn(hero, nick) + above;
            const more = Math.max(highest - top, nickNear ? bottom + CLEAR - top : 0, faceNear ? bottom + frameGap - topIn(hero, face) : 0);
            if (more <= 1) return;

            grow += more;
            hero.style.setProperty('--grow', `${Math.ceil(grow)}px`);
        }
    };

    new ResizeObserver(fit).observe(row);
    document.fonts.ready.then(fit);
    document.fonts.addEventListener('loadingdone', fit);

    const drawState = () => {
        const tag = source.hub.data?.info?.tag;
        const text = stateText(source.live.data);

        state.classList.toggle('-online', !!source.live.data?.online);
        state.replaceChildren(...text ? [text] : [], ...tag ? [el('span', { className: 'tag', textContent: tag })] : []);
    };

    const drawActions = () => {
        if (source.mine) return actions.replaceChildren(el('div', { className: 'edit' }, editButton(source, onEdit, note), below), note);
        if (!source.viewer) return actions.replaceChildren();
        actions.replaceChildren(...taste?.parentNode === actions ? [taste] : [], friendButton(source, user.friend, note), note);
    };

    /* ---------- достижения ---------- */

    // На узком экране их нет: загружаются, только когда видны
    const seen = new IntersectionObserver(([x]) => {
        if (!x.isIntersecting) return;

        seen.disconnect();
        source.ach.watch(({ data, error }) => {
            if (!data && !error) return;

            const list = data ? pins(data) : [];
            pinned.hidden = list.length === 0;
            pinned.replaceChildren(...list);
        });
    });
    seen.observe(pinned);

    /* ---------- данные ---------- */

    drawLook(look);

    source.head.watch(({ data, error }) => {
        const gone = !data && error?.status === 404;
        hero.classList.toggle('-empty', !data);

        if (!data) {
            card.hidden = true;
            nick.classList.remove('blank');
            nick.textContent = gone ? 'Такого пользователя нет' : 'Профиль не загрузился';
            actions.replaceChildren(gone ? '' : button('', 'Повторить', '-main', () => source.head.retry()));
            row.append(actions);
            return;
        }

        const first = !user;
        user = data;
        card.hidden = false;
        document.title = `Tunime - ${data.nickname}`;

        drawFace();
        drawNick();
        drawActions();
        place();
        fit();

        numbersCard.replaceChildren(...numbers(data.anime, source.mine), pinned);
        if (first) for (const node of [who, numbersCard, actions]) node.classList.add('-in');
    });

    source.hub.watch(({ data, error }) => {
        if (data !== undefined || error) drawProfile();
    });

    source.live.watch(drawState);

    return {
        below,
        hero,
        person: row,
        edit,
        preview(next) {
            draft = next;
            drawProfile();
        }
    };
}

/** Место по разметке: анимация появления его не меняет */
function topIn(root, node) {
    let top = 0;
    for (let x = node; x && x !== root; x = x.offsetParent) top += x.offsetTop;
    return top;
}

/** Всё, что движется: фон и рамка. Загружается после текста и рисуется, только пока шапка на экране */
function motion({ hero, scene: host, face, source }) {
    let scene = null;
    let frame = null;
    let look = null;
    let shown = '';
    let framed = '';
    let turn = 0;

    const visible = { now: false };
    new IntersectionObserver(([x]) => { visible.now = x.isIntersecting; }, { rootMargin: '60px' }).observe(hero);

    let last = 0;
    const tick = (now) => {
        requestAnimationFrame(tick);
        if (now - last < FRAME_MIN) return;

        const dt = Math.min(50, now - last);
        last = now;
        if (!visible.now) return;

        scene?.frame(dt / 1000);
        frame?.frame(dt);
    };
    requestAnimationFrame(tick);

    const open = import('./scene.js').then(({ Scene }) => { scene = new Scene(host, calm); }).catch((err) => console.error('[scene]', err));

    /** Картинка: пока она та же, заново не загружается и не ставится */
    let kept = { key: undefined, loading: null };
    let placed = null;

    /** Картинки нет или не загрузилась — обычный фон */
    const showScene = async (banner) => {
        const fav = source.fav.data;
        const picture = pictureOf(look, {
            banner,
            characters: (fav?.characters ?? []).map((x) => x.id)
        });

        const key = JSON.stringify([look, picture?.key]);
        if (key === shown) return;
        shown = key;

        if (picture?.key !== kept.key) kept = { key: picture?.key, loading: picture?.load() ?? null };
        const loaded = await kept.loading;
        await open;
        if (key !== shown || !scene) return;

        const { colors: [a, b], ...rest } = look;
        if (loaded !== placed) scene.setPicture(loaded);
        placed = loaded;
        scene.set({ ...rest, a, b, scene: look.scene === 'image' && !loaded ? 'rhombs' : look.scene });
        hero.classList.toggle('-picture', !!loaded);
    };

    const showFrame = async () => {
        const key = JSON.stringify([look.frame, look.shape]);
        if (key === framed) return frame?.recolor(look.colors);
        framed = key;

        const own = ++turn;
        frame?.remove();
        frame = null;
        if (look.frame === 'none') return;

        const next = await openFrame(face, look, calm);
        if (own !== turn) return next.remove();
        next.recolor(look.colors);
        frame = next;
    };

    hero.addEventListener('pointermove', (e) => scene?.move(e), { passive: true });
    hero.addEventListener('pointerleave', () => scene?.leave());
    hero.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, a')) scene?.tap(e); }, { passive: true });

    let banner = null;
    let following = false;

    return {
        /**
         * @param {import('../modules/mod.look.js').TLook} next
         * @param {string | null} own - своя картинка
         */
        show(next, own) {
            banner = own;

            if (next !== look) {
                look = next;
                showFrame().catch((err) => console.error('[frame]', err));
            }

            // Стена собирается из любимых персонажей: без них показывать нечего
            if (look.scene !== 'image' || look.picture === 'own') return showScene(banner);
            if (following) return showScene(banner);

            following = true;
            source.fav.watch(({ data: fav, error }) => { if (fav || error) showScene(banner); });
        }
    };
}

/** @param {{ online: boolean, lastSeen: string | null } | null | undefined} live - undefined: неизвестно, null: не пользуется Tunime */
function stateText(live) {
    if (live === undefined) return '';
    if (live === null) return 'Не пользуется Tunime';
    if (live.online) return 'В сети';
    return live.lastSeen ? `Последний визит: ${time(live.lastSeen)}` : 'Не в сети';
}

/* ---------- кнопки ---------- */

function button(name, text, kind, run) {
    const node = el('button', { type: 'button', className: `button ${kind}` }, name ? icon(name) : null, text);
    node.addEventListener('click', run);
    return node;
}

function tools(source, uid, onReport) {
    const share = button('share', '', '-round', async () => {
        const url = `${location.origin}/user.html?id=${uid}`;

        try {
            if (navigator.share) return await navigator.share({ title: document.title, url });

            await navigator.clipboard.writeText(url);
            share.replaceChildren(icon('check'), 'Ссылка скопирована');
            share.classList.remove('-round');
            setTimeout(() => {
                share.replaceChildren(icon('share'));
                share.classList.add('-round');
            }, 1800);
        } catch {
            // Закрыли системное окно или нет доступа к буферу
        }
    });
    share.setAttribute('aria-label', 'Поделиться профилем');

    if (!source.mine) return el('div', { className: 'tools' }, source.viewer ? reportButton(source, onReport) : null, share);

    const settings = el('a', { className: 'button -round', href: '/settings.html' }, icon('settings'));
    settings.setAttribute('aria-label', 'Настройки');
    return el('div', { className: 'tools' }, settings, share);
}

/** Жалоба — на то, что человек добавил в Tunime: без его профиля здесь жаловаться не на что */
function reportButton(source, open) {
    const node = button('flag', '', '-round', async () => {
        node.disabled = true;
        await open().catch((err) => {
            console.error('[report]', err);
            Island.show({ tone: 'warn', icon: 'alert', title: 'Окно не открылось', info: 'Проверьте связь и попробуйте ещё раз', timeout: 5000 });
        });
        node.disabled = false;
    });

    node.hidden = true;
    node.title = 'Пожаловаться на профиль';
    node.setAttribute('aria-label', node.title);
    source.hub.watch(({ data }) => { node.hidden = !data; });
    return node;
}

/** Окно оформления загружается по нажатию */
function editButton(source, open, note) {
    const node = button('brush', 'Оформить профиль', '-main', async () => {
        note.textContent = '';
        if (!source.hub.data) return note.textContent = 'Оформление ещё не загрузилось. Попробуйте чуть позже.';

        node.disabled = true;
        await open().catch((err) => {
            console.error('[look]', err);
            note.textContent = 'Окно не открылось. Проверьте связь и попробуйте ещё раз.';
        });
        node.disabled = false;
    });

    return node;
}

/** «В друзьях» сначала спрашивает: одно случайное нажатие не должно убирать друга */
function friendButton(source, friend, note) {
    const change = async (on) => {
        note.textContent = '';
        node.disabled = true;
        await source.befriend(on).catch(() => { note.textContent = 'Не получилось. Попробуйте ещё раз.'; });
    };

    const node = friend ? button('check', 'В друзьях', '-plain', () => {
        if (node.dataset.ask) return change(false);

        node.dataset.ask = 'true';
        node.replaceChildren('Убрать из друзей');
        setTimeout(() => {
            if (node.disabled) return;
            delete node.dataset.ask;
            node.replaceChildren(icon('check'), 'В друзьях');
        }, CONFIRM);
    }) : button('plus', 'Добавить в друзья', '-main', () => change(true));

    return node;
}
