const SPRITE = '/images/install/sprite.svg';

/** Иконка из спрайта окна установки */
export const use = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="${SPRITE}#${id}"/></svg>`;

export const ICONS = [
    { id: 'classic', title: 'Классика', tint: '#2f6fe6', src: '/images/icons/logo-x192-o.png' },
    { id: 'night', title: 'Ночь', tint: '#274a86', src: '/images/install/icon-night.png' },
    { id: 'snow', title: 'Снег', tint: '#8ba6c9', src: '/images/install/icon-snow.png' },
    { id: 'cat', title: 'Кот', tint: '#5f9c48', src: '/images/install/icon-cat.png' },
    { id: 'gold', title: 'Золото', tint: '#b98f1e', src: '/images/install/icon-gold.png' }
];

export const NAMES = ['Tunime', 'Аниме', 'TUN'];

export const BARS = {
    ios: [
        { id: 'solid', title: 'С полосой' },
        { id: 'clear', title: 'Без полосы', soon: true }
    ],
    android: [
        { id: 'solid', title: 'Обычная' },
        { id: 'hide', title: 'Скрыть' }
    ]
};

export const TABS = ['Иконка', 'Строка', 'Подпись'];

const GLYPH = {
    'Камера': '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8.5 7 10 4.5h4L15.5 7"/>',
    'Фото': '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="9.5" r="1.2"/>',
    'Карты': '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    'Погода': '<circle cx="9" cy="9" r="3.5"/><path d="M9 2.5v1M2.5 9h1M4.4 4.4l.7.7M8 19h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9 2 2.5 2.5 0 0 0 0 5z"/>',
    'Часы': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    'Заметки': '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    'Календарь': '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    'Музыка': '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    'Почта': '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    'Файлы': '<path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'Здоровье': '<path d="M12 20s-8-5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20z"/>',
    'Книги': '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13C17 4 14 4.5 12 6zM12 6v13"/>',
    'Настройки': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    'Магазин': '<path d="M5 8h14l1 12H4zM9 8a3 3 0 0 1 6 0"/>',
    'Радио': '<circle cx="12" cy="12" r="2.5"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10"/>',
    'Телефон': '<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
    'Чаты': '<path d="M4 5h16v11H9l-5 4z"/>',
    'Браузер': '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>'
};

/** Рабочий стол: `*` — место Tunime */
const GRID = ['Камера', 'Фото', 'Карты', 'Погода', 'Часы', 'Заметки', 'Календарь', 'Музыка', 'Почта', '*', 'Файлы', 'Здоровье', 'Книги', 'Настройки', 'Магазин', 'Радио'];
const DOCK = ['Телефон', 'Чаты', 'Браузер', 'Музыка'];

const colX = (i) => 37.25 + 84.5 * (i % 4);
const poster = (n) => `style="background-image:var(--ti-p${n})"`;

const statusBar = `<div class="ti-sb"><span>9:41</span><span class="ti-sb-gl">`
    + `<svg style="width:20px" viewBox="0 0 20 13"><use href="${SPRITE}#sb-net"/></svg>`
    + `<svg style="width:18px" viewBox="0 0 18 13"><use href="${SPRITE}#sb-wifi"/></svg>`
    + `<svg style="width:27px" viewBox="0 0 28 13"><use href="${SPRITE}#sb-bat"/></svg>`
    + `</span></div>`;

const appIcon = (name, x, y, label = true) => `<div class="ti-ico" style="left:${x}px;top:${y}px">`
    + `<div class="ti-tile"><svg viewBox="0 0 24 24">${GLYPH[name]}</svg></div>${label ? `<em>${name}</em>` : ''}</div>`;

const home = `<div class="ti-layer ti-home">`
    + GRID.map((name, i) => {
        const x = colX(i), y = 92 + 98 * Math.floor(i / 4);
        return name === '*'
            ? `<div class="ti-ico ti-me" style="left:${x}px;top:${y}px"><div class="ti-tile"></div><em data-bind="name"></em></div>`
            : appIcon(name, x, y);
    }).join('')
    + `<div class="ti-dock"></div>${DOCK.map((name, i) => appIcon(name, colX(i), 743, false)).join('')}`
    + `${statusBar}<div class="ti-ind"></div></div>`;

const menu = `<div class="ti-mn"><i>${use('m-home')}</i><i>${use('m-search')}</i><i class="ti-pr">${use('m-play')}</i><i>${use('m-list')}</i><i>${use('m-user')}</i></div>`;

const head = `<div class="ti-hd"><div class="ti-ava"></div><div><b>Tunime</b><span>С возвращением</span></div>`
    + `<div class="ti-q"><i>${use('m-search')}</i><i>${use('m-bell')}</i></div></div>`;

const page = `<div class="ti-pg">${head}`
    + `<div class="ti-hero"><div class="ti-pic"></div><div class="ti-ctl"><div class="ti-pl">${use('m-play')}</div>`
    + `<div><b>Провожающая в последний путь Фрирен</b><span>Сериал · Madhouse</span></div></div></div>`
    + `<div class="ti-ttl">Новые</div><div class="ti-chips"><span>Все</span><span>Комедия</span><span>Фантастика</span><span>Ужасы</span></div>`
    + `<div class="ti-row"><i ${poster(1)}></i><i ${poster(5)}></i><i ${poster(3)}></i><i ${poster(2)}></i></div></div>`;

/** Телефон в предпросмотре: рабочий стол и приложение поверх него */
const device = `<div class="ti-dev" data-view="home">${home}`
    + `<div class="ti-layer ti-app"><div class="ti-amb"></div><div class="ti-strip"></div>${page}${menu}${statusBar}<div class="ti-ind"></div></div>`
    + `<div class="ti-cam"></div></div>`;

const close = (act, label) => `<button class="ti-x" type="button" data-act="${act}" aria-label="${label}">${use('g-x')}</button>`;

/** Варианты верха экрана iPhone (полоса с часами); вариант `soon` можно посмотреть, но не выбрать — поверх рисунок «скоро» */
const barOpts = BARS.ios.map((b) => `<button type="button" class="ti-opt ${b.id}${b.soon ? ' -soon' : ''}" data-act="bar" data-v="${b.id}">`
    + `<span class="ti-mini"><i></i></span><span class="ti-ot">${b.title}${b.soon ? '<small>Скоро</small>' : ''}</span>`
    + `${b.soon ? '<svg class="ti-sk" aria-hidden="true"></svg>' : ''}</button>`).join('');

const sheet = `<section class="ti-sheet" role="dialog" aria-modal="true" aria-labelledby="ti-title" tabindex="-1">`
    + `<div class="ti-grab"></div>`
    + `<div class="ti-sh"><b id="ti-title">Собери свой Tunime</b>${close('close', 'Закрыть')}</div>`
    + `<div class="ti-stage">${device}</div>`
    + `<div class="ti-tabs" role="tablist">${TABS.map((t, i) => `<button type="button" role="tab" data-act="tab" data-v="${i}">${t}</button>`).join('')}</div>`
    + `<div class="ti-tray">`
    + `<div><div class="ti-icons">${ICONS.map((i) => `<button type="button" data-act="icon" data-v="${i.id}"><i style="background-image:url(${i.src})"></i>${i.title}</button>`).join('')}</div></div>`
    + `<div><div class="ti-two">${barOpts}</div></div>`
    + `<div><div class="ti-names">${NAMES.map((n) => `<button type="button" class="ti-nm" data-act="name" data-v="${n}"><i></i>${n}</button>`).join('')}</div></div>`
    + `</div>`
    + `<button class="ti-cta" type="button" data-act="install" data-bind="cta"></button>`
    + `</section>`;

const step = (icon, text, small = '', cls = '') => `<li class="${cls}"><i>${use(icon, icon === 'g-dots' ? 'f' : '')}</i><span>${text}${small ? `<small>${small}</small>` : ''}</span></li>`;

const guide = `<section class="ti-guide" role="dialog" aria-labelledby="ti-guide-name">`
    + `<div class="ti-tail"></div>`
    + `<div class="ti-gh"><div class="ti-im"></div><div><b id="ti-guide-name" data-bind="name"></b><span data-bind="guideSub"></span></div>${close('setup', 'Назад к настройке')}</div>`
    + `<ol class="ti-gs ti-g-safari">`
    + step('g-page', 'Нажми кнопку слева от адреса', 'Внизу, рядом со стрелкой «Назад»', 'now')
    + step('g-share', 'Выбери «Поделиться»')
    + step('g-add', 'Выбери «Добавить на экран „Домой“»', 'Может быть ниже, список прокручивается')
    + `</ol>`
    + `<ol class="ti-gs ti-g-tg">`
    + step('g-dots', 'Нажми «•••» вверху справа', '', 'now')
    + step('g-compass', 'Выбери «Открыть в Safari»', 'Иконка и остальное сохранятся')
    + `</ol>`
    + `<ol class="ti-gs ti-g-inapp">`
    + step('g-dots', 'Открой меню этой страницы', '', 'now')
    + step('g-compass', 'Выбери «Открыть в Safari»', 'Или скопируй ссылку и вставь её в Safari')
    + `</ol>`
    + `<button class="ti-cp" type="button" data-act="copy">Скопировать ссылку</button>`
    + `</section>`;

export const markup = `<div class="ti-scrim" data-act="scrim"></div>${sheet}${guide}`;
