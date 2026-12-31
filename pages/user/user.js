import { Main, OAuth } from "/javascript/core/main.core.js";
import { TMenu } from "/javascript/core/menu.core.js";
import { TScrollbar } from "/javascript/modules/tun.scrollbar.js";
import { renderHeader } from "./header/header.js";
import { renderBlocks } from "./modules/mod.blocks.js";
import { renderFailure } from "./modules/mod.plain.js";
import { profileSource } from "./modules/mod.source.js";

/**
 * Страница пользователя: user.html — свой профиль (нужен вход), user.html?id=1 — чужой.
 */

const ID = new URLSearchParams(location.search).get('id');

const host = document.querySelector('main');

TMenu.init();
TScrollbar();

Main((logged) => {
    const viewer = logged && OAuth.user?.id ? String(OAuth.user.id) : null;
    const uid = ID ?? viewer;

    // Вошёл, но узнать, кто это, не получилось: на вход отправлять незачем
    if (uid === null) return logged ? message('Нет связи. Откройте страницу ещё раз.') : location.replace('/login.html');

    if (!/^[1-9]\d{0,9}$/.test(uid)) return message('Такого пользователя нет.');

    const source = profileSource(uid, viewer);

    const header = renderHeader(host, source, {
        uid,
        onEdit: () => import('./windows/win.look.js').then(({ openLook }) => openLook(source, header)),
        onReport: () => import('./windows/win.report.js').then(({ openReport }) => openReport(source))
    });
    renderFailure(host, source);
    renderBlocks(host, source, header.below);
});

function message(text) {
    const node = document.createElement('p');
    node.textContent = text;
    host.replaceChildren(node);
}
