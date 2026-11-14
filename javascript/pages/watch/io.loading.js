// Заставка загрузки страницы аниме. Обычный скрипт, не модуль: подключён сразу за разметкой
// .page-loading и запускает анимацию, не дожидаясь модулей страницы. Управление — через $LOADING.
const $LOADING = (() => {
    'use strict';

    const FAST = 400;   // страница загрузилась быстрее — заставка не разыгрывается
    const HINT = 2500;  // через сколько показать подсказку о пропуске
    const RUSH = 6;     // во сколько раз ускоряется выход после нажатия
    const FADE = 220;   // растворение вместо выхода
    const RISE = 1500;  // сколько живёт класс появления блоков страницы

    const host = document.querySelector('.page-loading');
    const box = host.querySelector('.loader');
    const back = host.querySelector('.background');
    const hint = host.querySelector('.skip-hint');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const seg = (t, a, b) => clamp((t - a) / (b - a));   // доля отрезка [a, b], пройденная к моменту t
    const bez = (x1, y1, x2, y2) => (x) => {               // cubic-bezier, как в CSS
        if (x <= 0) return 0;
        if (x >= 1) return 1;
        const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
        let t = x;
        for (let i = 0; i < 8; i++) {
            const d = (3 * ax * t + 2 * bx) * t + cx;
            if (Math.abs(d) < 1e-6) break;
            t -= (((ax * t + bx) * t + cx) * t - x) / d;
        }
        const cy = 3 * y1, by = 3 * (y2 - y1) - cy;
        return (((1 - cy - by) * t + by) * t + cy) * t;
    };
    const ease = {
        out: (k) => 1 - (1 - k) ** 3,
        inOut: (k) => (k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
        reveal: bez(.7, 0, .2, 1),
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

    // размер экрана, радиус полного раскрытия, есть ли картинка, светлый акцент
    const view = { W: 0, H: 0, R: 0, image: false, accent2: [95, 190, 243] };
    const tokens = () => {
        const color = host.style.getPropertyValue('--p-bar').trim();
        const image = host.style.getPropertyValue('--image').trim();
        if (color) {
            const accent = legible(rgb(color));
            view.accent2 = light(accent, .38);
            box.style.setProperty('--ld-accent', css(accent));
            box.style.setProperty('--ld-accent2', css(view.accent2));
        }
        view.image = !!image && image !== 'none';
        host.classList.toggle('-image', view.image);
    };
    const watcher = new MutationObserver(tokens);
    watcher.observe(host, { attributes: true, attributeFilter: ['style'] });

    // ---------- раскрытие страницы ----------
    // В фоне заставки растёт круглое окно; страница под ним чуть увеличена и возвращается к своему размеру
    let page = null;
    const stage = () => {
        page = document.querySelector('.screen-wrapper');
        if (!page || scrollY > 0) return page = null;
        const b = page.getBoundingClientRect();
        page.style.transformOrigin = `${(view.W / 2 - b.left).toFixed(1)}px ${(view.H / 2 - b.top).toFixed(1)}px`;
        document.body.classList.add('-reveal');
        addEventListener('scroll', unstage, { passive: true });
    };
    // у увеличенной страницы съезжают закреплённые элементы — при первой прокрутке масштаб снимается
    const unstage = () => {
        if (!page) return;
        page.style.transform = page.style.transformOrigin = '';
        page = null;
        document.body.classList.remove('-reveal');
        removeEventListener('scroll', unstage);
    };
    const reveal = (radius, scale) => {
        const { W, H } = view, r = radius.toFixed(1), d = (radius * 2).toFixed(1);
        back.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z M${(W / 2 - radius).toFixed(1)} ${H / 2}a${r} ${r} 0 1 0 ${d} 0a${r} ${r} 0 1 0 -${d} 0Z")`;
        if (page) page.style.transform = `scale(${scale.toFixed(4)})`;
    };

    /**
     * Орбиты: три дуги растут вместе с загрузкой и к 100% замыкаются в кольца. На выходе кольца
     * ложатся в одну плоскость, сжимаются и расходятся кругом, который открывает страницу.
     * Кадр зависит только от p, t и out, поэтому выход можно ускорить или оборвать на любом кадре.
     */
    const theme = {
        exit: { duration: 1300, open: 560 },   // open — момент, когда круг начинает открывать страницу

        mount() {
            const R = 60, P = 520, TAU = Math.PI * 2, RAD = Math.PI / 180, INK = [239, 239, 250];
            // наклоны плоскостей (rotateX, rotateY), скорость и начальная фаза электрона
            const ORB = [
                { a: 35, b: -45, w: .95, o: 0 },
                { a: 50, b: 10, w: .8, o: TAU / 3 },
                { a: 35, b: 55, w: 1.1, o: TAU * 2 / 3, gold: true },
            ];
            box.innerHTML = `<svg aria-hidden="true">
                <defs><radialGradient id="ld-glow"><stop offset="0" stop-opacity=".2"/><stop offset="1" stop-opacity="0"/></radialGradient></defs>
                <circle class="o-glow" r="220" fill="url(#ld-glow)"/>
                <g class="o-sys">
                    ${ORB.map(() => '<path class="o-track"/>').join('')}
                    <circle class="o-ripple" opacity="0"/><circle class="o-ripple" opacity="0"/>
                    ${ORB.map(() => '<path class="o-arc"/>').join('')}
                    ${ORB.map((o) => `<g class="o-head${o.gold ? ' -gold' : ''}"><circle class="o-halo" r="6.5"/><circle r="2.6"/></g>`).join('')}
                    <text class="o-num">0</text>
                </g>
                <circle class="o-echo -gold" opacity="0"/><circle class="o-echo" opacity="0"/>
                <circle class="o-ring" opacity="0"/>
            </svg>`;
            const q = (s) => [...box.querySelectorAll(s)];
            const svg = q('svg')[0], sys = q('.o-sys')[0], tracks = q('.o-track'), arcs = q('.o-arc'), heads = q('.o-head'), ripples = q('.o-ripple');
            const num = q('.o-num')[0], glow = q('.o-glow')[0], ring = q('.o-ring')[0], echoes = q('.o-echo');
            const image = back.querySelector('.image'), veil = back.querySelector('.veil');
            const steps = [-1e4, -1e4];
            let shown = -1, psi = 0, stepN = 0;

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

            // точка орбиты на экране: плоскость наклонена на (a, b), повёрнута вокруг оси взгляда на ps
            const basis = (o, flat, ps) => {
                const a = o.a * RAD * flat, b = o.b * RAD * flat, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), c = Math.cos(ps), s = Math.sin(ps);
                const ux = cb, uy = sa * sb, uz = -ca * sb, vy = ca, vz = sa;
                return [ux * c - uy * s, ux * s + uy * c, uz, -vy * s, vy * c, vz];
            };
            const pt = (B, th) => {
                const c = Math.cos(th) * R, s = Math.sin(th) * R, z = B[2] * c + B[5] * s, k = P / (P - z);
                return [(B[0] * c + B[3] * s) * k, (B[1] * c + B[4] * s) * k, z, k];
            };
            const f1 = (v) => v.toFixed(1);
            // дуга — замкнутый контур переменной толщины: от нуля в хвосте до полной у головы
            const arcPath = (B, head, span, full) => {
                const n = Math.max(12, Math.ceil(span / .11)), L = [], Rr = [];
                let prev = pt(B, head - span);
                for (let j = 0; j <= n; j++) {
                    const s = j / n, cur = pt(B, head - span * (1 - s)), nxt = pt(B, head - span * (1 - Math.min(1, s + 1 / n)) + (j === n ? .02 : 0));
                    let tx = nxt[0] - prev[0], ty = nxt[1] - prev[1];
                    const len = Math.hypot(tx, ty) || 1;
                    tx /= len; ty /= len;
                    const w = 1.6 * cur[3] * lerp(s ** .75, 1, full);
                    L.push(f1(cur[0] - ty * w) + ' ' + f1(cur[1] + tx * w));
                    Rr.push(f1(cur[0] + ty * w) + ' ' + f1(cur[1] - tx * w));
                    prev = cur;
                }
                return 'M' + L.join('L') + 'L' + Rr.reverse().join('L') + 'Z';
            };
            const trackPath = (B) => {
                let d = '';
                for (let j = 0; j < 48; j++) { const p = pt(B, j / 48 * TAU); d += (j ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }
                return d + 'Z';
            };

            return {
                // начало координат — центр экрана, единица — пиксель
                resize() { svg.setAttribute('viewBox', `${-view.W / 2} ${-view.H / 2} ${view.W} ${view.H}`); },

                step(s) { steps[stepN++ % 2] = s.t; },

                frame({ p, t, out }) {
                    const n = Math.round(p * 100);
                    if (n !== shown) num.textContent = shown = n;
                    const ex = Math.max(0, out);
                    const flat = 1 - ease.inOut(seg(ex, 0, 420));           // 1 — исходные наклоны, 0 — все кольца в одной плоскости
                    if (out < 0 && !reduce) psi = t * .00022;                // плоскости медленно поворачиваются
                    const full = seg(p, .9, 1);                              // у замкнутого кольца толщина ровная
                    const span = lerp(1.9, TAU, p ** 1.15);
                    const squeeze = 1 - .26 * ease.out(seg(ex, 420, 560));  // сжатие перед раскрытием
                    const live = ex < 560;

                    sys.style.display = live ? '' : 'none';
                    if (live) {
                        sys.setAttribute('transform', `scale(${squeeze.toFixed(3)})`);
                        // сходясь в одну плоскость, дуги перекрашиваются в цвет кольца раскрытия
                        if (ex > 0) sys.style.setProperty('--ld-ink', css(INK.map((v, i) => lerp(v, view.accent2[i], 1 - flat))));
                        ORB.forEach((o, i) => {
                            const B = basis(o, flat, psi * flat), head = o.o + t * .001 * TAU * o.w * (reduce ? .3 : 1);
                            tracks[i].setAttribute('d', trackPath(B));
                            tracks[i].style.opacity = flat;
                            arcs[i].setAttribute('d', arcPath(B, head, span, full));
                            const h = pt(B, head);
                            heads[i].setAttribute('transform', `translate(${f1(h[0])} ${f1(h[1])}) scale(${h[3].toFixed(2)})`);
                            heads[i].style.opacity = (.55 + .45 * (h[2] / R * .5 + .5)) * (1 - seg(ex, 380, 520));
                        });
                        // каждый шаг загрузки расходится тонким кругом
                        ripples.forEach((c, i) => {
                            const k = seg(t - steps[i], 0, 650);
                            c.setAttribute('r', lerp(R + 2, R + 36, ease.out(k)));
                            c.setAttribute('opacity', k >= 1 || out >= 0 ? 0 : .4 * (1 - k));
                        });
                        const pulse = 1 + .16 * (1 - seg(t - Math.max(steps[0], steps[1]), 0, 320)), gone = seg(ex, 0, 200);
                        num.setAttribute('transform', `scale(${(pulse * (1 - .25 * gone)).toFixed(3)})`);
                        num.style.opacity = 1 - gone;
                    }
                    glow.style.opacity = (.55 + .45 * p) * (1 - seg(ex, 560, 900));
                    // картинка тайтла проявляется по мере загрузки
                    if (view.image) {
                        veil.style.opacity = .5 * (1 - p);
                        image.style.transform = `scale(${(1.1 - .1 * p).toFixed(4)})`;
                    }

                    if (ex >= 560) {
                        // кольцо растёт до краёв экрана и ведёт за собой круглое окно со страницей
                        const k = ease.reveal(seg(ex, 560, 1300)), r = lerp(R * .74, view.R, k);
                        reveal(r, 1 + .07 * (1 - ease.out(seg(ex, 560, 1300))));
                        ring.setAttribute('r', r);
                        ring.setAttribute('stroke-width', lerp(3.2, 1.2, k));
                        ring.setAttribute('opacity', .9 * (1 - seg(k, .5, 1)));
                        echoes.forEach((c, i) => {
                            c.setAttribute('r', r * (i ? .86 : .7));
                            c.setAttribute('opacity', (i ? .5 : .32) * (1 - k) * seg(k, 0, .08));
                        });
                    } else if (ex >= 420) {
                        ring.setAttribute('r', R * squeeze);
                        ring.setAttribute('stroke-width', 3.2);
                        ring.setAttribute('opacity', .9 * seg(ex, 420, 520));
                    }
                },
            };
        },
    };

    // ---------- ход загрузки и пропуск ----------
    // mode: load → wait (ждём, пока дуги замкнутся) → exit → done; fade и custom — выход без анимации заставки
    const r = { p: 0, target: 0, t: 0, out: -1, speed: 1, mode: 'load', loaded: false, armed: false, opened: false };
    const t0 = performance.now();
    let last = t0, shown = -1, opened = () => { };

    const measure = () => {
        view.W = host.clientWidth;
        view.H = host.clientHeight;
        view.R = Math.hypot(view.W, view.H) / 2 + 40;
    };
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
        unstage();
        removeEventListener('pointerdown', skip, true);
        removeEventListener('keydown', key, true);
        removeEventListener('resize', resize);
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
    function resize() {
        measure();
        inst.resize();
    }

    measure();
    tokens();
    const inst = theme.mount();
    inst.resize();
    inst.frame(r);

    const tick = (now) => {
        if (r.mode === 'done') return;
        const dt = Math.min(64, now - last);
        last = now;
        r.t += dt;
        r.p += (r.target - r.p) * (1 - Math.exp(-dt / (r.loaded ? 80 : 160)));
        if (r.target - r.p < .004) r.p = r.target;
        if (r.mode === 'exit') r.out += dt * r.speed;
        else if (r.mode === 'wait' && r.p >= 1) {
            r.mode = 'exit';
            r.out = 0;
            hint.classList.remove('-show');
            stage();
            // кадры могут идти редко (окно заслонено) — выход всё равно заканчивается в срок
            setTimeout(done, theme.exit.duration + 700);
        }
        else if (r.mode === 'load' && !r.armed && r.t > HINT) say('Нажмите, чтобы пропустить анимацию');
        if (r.mode === 'exit' && r.out >= theme.exit.open) open(r.speed > 1);
        inst.frame(r);
        const n = Math.round(r.p * 100);
        if (n !== shown) host.setAttribute('aria-valuenow', shown = n);
        if (r.mode === 'exit' && r.out >= theme.exit.duration) return done();
        requestAnimationFrame(tick);
    };

    addEventListener('pointerdown', skip, true);
    addEventListener('keydown', key, true);
    addEventListener('resize', resize);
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
            inst.step(r);
        },

        /**
         * Загрузка закончена — открыть страницу
         * @param {{quick?: boolean, animation?: (resolve: Function) => void}} options
         * quick — растворение вместо выхода; animation — своя анимация выхода тайтла
         * @returns {Promise<void>} выполняется, когда страница открыта
         */
        finish({ quick = false, animation } = {}) {
            return new Promise((resolve) => {
                if (r.mode !== 'load') return resolve();
                opened = resolve;
                r.loaded = true;
                r.target = 1;
                if (document.hidden) return fade(0);
                if (reduce || quick || r.armed || performance.now() - t0 < FAST) return fade(FADE);
                if (animation) {
                    r.mode = 'custom';
                    hint.classList.remove('-show');
                    return animation(() => done());
                }
                r.mode = 'wait';
            });
        },
    };
})();
