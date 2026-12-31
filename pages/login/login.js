import { Main } from "/javascript/core/main.core.js";
import { Hub } from "/javascript/core/hub.core.js";
import { arrived, isDev, linkToShikimori, signIn } from "./modules/mod.auth.js";
import { createBoot } from "./modules/mod.boot.js";
import { createSay } from "./modules/mod.say.js";
import { Scene } from "./modules/mod.scene.js";
import { createView } from "./modules/mod.view.js";

/**
 * Страница входа (login.html). Вошедшего отправляет в профиль.
 * С Shikimori возвращаются с ?code= (разрешил доступ) или ?error= (отменил).
 */

/** Дольше этого загрузка с хлопушкой не держится, мс */
const BOOT_LIMIT = 6000;
/** Сколько показывать приветствие: страница за это время заливается цветом, мс */
const HELLO = 1600;

const page = document.querySelector('.login');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const say = createSay(page.querySelector('.say'), { calm });
const scene = new Scene(page.querySelector('.scene'), { panel: page.querySelector('.panel'), calm, onlayout: say.place });
const view = createView(page, scene);
const boot = createBoot(page, scene, say.pop);

const picture = scene.load('/images/img.login.webp');

if (arrived.code) enter(arrived.code);
else {
    view.show(arrived.error ? 'deny' : navigator.onLine ? 'prep' : 'offline');
    welcome();
}

page.querySelector('.button.-main').addEventListener('click', openShikimori);
addEventListener('offline', () => ['idle', 'prep'].includes(view.state) && view.show('offline'));
addEventListener('online', () => view.state === 'offline' && view.show('idle'));
// Вернулись кнопкой «назад» с Shikimori: страница осталась с колёсиком на кнопке
addEventListener('pageshow', (e) => e.persisted && view.state === 'open' && view.show('idle'));

/** Дождаться хаба: вошедшего — в профиль, остальным открыть страницу */
function welcome() {
    let inside = false;

    const known = new Promise((resolve) => Main((logged) => {
        inside = logged;
        if (logged) return location.replace('/user.html');
        resolve();
    }, { beforeInit: Hub.onInit() }));

    const limit = new Promise((resolve) => setTimeout(resolve, BOOT_LIMIT));

    Promise.race([Promise.all([known, picture]), limit]).then(() => {
        if (inside) return;
        if (view.state === 'prep') view.show('idle');
        boot.ready();
    });
}

async function openShikimori() {
    if (isDev) return askKey();

    view.show('open');

    try {
        const link = await linkToShikimori();
        if (view.state === 'open') location.assign(link);
    } catch (err) {
        view.show(err.state ?? 'down');
    }
}

/** На тестовый адрес Shikimori не возвращает: ключ вставляют в окне */
async function askKey() {
    const { openKey } = await import("./windows/win.key.js");
    const key = await openKey();
    if (key) enter(key);
}

async function enter(code) {
    view.show('enter');

    try {
        const user = await signIn(code);
        view.show('done', user);
        setTimeout(() => location.replace('/user.html'), HELLO);
    } catch (err) {
        view.show(err.state ?? 'deny');
    }
}
