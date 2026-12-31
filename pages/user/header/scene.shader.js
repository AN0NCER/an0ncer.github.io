import { VERTEX, fragment } from "./scene.glsl.js";
import { channels } from "./paint.js";
import { HEADER_VIEW } from "../modules/mod.view.js";

const UNIFORMS = ['R', 'M', 'A', 'B', 'C', 'T', 'K', 'IA', 'FV'];

const rgb = (hex) => channels(hex).map((x) => x / 255);

/**
 * Холст с живым фоном. У каждой пары «фон + фильтр» своя программа: она собирается, не останавливая страницу,
 * а до готовности на экране остаётся прежняя
 */
export class Shader {
    /** @param {HTMLCanvasElement} canvas */
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });
        this.picture = null;
        if (!this.gl) return;

        // Браузер может забрать холст у вкладки в фоне
        canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => this.#setup());
        this.#setup();
    }

    #setup() {
        const { gl } = this;

        this.parallel = gl.getExtension('KHR_parallel_shader_compile');
        this.programs = {};
        this.current = null;
        this.aspect = 1.8;
        this.vertex = this.#compile(gl.VERTEX_SHADER, VERTEX);

        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([16, 19, 24, 255]));

        if (this.picture) this.show(this.picture);
    }

    #compile(type, source) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);
        return shader;
    }

    /** Программа пары; null — ещё собирается */
    #program(scene, filter) {
        const { gl } = this;
        const key = `${scene}/${filter}`;
        let entry = this.programs[key];

        if (!entry) {
            const program = gl.createProgram();
            const shader = this.#compile(gl.FRAGMENT_SHADER, fragment(scene, filter));
            gl.attachShader(program, this.vertex);
            gl.attachShader(program, shader);
            gl.linkProgram(program);
            entry = this.programs[key] = { key, program, shader, at: null };
        }

        if (!entry.at) {
            if (this.parallel && !gl.getProgramParameter(entry.program, this.parallel.COMPLETION_STATUS_KHR)) return null;

            if (!gl.getProgramParameter(entry.program, gl.LINK_STATUS) && !gl.isContextLost()) {
                console.error(`[scene] ${key}`, gl.getShaderInfoLog(entry.shader));
            }

            entry.at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(entry.program, name)]));
        }

        return entry;
    }

    /** @param {HTMLImageElement} image */
    show(image) {
        const { gl } = this;
        this.picture = image;
        this.aspect = image.naturalWidth / image.naturalHeight;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        // Уменьшенные копии: из них фильтр берёт размытую картинку
        gl.generateMipmap(gl.TEXTURE_2D);
    }

    /**
     * @param {{ scene: string, filter: string, a: string, b: string, power: number, focus?: import('../modules/mod.view.js').TView }} look - focus: видимая часть картинки
     * @param {{ time: number, pointer: [number, number], touch: [number, number, number] }} state
     * @returns {boolean} нарисована именно эта пара
     */
    draw(look, { time, pointer, touch }) {
        const { gl, canvas } = this;
        if (!gl || gl.isContextLost()) return false;

        const wanted = this.#program(look.scene, look.filter);
        const entry = wanted ?? this.current;
        if (!entry) return false;

        const { program, at } = entry;
        this.current = entry;

        gl.useProgram(program);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(at.R, canvas.width, canvas.height);
        gl.uniform2f(at.M, ...pointer);
        gl.uniform3f(at.C, ...touch);
        gl.uniform3f(at.A, ...rgb(look.a));
        gl.uniform3f(at.B, ...rgb(look.b));
        gl.uniform1f(at.T, time);
        gl.uniform1f(at.K, look.power);
        gl.uniform1f(at.IA, this.aspect);

        const { x, y, zoom } = look.focus ?? HEADER_VIEW;
        gl.uniform3f(at.FV, x, y, zoom);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        return wanted !== null;
    }
}
