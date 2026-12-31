import { avatar } from "../header/header.avatar.js";
import { openFrame } from "../header/frame.js";
import { Shader } from "../header/scene.shader.js";

/**
 * Маленькие картинки в окне оформления: фоны и рамки аватара. Рисуется то, что видно на экране, и по одному разу.
 */

const [WIDTH, HEIGHT] = [240, 150];

/** Сколько программ собирать одновременно */
const PENDING = 5;

const nap = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Фоны и фильтры: один холст WebGL на все картинки */
export class SceneThumbs {
    /** @type {Map<HTMLCanvasElement, any>} */
    #queue = new Map();
    #busy = false;
    #shader = null;

    /** @returns {HTMLCanvasElement} */
    canvas() {
        const canvas = document.createElement('canvas');
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        return canvas;
    }

    /**
     * @param {HTMLCanvasElement} canvas
     * @param {{ scene: string, filter: string, colors: string[], texture?: HTMLImageElement, focus?: any }} look
     */
    draw(canvas, { scene, filter, colors: [a, b], texture, focus }) {
        const key = [scene, filter, a, b, texture?.src, texture && JSON.stringify(focus)].join();
        if (canvas.dataset.key === key) return;

        canvas.dataset.key = key;
        this.#queue.set(canvas, { scene, filter, a, b, power: 1, texture, focus });
        if (!this.#busy) this.#run();
    }

    async #run() {
        this.#busy = true;

        while (this.#queue.size > 0) {
            this.#shader ??= new Shader(this.canvas());

            for (const [canvas, look] of [...this.#queue].slice(0, PENDING)) {
                if (this.#paint(canvas, look)) this.#queue.delete(canvas);
            }

            await nap(30);
        }

        this.#busy = false;
    }

    #paint(canvas, look) {
        const g = canvas.getContext('2d');
        const { gl } = this.#shader;

        if (!gl || gl.isContextLost()) {
            const fill = g.createLinearGradient(0, 0, WIDTH, HEIGHT);
            fill.addColorStop(0, look.a);
            fill.addColorStop(1, look.b);
            g.fillStyle = fill;
            g.fillRect(0, 0, WIDTH, HEIGHT);
            return true;
        }

        if (look.texture && this.#shader.picture !== look.texture) this.#shader.show(look.texture);

        const done = this.#shader.draw(look, { time: 9.5, pointer: [0, 0], touch: [0, 0, 9] });
        if (done) g.drawImage(this.#shader.canvas, 0, 0);
        return done;
    }

    /** Освободить видеопамять: холстов WebGL на странице может быть немного */
    close() {
        // Недорисованные нарисуются, когда окно откроют снова
        for (const canvas of this.#queue.keys()) delete canvas.dataset.key;
        this.#queue.clear();
        this.#shader?.gl?.getExtension('WEBGL_lose_context')?.loseContext();
        this.#shader = null;
    }
}

/** Рамки: неподвижный кадр вокруг настоящего аватара */
export class FrameThumbs {
    /** @type {Map<HTMLElement, any>} */
    #wanted = new Map();
    #visible = new Set();
    #busy = false;

    /** @param {HTMLElement} root - что прокручивается */
    constructor(root) {
        this.observer = new IntersectionObserver((list) => {
            for (const { target, isIntersecting } of list) {
                if (isIntersecting) this.#visible.add(target);
                else this.#visible.delete(target);
            }
            this.#run();
        }, { root, rootMargin: '160px 0px' });
    }

    /** @param {string} name @returns {HTMLElement} */
    tile(name) {
        const host = document.createElement('span');
        host.className = 'avatar';
        host.dataset.name = name;
        this.observer.observe(host);
        return host;
    }

    /**
     * @param {HTMLElement} host
     * @param {{ shape: 'rom' | 'round' | 'sq', ring: string, colors: string[] }} look
     * @param {{ src: string | null, portrait: boolean, progress: number }} face
     */
    draw(host, look, face) {
        const key = JSON.stringify([look, face]);
        if (host.dataset.key === key) return;

        host.dataset.key = key;
        host.dataset.shape = look.shape;
        host.querySelector('svg')?.remove();
        host.prepend(avatar(look, face));

        if (host.dataset.name === 'none') return;

        // От обводки и картинки рамка не зависит
        const frame = JSON.stringify([look.shape, look.colors]);
        if (host.dataset.frame === frame) return;
        host.dataset.frame = frame;
        this.#wanted.set(host, { frame: host.dataset.name, shape: look.shape, colors: look.colors });
        this.#run();
    }

    async #run() {
        if (this.#busy) return;
        this.#busy = true;

        let host;
        while ((host = [...this.#wanted.keys()].find((x) => this.#visible.has(x)))) {
            const look = this.#wanted.get(host);
            this.#wanted.delete(host);

            const old = [...host.querySelectorAll('canvas')];
            const frame = await openFrame(host, look, true).catch((err) => { console.error('[look]', err); return null; });

            host.classList.remove('-framed');
            for (let i = 0; frame && i < 150 && !host.classList.contains('-framed'); i++) {
                frame.frame(30);
                await nap(20);
            }
            for (const canvas of old) canvas.remove();
        }

        this.#busy = false;
    }
}
