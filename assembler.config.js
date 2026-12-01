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
