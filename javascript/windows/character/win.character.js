import { OAuth } from "/javascript/core/main.core.js";
import { TSheet } from "/javascript/core/sheet/sheet.js";
import { el } from "/javascript/modules/tun.dom.js";
import { favoritesOf, setFavorites } from "/javascript/modules/tun.favorites.js";
import { Island } from "/javascript/modules/tun.island.js";
import { withArrows } from "/javascript/modules/tun.lane.js";
import { ownProfile, saveProfile } from "/javascript/modules/tun.profile.js";
import { characterGallery, characterInfo, characterPictures } from "./char.data.js";
import { icon } from "./char.icons.js";
import { describe } from "./char.text.js";

/**
 * Окно персонажа: описание, галерея, роли и студии. Вошедший добавляет его в любимые и выбирает картинку для профиля,
 * а в своём профиле — закрепляет в профиле и пишет, почему он любимый.
 */

const CSS = '/style/win/css/win.character.css';

const WHY_MAX = 90;

/** Столько карточек на ПК видно всегда. Сколько ещё спрятано за кнопкой, решают стили */
const SHOWN = 6;

const ROLES = [['main', 'Главные роли'], ['side', 'Второстепенные роли'], ['clip', 'Ролики и клипы']];

let opened = null;
let styles = null;

/** Стили приходят вместе с окном: нужны они редко */
const loadStyles = () => styles ??= new Promise((resolve) => {
    const link = el('link', { rel: 'stylesheet', href: CSS });
    link.addEventListener('load', resolve);
    link.addEventListener('error', resolve);
    document.head.append(link);
});

/**
 * @param {number | string} id
 * @param {{ title?: string, image?: string | null, profile?: boolean, write?: boolean }} [known] - что уже известно; profile — открыто из своего профиля,
 *  write — сразу писать, почему любимый
 */
export async function openCharacter(id, known = {}) {
    await loadStyles();
    opened ??= createCharacter();
    return opened.open(Number(id), known);
}

const viewerId = () => OAuth.auth && OAuth.user?.id ? String(OAuth.user.id) : null;

function plural(n, one, few, many) {
    const ten = n % 10;
    const hundred = n % 100;
    if (ten === 1 && hundred !== 11) return `${n} ${one}`;
    return `${n} ${ten > 1 && ten < 5 && (hundred < 12 || hundred > 14) ? few : many}`;
}

const picture = (src, props = {}) => el('img', { src, alt: '', loading: 'lazy', decoding: 'async', ...props });

function createCharacter() {
    /** @type {{ id: number, title: string, image: string | null }} */
    let person = null;
    /** Чьи любимые и профиль; null — без входа */
    let viewer = null;
    let fromProfile = false;
    let busy = false;
    let offs = [];
    /** Кого смотрели до этого: на других персонажей ведут ссылки в описании */
    let trail = [];
    let role = null;

    const back = el('button', { type: 'button', className: 'ts-x chw-back', hidden: true }, icon('back'));
    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const name = el('b', { id: 'chw-title' });
    const counts = el('span');

    const poster = el('div', { className: 'chw-poster' });
    const actions = el('div', { className: 'chw-do' });
    const note = el('p', { className: 'chw-note' });

    const field = el('textarea', { rows: 1, maxLength: WHY_MAX, placeholder: 'Напишите одним предложением, это увидят в профиле' });
    const typedCount = el('span');
    const saveWhy = el('button', { type: 'button', className: 'chw-button -main', textContent: 'Сохранить' });
    const why = el('div', { className: 'chw-why' },
        el('label', {}, el('span', {}, icon('pen'), 'Почему любимый'), field),
        el('div', { className: 'chw-foot' }, typedCount, saveWhy));

    const about = el('section', { className: 'chw-about' });
    const gallery = el('section');
    const roles = el('section', { ariaLabel: 'Аниме с персонажем' });
    const studios = el('section', { className: 'chw-studios', ariaLabel: 'Студии' });

    const body = el('div', { className: 'ts-body' },
        el('div', { className: 'chw-side' }, poster, el('div', { className: 'chw-own' }, actions, note)),
        el('div', { className: 'chw-main' }, why, about, gallery, roles),
        studios);
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, back, el('div', { className: 'ts-title' }, name, counts), close),
        body);
    const root = el('div', { className: 'tsheet chw-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    back.setAttribute('aria-label', 'Назад');
    note.setAttribute('role', 'alert');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'chw-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog' });

    const favorites = () => viewer ? favoritesOf(viewer) : null;
    const profile = () => viewer ? ownProfile(viewer) : null;

    const isLiked = () => favorites()?.data?.characters.some((x) => x.id === person.id);
    const frameOf = () => profile()?.data?.character?.[person.id] ?? null;

    /** Главный герой профиля; не выбран — первый из любимых */
    const mainId = () => {
        const list = favorites()?.data?.characters ?? [];
        const hero = profile()?.data?.hero?.id;
        return list.some((x) => x.id === hero) ? hero : list[0]?.id;
    };
    const savedWhy = () => profile()?.data?.hero?.id === person.id ? profile().data.hero.why ?? '' : '';

    /* ---------- любимые и главный герой ---------- */

    /** Пока идёт запрос, остальные кнопки не нажимаются */
    async function run(task) {
        if (busy) return;

        busy = true;
        note.textContent = '';
        for (const x of [...actions.querySelectorAll('button'), saveWhy]) x.disabled = true;

        try {
            await task();
        } catch (err) {
            console.error('[character]', err);
            note.textContent = err?.errors?.length ? err.errors.map((x) => x.msg).join(' ') : 'Не получилось. Проверьте связь и попробуйте ещё раз.';
        } finally {
            busy = false;
            drawMine();
        }
    }

    const like = () => {
        const { id, title } = person;
        return setFavorites(viewer, [{ id, title }], true);
    };

    const unlike = async () => {
        const { id, title } = person;
        const uid = viewer;

        await setFavorites(uid, [{ id, title }], false);
        Island.show({
            tone: 'ok', icon: 'check', title: 'Убрано из любимых', info: title.slice(0, 24), timeout: 6000,
            actions: [{
                label: 'Вернуть', icon: 'undo',
                run: () => setFavorites(uid, [{ id, title }], true)
                    .catch(() => Island.show({ tone: 'warn', icon: 'alert', title: 'Не вернулось', info: title.slice(0, 24), timeout: 5000 }))
            }]
        });
    };

    const makeMain = () => saveProfile(viewer, { hero: { id: person.id, why: '' } });

    const openPictures = async (link = null) => {
        const { openFrame } = await import('./win.frame.js');
        const pictures = characterPictures(person.id).data;

        return openFrame({
            person: { id: person.id, title: person.title, image: pictures?.large ?? pictures?.image ?? person.image },
            gallery: characterGallery(person.id).data ?? [],
            // Профиля на Tunime нет — ставить картинку некуда
            viewer: profile()?.data ? viewer : null,
            link
        });
    };

    const button = (text, look, task, sign) => {
        const node = el('button', { type: 'button', className: `chw-button ${look}` }, sign ? icon(sign) : null, el('span', { textContent: text }));
        node.addEventListener('click', task);
        return node;
    };

    /** Поле высотой с текст */
    const grow = () => {
        if (why.hidden) return;
        field.style.height = 'auto';
        if (field.scrollHeight) field.style.height = `${field.scrollHeight}px`;
    };

    function drawMine() {
        // Пока ждём ответа, список уже новый: кнопки не должны меняться раньше времени
        if (busy) return;

        const liked = isLiked();
        const main = fromProfile && liked && !!profile()?.data && mainId() === person.id;

        why.hidden = !main;
        typedCount.textContent = `${field.value.length} из ${WHY_MAX}`;
        saveWhy.disabled = field.value.trim() === savedWhy();
        why.classList.toggle('-changed', !saveWhy.disabled);
        grow();
        drawChosen();

        if (!viewer) return actions.replaceChildren();
        if (liked === undefined && !favorites().error) return actions.replaceChildren(el('i', { className: 'chw-button -blank' }));

        if (!liked) return actions.replaceChildren(button('В любимые', '-main', () => run(like), 'heart'));

        actions.replaceChildren(...[
            main ? el('p', { className: 'chw-badge' }, icon('pin'), 'Закреплён в профиле') : null,
            fromProfile && !main && profile()?.data ? button('Закрепить в профиле', '-main', () => run(makeMain), 'pin') : null,
            profile()?.data ? button('Выбрать изображение', fromProfile ? '' : '-main', () => openPictures(), 'image') : null,
            button('Убрать из любимых', '-danger', () => run(unlike), 'trash')
        ].filter(Boolean));
    }

    saveWhy.addEventListener('click', () => run(async () => {
        await saveProfile(viewer, { hero: { id: person.id, why: field.value.trim() } });
        field.blur();
        Island.show({ tone: 'ok', icon: 'check', title: 'Сохранено', info: 'Почему любимый', timeout: 3000 });
    }));

    field.addEventListener('input', () => {
        note.textContent = '';
        drawMine();
    });

    /* ---------- о персонаже ---------- */

    const title = (text, hint) => el('h3', {}, text, hint ? el('small', { textContent: hint }) : null);

    /** На ПК картинок видно немного, остальные — по кнопке; на телефоне все листаются вбок */
    function lane(className, items) {
        const list = el('div', { className: `chw-lane ${className}` }, items);
        if (items.length <= SHOWN) return [list];

        const more = el('button', { type: 'button', className: 'chw-button chw-more', textContent: `Показать все: ${items.length}` });
        more.addEventListener('click', () => { list.classList.add('-all'); more.remove(); });
        return [list, more];
    }

    function drawHead() {
        const info = characterInfo(person.id).data;

        if (info) person.title = info.title;
        name.textContent = person.title || 'Персонаж';
        counts.textContent = !info ? '' : [
            info.animes.length > 0 ? `${info.animes.length} аниме` : null,
            info.mangas > 0 ? plural(info.mangas, 'манга', 'манги', 'манг') : null
        ].filter(Boolean).join(' · ');
        back.hidden = trail.length === 0;
    }

    function drawPoster() {
        const pictures = characterPictures(person.id).data;
        const src = pictures?.large ?? pictures?.image ?? person.image;
        if (poster.dataset.src === String(src)) return;

        poster.dataset.src = String(src);
        poster.replaceChildren(...src ? [picture(src, { loading: 'eager' })] : []);
    }

    function drawAbout({ data, error }) {
        if (!data) {
            if (!error) return about.replaceChildren(...[96, 100, 88, 60].map((width) => {
                const line = el('i', { className: 'chw-line' });
                line.style.width = `${width}%`;
                return line;
            }));

            const again = button('Повторить', '', () => { about.replaceChildren(); characterInfo(person.id).retry(); characterPictures(person.id).retry(); });
            return about.replaceChildren(el('p', { textContent: 'Не загрузилось. Проверьте связь.' }), again);
        }

        about.hidden = !data.text;
        if (!data.text) return;

        const text = el('div', { className: 'chw-text' }, describe(data.text, (id, title) => follow(id, { title })));
        const more = button('Читать дальше', 'chw-more', () => { text.classList.add('-all'); more.remove(); });

        about.replaceChildren(text, more);
        fold();
    }

    /** Короткое описание сворачивать незачем. Высота известна, только когда окно на экране */
    function fold() {
        const text = about.querySelector('.chw-text:not(.-all)');
        if (!text || !text.clientHeight || text.scrollHeight > text.clientHeight + 40) return;

        text.classList.add('-all');
        about.querySelector('.chw-more')?.remove();
    }

    function drawGallery({ data }) {
        gallery.hidden = !data || data.length < 2;
        if (gallery.hidden) return;

        gallery.replaceChildren(title('Галерея'), ...lane('-pictures', data.map((src, i) => {
            const node = el('button', { type: 'button', className: 'chw-shot' }, picture(src));
            node.dataset.link = src;
            node.setAttribute('aria-label', `Картинка ${i + 1}`);
            node.addEventListener('click', () => openPictures(src));
            return node;
        })));
        drawChosen();
    }

    /** Отметка на картинке, которая стоит в профиле */
    function drawChosen() {
        const link = isLiked() ? frameOf()?.link : null;
        for (const node of gallery.querySelectorAll('.chw-shot')) {
            const on = !!link && node.dataset.link === link;
            if (node.classList.toggle('-on', on)) node.title = 'Стоит в вашем профиле';
            else node.removeAttribute('title');
        }
    }

    function drawRoles() {
        const animes = characterInfo(person.id).data?.animes ?? [];
        const { posters = {}, scores = {} } = characterPictures(person.id).data ?? {};
        const groups = ROLES.map(([id, text]) => ({ id, text, list: animes.filter((x) => x.role === id) })).filter((x) => x.list.length > 0);

        roles.hidden = groups.length === 0;
        if (roles.hidden) return;

        const chosen = groups.find((x) => x.id === role) ?? groups[0];
        const scrolled = roles.querySelector('.chw-tabs')?.scrollLeft ?? 0;

        const tabs = el('div', { className: 'chw-tabs' }, groups.map(({ id, text, list }) => {
            const tab = el('button', { type: 'button' }, text, el('small', { textContent: list.length }));
            tab.setAttribute('aria-pressed', String(id === chosen.id));
            tab.addEventListener('click', () => { role = id; drawRoles(); });
            return tab;
        }));

        const cards = chosen.list.map((x) => el('a', { className: 'chw-anime', href: `/watch.html?id=${x.id}` },
            el('span', { className: 'chw-pic' }, posters[x.id] ? picture(posters[x.id]) : null, el('b', {}, el('span', { lang: 'ru', textContent: x.title }))),
            el('span', { className: 'chw-facts' },
                el('span', { textContent: x.year }),
                scores[x.id] ? el('span', { title: 'Оценка на Shikimori' }, icon('star'), scores[x.id].toFixed(2)) : null)));

        roles.replaceChildren(tabs, withArrows(el('div', { className: 'chw-animes' }, cards)));
        tabs.scrollLeft = scrolled;
    }

    function drawStudios() {
        const list = characterPictures(person.id).data?.studios ?? [];

        studios.hidden = list.length === 0;
        studios.replaceChildren(withArrows(el('div', { className: 'chw-line-up' }, el('div', {}, list.map((x) => el('a', { href: `/search.html?s=${x.id}` },
            x.image ? picture(x.image) : null,
            el('span', {}, el('b', { textContent: x.name }), el('small', { textContent: `${x.count} аниме` }))))))));
    }

    /* ---------- кого показываем ---------- */

    function leave() {
        for (const off of offs) off();
        offs = [];
    }

    function look(id, { title = '', image = null }) {
        leave();

        person = { id, title, image };
        role = null;
        note.textContent = '';
        delete poster.dataset.src;
        body.scrollTop = 0;

        for (const x of [gallery, roles, studios]) { x.hidden = true; x.replaceChildren(); }
        about.hidden = false;

        const info = characterInfo(id);
        const pictures = characterPictures(id);

        field.value = savedWhy();
        drawHead();
        drawPoster();
        drawAbout({ data: info.data });
        drawMine();

        // Профиль мог прийти позже окна: то, что человек уже пишет, не трогаем
        let filled = !!profile()?.data;

        offs = [
            info.watch((state) => { drawHead(); drawAbout(state); drawRoles(); }),
            pictures.watch(() => { drawPoster(); drawRoles(); drawStudios(); }),
            characterGallery(id).watch(drawGallery),
            ...viewer ? [
                favorites().watch(drawMine),
                profile().watch(({ data }) => {
                    if (data && !filled) { filled = true; field.value ||= savedWhy(); }
                    drawMine();
                })
            ] : []
        ];
    }

    const follow = (id, known) => {
        if (busy || id === person.id) return;
        trail.push({ ...person });
        look(id, known);
    };

    back.addEventListener('click', () => {
        const last = trail.pop();
        if (last) look(last.id, last);
    });

    close.addEventListener('click', () => win.hide());
    win.on('hide', leave);
    win.on('animshow', fold);

    return {
        async open(id, { title, image, profile: own = false, write = false }) {
            if (win.showed) return;

            viewer = viewerId();
            fromProfile = own && viewer !== null;
            trail = [];

            look(id, { title, image });
            await win.show();
            fold();
            grow();
            if (write && !why.hidden) field.focus();
        }
    };
}
