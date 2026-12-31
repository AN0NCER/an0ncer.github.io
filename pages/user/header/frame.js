import { BOX, HALF } from "./paint.js";

/**
 * Рамка аватара на странице: два холста, один позади аватара, другой поверх.
 */

/** Рисунки и код рамок большие: загружается только нужный вид */
const kinds = {
    drawn: async () => (await import('./frame.drawn.js')).DrawnFrame,
    volume: async () => (await import('./frame.volume.js')).VolumeFrame
};

/** Объёмные рамки выступают за аватар сильнее рисованных */
export const isVolume = (kind) => kind.startsWith('v');

/**
 * @param {HTMLElement} host - аватар
 * @param {{ frame: string, shape: 'rom' | 'round' | 'sq', colors: [string, string] }} look
 * @param {boolean} calm - без движения: один готовый кадр
 * @returns {Promise<{ frame: (dt: number) => void, recolor: (colors: [string, string]) => void, remove: () => void }>}
 */
export async function openFrame(host, { frame: kind, shape, colors }, calm) {
    const Kind = await (isVolume(kind) ? kinds.volume : kinds.drawn)();
    const frame = Object.assign(new Kind(kind, shape), { calm });

    const [back, front] = ['-back', '-front'].map((side) => {
        const canvas = document.createElement('canvas');
        canvas.className = `frame ${side}`;
        canvas.style.width = `${HALF * 200 / BOX[shape][0]}%`;
        host.append(canvas);
        return canvas;
    });
    const contexts = [back, front].map((canvas) => canvas.getContext('2d'));

    let measured = 0;
    let size = 0;
    let still = false;

    /** Размер аватара зависит от экрана; место нужно, чтобы поворачиваться к указателю */
    const measure = () => {
        const box = host.getBoundingClientRect();
        const next = Math.round(front.offsetWidth * Math.min(2, devicePixelRatio || 1));

        frame.at = [box.left + box.width / 2, box.top + box.height / 2];
        if (next === size) return;

        size = frame.size = next;
        for (const canvas of [back, front]) canvas.width = canvas.height = size;
        still = false;
    };

    const clear = () => {
        const unit = size / HALF / 2;
        for (const g of contexts) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.clearRect(0, 0, size, size);
            g.setTransform(unit, 0, 0, unit, size / 2, size / 2);
        }
    };

    return {
        /** @param {number} dt - миллисекунды с прошлого кадра */
        frame(dt) {
            if (measured++ % 12 === 0) measure();
            if (!size || calm && still) return;

            // Один кадр без движения: частицы успевают разлететься
            for (let i = 0; i < (calm ? 50 : 1); i++) {
                clear();
                frame.draw(...contexts, calm ? 30 : dt, colors);
            }

            still = frame.ready;
            if (frame.ready) host.classList.add('-framed');
        },

        recolor(next) {
            colors = next;
            still = false;
        },

        remove() {
            back.remove();
            front.remove();
            host.classList.remove('-framed');
        }
    };
}
