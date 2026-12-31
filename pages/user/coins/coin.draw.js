import { loadImage } from "../header/scene.picture.js";
import { CELLS, FRAGMENT, VERTEX } from "./coin.glsl.js";

/**
 * Рисует монету на обычный холст. Все монеты рисует один холст WebGL2; без него видна плоская картинка.
 *
 * Рисунок — четыре квадрата CELLS × CELLS в ряд: лицо, высоты лица, оборот, высоты оборота.
 */

const FILES = '/images/profile/coins/';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * null — WebGL нет, ready возвращает false, пока шейдер собирается
 * @type {{ gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, ready: () => boolean, at: Record<string, WebGLUniformLocation> } | null | undefined}
 */
let stage;

/** @type {Map<string, { picture: CanvasImageSource | null, texture: WebGLTexture | null }>} */
const coins = new Map();

function program(gl) {
    const node = gl.createProgram();

    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(node, shader);
    }

    gl.linkProgram(node);
    return node;
}

/** Шейдер собирается в стороне: если спросить о нём раньше времени, страница замрёт */
function setup(gl, canvas) {
    const node = program(gl);
    const aside = gl.getExtension('KHR_parallel_shader_compile');
    const made = { gl, canvas, at: null, ready };

    function ready() {
        if (made.at) return true;
        if (aside && !gl.getProgramParameter(node, aside.COMPLETION_STATUS_KHR)) return false;

        if (!gl.getProgramParameter(node, gl.LINK_STATUS)) {
            if (!gl.isContextLost()) console.error('[coin]', gl.getProgramInfoLog(node));
            stage = null;
            return false;
        }

        gl.useProgram(node);
        gl.bindVertexArray(gl.createVertexArray());
        gl.enable(gl.SCISSOR_TEST);

        const names = ['R', 'l', 'rim', 't', 'off', 'ice', 'px', 'aa'];
        made.at = Object.fromEntries(names.map((x) => [x, gl.getUniformLocation(node, x)]));
        return true;
    }

    return made;
}

function start() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;

    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;

    canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        stage = null;
        for (const coin of coins.values()) coin.texture = null;
    });
    canvas.addEventListener('webglcontextrestored', () => { stage = setup(gl, canvas); });

    return setup(gl, canvas);
}

function find(file) {
    if (!coins.has(file)) {
        const coin = { picture: null, texture: null };
        coins.set(file, coin);

        loadImage(`${FILES}${file}.png`).then((image) => {
            // Не загрузился — в следующий раз попробуем снова
            if (!image) return coins.delete(file);
            coin.picture = image;
        });
    }

    return coins.get(file);
}

function upload(gl, picture) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return texture;
}

/** Без WebGL: лицо или оборот, сжатые по ширине на угол поворота */
function flat(context, size, picture, turn, off) {
    context.imageSmoothingEnabled = false;
    context.save();
    context.translate(size / 2, size / 2);
    context.scale(Math.max(.08, Math.abs(Math.cos(turn))), 1);
    context.beginPath();
    context.arc(0, 0, size * .455, 0, 7);
    context.clip();
    if (off) context.filter = 'grayscale(1) brightness(.5)';
    context.drawImage(picture, Math.cos(turn) < 0 ? CELLS * 2 : 0, 0, CELLS, CELLS, -size * .46, -size * .46, size * .92, size * .92);
    context.restore();
}

/**
 * @param {HTMLCanvasElement} target - квадратный холст
 * @param {string} file - имя рисунка
 * @param {import('./coin.data.js').TMetal} metal
 * @param {{ time: number, turn: number, tilt: number, light: [number, number], off: boolean }} view - turn и tilt в радианах, light — сдвиг света от −1 до 1
 * @returns {boolean} false — рисунок ещё не загружен
 */
export function drawCoin(target, file, metal, { time, turn, tilt, light, off }) {
    const coin = find(file);
    if (!coin.picture) return false;

    if (stage === undefined) stage = start();
    if (stage && !stage.ready()) return false;

    const size = target.width;
    const context = target.getContext('2d');
    context.clearRect(0, 0, size, size);

    if (!stage) {
        flat(context, size, coin.picture, turn, off);
        return true;
    }

    const { gl, canvas, at } = stage;
    if (size > canvas.width) canvas.width = canvas.height = size;

    coin.texture ??= upload(gl, coin.picture);
    gl.bindTexture(gl.TEXTURE_2D, coin.texture);
    gl.viewport(0, 0, size, size);
    gl.scissor(0, 0, size, size);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Из экрана в монету: обратный поворот, ось y вниз, как в рисунке
    const [a, b, c, d] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)];
    gl.uniformMatrix3fv(at.R, false, [a, 0, b, -b * d, -c, a * d, -b * c, d, a * c]);

    const sun = [-.5 + light[0] * .7, .62 - light[1] * .7, .78];
    const far = Math.hypot(...sun);
    gl.uniform3fv(at.l, sun.map((x) => x / far));
    gl.uniform3fv(at.rim, rgb(metal.rim).map((x) => x / 255));
    gl.uniform1f(at.t, time);
    gl.uniform1f(at.off, off ? 1 : 0);
    gl.uniform1f(at.ice, metal.ice ?? 0);
    gl.uniform1f(at.px, size / CELLS * 1.8);
    gl.uniform1i(at.aa, size > 420 ? 2 : 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    context.drawImage(canvas, 0, canvas.height - size, size, size, 0, 0, size, size);
    return true;
}
