/**
 * Капсула в нижней панели окна сменяется другой: меняет ширину, содержимое появляется по очереди.
 */

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Капсулы уже переключены: `from` скрыта, `to` показана
 * @param {HTMLElement} from
 * @param {HTMLElement} to
 * @param {number} width - ширина прежней капсулы, пока она была видна
 */
export function swapCapsule(from, to, width) {
    from.classList.remove('-swap', '-morph');

    // Окно скрыто или анимации отключены
    if (!width || calm.matches) return;

    to.classList.add('-swap', '-morph');

    const morph = to.animate({ width: [`${width}px`, `${to.offsetWidth}px`] }, { duration: 280, easing: 'cubic-bezier(.3, 1.35, .5, 1)' });
    morph.onfinish = morph.oncancel = () => to.classList.remove('-morph');
}
