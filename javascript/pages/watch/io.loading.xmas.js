const $LOADING_THEME = (ctx) => {
    'use strict';
    const { box, back, reduce } = ctx;

    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const seg = (t, a, b) => clamp((t - a) / (b - a));
    const rand = (a, b) => a + Math.random() * (b - a);

    const style = document.createElement('style');
    style.textContent = `
.page-loading .xm { position: absolute; inset: 0; overflow: hidden; }
.page-loading .xm-sky { position: absolute; inset: 0; background: linear-gradient(180deg, #0a101d 0%, #101c33 50%, #1a3157 100%); }
.page-loading .xm-stars { position: absolute; inset: 0 0 35% 0; opacity: .75; background-size: 240px 240px;
  background-image:
    radial-gradient(1.2px 1.2px at 20px 34px, #fff, transparent), radial-gradient(1px 1px at 88px 120px, #cfe6ff, transparent),
    radial-gradient(1.4px 1.4px at 150px 60px, #fff, transparent), radial-gradient(1px 1px at 210px 180px, #fff, transparent),
    radial-gradient(1px 1px at 120px 220px, #cfe6ff, transparent), radial-gradient(1.3px 1.3px at 40px 190px, #fff, transparent);
  animation: xm-stars 5s ease-in-out infinite alternate; }
@keyframes xm-stars { to { opacity: .4; } }
.page-loading .xm canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.page-loading .xm-cap { position: absolute; left: 0; right: 0; bottom: calc(84px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; align-items: center; gap: 10px; }
.page-loading .xm-cap p { margin: 0; font: 700 12px 'Manrope', system-ui, sans-serif; letter-spacing: .26em; text-indent: .26em; color: #2c4a70; font-variant-numeric: tabular-nums; }
.page-loading .xm-bar { width: min(200px, 50vw); height: 4px; border-radius: 9px; background: rgba(20,50,90,.18); overflow: hidden; }
.page-loading .xm-bar i { display: block; width: 0; height: 100%; border-radius: 9px; background: linear-gradient(90deg, #2393F1, #5AAEF5); }
.page-loading .xm-fx { position: absolute; inset: 0; overflow: hidden; }
.page-loading .gz { position: absolute; inset: 0; will-change: transform; }
.page-loading .gz .box { position: absolute; inset: 0; will-change: clip-path; }
.page-loading .gz .wrap { position: absolute; top: -2%; bottom: -2%; width: 50.5%; background-color: #D5303E;
  background-image: radial-gradient(circle at 25% 25%, rgba(255,255,255,.3) calc(var(--u) * 1.6), transparent calc(var(--u) * 1.6 + 1px)), radial-gradient(circle at 75% 75%, rgba(255,255,255,.3) calc(var(--u) * 1.6), transparent calc(var(--u) * 1.6 + 1px));
  background-size: calc(var(--u) * 11) calc(var(--u) * 22); }
.page-loading .gz .wrap.l { left: 0; } .page-loading .gz .wrap.r { right: 0; }
.page-loading .gz .rv { position: absolute; top: 0; bottom: 0; width: calc(var(--u) * 4.14); background: #F1C244; }
.page-loading .gz .l .rv { right: 0; } .page-loading .gz .r .rv { left: 0; }
.page-loading .gz .rh { position: absolute; left: 0; right: 0; top: calc(50% - var(--u) * 4.14); height: calc(var(--u) * 8.28); background: #F1C244; }
.page-loading .gz .l .rh { transform-origin: 0 50%; clip-path: inset(0 0 0 100%); } .page-loading .gz .r .rh { transform-origin: 100% 50%; clip-path: inset(0 100% 0 0); }
.page-loading .gz .shade { position: absolute; background: rgba(0,0,0,.13); }
.page-loading .gz .rim, .page-loading .gz .lid { position: absolute; border: calc(var(--u) * 2) solid rgba(16,20,30,.6); }
.page-loading .gz .rim { border-radius: calc(var(--u) * 4); }
.page-loading .gz .lid { background: #D5303E; border-radius: calc(var(--u) * 3); overflow: hidden; }
.page-loading .gz .lid i { position: absolute; top: 0; bottom: 0; left: 50%; width: calc(var(--u) * 8.28); margin-left: calc(var(--u) * -4.14); background: #F1C244; }
.page-loading .gz .seam { position: absolute; left: 50%; top: 0; bottom: 0; width: 10px; margin-left: -5px; opacity: 0; background: #fffbe6; box-shadow: 0 0 40px 18px rgba(255,226,140,.95), 0 0 120px 60px rgba(255,170,60,.7); }
.page-loading .gz .bow { position: absolute; }
.page-loading .load-content .loader .gz .bow svg { position: static; display: block; width: 100%; height: auto; overflow: visible; }`;
    document.head.appendChild(style);

    // ---------- палитра ----------
    const BLACK = '#08080A', OUT = '#51482E', CREAM = '#F3EFC9', MINT = '#8ED08F', TEAL = '#4DB7C4';
    const RED = '#D5303E', RED_D = '#A51D2D', FUR = '#FFF8EC', GOLD = '#F1C244', ELF = '#2FA36B', BOX_OUT = 'rgba(16,20,30,.6)';
    const CX = 100;

    let c, W = 0, H = 0, DPR = 1, K = 1, GY = 0;

    function outlined(path, fill = BLACK, width = 2.4, stroke = OUT) {
        c.beginPath(); path(); c.fillStyle = fill; c.fill();
        c.strokeStyle = stroke; c.lineWidth = width; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
    }
    // ctx.roundRect есть не во всех браузерах (iOS 15)
    const rrect = (x, y, w, h, r) => {
        c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    };
    const strokes = (lines, color, width) => {
        c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
        for (const l of lines) { c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    };

    // ---------- кот ----------
    function sTail(wag) {
        c.save(); c.translate(68, 208); c.rotate(wag); c.translate(-68, -208);
        c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(68, 208);
        c.bezierCurveTo(44, 216, 24, 202, 30, 184); c.bezierCurveTo(33, 172, 48, 172, 48, 184);
        c.strokeStyle = OUT; c.lineWidth = 20.8; c.stroke(); c.strokeStyle = BLACK; c.lineWidth = 16; c.stroke();
        c.restore();
    }
    function sBell() {
        const edge = 76, low = 223;
        outlined(() => {
            c.moveTo(74, 150);
            c.bezierCurveTo(63, 168, 53, 190, 56, 205);
            c.quadraticCurveTo(58, 215, 68, 215);
            c.lineTo(edge, 215);
            c.quadraticCurveTo(edge, low, (edge + CX) / 2, low); c.quadraticCurveTo(CX, low, CX, 215);
            c.quadraticCurveTo(CX, low, CX + (CX - edge) / 2, low); c.quadraticCurveTo(2 * CX - edge, low, 2 * CX - edge, 215);
            c.lineTo(132, 215);
            c.quadraticCurveTo(142, 215, 144, 205);
            c.bezierCurveTo(147, 190, 137, 168, 126, 150);
            c.closePath();
        });
        c.strokeStyle = OUT; c.lineWidth = 2.2; c.lineCap = 'round';
        const line = (x0, y0, qx, qy, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(qx, qy, x1, y1); c.stroke(); };
        line(77, 184, 71, 200, edge, 215); line(123, 184, 129, 200, 2 * CX - edge, 215);
        line(97, 186, 95, 202, 99, 216); line(103, 186, 105, 202, 101, 216);
    }
    function sEars(flat) {
        for (const side of [1, -1]) {
            c.save(); c.translate(CX, 0); c.scale(side, 1); c.translate(-CX, 0);
            c.translate(58, 72); c.rotate(-flat); c.translate(-58, -72);
            outlined(() => { c.moveTo(30, 94); c.bezierCurveTo(23, 64, 26, 40, 36, 24); c.quadraticCurveTo(43, 14, 52, 22); c.lineTo(98, 54); c.closePath(); });
            c.beginPath(); c.moveTo(38, 86); c.bezierCurveTo(33, 64, 35, 46, 42, 33); c.lineTo(86, 60); c.closePath(); c.fillStyle = MINT; c.fill();
            c.restore();
        }
    }
    function sHead() {
        outlined(() => { c.moveTo(100, 42); c.bezierCurveTo(150, 42, 174, 76, 172, 112); c.bezierCurveTo(170, 146, 140, 160, 100, 160); c.bezierCurveTo(60, 160, 30, 146, 28, 112); c.bezierCurveTo(26, 76, 50, 42, 100, 42); });
    }
    const EYE_Y = 108;
    function sEyes(kind, open, gaze) {
        for (const side of [-1, 1]) {
            const ex = CX + side * 31;
            // зажмурился от радости
            if (kind === 'happy') { c.strokeStyle = CREAM; c.lineWidth = 7.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(ex - 18, EYE_Y + 6); c.quadraticCurveTo(ex, EYE_Y - 22, ex + 18, EYE_Y + 6); c.stroke(); continue; }
            c.save();
            outlined(() => c.ellipse(ex, EYE_Y, 28, Math.max(1.5, 34 * open), 0, 0, Math.PI * 2), CREAM);
            c.beginPath(); c.ellipse(ex, EYE_Y, 28, Math.max(1.5, 34 * open), 0, 0, Math.PI * 2); c.clip();
            outlined(() => c.ellipse(ex - side * 2 + gaze.x, EYE_Y + 3 + gaze.y, 17, 23, 0, 0, Math.PI * 2), BLACK, 1.6);
            c.restore();
        }
    }
    // шарф в красную полоску с бубенцом
    function scarf(flap) {
        c.save(); c.translate(62, 170); c.rotate(0.25 - flap);
        outlined(() => rrect(-22, 0, 22, 36, 5), RED);
        c.beginPath(); rrect(-22, 0, 22, 36, 5); c.clip(); c.fillStyle = FUR; c.fillRect(-22, 8, 22, 7); c.fillRect(-22, 23, 22, 7); c.restore();
        const band = () => { c.moveTo(52, 150); c.quadraticCurveTo(CX, 170, 148, 150); c.lineTo(152, 170); c.quadraticCurveTo(CX, 192, 48, 170); c.closePath(); };
        c.save(); c.beginPath(); band(); c.fillStyle = RED; c.fill(); c.clip();
        c.fillStyle = FUR;
        for (let x = 38; x < 165; x += 22) { c.beginPath(); c.moveTo(x, 146); c.lineTo(x + 9, 146); c.lineTo(x + 2, 194); c.lineTo(x - 7, 194); c.closePath(); c.fill(); }
        c.restore();
        c.beginPath(); band(); c.strokeStyle = OUT; c.lineWidth = 2.4; c.stroke();
        outlined(() => c.arc(CX, 187, 7.5, 0, Math.PI * 2), GOLD, 2);
        strokes([[[CX - 4, 188], [CX + 4, 188]], [[CX, 188], [CX, 193]]], OUT, 1.6);
    }
    // Шапка Санты висит набекрень на правом ухе и поворачивается вместе с ним (flat — прижатие ушей)
    function hat(t, spring, flat) {
        const sw = Math.sin(t / 520) * 2.5 - spring * 9;
        c.save();
        c.translate(142, 72); c.rotate(flat); c.translate(-142, -72);
        c.translate(140, 60); c.rotate(0.54);
        outlined(() => { c.moveTo(-38, 2); c.bezierCurveTo(-34, -30, -14, -62, 12, -72); c.bezierCurveTo(34, -80, 58, -66, 64 + sw, -34); c.bezierCurveTo(56, -48, 44, -56, 32, -50); c.bezierCurveTo(36, -34, 38, -16, 38, 2); c.closePath(); }, RED);
        strokes([[[32, -50], [24, -56], [20, -64]]], RED_D, 2.2);
        outlined(() => c.arc(67 + sw, -24, 11, 0, Math.PI * 2), FUR);
        outlined(() => { c.moveTo(-46, -8); c.quadraticCurveTo(0, -3, 46, -8); c.quadraticCurveTo(54, 2, 48, 11); c.quadraticCurveTo(0, 16, -48, 11); c.quadraticCurveTo(-54, 2, -46, -8); }, FUR);
        c.restore();
    }
    // Поза прыжка по времени от его начала: присел, оттолкнулся, полёт по параболе, приземление с пружиной.
    // y — высота, sy — растяжение по вертикали, ear — прижатие ушей, tail — подъём хвоста, head — смещение головы,
    // wob — запаздывание шарфа и кончика шапки
    const CROUCH = 150, SETTLE = 420;
    const airTime = (amp) => 400 * Math.sqrt(amp / 34);
    function jumpPose(since, amp) {
        const air = airTime(amp);
        if (reduce || since < 0 || since >= CROUCH + air + SETTLE) return { y: 0, sy: 1, ear: 0, tail: 0, head: 0, wob: 0, on: false };
        if (since < CROUCH) {
            const e = Math.sin(since / CROUCH * Math.PI / 2);
            return { y: 0, sy: 1 - .17 * e, ear: .35 * e, tail: -.15 * e, head: 3 * e, wob: .3 * e, on: true };
        }
        if (since < CROUCH + air) {
            const u = (since - CROUCH) / air, v = 1 - 2 * u, k = Math.min(1, (since - CROUCH) / 70); // v: 1 на взлёте, -1 перед землёй
            const stretch = 1 + .14 * Math.abs(v) * (v > 0 ? 1 : .6);
            return { y: amp * 4 * u * (1 - u), sy: .83 + (stretch - .83) * k, ear: Math.max(-.08, .28 * v), tail: .15 + .4 * Math.sin(Math.PI * u), head: -2.5 * v, wob: -.6 * v, on: true };
        }
        const w = since - CROUCH - air, d = Math.exp(-w / 90), k = Math.min(1, w / 50);
        return { y: 0, sy: 1.084 + (1 - .2 * d * Math.cos(w / 48) - 1.084) * k, ear: .3 * Math.exp(-w / 120), tail: .3 * Math.exp(-w / 150) * Math.cos(w / 70), head: 4 * d * Math.cos(w / 50), wob: d * Math.cos(w / 55), on: true };
    }
    // cheer — время начала прыжка, amp — его высота
    function cat(t, cheer, amp, glance) {
        const j = jumpPose(t - cheer, amp), move = reduce ? 0 : 1;
        const bob = Math.sin(t / 900) * 1.5 * move + j.head, angle = Math.sin(t / 700) * 0.04 * move + j.wob * 0.04;
        c.fillStyle = 'rgba(30,60,100,.22)'; c.beginPath(); c.ellipse(CX, 221, 58 - j.y * .5, 8, 0, 0, Math.PI * 2); c.fill();
        c.save();
        c.translate(CX, 214 - j.y); c.scale(1 + (1 - j.sy) * .6, j.sy); c.translate(-CX, -214);
        sTail(Math.sin(t / 450) * 0.1 * move + j.tail);
        sBell();
        c.translate(CX, 160 + bob); c.rotate(angle); c.translate(-CX, -160);
        sEars(j.ear);
        sHead();
        hat(t, j.wob, j.ear);
        scarf(Math.sin(t / 600) * 0.12 * move + j.wob * 0.4);
        const blink = t % 4200, open = move && blink < 160 ? Math.abs(blink - 80) / 80 : 1;
        if (j.on) {
            sEyes('happy');
            outlined(() => { c.moveTo(CX - 6, 142); c.lineTo(CX + 6, 142); c.lineTo(CX, 153); c.closePath(); }, TEAL, 1.6);
        } else sEyes('open', open, glance);
        c.restore();
    }

    // ---------- хэйсю ----------
    function hopPose(t, jump) {
        if (reduce) return { lift: 0, ky: 1 };
        const p = (t % 1400) / 1400, hit = jump / 14;
        let lift = 0, ky;
        if (p < 0.15) ky = 1 - 0.22 * Math.sin(Math.PI / 2 * p / 0.15);
        else if (p < 0.55) { const k = (p - 0.15) / 0.4; lift = Math.sin(Math.PI * k) * 13; ky = 1 + 0.24 * Math.cos(Math.PI * k) ** 2; }
        else if (p < 0.75) { const k = (p - 0.55) / 0.2; ky = 1 - 0.26 * Math.sin(Math.PI * k) * (1 - 0.3 * k); }
        else ky = 1 + 0.03 * Math.sin((p - 0.75) / 0.25 * Math.PI * 2);
        return { lift: lift + jump * 0.7, ky: ky + hit * 0.2 };
    }
    // cap — куда загнут колпак эльфа (1 или -1), red — красный колпак с зелёным отворотом
    function heixiu(x, y, pose, shut, k, cap, red) {
        c.save(); c.translate(x, y - pose.lift * k); c.scale(k * pose.ky ** -0.7, k * pose.ky); c.translate(0, -14);
        for (const side of [-1, 1]) outlined(() => { c.moveTo(side * 6, -12); c.quadraticCurveTo(side * 9, -19, side * 13, -17); c.quadraticCurveTo(side * 14, -13, side * 16, -8); c.closePath(); }, BLACK, 2);
        outlined(() => { c.moveTo(0, -14); c.bezierCurveTo(12, -14, 20, -8, 21.5, 3); c.bezierCurveTo(22.5, 11, 14, 14, 0, 14); c.bezierCurveTo(-14, 14, -22.5, 11, -21.5, 3); c.bezierCurveTo(-20, -8, -12, -14, 0, -14); }, BLACK, 2);
        if (shut) {
            strokes([[[-12, -4], [-4, -2]], [[4, -2], [12, -4]]], OUT, 2);
            outlined(() => c.ellipse(0, 5, 2.8, 4.4, 0, 0, Math.PI * 2), TEAL, 1.2);
        } else for (const side of [-1, 1]) {
            outlined(() => c.ellipse(side * 8.8, -1, 8.2, 9.4, 0, 0, Math.PI * 2), CREAM, 1.5);
            outlined(() => c.ellipse(side * 8.8, 0, 4.7, 5.9, 0, 0, Math.PI * 2), BLACK, 1.2);
        }
        if (cap) {
            const [body, band] = red ? [RED, ELF] : [ELF, RED];
            c.save(); c.translate(0, -3.5); c.scale(cap, 1);
            outlined(() => { c.moveTo(-11, -13); c.quadraticCurveTo(-7, -35, 13, -33); c.quadraticCurveTo(5, -27, 11, -13); c.closePath(); }, body, 1.6);
            outlined(() => c.arc(14.5, -32.5, 3.2, 0, Math.PI * 2), GOLD, 1.3);
            outlined(() => { c.moveTo(-13, -17); c.lineTo(13, -17); c.lineTo(13, -12); for (let x = 9.75; x > -13; x -= 6.5) { c.lineTo(x, -8.5); c.lineTo(x - 3.25, -12); } c.closePath(); }, band, 1.4);
            c.restore();
        }
        c.restore();
    }

    // ---------- подарки ----------
    // x — центр, b — низ коробки от линии земли (плюс — ближе к зрителю), front — рисуется перед котом
    const GIFTS = [
        { x: -76, b: 0, w: 62, h: 54, col: '#2393F1', rib: '#FFF8EC', dots: true },
        { x: 112, b: 0, w: 66, h: 60, col: '#2FA36B', rib: '#D5303E' },
        { x: -122, b: 0, w: 52, h: 84, col: '#7A5CF0', rib: '#F1C244', dots: true },
        { x: -84, b: 16, w: 44, h: 36, col: '#F1C244', rib: '#D5303E', front: true },
        { x: -80, b: -54, w: 40, h: 32, col: '#D5303E', rib: '#F1C244' },
        { x: 128, b: 22, w: 44, h: 34, col: '#7A5CF0', rib: '#FFF8EC', front: true },
        { x: 146, b: -60, w: 36, h: 30, col: '#F1C244', rib: '#FFF8EC', dots: true },
        { x: 62, b: 0, w: 30, h: 28, col: '#F3EFE2', rib: '#D5303E' },
        { x: -130, b: 26, w: 40, h: 30, col: '#27B3B8', rib: '#FFF8EC', front: true, dots: true },
        { x: -34, b: 30, w: 26, h: 22, col: '#F3EFE2', rib: '#2393F1', front: true },
        { x: 98, b: 36, w: 26, h: 20, col: '#2FA36B', rib: '#F1C244', front: true },
    ];
    // главный подарок падает в конце загрузки и раскрывается в страницу
    const MAIN = { x: 58, b: 30, w: 46, h: 46, col: '#D5303E', rib: '#F1C244', bow: '#FFE07A', dots: true };
    // on — индекс подарка, на котором сидит; иначе стоит на снегу в (x, b)
    const MINIS = [
        { on: 2, k: 1.05, ph: 0, cap: 1 }, { on: 6, k: 1, ph: 500, cap: 1, red: true }, { on: 3, k: .95, ph: 900, cap: -1 }, { on: 5, k: .95, ph: 300, cap: 1, red: true },
        { x: -18, b: 54, k: 1.15, ph: 700, front: true, cap: 1, red: true }, { x: 30, b: 66, k: 1, ph: 1100, front: true, cap: -1 },
    ];
    function drop(g, now) { // смещение по высоте и сжатие при падении коробки
        const td = now - g.t0;
        if (td < 420) { const u = td / 420; return [-(1 - u * u) * (GY / K + 120), 1]; }
        if (td < 720) { const u = (td - 420) / 300; return [0, 1 - 0.2 * Math.sin(Math.PI * u) * (1 - u * .6)]; }
        return [0, 1];
    }
    function gift(g, now) {
        if (g.t0 == null || now < g.t0) return;
        const [off, sy] = drop(g, now), { w, h } = g, lid = h * .24;
        if (!off) { c.fillStyle = 'rgba(30,60,100,.2)'; c.beginPath(); c.ellipse(g.x, g.b, w * .58, 5, 0, 0, Math.PI * 2); c.fill(); }
        c.save(); c.translate(g.x, g.b + off); c.scale(1 + (1 - sy) * .6, sy);
        outlined(() => rrect(-w / 2, -h, w, h, 3), g.col, 2, BOX_OUT);
        if (g.dots) { c.fillStyle = 'rgba(255,255,255,.3)'; for (let y = -h + lid + 8; y < -4; y += 11) for (let x = -w / 2 + 7 + ((y / 11 | 0) % 2 ? 5 : 0); x < w / 2 - 4; x += 11) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); } }
        c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(w / 2 - w * .2, -h + lid, w * .2 - 1, h - lid - 1);
        c.fillStyle = g.rib; c.fillRect(-w * .09, -h + 1, w * .18, h - 2);
        outlined(() => rrect(-w / 2 - 3, -h - 2, w + 6, lid + 2, 3), g.col, 2, BOX_OUT);
        c.fillStyle = g.rib; c.fillRect(-w * .09, -h - 1, w * .18, lid);
        const bow = g.bow || g.rib;
        for (const s of [-1, 1]) outlined(() => c.ellipse(s * w * .15, -h - 7, w * .15, 5.5, s * .45, 0, Math.PI * 2), bow, 1.6, BOX_OUT);
        outlined(() => c.arc(0, -h - 5, 3.6, 0, Math.PI * 2), bow, 1.6, BOX_OUT);
        c.restore();
    }

    // ---------- ёлка ----------
    const TREE_X = -100, TREE_H = 300, LAMP_COL = ['#ff5d5d', '#ffd24a', '#5aaef5', '#7be0a4'];
    const tier = (i) => { const top = -TREE_H + i * 58; return { top, bot: top + 112, hw: 38 + i * 20 }; };
    // гирлянда провисает дугой на каждом ярусе; лампочки идут змейкой снизу вверх и в этом порядке зажигаются
    const LAMPS = [];
    for (let i = 3; i >= 0; i--) { const { bot, hw } = tier(i), n = 3 + i; for (let j = 0; j < n; j++) { const u = ((i % 2 ? n - 1 - j : j) + .5) / n * 2 - 1; LAMPS.push([TREE_X + u * hw * .66, bot - 28 + (1 - u * u) * 15]); } }
    function glow(x, y, r, col, a) {
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00');
        c.globalAlpha = clamp(a); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    // четырёхлучевая искра с вогнутыми сторонами
    function sparkle(x, y, up, side, down, rot, fill) {
        c.save(); c.translate(x, y); c.rotate(rot); c.beginPath();
        c.moveTo(0, -up); c.bezierCurveTo(0, 0, 0, 0, side, 0); c.bezierCurveTo(0, 0, 0, 0, 0, down); c.bezierCurveTo(0, 0, 0, 0, -side, 0); c.bezierCurveTo(0, 0, 0, 0, 0, -up);
        c.fillStyle = fill; c.fill(); c.restore();
    }
    // рождественская звезда в небе
    function skyStar(now) {
        const x = 122, y = Math.max(-440, (46 - GY) / K), tw = reduce ? 1 : 1 + .12 * Math.sin(now / 620);
        c.globalCompositeOperation = 'lighter';
        glow(x, y, 26, '#9cc4ff', .22 * tw); glow(x, y, 9, '#fff1c2', .45 * tw);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = .85;
        sparkle(x, y, 7 * tw, 7 * tw, 7 * tw, Math.PI / 4, '#ffe9a8');
        sparkle(x, y, 17 * tw, 12 * tw, 34 * tw, 0, '#fff6dc');
        c.globalAlpha = 1;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fill();
    }
    // p — доля загрузки: лампочки зажигаются по очереди, на последних 20% разгорается звезда
    function tree(now, p) {
        const lit = Math.round(p * LAMPS.length), star = seg(p, .8, 1);
        c.fillStyle = '#4a3222'; c.fillRect(TREE_X - 9, -34, 18, 34);
        for (let i = 3; i >= 0; i--) {
            const { top, bot, hw } = tier(i);
            const g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#2c9468'); g.addColorStop(1, '#0f4d37');
            outlined(() => {
                c.moveTo(TREE_X, top);
                c.quadraticCurveTo(TREE_X + hw * .3, top + (bot - top) * .6, TREE_X + hw, bot - 8);
                for (let j = 0; j < 4; j++) { const x0 = TREE_X + hw - j * hw / 2, x1 = x0 - hw / 2; c.quadraticCurveTo((x0 + x1) / 2, bot + 12, x1, bot - (j === 3 ? 8 : 2)); }
                c.quadraticCurveTo(TREE_X - hw * .3, top + (bot - top) * .6, TREE_X, top);
            }, g, 2.4, '#0a3324');
        }
        c.strokeStyle = 'rgba(255,226,150,.5)'; c.lineWidth = 1.2;
        for (let i = 0; i < 4; i++) { const { bot, hw } = tier(i); c.beginPath(); c.moveTo(TREE_X - hw * .66, bot - 28); c.quadraticCurveTo(TREE_X, bot + 2, TREE_X + hw * .66, bot - 28); c.stroke(); }
        c.globalCompositeOperation = 'lighter';
        LAMPS.forEach(([x, y], i) => { if (i < lit) glow(x, y, 12, LAMP_COL[i % 4], .34 + .2 * Math.sin(now / 280 + i * 2.1)); });
        c.globalCompositeOperation = 'source-over';
        LAMPS.forEach(([x, y], i) => {
            const on = i < lit;
            outlined(() => c.arc(x, y, 4.3, 0, 7), on ? LAMP_COL[i % 4] : '#2f5a49', 1.2, '#0a3324');
            if (on) { c.globalAlpha = .85; c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 1.2, y - 1.3, 1.4, 0, 7); c.fill(); c.globalAlpha = 1; }
        });
        const sy = -TREE_H - 6, pulse = .85 + .15 * Math.sin(now / 420);
        c.globalCompositeOperation = 'lighter';
        glow(TREE_X, sy, 24 + 12 * star, '#ffd978', (.12 + .2 * star) * pulse);
        c.globalCompositeOperation = 'source-over';
        if (star) { c.globalAlpha = star * .5 * pulse; sparkle(TREE_X, sy, 34, 34, 34, now / 2600, '#fff3c4'); c.globalAlpha = 1; }
        outlined(() => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 8 : 18; c[i ? 'lineTo' : 'moveTo'](TREE_X + Math.cos(a) * r, sy + Math.sin(a) * r); } c.closePath(); }, '#FFE27A', 2, '#b8891b');
    }

    // ---------- дальний план ----------
    const hillFar = (x) => -74 - 26 * Math.sin(x / 150 + 1.2) - 12 * Math.sin(x / 61 + .4);
    const hillMid = (x) => -40 - 18 * Math.sin(x / 110 + 3.3) - 8 * Math.sin(x / 47 + 2);
    const FAR_FIRS = [[-560, 30], [-470, 24], [-400, 34], [-310, 26], [-250, 32], [-165, 24], [150, 26], [205, 34], [290, 24], [350, 32], [440, 26], [520, 34], [610, 28]];
    const MID_FIRS = [[-520, 56], [-360, 48], [-215, 58], [185, 50], [250, 62], [400, 52], [560, 58]];
    function hill(fn, hw, top, bot) {
        const g = c.createLinearGradient(0, -120, 0, 0); g.addColorStop(0, top); g.addColorStop(1, bot);
        c.beginPath(); c.moveTo(-hw - 8, 10);
        for (let x = -hw - 8; x <= hw + 8; x += 8) c.lineTo(x, fn(x));
        c.lineTo(hw + 8, 10); c.closePath(); c.fillStyle = g; c.fill();
    }
    function fir(x, y, h, col, snow) {
        for (let i = 0; i < 3; i++) {
            const t = y - h + i * h * .24, b = t + h * .52, w = h * .46 * (.5 + i * .25);
            c.beginPath(); c.moveTo(x, t); c.lineTo(x + w, b); c.lineTo(x - w, b); c.closePath(); c.fillStyle = col; c.fill();
            c.beginPath(); c.moveTo(x, t); c.lineTo(x + w * .5, t + (b - t) * .5); c.lineTo(x - w * .12, t + (b - t) * .4); c.lineTo(x - w * .5, t + (b - t) * .5); c.closePath(); c.fillStyle = snow; c.fill();
        }
    }
    function backdrop(hw) {
        hill(hillFar, hw, '#5d7db0', '#3a5a8d');
        for (const [x, h] of FAR_FIRS) if (Math.abs(x) < hw + 30) fir(x, hillFar(x) + 3, h, '#24406e', 'rgba(200,220,245,.55)');
        hill(hillMid, hw, '#b4cbe8', '#7d9ecb');
        for (const [x, h] of MID_FIRS) if (Math.abs(x) < hw + 40) fir(x, hillMid(x) + 4, h, '#21504a', 'rgba(235,244,255,.8)');
    }

    // ---------- выход: главный подарок раскрывается в страницу ----------
    // Время выхода, мс: подарок падает (0), кот прыгает (JUMP), подарок растёт на весь экран (GROW),
    // покачивается (WIGGLE), лента развязывается (UNTIE), створки разъезжаются — страница открыта (OPEN)
    const JUMP = 320, GROW = 1000, GROW_D = 850, WIGGLE = GROW + GROW_D, UNTIE = WIGGLE + 300, OPEN = UNTIE + 330, END = OPEN + 900, DURATION = END + 320;
    const BOW = '<svg viewBox="-17 -15 34 18"><g fill="#FFE07A" stroke="rgba(16,20,30,.6)" stroke-width="1.6"><ellipse cx="-6.9" cy="-7" rx="6.9" ry="5.5" transform="rotate(-25.8 -6.9 -7)"/><ellipse cx="6.9" cy="-7" rx="6.9" ry="5.5" transform="rotate(25.8 6.9 -7)"/><circle cy="-5" r="3.6"/></g></svg>';

    // Слой во весь экран, уменьшенный до размеров главного подарка: сначала выглядит как коробка на сцене,
    // потом вырастает и поворачивается крышкой к зрителю. Анимации стоят на паузе, кадр задаёт их время
    function giftLayer(fx) {
        const tl = [];
        const at = (el, kf, start, duration, easing = 'linear') => {
            const a = el.animate(kf, { duration, easing, fill: 'forwards' });
            a.pause();
            a.currentTime = -1;
            tl.push([a, start]);
        };
        const side = Math.min(W, H), u = side / MAIN.w, s = K / u, g = MAIN.w * K;
        const gx = W / 2 + MAIN.x * K, gcy = GY + (MAIN.b - MAIN.h / 2) * K;
        const R = `translate(${gx - W / 2}px,${gcy - H / 2}px)`, sqL = (W - side) / 2, sqT = (H - side) / 2;
        const clip0 = `inset(${sqT}px ${sqL}px round ${3 * u}px)`;
        const gz = document.createElement('div');
        gz.className = 'gz';
        gz.style.setProperty('--u', u + 'px');
        gz.style.visibility = 'hidden';
        gz.innerHTML = '<div class="box"><div class="wrap l"><i class="rv"></i><i class="rh"></i></div><div class="wrap r"><i class="rv"></i><i class="rh"></i></div><i class="shade"></i><div class="seam"></div></div><i class="rim"></i><div class="lid"><i></i></div><div class="bow">' + BOW + '</div>';
        const q = (sel) => gz.querySelector(sel);
        const boxEl = q('.box'), bow = q('.bow'), seam = q('.seam'), l = q('.l'), r = q('.r'), lid = q('.lid'), rim = q('.rim'), shade = q('.shade');
        boxEl.style.clipPath = clip0;
        gz.style.transform = `${R} scale(${s})`;
        shade.style.cssText = `left:${sqL + side * .8}px;top:${sqT}px;width:${side * .2}px;height:${side}px`;
        rim.style.cssText = `left:${sqL - u}px;top:${sqT - u}px;width:${side + 2 * u}px;height:${side + 2 * u}px`;
        lid.style.cssText = `left:${sqL - 4 * u}px;top:${sqT - 3 * u}px;width:${side + 8 * u}px;height:${15 * u}px`;
        bow.style.cssText = `left:${W / 2 - 17 * u}px;top:${sqT - 15 * u}px;width:${34 * u}px`;
        fx.appendChild(gz);

        // рост: крышка раскрывается на всю грань, бант съезжает в её центр, появляется поперечная лента
        const turn = 'cubic-bezier(.6,0,.2,1)', grow = (el, kf) => at(el, kf, GROW, GROW_D, 'ease-out');
        const B = `translateY(${side / 2 + 6 * u}px) scale(${Math.min(380, Math.max(190, side * .46)) / (34 * u)})`;
        const lidH = side + 8 * u + 'px';
        grow(bow, [{ transform: 'translateY(0px) scale(1)', easing: turn }, { transform: B, offset: .4 }, { transform: B }]);
        grow(lid, [{ height: 15 * u + 'px', opacity: 1, easing: turn }, { height: lidH, opacity: 1, offset: .32 }, { height: lidH, opacity: 0, offset: .46 }, { height: lidH, opacity: 0 }]);
        for (const e of [rim, shade]) grow(e, [{ opacity: 1 }, { opacity: 1, offset: .2 }, { opacity: 0, offset: .44 }, { opacity: 0 }]);
        for (const [e, hid] of [[l, 'inset(0% 0% 0% 100%)'], [r, 'inset(0% 100% 0% 0%)']])
            grow(e.querySelector('.rh'), [{ clipPath: hid }, { clipPath: hid, offset: .1, easing: turn }, { clipPath: 'inset(0% 0% 0% 0%)', offset: .4 }, { clipPath: 'inset(0% 0% 0% 0%)' }]);
        grow(boxEl, [{ clipPath: clip0 }, { clipPath: clip0, offset: .24, easing: turn }, { clipPath: 'inset(0px 0px round 0px)' }]);
        grow(gz, [
            { transform: `${R} scale(${s})` },
            { transform: `${R} translateY(${-g * .9}px) scale(${s * 1.15}) rotate(-10deg)`, offset: .24, easing: turn },
            { transform: 'translate(0px,0px) scale(1) rotate(0deg)' },
        ]);

        // покачивание, лента развязывается, из щели бьёт свет, створки разъезжаются
        const C = B + ' ';
        at(bow, [{ transform: C + 'rotate(0deg)' }, { transform: C + 'rotate(-9deg)' }, { transform: C + 'rotate(8deg)' }, { transform: C + 'rotate(0deg)' }], WIGGLE, 300, 'ease-in-out');
        gz.querySelectorAll('.rh').forEach((e) => at(e, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], UNTIE, 380, 'cubic-bezier(.6,0,.8,.3)'));
        at(bow, [{ transform: C + 'scale(1)', opacity: 1 }, { transform: C + 'scale(2) rotate(14deg)', opacity: 0 }], UNTIE, 360, 'ease-in');
        at(seam, [{ opacity: 0 }, { opacity: 1 }], UNTIE, 360, 'ease-in');
        at(seam, [{ opacity: 1, transform: 'scaleX(1)' }, { opacity: 0, transform: 'scaleX(26)' }], OPEN, 800, 'cubic-bezier(.2,.6,.3,1)');
        // створка повёрнута на 5°, поэтому уезжает на свою ширину и ещё на выступ угла (высота × sin 5°)
        const open = 'cubic-bezier(.65,0,.2,1)', away = W * .505 + H * .06 + 24;
        at(l, [{ transform: 'none' }, { transform: `translateX(${-away}px) rotate(-5deg)` }], OPEN, 900, open);
        at(r, [{ transform: 'none' }, { transform: `translateX(${away}px) rotate(5deg)` }], OPEN, 900, open);

        return (out) => {
            gz.style.visibility = out >= GROW ? '' : 'hidden';
            for (const [a, start] of tl) a.currentTime = out - start;
        };
    }

    // ---------- конфетти ----------
    const CONF = ['#ffe27a', '#ffc44d', '#fff', '#e5484d', '#4fd18f', '#5AAEF5'];
    const conf = [];
    function burst(x, y, n) {
        for (let i = 0; i < n; i++) {
            const a = rand(0, 6.283), sp = rand(150, 780);
            conf.push({ x, y, vx: Math.cos(a) * sp * (W < 500 ? .8 : 1.3), vy: Math.sin(a) * sp - 260, rot: rand(0, 6.28), vr: rand(-10, 10), w: rand(5, 10), h: rand(3, 6), col: CONF[(Math.random() * CONF.length) | 0], t: 0, max: rand(1.1, 2) });
        }
    }
    function confetti(x, dt, fade) {
        x.clearRect(0, 0, W, H);
        for (let i = conf.length - 1; i >= 0; i--) {
            const p = conf[i];
            p.t += dt;
            if (p.t > p.max) { conf.splice(i, 1); continue; }
            p.vy += 950 * dt; p.vx *= Math.exp(-1.6 * dt); p.vy *= Math.exp(-.9 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
            const fl = Math.cos(p.t * 9 + p.rot);
            x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.globalAlpha = Math.min(1, (p.max - p.t) * 2.5) * fade;
            x.fillStyle = p.col; x.fillRect(-p.w / 2, -p.h / 2 * fl, p.w, p.h * fl); x.restore();
        }
    }

    return {
        exit: { duration: DURATION, open: OPEN },
        hold: 4200,
        full: true,

        mount() {
            box.innerHTML = `<div class="xm">
                <div class="xm-sky"><div class="xm-stars"></div><canvas></canvas>
                    <div class="xm-cap"><div class="xm-bar"><i></i></div><p>0%</p></div></div>
                <div class="xm-fx"></div>
                <canvas></canvas>
            </div>`;
            const sky = box.querySelector('.xm-sky'), fx = box.querySelector('.xm-fx');
            const [cv, cvConf] = box.querySelectorAll('canvas');
            const bar = box.querySelector('.xm-bar i'), label = box.querySelector('.xm-cap p');
            const cConf = cvConf.getContext('2d');
            c = cv.getContext('2d');

            const cap = box.querySelector('.xm-cap');
            let snow = [];
            // Размеры берутся у самой заставки (100dvh), а не у окна: иначе canvas растягивается.
            // Земля (GY) ставится так, чтобы передние хэйсю (до 70 единиц ниже земли) не заходили на проценты
            const layout = () => {
                const rect = box.getBoundingClientRect();
                DPR = Math.min(2, devicePixelRatio || 1); W = rect.width || innerWidth; H = rect.height || innerHeight;
                for (const el of [cv, cvConf]) { el.width = W * DPR; el.height = H * DPR; }
                cConf.setTransform(DPR, 0, 0, DPR, 0, 0);
                const floor = cap.offsetTop - 14;
                K = Math.min(H * .37 / 223, W * .92 / 286, (floor - 40) / 300);
                GY = Math.min(H * .75, floor - 70 * K);
                snow = Array.from({ length: Math.round(Math.min(reduce ? 20 : 70, W * H / 7000)) }, () => { const z = Math.random(); return { x: rand(0, W), y: rand(0, H), r: .8 + z * 2.2, vy: 20 + z * 50, ph: rand(0, 6.28), a: .3 + z * .55 }; });
            };
            layout();

            let tx = null, last = 0, shown = -1, cheer = -1e9, cheerAmp = 14, layer = null, burstDone = false;
            const hopAt = [];
            // look — куда кот смотрит сейчас, lookTo — куда хочет посмотреть до lookEnd
            const look = { x: 0, y: 0 };
            let lookTo = { x: 0, y: 0 }, lookEnd = 0;

            addEventListener('resize', () => { if (sky.isConnected && tx === null) layout(); });

            return {
                frame({ p, t, out }) {
                    // время сцены: во время загрузки — t, на выходе — от начала выхода со скоростью выхода
                    if (out >= 0 && tx === null) {
                        tx = t - out;
                        MAIN.t0 = tx;
                        lookTo = { x: 5, y: -6 }; lookEnd = tx + 520;
                        cheerAmp = 34; cheer = tx + JUMP;
                        MINIS.forEach((_, i) => { hopAt[i] = tx + JUMP + CROUCH + i * 60; });
                        layer = giftLayer(fx);
                    }
                    const now = tx === null ? t : tx + out, dt = clamp(now - last, 0, 64);
                    last = now;
                    if (tx !== null && now > lookEnd && now < tx + GROW) { lookTo = { x: 5, y: 6 }; lookEnd = tx + GROW; }

                    const n = Math.round(p * 100);
                    if (n !== shown) { shown = n; label.textContent = n + '%'; bar.style.width = n + '%'; }

                    if (layer) {
                        layer(out);
                        // подарок закрыл экран — сцена и фон заставки больше не нужны, под ними страница
                        const covered = out >= WIGGLE;
                        sky.style.display = covered ? 'none' : '';
                        back.style.opacity = covered ? 0 : 1;
                        if (out >= OPEN && !burstDone) { burstDone = true; if (out < END) burst(W / 2, H / 2, 120); }
                        if (conf.length || burstDone) confetti(cConf, dt / 1000, 1 - seg(out, END, DURATION));
                        if (covered) return;
                    }

                    const k = 1 - Math.exp(-dt / 230), aim = now < lookEnd ? lookTo : { x: 0, y: 0 };
                    look.x += (aim.x - look.x) * k; look.y += (aim.y - look.y) * k;
                    c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
                    // светлый круг за котом: чёрный силуэт должен читаться
                    const dy = GY - 118 * K, dr = 168 * K, dg = c.createRadialGradient(W / 2, dy, 0, W / 2, dy, dr);
                    dg.addColorStop(0, 'rgba(211,233,253,.5)'); dg.addColorStop(.7, 'rgba(35,147,241,.2)'); dg.addColorStop(1, 'rgba(35,147,241,0)');
                    c.fillStyle = dg; c.fillRect(0, 0, W, H);

                    c.save(); c.translate(W / 2, GY); c.scale(K, K);
                    const hw = W / 2 / K;
                    skyStar(now);
                    backdrop(hw);
                    tree(now, p);
                    const sg = c.createLinearGradient(0, -20, 0, (H - GY) / K); sg.addColorStop(0, '#f1f7fd'); sg.addColorStop(1, '#a5bedb');
                    c.fillStyle = sg; c.beginPath(); c.moveTo(-hw - 5, -12); c.quadraticCurveTo(0, -24, hw + 5, -12); c.lineTo(hw + 5, (H - GY) / K + 5); c.lineTo(-hw - 5, (H - GY) / K + 5); c.fill();
                    c.fillStyle = 'rgba(255,255,255,.45)';
                    c.beginPath(); c.moveTo(-hw - 5, 36); c.quadraticCurveTo(-hw * .55, 14, -30, 42); c.quadraticCurveTo(-hw * .55, 30, -hw - 5, 48); c.fill();
                    c.beginPath(); c.moveTo(hw + 5, 58); c.quadraticCurveTo(hw * .5, 40, 60, 74); c.quadraticCurveTo(hw * .5, 54, hw + 5, 70); c.fill();

                    // подарки падают по ходу загрузки, на каждый подпрыгивает один из хэйсю
                    GIFTS.forEach((g, i) => {
                        if (g.t0 != null || p <= .05 + i * .083) return;
                        g.t0 = now;
                        lookTo = { x: Math.sign(g.x) * 6, y: -2 }; lookEnd = now + 900;
                        hopAt[(Math.random() * MINIS.length) | 0] = now + 420;
                    });
                    const mini = (m, i) => {
                        let x = m.x, y = m.b;
                        if (m.on != null) { const g = GIFTS[m.on]; if (g.t0 == null) return; x = g.x; y = g.b - g.h - 2 + drop(g, now)[0]; }
                        const hs = now - (hopAt[i] ?? -1e9), j = hs >= 0 && hs < 320 ? Math.sin(Math.PI * hs / 320) * 14 : 0;
                        heixiu(x, y, hopPose(now + m.ph, j), j > 0, m.k, m.cap, m.red);
                    };
                    for (const g of GIFTS) if (!g.front) gift(g, now);
                    MINIS.forEach((m, i) => { if (!m.front && !(m.on != null && GIFTS[m.on].front)) mini(m, i); });
                    c.save(); c.translate(-CX, -219); cat(now, cheer, cheerAmp, look); c.restore();
                    for (const g of GIFTS) if (g.front) gift(g, now);
                    if (!(out >= GROW)) gift(MAIN, now); // дальше главный подарок рисует слой перехода
                    MINIS.forEach((m, i) => { if (m.front || (m.on != null && GIFTS[m.on].front)) mini(m, i); });
                    c.restore();

                    c.fillStyle = '#fff';
                    for (const f of snow) {
                        f.ph += .013 * dt / 16.7; f.x += Math.sin(f.ph) * .25 * dt / 16.7; f.y += f.vy * dt / 1000;
                        if (f.y > H + 8) { f.y = -8; f.x = rand(0, W); }
                        c.globalAlpha = f.a; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.2832); c.fill();
                    }
                    c.globalAlpha = 1;
                },
            };
        },
    };
};
