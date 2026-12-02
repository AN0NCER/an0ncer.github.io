const key = 'application_installed';

const standalone = navigator.standalone === true
    || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

/** Код выбора из адреса запуска: `?pwa=иконка.строка.номер подписи` */
const code = standalone ? new URLSearchParams(location.search).get('pwa') : null;

let app = JSON.parse(localStorage.getItem(key)) || {
    installed: false,
    date: ''
};

(() => {
    console.log(`[service] - App Installing`);
    if (code && app.code !== code) {
        app.code = code;
        localStorage.setItem(key, JSON.stringify(app));
    }

    if (!app.installed && (window.location.href.match('/?mode=standalone') || code)) {
        app.installed = true;
        app.date = new Date().toISOString();
        localStorage.setItem(key, JSON.stringify(app));
        window.location.href = 'login.html';
    }
})();
