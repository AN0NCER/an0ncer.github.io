/**
 * Соты: сколько ромбиков в ряду и какого размера. Чётные ряды короче на один и сдвинуты на половину.
 */

/** Сколько помещается в несколько рядов */
const capacity = (columns, rows) => rows * columns - Math.floor(rows / 2);

/**
 * @param {number} width - ширина места
 * @param {number} count - сколько ячеек нужно
 * @param {{ all: boolean, narrow: boolean, gap: number }} options - all: показать все, иначе не больше трёх рядов
 * @returns {{ columns: number, size: number, fits: number }}
 */
export function hive(width, count, { all, narrow, gap }) {
    const [least, most] = narrow ? [64, 110] : width < 640 ? [84, 130] : width < 1400 ? [128, 160] : [160, 200];
    const max = Math.max(3, Math.floor((width + gap) / (least + gap)));

    let columns = max;
    if (!narrow) {
        // Меньше рядов — если хватает ширины
        for (const rows of [2, 3]) {
            let n = 3;
            while (n < max && capacity(n, rows) < count) n++;
            if (capacity(n, rows) >= count) {
                columns = n;
                break;
            }
        }
    }

    return {
        columns,
        size: Math.floor(Math.min(most, (width - gap * (columns - 1)) / columns)),
        fits: all ? Infinity : capacity(columns, 3)
    };
}
