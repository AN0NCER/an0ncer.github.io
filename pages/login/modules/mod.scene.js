/**
 * Страница манги на весь экран. Кадры раскладываются по месту, свободному от плашки входа.
 *
 * Шейдер: R — размер холста, M — указатель, T — время, G — сколько пройдено до «вошли» (0…1), E — ошибка (0…1),
 * S — радиус цветного пятна, Q — высота в px страницы; P1…P3 — где лежит картинка каждого кадра;
 * N1…N3 — границы кадров (нормаль и сдвиг); O — середина плашки, от неё расходятся линии.
 */
const FRAG = `#version 300 es
precision highp float;
uniform vec2 R, M, O; uniform vec3 N1, N2, N3; uniform vec4 P1, P2, P3; uniform vec2 V[4]; uniform float T, G, E, S, Q; uniform sampler2D I; out vec4 o;
const vec3 D = vec3(.063, .075, .094), INK = vec3(.07, .075, .09), PAPER = vec3(.93, .925, .9), A = vec3(.137, .576, .945), Y = vec3(.3, .59, .11);
float h1(float p) { p = fract(p*.1031); p *= p+33.33; return fract(p*(p+p)); }
vec3 pic(vec2 f, vec4 p, float l) { return textureLod(I, clamp((f-p.xy)/p.zw, .002, .998), l).rgb; }
void main() {
  vec2 s0 = gl_FragCoord.xy, f = s0; float px = R.y/Q, gap = 4.5*px, d1, d2, d3; int hit = -1;
  // Какой кадр сейчас в этой точке: V — насколько он ещё не доехал до места
  for (int i = 0; i < 4 && hit < 0; i++) {
    f = s0-V[i]; d1 = dot(f, N1.xy)-N1.z; d2 = dot(f, N2.xy)-N2.z; d3 = dot(f, N3.xy)-N3.z;
    if ((d1 > 0. ? 0 : d2 < 0. ? 3 : d3 > 0. ? 1 : 2) == i && all(greaterThan(f, vec2(-1))) && all(lessThan(f, R+1.))) hit = i;
  }
  if (hit < 0) { o = vec4(D, 1); return; }
  float e = abs(d1)-gap;
  bool rays = d1 < 0. && d2 < 0.;
  if (d1 < 0.) e = min(e, abs(d2)-gap);
  if (d1 < 0. && !rays) e = min(e, abs(d3)-gap);
  vec4 p = d1 > 0. ? P1 : d3 > 0. ? P2 : P3;
  vec3 bw, col;
  if (rays) {
    // Линии скорости расходятся из-под плашки
    vec2 v = f-O; float a = (atan(v.y, v.x)/6.2831853+.5)*150., i = floor(a), w = h1(i+7.)*.62, far = length(v)/px;
    float s = smoothstep(.06, -.06, abs(fract(a)-.5)-w*.5*smoothstep(60.+120.*h1(i+3.), 420., far));
    bw = mix(PAPER, INK, s); col = mix(A, vec3(.8, .92, 1.), s);
  } else {
    float w = 1.3*px, l = dot(pic(f, p, .5), Y), lx = dot(pic(f+vec2(w, 0), p, .5), Y), ly = dot(pic(f+vec2(0, w), p, .5), Y);
    float ink = smoothstep(.035, .13, abs(l-lx)+abs(l-ly)), tone = smoothstep(.3, .74, l);
    vec2 g = fract(mat2(.7071, -.7071, .7071, .7071)*f/(5.4*px))-.5; float r = .74*sqrt(clamp(1.-tone*1.2, 0., 1.));
    float dots = smoothstep(r-.12, r+.12, length(g))*smoothstep(.13, .25, l);
    bw = mix(INK, PAPER, dots*(1.-ink)); col = pic(f, p, 0.)*1.05;
  }
  // Цвет: пятно за указателем, при входе растёт на всю страницу
  vec2 z = (s0-.5*R)/R.y-M; float an = atan(z.y, z.x), q = length(z)+S*(.06*sin(an*5.+T*.9)+.035*sin(an*9.-T*1.3));
  float rad = mix(S*(1.-E), 2.6, G*G), on = smoothstep(rad+.003, rad-.003, q)*step(.001, rad);
  float line = smoothstep(3.*px/R.y, 1.6*px/R.y, abs(q-rad))*(1.-E)*(1.-G);
  vec3 c = mix(mix(bw, col, on), INK, line)*(1.-.45*E);
  c = mix(vec3(.05), c, smoothstep(2.*px, 3.*px, e));
  o = vec4(mix(D, c, smoothstep(-.5*px, .5*px, e)), 1);
}`;
const VERT = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1)*4.-1.; gl_Position = vec4(p, 0, 1); }`;

/** Что показать в кадрах: место на картинке, доли от верхнего левого угла */
const FACE = [.46, .37], EYES = [.462, .372], MOUTH = [.478, .47], CAT = [.578, .675];
/** Голова с ушами: середина и радиус цветного пятна в долях высоты картинки */
const HEAD = [.41, .25], SPOT = .315;
/** Ширина картинки к высоте */
const RATIO = 1200 / 849;
/** Больше точек холст не рисует */
const MAX_PIXELS = 3.8e6;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export class Scene {
    /** Секунды с начала влёта кадров; меньше нуля — кадров ещё нет */
    enter = 2;

    #time = 9;
    #speed = 1;
    /** Сколько пройдено до «вошли» и до «ошибка», и куда идём */
    #go = 0;
    #goTo = 0;
    #bad = 0;
    #badTo = 0;
    /** Где цветное пятно, куда идёт и сколько ещё секунд слушает указатель */
    #at = [0, 0];
    #to = [0, 0];
    #hand = 0;
    /** Место плашки, по которому разложены кадры */
    #card = null;
    #ready = false;
    #scale = 0;

    /** @param {HTMLElement} host  @param {{panel: HTMLElement, calm: boolean, onlayout: (at: any) => void}} options */
    constructor(host, { panel, calm, onlayout }) {
        Object.assign(this, { host, panel, calm, onlayout });
        this.canvas = host.querySelector('canvas');
        this.gl = this.canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });
        if (!this.gl) return;

        this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.#ready = false; });
        this.canvas.addEventListener('webglcontextrestored', () => { this.#setup(); if (calm) this.#frame(0); });
        new ResizeObserver(() => { this.#resize(); if (calm) this.#frame(0); }).observe(host);
        if (calm) return;

        // Цвет идёт за пальцем и мышью
        for (const type of ['pointerdown', 'pointermove']) host.addEventListener(type, (e) => {
            this.#to = this.#spot(e.clientX, e.clientY);
            this.#hand = 2.5;
        });

        let last = performance.now();
        const tick = (now) => {
            requestAnimationFrame(tick);
            this.#frame(clamp((now - last) / 1000, 0, .05));
            last = now;
        };
        requestAnimationFrame(tick);
    }

    /** Загрузить картинку. Не загрузилась — страница остаётся тёмной */
    async load(src) {
        const image = new Image();
        image.src = src;

        try {
            await image.decode();
        } catch {
            return;
        }

        this.image = image;
        if (!this.gl) return void (this.host.style.background = `url(${src}) 46% 0 / cover`);

        this.#setup();
        this.#resize();
        this.#frame(0);
    }

    /** color — залить страницу цветом, dark — затемнить, speed — скорость пятна */
    mood({ color, dark, speed = 1 }) {
        this.#goTo = color ? 1 : 0;
        this.#badTo = dark ? 1 : 0;
        this.#speed = speed;
        if (this.calm) this.#frame(0);
    }

    #setup() {
        const { gl, image } = this;
        if (!image) return;

        const program = gl.createProgram();
        for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, code);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(shader));
        }
        gl.linkProgram(program);
        gl.useProgram(program);

        const names = ['R', 'M', 'O', 'N1', 'N2', 'N3', 'P1', 'P2', 'P3', 'V', 'T', 'G', 'E', 'S', 'Q'];
        this.uniforms = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));

        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);

        this.#ready = true;
    }

    #resize() {
        const w = this.host.clientWidth, h = this.host.clientHeight;
        if (!w || !h) return;

        this.#scale = Math.min(clamp(devicePixelRatio || 1, 1, 2), Math.sqrt(MAX_PIXELS / (w * h)));
        this.canvas.width = Math.round(w * this.#scale);
        this.canvas.height = Math.round(h * this.#scale);
        this.#card = null; // новый размер — кадры сразу на местах
    }

    /** Разложить кадры: x, y в px страницы от верхнего левого угла */
    #layout(ease) {
        const W = this.host.clientWidth, H = this.host.clientHeight, el = this.panel;
        const now = [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight];

        // Плашка стала ниже или выше — кадры плавно сдвигаются за ней
        this.#card = this.#card ? this.#card.map((v, i) => v + (now[i] - v) * ease) : now;
        const [cx, cy, cw, ch] = this.#card;

        /** Граница кадров через точку; (nx, ny) смотрит в сторону первого кадра, ny вниз */
        const cut = (x, y, nx, ny) => {
            const n = Math.hypot(nx, ny), a = nx / n, b = -ny / n;
            return [a, b, a * x + b * (H - y)];
        };

        /** Картинка высотой не меньше h, чтобы место what оказалось в (x, y), а кадр [x0, y0, x1, y1] был закрыт целиком */
        const put = (what, x, y, h, [x0, y0, x1, y1]) => {
            h = Math.max(h, y1 - y0, (x1 - x0) / RATIO);
            const w = h * RATIO;
            return { x: clamp(x - what[0] * w, x1 - w, x0), y: clamp(y - what[1] * h, y1 - h, y0), w, h };
        };

        const L = { W, H, O: [cx + cw / 2, cy + ch / 2] };

        if (W <= H) {
            // Стоя: лицо, под ним глаза и кот, низ за плашкой — линии
            const y1 = cy * .65, y2 = cy + Math.min(56, ch * .16), s = cy - y1, t = W * .045;
            const mid = W * .5, my = (y1 + cy) / 2 + 3, box = [y1 - t, y2 + t];

            L.N1 = cut(W / 2, y1, -.09, -1);
            L.N2 = cut(W / 2, y2, .06, -1);
            L.N3 = cut(mid, my, -1, -.2);
            L.P1 = put(FACE, W * .37, y1 * .6, Math.max(y1 * 1.8, W * 1.2), [0, 0, W, y1 + t]);
            L.P2 = put(EYES, W * .235, my, Math.min(s * 6.2, W * 3), [0, box[0], mid + s * .3, box[1]]);
            L.P3 = put(CAT, W * .76, my, Math.min(s * 4.7, W * 2.4), [mid - s * .3, box[0], W, box[1]]);
            L.say = [W - 10, W * .46];
            L.from = [[0, y1 + t], [-W * .66, 0], [W * .66, 0], [0, y2 - t - H]];
        } else {
            // Лёжа: слева лицо во всю высоту, справа глаза и кот — над плашкой и под ней, а на низком экране слева от неё
            const low = cy < 90, x1 = low ? cx * .72 : cx - 34, k = low ? .06 : .09, t = H * k / 2, y2 = H / 2;
            const w = low ? cx - x1 : W - x1, h = low ? H / 2 : cy, x = x1 + w / 2;

            L.N1 = cut(x1, H / 2, -1, -k);
            L.N2 = [0, 0, -1e6];
            L.N3 = cut(low ? x : cx + cw / 2, y2, .1, -1);
            L.P1 = put(FACE, x1 * (low ? .42 : .46), H * .5, H * 1.5, [0, 0, x1 + t, H]);
            L.P2 = put(EYES, x, h * .52, Math.min(h * 6.2, w * 7), [x1 - t, 0, W, y2 + W * .06]);
            L.P3 = put(CAT, x, H - h * .5, Math.min(h * 4.7, w * 5), [x1 - t, y2 - W * .06, W, H]);
            L.say = [x1 + t * .6 - (low ? 6 : 14), Math.max(130, low ? x1 * .44 : Math.min(280, x1 * .34))];
            L.from = [[-x1 - H * .1, 0], [0, H * .62], [0, -H * .62], [0, 0]];
        }

        const inFace = ([x, y]) => [L.P1.x + L.P1.w * x, L.P1.y + L.P1.h * y];
        L.mouth = inFace(MOUTH);
        L.head = inFace(HEAD);
        L.S = L.P1.h * SPOT;
        return L;
    }

    /** Куда попал указатель: от середины, в долях высоты */
    #spot(x, y) {
        const b = this.host.getBoundingClientRect();
        return [(x - b.left - b.width / 2) / b.height, (b.top + b.height / 2 - y) / b.height];
    }

    #frame(dt) {
        const { gl, uniforms: u, calm } = this, k = this.#scale;
        if (!this.#ready || !k) return;

        const ease = calm ? 1 : Math.min(1, dt * 5), L = this.#layout(calm ? 1 : Math.min(1, dt * 7)), { W, H } = L;
        this.onlayout(L);

        this.#time += dt * this.#speed;
        if (this.enter >= 0 && this.enter < 2) this.enter += dt;
        const far = [0, .1, .2, .26].map((delay) => (1 - clamp((this.enter - delay) / .5)) ** 4);

        this.#go = calm ? this.#goTo : clamp(this.#go + (this.#goTo ? dt / 1.5 : -dt / .5));
        this.#bad += (this.#badTo - this.#bad) * ease;

        // Указателя нет — пятно само гуляет у головы, но уши не отпускает
        this.#hand = Math.max(0, this.#hand - dt);
        const r = L.S / H;
        if (!this.#hand) this.#to = [
            (L.head[0] - W / 2) / H + Math.sin(this.#time * .5) * r * .08,
            (H / 2 - L.head[1]) / H + Math.cos(this.#time * .37) * r * .06
        ];
        this.#at = this.enter < .55 ? this.#to : this.#at.map((x, i) => x + (this.#to[i] - x) * ease);

        const { width, height } = this.canvas;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(u.R, width, height);
        gl.uniform2f(u.M, ...this.#at);
        gl.uniform2f(u.O, L.O[0] * k, (H - L.O[1]) * k);
        gl.uniform2fv(u.V, L.from.flatMap(([x, y], i) => [x * far[i] * k, y * far[i] * k]));
        for (const n of ['N1', 'N2', 'N3']) gl.uniform3f(u[n], L[n][0], L[n][1], L[n][2] * k);
        for (const n of ['P1', 'P2', 'P3']) gl.uniform4f(u[n], L[n].x * k, (H - L[n].y - L[n].h) * k, L[n].w * k, L[n].h * k);
        gl.uniform1f(u.T, this.#time);
        gl.uniform1f(u.G, this.#go * this.#go * (3 - 2 * this.#go));
        gl.uniform1f(u.E, this.#bad);
        gl.uniform1f(u.S, r * clamp((this.enter - .55) / .4));
        gl.uniform1f(u.Q, H);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
