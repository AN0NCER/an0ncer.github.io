import { drawParts, scatter } from "./scene.parts.js";
import { Shader } from "./scene.shader.js";

/**
 * Живой фон шапки: шейдер или картинка, поверх — частицы.
 */

/** Точек в холсте фона не больше этого: на глаз не видно, а рисовать вдвое легче */
const PIXELS = 9e5;

/** Кадр дольше — устройство не успевает */
const SLOW = .042;

/**
 * @typedef {Object} TScene
 * @property {string} scene
 * @property {string} filter
 * @property {string[]} parts
 * @property {string} a
 * @property {string} b
 * @property {number} speed
 * @property {number} power
 * @property {boolean} react - отвечать на указатель и касание
 */

export class Scene {
    /**
     * @param {HTMLElement} host
     * @param {boolean} calm - без движения: один готовый кадр
     */
    constructor(host, calm) {
        this.host = host;
        this.calm = calm;

        const [back, front] = ['canvas', 'canvas'].map((tag) => host.appendChild(document.createElement(tag)));
        this.shader = new Shader(back);
        this.front = front;
        this.g = front.getContext('2d');

        host.classList.toggle('-flat', !this.shader.gl);

        /** @type {TScene | null} */
        this.look = null;
        this.node = null;
        this.parts = [];
        this.key = '';

        this.time = 7;
        this.quality = 1;
        this.slow = 0;
        this.pointer = [0, 0];
        this.target = [0, 0];
        this.touch = [0, 0, 9];

        new ResizeObserver(() => { this.still = false; }).observe(host);
    }

    /** @param {TScene} look */
    set(look) {
        // Частицы рассыпаются заново, только когда сменились
        if (String(look.parts) !== String(this.look?.parts)) this.key = '';
        this.look = look;
        this.still = false;
    }

    /** @param {{ texture: HTMLImageElement } | { node: HTMLElement } | null} picture */
    setPicture(picture) {
        this.node?.remove();
        this.node = picture?.node ?? null;
        this.still = false;

        if (this.node) {
            this.node.classList.add('scene-picture');
            this.front.before(this.node);
        } else if (picture?.texture && this.shader.gl) {
            this.shader.show(picture.texture);
        }
    }

    /** Место указателя: от середины, в долях высоты */
    #at({ clientX, clientY }) {
        const box = this.host.getBoundingClientRect();
        return [(clientX - box.left - box.width / 2) / box.height, (box.top + box.height / 2 - clientY) / box.height];
    }

    move(e) { if (this.look?.react) this.target = this.#at(e); }
    leave() { this.target = [0, 0]; }
    tap(e) { if (this.look?.react) this.touch = [...this.#at(e), 0]; }

    /** @param {number} dt - секунд с прошлого кадра */
    frame(dt) {
        const w = this.host.clientWidth;
        const h = this.host.clientHeight;
        if (!this.look || !w || !h || this.calm && this.still) return;

        this.#watchSpeed(dt);

        const step = this.calm ? 0 : dt;
        const ease = Math.min(1, step * 4);

        this.time += step * this.look.speed;
        this.touch[2] += step;
        this.pointer = this.pointer.map((x, i) => x + (this.target[i] - x) * ease);

        this.#resize(w, h);

        let done = true;
        if (this.node) {
            const { focus } = this.look;
            const at = focus ? `${focus.x * 100}% ${focus.y * 100}%` : '';
            this.node.style.objectPosition = at;
            this.node.style.transformOrigin = at;
            this.node.style.transform = `scale(${1.06 * (focus?.zoom ?? 1)}) translate(${this.pointer.map((x, i) => `${(x * [-1.8, 1.4][i]).toFixed(2)}%`)})`;
        } else if (this.shader.gl) {
            done = this.shader.draw(this.look, this);
        }

        this.#drawParts(step * this.look.speed, w, h);

        if (done) this.host.classList.add('-on');
        this.still = done;
    }

    /** Не успевает — меньше точек вместо рывков */
    #watchSpeed(dt) {
        this.slow = dt > SLOW ? this.slow + 1 : Math.max(0, this.slow - .5);

        if (this.slow > 24 && this.quality > .4) {
            this.quality *= .75;
            this.slow = 0;
        }
    }

    #resize(w, h) {
        const sharp = Math.min(1.5, devicePixelRatio || 1);
        const back = Math.min(sharp, Math.sqrt(PIXELS / (w * h))) * this.quality;
        const key = [w, h, back, sharp].join();
        if (key === this.key) return;

        const { canvas } = this.shader;
        this.key = key;
        this.sharp = sharp;
        canvas.width = w * back;
        canvas.height = h * back;
        this.front.width = w * sharp;
        this.front.height = h * sharp;
        this.parts = scatter(this.look.parts, w, h);
    }

    #drawParts(d, w, h) {
        if (this.parts.length === 0) return;

        const { g, sharp, look, time: t } = this;
        const pointer = look.react ? [this.pointer[0] * h + w / 2, h / 2 - this.pointer[1] * h] : null;

        g.setTransform(sharp, 0, 0, sharp, 0, 0);
        g.clearRect(0, 0, w, h);
        drawParts(g, this.parts, { d, t, w, h, a: look.a, b: look.b, pointer });
    }
}
