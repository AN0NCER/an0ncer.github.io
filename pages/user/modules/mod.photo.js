/**
 * Картинка с устройства: уменьшается и сжимается до отправки. Заодно из неё пропадает всё лишнее, в том числе место съёмки.
 */

/** Столько принимает сервер */
const SIZE_MAX = 1024 * 1024;

const QUALITY = [.88, .78, .66, .54];

/** Самая большая картинка, которая ещё пригодится: ширина и высота */
const LIMITS = { header: [1920, 2400], avatar: [1200, 1600] };

/** Прозрачное становится цветом страницы */
const BACK = '#101318';

/**
 * Человек выбирает файл
 * @returns {Promise<File | null>} null — передумал
 */
export const pickFile = () => new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;

    const done = () => { input.remove(); resolve(input.files[0] ?? null); };
    input.addEventListener('change', done);
    input.addEventListener('cancel', done);

    // Safari не присылает событий от поля, которого нет на странице
    document.body.append(input);
    input.click();
});

const load = (src) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Этот файл не открылся как картинка. Выберите другой: подойдут JPEG, PNG и WebP.'));
    image.src = src;
});

/**
 * @param {File} file
 * @param {'header' | 'avatar'} kind
 * @returns {Promise<Blob>} JPEG не больше 1 МБ; исключение — с текстом для человека
 */
export async function shrink(file, kind) {
    const src = URL.createObjectURL(file);

    try {
        const image = await load(src);
        const { naturalWidth: w, naturalHeight: h } = image;
        const [maxW, maxH] = LIMITS[kind];
        const canvas = document.createElement('canvas');
        const g = canvas.getContext('2d');

        for (let scale = Math.min(1, maxW / w, maxH / h); scale > .01; scale *= .75) {
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            g.fillStyle = BACK;
            g.fillRect(0, 0, canvas.width, canvas.height);
            g.drawImage(image, 0, 0, canvas.width, canvas.height);

            for (const quality of QUALITY) {
                const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
                if (blob && blob.size <= SIZE_MAX) return blob;
            }
        }

        throw new Error('Эту картинку не получилось уменьшить. Выберите другую.');
    } finally {
        URL.revokeObjectURL(src);
    }
}
