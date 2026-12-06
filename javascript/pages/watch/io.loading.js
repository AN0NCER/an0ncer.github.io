// Заставка загрузки страницы аниме. Обычный скрипт, не модуль: подключён сразу за разметкой
// .page-loading и запускает анимацию, не дожидаясь модулей страницы. Управление — через $LOADING.
const $LOADING = (() => {
    'use strict';

    const FAST = 400;   // страница загрузилась быстрее — заставка не разыгрывается
    const HINT = 2500;  // через сколько показать подсказку о пропуске
    const RUSH = 6;     // во сколько раз ускоряется выход после нажатия
    const FADE = 220;   // растворение вместо выхода
    const RISE = 800;   // сколько живёт класс появления блоков страницы
    const SHOW = 500;   // за сколько появляется картинка тайтла

    const host = document.querySelector('.page-loading');
    const box = host.querySelector('.loader');
    const back = host.querySelector('.background');
    const hint = host.querySelector('.skip-hint');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const seg = (t, a, b) => clamp((t - a) / (b - a));   // доля отрезка [a, b], пройденная к моменту t
    const ease = {
        inOut: (k) => (k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
    };

    // ---------- параметры тайтла ----------
    // Картинка и цвет приходят CSS-переменными на .page-loading (--image, --p-bar)
    const probe = document.createElement('canvas').getContext('2d');
    const rgb = (color) => {
        probe.fillStyle = '#000';
        probe.fillStyle = color;
        const v = probe.fillStyle;                        // '#rrggbb' либо 'rgba(r, g, b, a)'
        if (v[0] === '#') { const n = parseInt(v.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
        return v.match(/[\d.]+/g).slice(0, 3).map(Number);
    };
    const light = (c, k) => c.map((v) => lerp(v, 255, k));
    const css = (c) => `rgb(${c.map(Math.round).join(',')})`;
    const luma = ([r, g, b]) => (.2126 * r + .7152 * g + .0722 * b) / 255;
    // тёмный цвет осветляется, пока не станет виден на фоне
    const legible = (c, min = .42) => { const l = luma(c); return l >= min ? c : light(c, (min - l) / (1 - l)); };

    // картинка тайтла: адрес, загружена ли; светлый акцент
    const view = { url: '', ready: false, accent2: [95, 190, 243] };
    const picture = (value) => {
        const url = value.match(/^url\(\s*(["']?)(.*)\1\s*\)$/)?.[2] ?? '';
        if (url === view.url) return;
        view.url = url;
        view.ready = false;
        host.classList.toggle('-image', !!url);
        if (!url) return;
        const img = new Image();
        img.onload = () => { if (view.url === url) view.ready = true; };
        img.src = url;
    };
    const tokens = () => {
        const color = host.style.getPropertyValue('--p-bar').trim();
        if (color) {
            view.accent2 = light(legible(rgb(color)), .38);
            box.style.setProperty('--ld-accent2', css(view.accent2));
        }
        picture(host.style.getPropertyValue('--image').trim());
    };
    const watcher = new MutationObserver(tokens);
    watcher.observe(host, { attributes: true, attributeFilter: ['style'] });

    /**
     * Тихие орбиты: три тонкие дуги растут вместе с загрузкой и к 100% замыкаются в кольца. На выходе
     * кольца сходятся в одно и тают вместе с фоном. Если у тайтла есть картинка, орбиты стоят внизу экрана.
     * Кадр зависит только от p, t, out и c, поэтому выход можно ускорить или оборвать на любом кадре.
     */
    const quiet = {
        exit: { duration: 480, open: 140 },   // open — момент, когда страница начинает проступать

        mount() {
            const R = 28, P = 260, TAU = Math.PI * 2, RAD = Math.PI / 180, INK = [239, 239, 250];
            // наклоны плоскостей (rotateX, rotateY), скорость и начальная фаза электрона;
            // при таких наклонах число не касается линий ни при каком повороте
            const ORB = [
                { a: 30, b: -42, w: .46, o: 0 },
                { a: 46, b: 10, w: .4, o: TAU / 3 },
                { a: 30, b: 44, w: .52, o: TAU * 2 / 3, gold: true },
            ];
            box.innerHTML = `<div class="orbits"><svg viewBox="-40 -40 80 80" aria-hidden="true"><g>
                ${ORB.map(() => '<path class="o-track"/>').join('')}
                ${ORB.map(() => '<path class="o-arc"/>').join('')}
                ${ORB.map((o) => `<circle class="o-head${o.gold ? ' -gold' : ''}" r="1.7"/>`).join('')}
                <text class="o-num">0</text>
            </g></svg></div>`;
            const q = (s) => [...box.querySelectorAll(s)];
            const orbits = q('.orbits')[0], sys = q('g')[0], tracks = q('.o-track'), arcs = q('.o-arc'), heads = q('.o-head'), num = q('.o-num')[0];
            const veil = back.querySelector('.veil'), foot = back.querySelector('.foot');
            let shown = -1, psi = 0;

            // Цифры по высоте: базовая линия опускается на половину высоты цифры.
            // dominant-baseline для этого не годится — браузеры понимают его по-разному
            const place = () => {
                if (!num.isConnected) return;
                const cs = getComputedStyle(num);
                probe.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
                const m = probe.measureText('0'), h = m.actualBoundingBoxAscent - m.actualBoundingBoxDescent;
                num.setAttribute('y', (h > 0 ? h / 2 : parseFloat(cs.fontSize) * .36).toFixed(1));
            };
            place();
            document.fonts?.ready.then(place);
            document.fonts?.addEventListener?.('loadingdone', place);

            // точка орбиты: плоскость наклонена на (a, b), повёрнута вокруг оси взгляда на ps
            const basis = (o, flat, ps) => {
                const a = o.a * RAD * flat, b = o.b * RAD * flat, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), c = Math.cos(ps), s = Math.sin(ps);
                const ux = cb, uy = sa * sb, uz = -ca * sb, vy = ca, vz = sa;
                return [ux * c - uy * s, ux * s + uy * c, uz, -vy * s, vy * c, vz];
            };
            const pt = (B, th) => {
                const c = Math.cos(th) * R, s = Math.sin(th) * R, z = B[2] * c + B[5] * s, k = P / (P - z);
                return [(B[0] * c + B[3] * s) * k, (B[1] * c + B[4] * s) * k, z, k];
            };
            const f2 = (v) => v.toFixed(2);
            // дуга — замкнутый контур: тонкий хвост, голова чуть толще
            const arcPath = (B, head, span, full) => {
                const n = Math.max(14, Math.ceil(span / .12)), L = [], Rr = [];
                let prev = pt(B, head - span);
                for (let j = 0; j <= n; j++) {
                    const s = j / n, cur = pt(B, head - span * (1 - s)), nxt = pt(B, head - span * (1 - Math.min(1, s + 1 / n)) + (j === n ? .02 : 0));
                    let tx = nxt[0] - prev[0], ty = nxt[1] - prev[1];
                    const len = Math.hypot(tx, ty) || 1;
                    tx /= len; ty /= len;
                    const w = .75 * cur[3] * lerp(s ** .75, 1, full);
                    L.push(f2(cur[0] - ty * w) + ' ' + f2(cur[1] + tx * w));
                    Rr.push(f2(cur[0] + ty * w) + ' ' + f2(cur[1] - tx * w));
                    prev = cur;
                }
                return 'M' + L.join('L') + 'L' + Rr.reverse().join('L') + 'Z';
            };
            const trackPath = (B) => {
                let d = '';
                for (let j = 0; j < 40; j++) { const p = pt(B, j / 40 * TAU); d += (j ? 'L' : 'M') + f2(p[0]) + ' ' + f2(p[1]); }
                return d + 'Z';
            };

            return {
                frame({ p, t, out, c }) {
                    const n = Math.round(p * 100);
                    if (n !== shown) num.textContent = shown = n;
                    const ex = Math.max(0, out), cc = ease.inOut(c);
                    const flat = 1 - ease.inOut(seg(ex, 0, 300));            // 1 — исходные наклоны, 0 — все кольца в одной плоскости
                    if (out < 0 && !reduce) psi = t * .00012;                 // плоскости медленно поворачиваются
                    const full = seg(p, .9, 1);                               // у замкнутого кольца толщина ровная
                    const span = lerp(1.5, TAU, p ** 1.15);

                    // с картинкой орбиты переезжают из центра вниз
                    orbits.style.setProperty('--low', cc.toFixed(4));
                    // картинка закрыта пеленой, а не прозрачна: под ней может быть страница.
                    // На выходе пелена смыкается раньше, чем проступает страница
                    const seen = cc * (1 - seg(ex, 0, 240));
                    veil.style.opacity = 1 - seen * (1 - .45 * (1 - p));
                    foot.style.opacity = seen;

                    ORB.forEach((o, i) => {
                        const B = basis(o, flat, psi * flat), head = o.o + t * .001 * TAU * o.w * (reduce ? .4 : 1);
                        tracks[i].setAttribute('d', trackPath(B));
                        arcs[i].setAttribute('d', arcPath(B, head, span, full));
                        // сходясь в одно кольцо, дуги перекрашиваются из белого в акцент
                        if (ex > 0) arcs[i].style.fill = css(INK.map((v, k) => lerp(v, view.accent2[k], 1 - flat)));
                        const h = pt(B, head);
                        heads[i].setAttribute('cx', f2(h[0]));
                        heads[i].setAttribute('cy', f2(h[1]));
                        heads[i].style.opacity = (.6 + .4 * (h[2] / R * .5 + .5)) * (1 - seg(ex, 120, 280));
                    });
                    num.style.opacity = .9 * (1 - seg(ex, 0, 140));
                    sys.style.opacity = 1 - seg(ex, 120, 320);
                    if (ex > 0) back.style.opacity = 1 - ease.inOut(seg(ex, 160, 480));
                },
            };
        },
    };

    // Сезонная заставка (отдельный скрипт перед этим) задаёт $LOADING_THEME и заменяет орбиты.
    // hold — сколько мс сцена загрузки идёт хотя бы, даже если данные уже пришли;
    // full — заставка играет целиком при любом заходе, пропускается только нажатием
    // Тема, упавшая с ошибкой, заменяется орбитами: иначе не определится $LOADING и страница не откроется
    let theme = quiet, inst;
    const use = (next) => {
        theme = next;
        inst = next.mount();
        inst.frame(r);
    };
    const fallback = (e) => {
        if (theme === quiet) throw e;
        console.error(e);
        box.textContent = '';
        back.style.opacity = '';
        use(quiet);
    };

    // ---------- ход загрузки и пропуск ----------
    // mode: load → wait (ждём, пока дуги замкнутся) → exit → done; fade и custom — выход без анимации заставки
    const r = { p: 0, target: 0, t: 0, out: -1, c: 0, speed: 1, mode: 'load', loaded: false, armed: false, opened: false };
    const t0 = performance.now();
    let last = t0, shown = -1, opened = () => { };

    const say = (text) => {
        if (hint.textContent !== text) hint.textContent = text;
        hint.classList.add('-show');
    };

    // страница открыта: её можно листать и нажимать, даже если заставка ещё доигрывает
    const open = (instant) => {
        if (r.opened) return;
        r.opened = true;
        host.classList.add('-open');
        hint.classList.remove('-show');
        document.body.classList.remove('loading');
        if (!instant) {
            document.body.classList.add('-rise');
            setTimeout(() => document.body.classList.remove('-rise'), RISE);
        }
        opened();
    };
    const done = () => {
        if (r.mode === 'done') return;
        open(true);
        r.mode = 'done';
        watcher.disconnect();
        removeEventListener('pointerdown', skip, true);
        removeEventListener('keydown', key, true);
        document.removeEventListener('visibilitychange', hidden);
        host.style.display = 'none';
        host.setAttribute('aria-valuenow', 100);
        box.textContent = '';
    };
    const fade = (ms) => {
        r.mode = 'fade';
        open(true);
        if (!ms) return done();
        host.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
        setTimeout(done, ms + 40);
    };

    function skip() {
        if (r.mode === 'load') { r.armed = true; say('Откроется сразу после загрузки'); }
        else if (r.mode === 'wait') fade(FADE);
        else if (r.mode === 'exit' && r.speed === 1) { r.speed = RUSH; document.body.classList.remove('-rise'); }
    }
    function key(e) {
        if (['Escape', 'Enter', ' '].includes(e.key)) skip();
    }
    // вкладку спрятали — доигрывать выход некому
    function hidden() {
        if (document.hidden && (r.mode === 'wait' || r.mode === 'exit')) done();
    }

    tokens();
    try {
        use(typeof $LOADING_THEME === 'function' ? $LOADING_THEME({ host, box, back, reduce }) : quiet);
    } catch (e) {
        fallback(e);
    }

    const tick = (now) => {
        if (r.mode === 'done') return;
        const dt = Math.min(64, now - last);
        last = now;
        r.t += dt;
        const goal = theme.hold ? Math.min(r.target, r.t / theme.hold) : r.target;
        r.p += (goal - r.p) * (1 - Math.exp(-dt / (r.loaded ? 80 : 160)));
        if (goal - r.p < .004) r.p = goal;
        // картинка, загрузившаяся после конца загрузки страницы, уже не показывается
        if (view.ready && (r.c > 0 || r.mode === 'load') && r.mode !== 'exit') r.c = reduce ? 1 : clamp(r.c + dt / SHOW);
        if (r.mode === 'exit') r.out += dt * r.speed;
        else if (r.mode === 'wait' && r.p >= 1) {
            r.mode = 'exit';
            r.out = 0;
            hint.classList.remove('-show');
            // кадры могут идти редко (окно заслонено) — выход всё равно заканчивается в срок
            setTimeout(done, theme.exit.duration + 700);
        }
        else if ((r.mode === 'load' && !r.armed || r.mode === 'wait') && r.t > HINT) say('Нажмите, чтобы пропустить анимацию');
        if (r.mode === 'exit' && r.out >= theme.exit.open) open(r.speed > 1);
        try {
            inst.frame(r);
        } catch (e) {
            fallback(e);
        }
        const n = Math.round(r.p * 100);
        if (n !== shown) host.setAttribute('aria-valuenow', shown = n);
        if (r.mode === 'exit' && r.out >= theme.exit.duration) return done();
        requestAnimationFrame(tick);
    };

    addEventListener('pointerdown', skip, true);
    addEventListener('keydown', key, true);
    document.addEventListener('visibilitychange', hidden);
    requestAnimationFrame(tick);

    return {
        /**
         * Очередной шаг загрузки
         * @param {number} share - доля загрузки 0…1
         */
        step(share) {
            if (r.mode !== 'load') return;
            r.target = clamp(share);
        },

        /**
         * Загрузка закончена — открыть страницу
         * @param {{quick?: boolean, revisit?: boolean, animation?: (resolve: Function) => void}} options
         * quick — растворение вместо выхода; revisit — тайтл уже открывали (растворение, если тема не full);
         * animation — своя анимация выхода тайтла (у темы full не играет)
         * @returns {Promise<void>} выполняется, когда страница открыта
         */
        finish({ quick = false, revisit = false, animation } = {}) {
            return new Promise((resolve) => {
                if (r.mode !== 'load') return resolve();
                opened = resolve;
                r.loaded = true;
                r.target = 1;
                if (document.hidden) return fade(0);
                const brief = revisit || performance.now() - t0 < FAST;
                if (reduce || quick || r.armed || (brief && !theme.full)) return fade(FADE);
                if (animation && !theme.full) {
                    r.mode = 'custom';
                    hint.classList.remove('-show');
                    return animation(() => done());
                }
                r.mode = 'wait';
            });
        },
    };
})();
