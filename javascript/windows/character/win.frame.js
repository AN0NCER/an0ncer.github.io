import { TSheet } from "/javascript/core/sheet/sheet.js";
import { el } from "/javascript/modules/tun.dom.js";
import { favoritesOf, setFavorites } from "/javascript/modules/tun.favorites.js";
import { Island } from "/javascript/modules/tun.island.js";
import { ownProfile, setFrame } from "/javascript/modules/tun.profile.js";
import { FRAME, clampIn, restIn, sizeIn } from "./char.hex.js";
import { icon } from "./char.icons.js";

/**
 * Окно «Изображение в профиле»: картинку выбирают внизу и двигают в ромбике. Без входа — просто просмотр галереи.
 */

const STEP = 6;
const ARROWS = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };

let opened = null;

/**
 * @param {Object} options
 * @param {{ id: number, title: string, image: string | null }} options.person - image: обычная картинка
 * @param {string[]} options.gallery
 * @param {string | null} options.viewer - в чей профиль ставить; null — только смотреть
 * @param {string | null} options.link - на что нажали в галерее
 */
export function openFrame(options) {
    opened ??= createFrame();
    return opened.open(options);
}

function createFrame() {
    let person = null;
    let viewer = null;
    let busy = false;
    let offs = [];

    /** Выбранная картинка; null — обычная @type {string | null} */
    let link = null;
    /** Размер в пикселях рамки; null — ещё грузится @type {[number, number] | null} */
    let size = null;
    let place = { x: 0, y: 0 };

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const heading = el('b', { id: 'cf-title' });
    const name = el('span');

    const under = el('img', { alt: '', draggable: false });
    const over = el('img', { alt: '', draggable: false });
    const hex = el('div', { className: 'cf-hex' }, over);
    const stage = el('div', { className: 'cf-stage', tabIndex: 0 }, under, hex);
    const hint = el('p', { className: 'cf-hint' });
    const strip = el('div', { className: 'cf-strip' });
    const note = el('p', { className: 'chw-note' });
    const go = el('button', { type: 'button', className: 'ts-pri' });

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, heading, name), close),
        el('div', { className: 'ts-body' }, stage, hint, strip, note),
        el('div', { className: 'ts-dock -main' }, go));
    const root = el('div', { className: 'tsheet chw-sheet cf-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    note.setAttribute('role', 'alert');
    stage.setAttribute('role', 'group');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'cf-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });

    const saved = () => ownProfile(viewer).data?.character?.[person.id] ?? null;
    const isLiked = () => favoritesOf(viewer).data?.characters.some((x) => x.id === person.id) ?? false;

    const near = (a, b) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;

    /** Как картинка встанет, если её выбрать: сохранённая — где её оставили */
    function startOf() {
        const frame = saved();
        const mine = frame && (frame.link ?? null) === link && typeof frame.x === 'number' && typeof frame.y === 'number';
        return clampIn(size, mine ? frame : restIn(size));
    }

    /* ---------- показать ---------- */

    function draw() {
        if (!size || !viewer) return;

        const scale = hex.clientWidth / FRAME[0];
        for (const [image, dx, dy] of [[under, hex.offsetLeft, hex.offsetTop], [over, 0, 0]]) {
            image.style.width = `${size[0] * scale}px`;
            image.style.height = `${size[1] * scale}px`;
            image.style.transform = `translate(${place.x * scale + dx}px, ${place.y * scale + dy}px)`;
        }
    }

    function drawGo() {
        if (!viewer) return;

        const liked = isLiked();
        const same = size && (saved()?.link ?? null) === link && near(place, startOf());

        go.textContent = busy ? 'Сохраняем…' : liked ? 'Поставить в профиль' : 'Добавить в любимые с этой картинкой';
        go.disabled = busy || !size || (liked && same);
    }

    /** Картинка обычная и стоит как обычно: хранить нечего */
    const plain = () => link === null && near(place, clampIn(size, restIn(size)));

    function choose(next) {
        if (busy) return;

        link = next;
        size = null;
        note.textContent = '';
        stage.classList.add('-wait');
        for (const node of strip.children) node.setAttribute('aria-pressed', String((node.dataset.link || null) === link));

        const src = link ?? person.image;
        if (!viewer) for (const image of [under, over]) image.removeAttribute('style');
        under.src = src;
        over.src = src;
        drawGo();
    }

    over.addEventListener('load', () => {
        size = sizeIn(over.naturalWidth, over.naturalHeight);
        stage.classList.remove('-wait');
        if (viewer) place = startOf();
        draw();
        drawGo();
    });

    over.addEventListener('error', () => {
        stage.classList.remove('-wait');
        note.textContent = 'Картинка не загрузилась. Выберите другую.';
    });

    new ResizeObserver(draw).observe(stage);

    function drawStrip(gallery) {
        // Сохранённой картинки в галерее может уже не быть
        const own = viewer ? saved()?.link : null;
        const links = [...new Set([...own ? [own] : [], ...gallery])];

        strip.replaceChildren(...[...person.image ? [null] : [], ...links].map((x) => {
            const node = el('button', { type: 'button', className: 'chw-shot' }, el('img', { src: x ?? person.image, alt: '', loading: 'lazy', decoding: 'async' }),
                x === null ? el('small', { textContent: 'Обычная' }) : null);
            node.dataset.link = x ?? '';
            node.addEventListener('click', () => choose(x));
            return node;
        }));
        strip.hidden = strip.children.length < 2;
    }

    /* ---------- двигать ---------- */

    /** @type {{ id: number, x: number, y: number, place: { x: number, y: number } } | null} */
    let held = null;

    const move = (next) => {
        place = clampIn(size, next);
        draw();
        drawGo();
    };

    stage.addEventListener('pointerdown', (e) => {
        if (!viewer || !size || busy || held || e.button > 0) return;

        stage.setPointerCapture(e.pointerId);
        stage.classList.add('-held');
        held = { id: e.pointerId, x: e.clientX, y: e.clientY, place };
    });

    stage.addEventListener('pointermove', (e) => {
        if (held?.id !== e.pointerId || !size) return;
        const scale = hex.clientWidth / FRAME[0];
        move({ x: held.place.x + (e.clientX - held.x) / scale, y: held.place.y + (e.clientY - held.y) / scale });
    });

    const release = (e) => {
        if (held?.id !== e.pointerId) return;
        held = null;
        stage.classList.remove('-held');
    };

    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);

    stage.addEventListener('keydown', (e) => {
        const step = ARROWS[e.key];
        if (!step || !viewer || !size || busy) return;
        e.preventDefault();
        move({ x: place.x + step[0], y: place.y + step[1] });
    });

    /* ---------- сохранить ---------- */

    go.addEventListener('click', async () => {
        if (busy) return;

        const { id, title } = person;
        const frame = plain() ? null : { x: Math.round(place.x * 10) / 10, y: Math.round(place.y * 10) / 10, link };
        const fresh = !isLiked();

        busy = true;
        note.textContent = '';
        drawGo();

        try {
            if (fresh) await setFavorites(viewer, [{ id, title }], true);
            if (frame || saved()) await setFrame(viewer, id, frame);

            Island.show({ tone: 'ok', icon: 'check', title: fresh ? 'Добавлено в любимые' : 'Картинка сохранена', info: title.slice(0, 24), timeout: 3000 });
            if (win.showed) await win.hide();
        } catch (err) {
            console.error('[character] frame', err);
            note.textContent = 'Не сохранилось. Проверьте связь и попробуйте ещё раз.';
            if (!win.showed) Island.show({ tone: 'warn', icon: 'alert', title: 'Картинка не сохранилась', info: title.slice(0, 24), timeout: 5000 });
        } finally {
            busy = false;
            drawGo();
        }
    });

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        for (const off of offs) off();
        offs = [];
    });

    return {
        async open(options) {
            if (win.showed || busy) return;

            ({ person, viewer } = options);
            held = null;

            const edit = viewer !== null;
            heading.textContent = edit ? 'Изображение в профиле' : 'Галерея';
            name.textContent = person.title;
            hint.textContent = edit ? 'Двигайте картинку, чтобы лицо было в рамке' : '';
            stage.setAttribute('aria-label', edit ? 'Двигайте картинку пальцем, мышью или стрелками' : 'Картинка');
            root.classList.toggle('-view', !edit);
            go.parentNode.hidden = !edit;

            // Касания здесь двигают картинку, а не окно
            if (edit) stage.dataset.tsNodrag = '';
            else delete stage.dataset.tsNodrag;

            drawStrip(options.gallery);
            choose(options.link ?? (edit ? saved()?.link : null) ?? (person.image ? null : options.gallery[0] ?? null));

            if (edit) offs = [favoritesOf(viewer).watch(drawGo)];
            await win.show();

            const chosen = strip.querySelector('[aria-pressed="true"]');
            if (!chosen) return;
            strip.scrollLeft = chosen.offsetLeft - strip.offsetLeft - (strip.clientWidth - chosen.offsetWidth) / 2;
            strip.scrollTop = chosen.offsetTop - strip.offsetTop - 4;
        }
    };
}
