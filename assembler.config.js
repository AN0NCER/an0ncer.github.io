module.exports = {
    source: 'fs',

    exclude: [
        // служебное
        '.github',
        '.vscode',
        '.idea',
        '.gitignore',
        'jsconfig.json',
        'google4872c7a58bf12d22.html',

        // исходники и документы
        '*.scss',
        '*.md',
        '*.xml',

        // страницы аниме и типы не кешируются
        'javascript/pages/anime',
        'javascript/types',

        // окно установки на экран «Домой»: нужно только в браузере
        'javascript/modules/tun.install.js',
        'javascript/modules/install',
        'style/css/pop.install.css',
        'images/install',

        // ключ авторизации вставляют только на тестовом адресе
        'pages/login/windows/win.key.js',
        'pages/login/styles/css/win.key.css',

        // рамки аватара и шрифты ника: сохраняются, когда их впервые открыли
        'images/profile',
        'style/fonts/nick',
    ],

    include: [
        'javascript/pages/anime/default.js',
    ],

    hashLength: { file: 8, build: 5 },

    targets: [
        { file: 'sw.js', inject: ['files', 'hash'] },
    ],

    version: { bump: 'none' },
};
