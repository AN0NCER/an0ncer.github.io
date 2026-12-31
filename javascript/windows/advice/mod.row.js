import { OAuth } from "/javascript/core/main.core.js";
import { advicesOf } from "/javascript/modules/tun.advice.js";
import { el } from "/javascript/modules/tun.dom.js";
import { framesOf, pickShot } from "/javascript/modules/tun.frames.js";

/**
 * Кнопка под оценкой в окне «Аниме» (просмотр и список): посоветовать его другим. Появляется с высокой
 * оценкой; уже отданный совет виден при любой.
 */

/** С какой оценки предлагать */
const FROM = 8;

const PATHS = {
    say: 'M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6.5l-4.7 3.6A.9.9 0 0 1 6.4 20.9V18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm7 12.2c3-1.9 4.6-3.5 4.6-5.3A2.4 2.4 0 0 0 12 8.5a2.4 2.4 0 0 0-4.6 1.4c0 1.8 1.6 3.4 4.6 5.3Z',
    next: 'M8.7 4.3 6.5 6.5 12 12l-5.5 5.5 2.2 2.2L16.400 12z'
};

const icon = (name) => {
    const holder = document.createElement('template');
    holder.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${PATHS[name]}"/></svg>`;
    return holder.content.firstChild;
};

/**
 * @param {HTMLElement} host
 * @param {() => { id: number, title: string, poster: string | null }} about - какое это аниме
 */
export function adviceRow(host, about) {
    let score = 0;
    let advices = null;
    let offs = [];
    let framed = false;
    let opening = false;

    const pic = el('span', { className: 'rcm-ico' });
    const title = el('b');
    const text = el('span');
    const button = el('button', { type: 'button', className: 'rcm-go' }, pic, el('span', { className: 'rcm-text' }, title, text), icon('next'));

    button.dataset.lock = '';
    button.addEventListener('click', open);
    host.replaceChildren(el('div', { className: 'rcm-in' }, button));

    /** Картинка совета: кадр есть только у последнего */
    function image(id, last) {
        if (!last || last.shot === 0) return { src: about().poster, poster: true };

        if (!framed) {
            framed = true;
            offs.push(framesOf(id).watch(draw));
        }

        const { data, error } = framesOf(id);
        const shot = data && pickShot(data, last.shot);

        if (shot) return { src: shot.thumb, poster: false };
        return { src: data || error ? about().poster : null, poster: true };
    }

    function draw() {
        const { id } = about();
        const list = advices?.data;
        const given = list?.find((x) => x.id === id);
        // Пока советы неизвестны, неизвестно и что написать на кнопке
        const on = !!list && (!!given || score >= FROM);

        host.classList.toggle('-on', on);
        host.inert = !on;
        // Уходящая кнопка сворачивается с прежним содержимым
        if (!on) return;

        title.textContent = given ? 'Твоя рекомендация' : 'Порекомендовать другим';
        text.textContent = given ? given.comment || 'Уже в твоём профиле' : 'Появится в твоём профиле';

        const { src, poster } = given ? image(id, list[0] === given ? given : null) : { src: '', poster: false };
        if (pic.dataset.src === String(src)) return;

        pic.dataset.src = String(src);
        pic.classList.toggle('-poster', poster);
        pic.replaceChildren(...src ? [el('img', { src, alt: '', decoding: 'async' })] : given ? [] : [icon('say')]);
    }

    function stop() {
        for (const off of offs) off();
        offs = [];
        framed = false;
    }

    async function open() {
        if (opening) return;

        opening = true;
        button.setAttribute('aria-busy', 'true');

        try {
            const { openAdvice } = await import("./win.advice.js");
            await openAdvice({ ...about(), score });
        } catch (err) {
            console.error('[advice]', err);
        } finally {
            opening = false;
            button.removeAttribute('aria-busy');
        }
    }

    return {
        /** @param {number} value - текущая оценка */
        rate(value) {
            score = value;
            draw();
        },

        /** Окно открыли или показали в нём другое аниме */
        show() {
            stop();
            if (!OAuth.user?.id) return;

            advices = advicesOf(String(OAuth.user.id));
            offs.push(advices.watch(draw));
        },

        /** Окно закрыли */
        hide: stop
    };
}
