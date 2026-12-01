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
