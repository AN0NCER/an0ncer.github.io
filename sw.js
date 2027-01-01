const version = /*@asm:version*/'3.5.1'/*@asm*/;
const hash = /*@asm:hash*/"62ee5"/*@asm*/;

const cacheName = `pwa-tunime-${hash}-v${version}`;
const cachePrefix = 'pwa-tunime-';

/**
 * Файлы, которые нужны не всем: сохраняются, когда их впервые открыли, и остаются после обновления.
 * Новая версия файла — новое имя
 */
const mediaCache = 'tunime-media';
const mediaPaths = ['/images/profile/', '/style/fonts/nick/'];

/**
 * Список файлов app shell.
 * Формат: { path: string, hash: string, size: number }
 * @type {[{path:string, hash:string, size:number}]}
 */
const appShellFilesToCache = [
    // @asm:files:begin
    // Директория: /
    { path: "/404.html", hash: "44925597", size: 2428 },
    { path: "/404a.html", hash: "17a54130", size: 17883 },
    { path: "/collections.html", hash: "6a013621", size: 28257 },
    { path: "/downloads.html", hash: "ae8dfe0b", size: 20061 },
    { path: "/dubs.html", hash: "4a490669", size: 14597 },
    { path: "/index.html", hash: "3c94ca80", size: 32085 },
    { path: "/list.html", hash: "881294bd", size: 63846 },
    { path: "/login.html", hash: "da59c072", size: 20890 },
    { path: "/manifest.json", hash: "85d58cdf", size: 874 },
    { path: "/search.html", hash: "43782d3c", size: 23590 },
    { path: "/settings.html", hash: "d2abafea", size: 13411 },
    { path: "/studio.html", hash: "8d88cc39", size: 19550 },
    { path: "/tplayer.html", hash: "aedc4dfc", size: 21598 },
    { path: "/user.html", hash: "ec3d9927", size: 7025 },
    { path: "/watch.html", hash: "80d9c22e", size: 111229 },
    // Директория: /images
    { path: "/images/ava.webp", hash: "741c9c83", size: 74142 },
    { path: "/images/collections.png", hash: "abeaf397", size: 75664 },
    { path: "/images/empty.list.anime.png", hash: "f0ab0955", size: 24076 },
    { path: "/images/endlist.png", hash: "8e1c0799", size: 4290 },
    { path: "/images/error-trailers.webp", hash: "36d223a1", size: 10298 },
    { path: "/images/icon-web.png", hash: "c1a17f41", size: 3169 },
    { path: "/images/img.404a.webp", hash: "54eff25f", size: 56816 },
    { path: "/images/img.login.webp", hash: "3d0f58d3", size: 74090 },
    { path: "/images/noanime.png", hash: "0869213b", size: 2361 },
    { path: "/images/og-image.webp", hash: "96891569", size: 134674 },
    { path: "/images/player-icon.png", hash: "31250187", size: 3445 },
    { path: "/images/popup.webp", hash: "266f5957", size: 3092 },
    { path: "/images/preview-image.png", hash: "0d5298d7", size: 803164 },
    { path: "/images/tun-card.png", hash: "675f5bbf", size: 171908 },
    { path: "/images/verify.action.png", hash: "c1d7bfdc", size: 521144 },
    // Директория: /images/icons
    { path: "/images/icons/logo-x192-b.png", hash: "96e7fe80", size: 18615 },
    { path: "/images/icons/logo-x192-o.png", hash: "f27f6c07", size: 12924 },
    { path: "/images/icons/logo-x256-b.png", hash: "92ed71f9", size: 29763 },
    { path: "/images/icons/logo-x256-o.png", hash: "b2a1c936", size: 21414 },
    { path: "/images/icons/logo-x384-b.png", hash: "41ddf8d4", size: 69646 },
    { path: "/images/icons/logo-x384-o.png", hash: "a7f1dd25", size: 58006 },
    { path: "/images/icons/logo-x512-b.png", hash: "e70c0536", size: 135614 },
    { path: "/images/icons/logo-x512-o.png", hash: "3417a929", size: 122751 },
    { path: "/images/icons/manifest-b.json", hash: "12b98e43", size: 896 },
    { path: "/images/icons/manifest-o.json", hash: "d8853c50", size: 891 },
    // Директория: /images/seasons
    { path: "/images/seasons/autum.webp", hash: "8ac71ff3", size: 56080 },
    { path: "/images/seasons/spring.webp", hash: "7c13fce9", size: 40542 },
    { path: "/images/seasons/summer.webp", hash: "63c65474", size: 18738 },
    { path: "/images/seasons/winter.webp", hash: "37d2439f", size: 92478 },
    // Директория: /images/settings
    { path: "/images/settings/set.blue.plr.png", hash: "0d795c91", size: 18124 },
    { path: "/images/settings/set.default.plr.png", hash: "40764d97", size: 17163 },
    { path: "/images/settings/set.menu.default.png", hash: "67abfc9c", size: 62970 },
    { path: "/images/settings/set.quality.360.png", hash: "2b6134b7", size: 322374 },
    { path: "/images/settings/set.quality.480.png", hash: "10af8c2e", size: 339329 },
    { path: "/images/settings/set.quality.720.png", hash: "c1e7f6b1", size: 369627 },
    // Директория: /javascript
    { path: "/javascript/parametrs.js", hash: "5a6eb6f2", size: 8432 },
    // Директория: /javascript/auto
    { path: "/javascript/auto/download_a.js", hash: "7c6b60bd", size: 6866 },
    // Директория: /javascript/core
    { path: "/javascript/core/hub.core.js", hash: "c2e62d64", size: 40668 },
    { path: "/javascript/core/main.core.js", hash: "482d64f5", size: 15727 },
    { path: "/javascript/core/menu.core.js", hash: "6053760f", size: 20564 },
    { path: "/javascript/core/menu.help.js", hash: "ac306d2d", size: 7940 },
    { path: "/javascript/core/pwa.core.js", hash: "5399b0fc", size: 25613 },
    { path: "/javascript/core/window.core.js", hash: "be496861", size: 8548 },
    // Директория: /javascript/core/sheet
    { path: "/javascript/core/sheet/sheet.config.js", hash: "b1a9366a", size: 2748 },
    { path: "/javascript/core/sheet/sheet.core.js", hash: "2e143b76", size: 26850 },
    { path: "/javascript/core/sheet/sheet.js", hash: "40e6a251", size: 747 },
    { path: "/javascript/core/sheet/sheet.module.js", hash: "6eba0739", size: 3739 },
    { path: "/javascript/core/sheet/sheet.motion.js", hash: "9617b3cb", size: 2831 },
    { path: "/javascript/core/sheet/sheet.stack.js", hash: "f58dd44a", size: 4194 },
    { path: "/javascript/core/sheet/sheet.view.js", hash: "cce33025", size: 3047 },
    // Директория: /javascript/core/sheet/modules
    { path: "/javascript/core/sheet/modules/sm.backdrop.js", hash: "df5e7cb4", size: 2263 },
    { path: "/javascript/core/sheet/modules/sm.corners.js", hash: "92323fe9", size: 3659 },
    { path: "/javascript/core/sheet/modules/sm.desk.js", hash: "977aa4c8", size: 4563 },
    { path: "/javascript/core/sheet/modules/sm.drag.js", hash: "cb81f36b", size: 15764 },
    { path: "/javascript/core/sheet/modules/sm.haptic.js", hash: "274ad8ef", size: 2129 },
    { path: "/javascript/core/sheet/modules/sm.head.js", hash: "3a29e54e", size: 4378 },
    { path: "/javascript/core/sheet/modules/sm.history.js", hash: "21cacf32", size: 5704 },
    { path: "/javascript/core/sheet/modules/sm.keyboard.js", hash: "9918478a", size: 3851 },
    { path: "/javascript/core/sheet/modules/sm.land.js", hash: "fef3ab29", size: 3663 },
    { path: "/javascript/core/sheet/modules/sm.pageback.js", hash: "57947d0f", size: 4413 },
    { path: "/javascript/core/sheet/modules/sm.swipe.js", hash: "49a6e443", size: 5108 },
    // Директория: /javascript/library
    { path: "/javascript/library/anime.esm.min.js", hash: "ef3a1e3c", size: 92254 },
    { path: "/javascript/library/anime.min.js", hash: "281f8cf6", size: 17748 },
    { path: "/javascript/library/hls.esm.js", hash: "09e58f20", size: 386258 },
    { path: "/javascript/library/hls.js", hash: "82cb8ef5", size: 1040662 },
    { path: "/javascript/library/jqery.min.js", hash: "9c4c5226", size: 89664 },
    { path: "/javascript/library/md5.wasm.min.js", hash: "534ca617", size: 10080 },
    { path: "/javascript/library/swiper-bundle.min.js", hash: "633ecc16", size: 143645 },
    { path: "/javascript/library/tmpl.lib.js", hash: "d0a364f4", size: 7551 },
    // Директория: /javascript/modules
    { path: "/javascript/modules/AnimeCard.js", hash: "9bdbfe00", size: 7627 },
    { path: "/javascript/modules/EventTools.js", hash: "99abdfe2", size: 7019 },
    { path: "/javascript/modules/Popup.js", hash: "7dd4ec65", size: 1471 },
    { path: "/javascript/modules/Settings.js", hash: "5f42e081", size: 327 },
    { path: "/javascript/modules/TDatabase.js", hash: "d7bece74", size: 9882 },
    { path: "/javascript/modules/TDownload.js", hash: "8ab397d8", size: 50152 },
    { path: "/javascript/modules/Windows.js", hash: "c98d1c47", size: 3866 },
    { path: "/javascript/modules/api.jikan.js", hash: "f92e0d04", size: 7177 },
    { path: "/javascript/modules/api.kodik.js", hash: "0e0a4ee0", size: 1681 },
    { path: "/javascript/modules/api.rip.js", hash: "0fb97bee", size: 3720 },
    { path: "/javascript/modules/api.shiki.js", hash: "ed2783f7", size: 16222 },
    { path: "/javascript/modules/api.tunime.js", hash: "eccc76df", size: 20279 },
    { path: "/javascript/modules/functions.js", hash: "190f522f", size: 18262 },
    { path: "/javascript/modules/shiki.query.js", hash: "ca311fc6", size: 1443 },
    { path: "/javascript/modules/shiki.queue.js", hash: "917e3815", size: 4831 },
    { path: "/javascript/modules/tun.advice.js", hash: "7e23b33b", size: 5457 },
    { path: "/javascript/modules/tun.animate.js", hash: "969c5a0a", size: 3711 },
    { path: "/javascript/modules/tun.cache.js", hash: "b9e8c7d7", size: 4006 },
    { path: "/javascript/modules/tun.capsule.js", hash: "4fec5803", size: 979 },
    { path: "/javascript/modules/tun.collections.js", hash: "635c9e1b", size: 51494 },
    { path: "/javascript/modules/tun.dom.js", hash: "a7703f22", size: 347 },
    { path: "/javascript/modules/tun.events.js", hash: "0e45b5a0", size: 3944 },
    { path: "/javascript/modules/tun.favorites.js", hash: "369ed08a", size: 2018 },
    { path: "/javascript/modules/tun.frames.js", hash: "d7d8d513", size: 2342 },
    { path: "/javascript/modules/tun.friends.js", hash: "f2553489", size: 4262 },
    { path: "/javascript/modules/tun.hidden.js", hash: "a2b3abaa", size: 3072 },
    { path: "/javascript/modules/tun.island.js", hash: "52040a6f", size: 17009 },
    { path: "/javascript/modules/tun.lane.js", hash: "8329cb74", size: 1411 },
    { path: "/javascript/modules/tun.notification.js", hash: "aa1a277e", size: 9993 },
    { path: "/javascript/modules/tun.popup.js", hash: "98f5858c", size: 6448 },
    { path: "/javascript/modules/tun.profile.js", hash: "7c5b472f", size: 2809 },
    { path: "/javascript/modules/tun.resource.js", hash: "81d61723", size: 10889 },
    { path: "/javascript/modules/tun.scrollbar.js", hash: "747e5524", size: 9591 },
    { path: "/javascript/modules/tun.template.js", hash: "f818d667", size: 5289 },
    { path: "/javascript/modules/tun.update.js", hash: "f06f1326", size: 23009 },
    { path: "/javascript/modules/tun.verify.js", hash: "39519389", size: 4385 },
    { path: "/javascript/modules/win.module.js", hash: "c020a605", size: 6836 },
    // Директория: /javascript/modules/dubs
    { path: "/javascript/modules/dubs/api.dubs.js", hash: "3cad6d1b", size: 12192 },
    { path: "/javascript/modules/dubs/dubs.favorites.js", hash: "8d3be679", size: 10873 },
    { path: "/javascript/modules/dubs/dubs.format.js", hash: "6e1b5fb2", size: 3461 },
    { path: "/javascript/modules/dubs/dubs.sticky.js", hash: "185a9a24", size: 1051 },
    // Директория: /javascript/pages
    { path: "/javascript/pages/collections.js", hash: "e1c65d4b", size: 12377 },
    { path: "/javascript/pages/downloads.js", hash: "5b0d0b52", size: 3006 },
    { path: "/javascript/pages/index.js", hash: "d8c3fb2d", size: 2524 },
    { path: "/javascript/pages/list.js", hash: "52cca806", size: 562 },
    { path: "/javascript/pages/player.js", hash: "cb42ed19", size: 5913 },
    { path: "/javascript/pages/search.js", hash: "5af04572", size: 6397 },
    { path: "/javascript/pages/settings.js", hash: "663d10d8", size: 33359 },
    { path: "/javascript/pages/tplayer.js", hash: "829e9d41", size: 4352 },
    { path: "/javascript/pages/watch.js", hash: "f2c805e4", size: 13905 },
    // Директория: /javascript/pages/anime
    { path: "/javascript/pages/anime/default.js", hash: "0f3afb00", size: 1921 },
    // Директория: /javascript/pages/collections
    { path: "/javascript/pages/collections/mod.create.js", hash: "7a40a1c4", size: 1856 },
    { path: "/javascript/pages/collections/mod.filter.js", hash: "9a0b2f21", size: 5671 },
    { path: "/javascript/pages/collections/mod.header.js", hash: "c4419af8", size: 15141 },
    { path: "/javascript/pages/collections/mod.page.header.js", hash: "682f7dae", size: 5067 },
    { path: "/javascript/pages/collections/mod.preview.js", hash: "a6901729", size: 3380 },
    { path: "/javascript/pages/collections/mod.render.js", hash: "db779cc0", size: 12724 },
    { path: "/javascript/pages/collections/mod.search.js", hash: "40a2901e", size: 6820 },
    // Директория: /javascript/pages/downloads
    { path: "/javascript/pages/downloads/mod_manager.js", hash: "a57ec467", size: 19071 },
    { path: "/javascript/pages/downloads/mod_player.js", hash: "c60e89dc", size: 25487 },
    { path: "/javascript/pages/downloads/mod_utils.js", hash: "c3fa4e72", size: 1426 },
    { path: "/javascript/pages/downloads/mod_voice.js", hash: "47c79758", size: 7387 },
    // Директория: /javascript/pages/index
    { path: "/javascript/pages/index/mod_account.js", hash: "4513ca1d", size: 3811 },
    { path: "/javascript/pages/index/mod_animes.js", hash: "830c1152", size: 4975 },
    { path: "/javascript/pages/index/mod_github.js", hash: "14845ba3", size: 3769 },
    { path: "/javascript/pages/index/mod_history_watch.js", hash: "49d95404", size: 5552 },
    { path: "/javascript/pages/index/mod_notify.js", hash: "7500fb78", size: 19220 },
    { path: "/javascript/pages/index/mod_trailers.js", hash: "8b8a3efd", size: 12522 },
    { path: "/javascript/pages/index/mod_trailers_animation.js", hash: "4fb6ce54", size: 2092 },
    { path: "/javascript/pages/index/mod_update.js", hash: "6c233411", size: 34683 },
    { path: "/javascript/pages/index/mod_window.js", hash: "fc9bd881", size: 1521 },
    // Директория: /javascript/pages/list
    { path: "/javascript/pages/list/mod.collections.js", hash: "c53ed4fd", size: 12572 },
    { path: "/javascript/pages/list/mod.hidden.js", hash: "d9e155b8", size: 7043 },
    { path: "/javascript/pages/list/mod_alist.js", hash: "7f708503", size: 14785 },
    { path: "/javascript/pages/list/mod_carousel.js", hash: "270cc341", size: 2460 },
    { path: "/javascript/pages/list/mod_core.js", hash: "f4873295", size: 13717 },
    { path: "/javascript/pages/list/mod_filter.js", hash: "f6243f8d", size: 3320 },
    { path: "/javascript/pages/list/mod_html.js", hash: "7cb6a276", size: 6431 },
    { path: "/javascript/pages/list/mod_search.js", hash: "8476890a", size: 8530 },
    { path: "/javascript/pages/list/mod_ui.js", hash: "45aff9ad", size: 4180 },
    // Директория: /javascript/pages/list/mod.rate
    { path: "/javascript/pages/list/mod.rate/mod.extra.js", hash: "e159e5dd", size: 3224 },
    { path: "/javascript/pages/list/mod.rate/mod.hold.js", hash: "ab7ed76d", size: 3874 },
    { path: "/javascript/pages/list/mod.rate/mod.note.win.js", hash: "78c5192a", size: 11109 },
    { path: "/javascript/pages/list/mod.rate/mod.record.js", hash: "0ee43422", size: 10401 },
    { path: "/javascript/pages/list/mod.rate/mod.window.js", hash: "943e4d78", size: 21010 },
    // Директория: /javascript/pages/search
    { path: "/javascript/pages/search/mod_card.js", hash: "2fe98da6", size: 7570 },
    { path: "/javascript/pages/search/mod_dubs.js", hash: "2935b938", size: 7157 },
    { path: "/javascript/pages/search/mod_genres.js", hash: "e8d693fd", size: 65240 },
    { path: "/javascript/pages/search/mod_history.js", hash: "689f36a2", size: 5234 },
    { path: "/javascript/pages/search/mod_popular.js", hash: "fd1c0bd4", size: 2396 },
    { path: "/javascript/pages/search/mod_search.js", hash: "fad50f20", size: 20344 },
    { path: "/javascript/pages/search/mod_seasons.js", hash: "4d18a1a6", size: 1833 },
    { path: "/javascript/pages/search/mod_studios.js", hash: "f209ecee", size: 3750 },
    { path: "/javascript/pages/search/mod_w_filter.js", hash: "23ace84f", size: 8305 },
    { path: "/javascript/pages/search/mod_w_genres.js", hash: "88ae7f45", size: 4131 },
    { path: "/javascript/pages/search/mod_w_season.js", hash: "7ff9c79c", size: 7279 },
    { path: "/javascript/pages/search/mod_world.js", hash: "3e24e5b8", size: 18856 },
    // Директория: /javascript/pages/settings
    { path: "/javascript/pages/settings/mod.engine.js", hash: "debda1e4", size: 18751 },
    { path: "/javascript/pages/settings/mod.func.js", hash: "0a5a4a65", size: 924 },
    { path: "/javascript/pages/settings/mod.header.js", hash: "a8ca2319", size: 15142 },
    { path: "/javascript/pages/settings/mod.search.js", hash: "b0280528", size: 2192 },
    { path: "/javascript/pages/settings/mod.selector.js", hash: "ec48b1df", size: 2780 },
    { path: "/javascript/pages/settings/mod.storage.js", hash: "7ae9af10", size: 11716 },
    { path: "/javascript/pages/settings/setup.update.js", hash: "c844014d", size: 4217 },
    // Директория: /javascript/pages/tplayer
    { path: "/javascript/pages/tplayer/mod.api.js", hash: "b97fef57", size: 6426 },
    { path: "/javascript/pages/tplayer/mod.errors.js", hash: "858c048a", size: 15163 },
    { path: "/javascript/pages/tplayer/mod.tplayer.js", hash: "73bf55d9", size: 16279 },
    // Директория: /javascript/pages/tplayer/comps
    { path: "/javascript/pages/tplayer/comps/cps.input.js", hash: "0632a155", size: 11365 },
    { path: "/javascript/pages/tplayer/comps/cps.playback.js", hash: "33bb8a53", size: 30799 },
    { path: "/javascript/pages/tplayer/comps/cps.screen.js", hash: "23097bd7", size: 5649 },
    { path: "/javascript/pages/tplayer/comps/cps.system.js", hash: "ff9bf867", size: 4688 },
    { path: "/javascript/pages/tplayer/comps/cps.upscale.js", hash: "99d6c9ea", size: 27240 },
    // Директория: /javascript/pages/tplayer/utils
    { path: "/javascript/pages/tplayer/utils/util.entity.js", hash: "7d7d4157", size: 8743 },
    { path: "/javascript/pages/tplayer/utils/util.event.js", hash: "0e45b5a0", size: 3944 },
    { path: "/javascript/pages/tplayer/utils/util.log.js", hash: "68a2fa61", size: 10998 },
    // Директория: /javascript/pages/watch
    { path: "/javascript/pages/watch/io.loading.js", hash: "b4c65155", size: 18333 },
    { path: "/javascript/pages/watch/io.loading.xmas.js", hash: "94bbd0a8", size: 41295 },
    { path: "/javascript/pages/watch/mod.chronology.js", hash: "7db66272", size: 9416 },
    { path: "/javascript/pages/watch/mod.cid.js", hash: "83620826", size: 7169 },
    { path: "/javascript/pages/watch/mod.collection.js", hash: "950c9a31", size: 1280 },
    { path: "/javascript/pages/watch/mod.db.js", hash: "ea9dc167", size: 3827 },
    { path: "/javascript/pages/watch/mod.detour.js", hash: "eaeec230", size: 13371 },
    { path: "/javascript/pages/watch/mod.episode.win.js", hash: "d85e18bf", size: 5087 },
    { path: "/javascript/pages/watch/mod.hidden.js", hash: "88b8ba5c", size: 990 },
    { path: "/javascript/pages/watch/mod.note.editor.js", hash: "77aaa68e", size: 50525 },
    { path: "/javascript/pages/watch/mod.note.js", hash: "994e546a", size: 10675 },
    { path: "/javascript/pages/watch/mod.notice.js", hash: "b886bdb5", size: 12984 },
    { path: "/javascript/pages/watch/mod.notifi.js", hash: "9de8db6a", size: 4691 },
    { path: "/javascript/pages/watch/mod.resource.js", hash: "1c98bf03", size: 26783 },
    { path: "/javascript/pages/watch/mod.score.js", hash: "a315fa96", size: 7790 },
    { path: "/javascript/pages/watch/mod.synch.js", hash: "74b8beda", size: 8073 },
    { path: "/javascript/pages/watch/mod.track.js", hash: "b70ccbd0", size: 7745 },
    { path: "/javascript/pages/watch/mod.trial.js", hash: "031dfa6f", size: 4757 },
    { path: "/javascript/pages/watch/mod.urate.js", hash: "e34aac6f", size: 5980 },
    { path: "/javascript/pages/watch/mod.viewtime.js", hash: "8a9cad2a", size: 14222 },
    { path: "/javascript/pages/watch/mod.watchlog.js", hash: "89b81037", size: 22223 },
    { path: "/javascript/pages/watch/mod_download.js", hash: "310b340e", size: 22904 },
    { path: "/javascript/pages/watch/mod_history.js", hash: "ee79d0cf", size: 4765 },
    { path: "/javascript/pages/watch/mod_player.js", hash: "097ea619", size: 27100 },
    { path: "/javascript/pages/watch/mod_private.js", hash: "58bbf302", size: 313 },
    { path: "/javascript/pages/watch/mod_transition.js", hash: "e81bb648", size: 6228 },
    { path: "/javascript/pages/watch/mod_ui.js", hash: "d4c1d2f7", size: 13966 },
    { path: "/javascript/pages/watch/mod_wscore.js", hash: "9a57c260", size: 35113 },
    { path: "/javascript/pages/watch/room.guest.client.js", hash: "89ff47ec", size: 13010 },
    { path: "/javascript/pages/watch/room.owner.client.js", hash: "990978de", size: 8842 },
    // Директория: /javascript/pages/watch/mod.cid
    { path: "/javascript/pages/watch/mod.cid/mod.controls.js", hash: "24908fb2", size: 2435 },
    { path: "/javascript/pages/watch/mod.cid/mod.owner.js", hash: "a507ad9f", size: 3513 },
    { path: "/javascript/pages/watch/mod.cid/mod.source.js", hash: "f91db201", size: 5526 },
    { path: "/javascript/pages/watch/mod.cid/mod.strip.js", hash: "5543acff", size: 6094 },
    // Директория: /javascript/pages/watch/mod.dub
    { path: "/javascript/pages/watch/mod.dub/mod.franchise.js", hash: "e80a8c95", size: 5781 },
    { path: "/javascript/pages/watch/mod.dub/mod.frandub.js", hash: "0452af24", size: 6147 },
    { path: "/javascript/pages/watch/mod.dub/mod.list.js", hash: "01d08ee7", size: 10647 },
    { path: "/javascript/pages/watch/mod.dub/mod.plan.js", hash: "69db1cf5", size: 12224 },
    { path: "/javascript/pages/watch/mod.dub/mod.plan.win.js", hash: "1265e01b", size: 8222 },
    { path: "/javascript/pages/watch/mod.dub/mod.report.js", hash: "77666635", size: 17873 },
    { path: "/javascript/pages/watch/mod.dub/mod.seen.js", hash: "1b3efaaa", size: 3337 },
    { path: "/javascript/pages/watch/mod.dub/mod.studio.js", hash: "d76d205c", size: 1830 },
    { path: "/javascript/pages/watch/mod.dub/mod.voice.js", hash: "17b09f7f", size: 27469 },
    { path: "/javascript/pages/watch/mod.dub/mod.window.js", hash: "0d949d6b", size: 18365 },
    // Директория: /javascript/pages/watch/mod.ui
    { path: "/javascript/pages/watch/mod.ui/mod.controllers.js", hash: "38a30543", size: 17579 },
    { path: "/javascript/pages/watch/mod.ui/mod.metrics.js", hash: "ffb67306", size: 1282 },
    // Директория: /javascript/pages/watch/mod.ui/mod.metrics
    { path: "/javascript/pages/watch/mod.ui/mod.metrics/mod.airing.js", hash: "ccf2770f", size: 3028 },
    { path: "/javascript/pages/watch/mod.ui/mod.metrics/mod.mine.js", hash: "96321d09", size: 684 },
    { path: "/javascript/pages/watch/mod.ui/mod.metrics/mod.rating.js", hash: "6c590847", size: 1571 },
    { path: "/javascript/pages/watch/mod.ui/mod.metrics/mod.season.js", hash: "a06e20d1", size: 1645 },
    // Директория: /javascript/pages/watch/utils
    { path: "/javascript/pages/watch/utils/util.event.js", hash: "0e45b5a0", size: 3944 },
    { path: "/javascript/pages/watch/utils/util.glide.js", hash: "c089a6f3", size: 7499 },
    { path: "/javascript/pages/watch/utils/util.polyfill-promise.js", hash: "ce76d109", size: 279 },
    { path: "/javascript/pages/watch/utils/util.scroll.js", hash: "2095edce", size: 1212 },
    { path: "/javascript/pages/watch/utils/util.voice.js", hash: "7d46838b", size: 463 },
    // Директория: /javascript/services
    { path: "/javascript/services/dispatcher.js", hash: "2a790095", size: 2334 },
    { path: "/javascript/services/installing.js", hash: "2905b6cb", size: 924 },
    // Директория: /javascript/utils
    { path: "/javascript/utils/auth.local.js", hash: "f4cf26ae", size: 973 },
    { path: "/javascript/utils/auth.logout.js", hash: "a3cab7ef", size: 618 },
    // Директория: /javascript/windows
    { path: "/javascript/windows/win.notification.js", hash: "8c0efd79", size: 6485 },
    { path: "/javascript/windows/win.rooms.create.js", hash: "be2164b0", size: 6297 },
    { path: "/javascript/windows/win.rooms.js", hash: "cbd2df39", size: 11805 },
    // Директория: /javascript/windows/advice
    { path: "/javascript/windows/advice/mod.row.js", hash: "f36df5cc", size: 4653 },
    { path: "/javascript/windows/advice/win.advice.js", hash: "f1b8d659", size: 15863 },
    // Директория: /javascript/windows/character
    { path: "/javascript/windows/character/char.data.js", hash: "e9786f3c", size: 4658 },
    { path: "/javascript/windows/character/char.hex.js", hash: "ffe8bb08", size: 1236 },
    { path: "/javascript/windows/character/char.icons.js", hash: "b51767df", size: 1363 },
    { path: "/javascript/windows/character/char.text.js", hash: "aaf4a081", size: 3416 },
    { path: "/javascript/windows/character/win.character.js", hash: "ff3646e7", size: 19059 },
    { path: "/javascript/windows/character/win.frame.js", hash: "9d431f48", size: 10887 },
    // Директория: /javascript/windows/collections
    { path: "/javascript/windows/collections/mod.confirm.js", hash: "c9c3c8b5", size: 1055 },
    { path: "/javascript/windows/collections/win.anime.js", hash: "d66a896d", size: 18188 },
    { path: "/javascript/windows/collections/win.editor.js", hash: "8918891e", size: 16930 },
    { path: "/javascript/windows/collections/win.selector.js", hash: "9591b316", size: 15803 },
    { path: "/javascript/windows/collections/win.sorting.js", hash: "695962d7", size: 8889 },
    { path: "/javascript/windows/collections/win.viewer.js", hash: "79c73e17", size: 21456 },
    // Директория: /javascript/windows/collections/win.anime
    { path: "/javascript/windows/collections/win.anime/mod.card.js", hash: "914930e9", size: 3526 },
    { path: "/javascript/windows/collections/win.anime/mod.empty.js", hash: "f81c3158", size: 1897 },
    { path: "/javascript/windows/collections/win.anime/mod.list.js", hash: "447c2566", size: 6235 },
    { path: "/javascript/windows/collections/win.anime/mod.search.js", hash: "62ff4548", size: 5025 },
    { path: "/javascript/windows/collections/win.anime/mod.selection.js", hash: "8ea32cae", size: 3062 },
    { path: "/javascript/windows/collections/win.anime/mod.source.js", hash: "e7b4e4fa", size: 6399 },
    // Директория: /javascript/windows/collections/win.editor
    { path: "/javascript/windows/collections/win.editor/mod.draft.js", hash: "fa978ce0", size: 2913 },
    { path: "/javascript/windows/collections/win.editor/mod.type.js", hash: "747019c2", size: 4920 },
    // Директория: /javascript/windows/collections/win.selector
    { path: "/javascript/windows/collections/win.selector/mod.filter.js", hash: "2a499472", size: 8748 },
    { path: "/javascript/windows/collections/win.selector/mod.list.js", hash: "c68b7f1f", size: 3481 },
    { path: "/javascript/windows/collections/win.selector/mod.search.js", hash: "dbe4e34d", size: 2537 },
    { path: "/javascript/windows/collections/win.selector/mod.selection.js", hash: "c62d79b7", size: 3733 },
    { path: "/javascript/windows/collections/win.selector/mod.swipe.js", hash: "f65b7753", size: 5973 },
    // Директория: /javascript/windows/collections/win.sorting
    { path: "/javascript/windows/collections/win.sorting/mod.state.js", hash: "35e7e557", size: 3668 },
    { path: "/javascript/windows/collections/win.sorting/mod.switch.js", hash: "b2b0b5ae", size: 9008 },
    // Директория: /javascript/windows/collections/win.viewer
    { path: "/javascript/windows/collections/win.viewer/mod.grid.js", hash: "8227a179", size: 4107 },
    { path: "/javascript/windows/collections/win.viewer/mod.owner.js", hash: "36833f16", size: 2814 },
    { path: "/javascript/windows/collections/win.viewer/mod.source.js", hash: "f395f29c", size: 3787 },
    // Директория: /javascript/windows/settings
    { path: "/javascript/windows/settings/win.notification.setup.js", hash: "60e97f29", size: 9351 },
    // Директория: /pages/404
    { path: "/pages/404/404.js", hash: "7194bbca", size: 448 },
    // Директория: /pages/404/modules
    { path: "/pages/404/modules/mod.hit.js", hash: "6d88591c", size: 1483 },
    { path: "/pages/404/modules/mod.mascot.js", hash: "47fa3645", size: 18560 },
    { path: "/pages/404/modules/mod.noise.js", hash: "8c5ace59", size: 821 },
    { path: "/pages/404/modules/mod.pow.js", hash: "756e7350", size: 1679 },
    { path: "/pages/404/modules/mod.state.js", hash: "ea9f8741", size: 4469 },
    // Директория: /pages/404/styles/css
    { path: "/pages/404/styles/css/404.css", hash: "64aed4a5", size: 9578 },
    // Директория: /pages/404a
    { path: "/pages/404a/404a.js", hash: "ca564bcd", size: 7383 },
    // Директория: /pages/404a/styles/css
    { path: "/pages/404a/styles/css/404a.css", hash: "2e0256c9", size: 19303 },
    // Директория: /pages/dubs
    { path: "/pages/dubs/dubs.js", hash: "0abaf6f9", size: 8102 },
    // Директория: /pages/dubs/modules
    { path: "/pages/dubs/modules/mod.render.js", hash: "6f588270", size: 10539 },
    { path: "/pages/dubs/modules/mod.state.js", hash: "2db4f9ec", size: 4735 },
    // Директория: /pages/dubs/styles/css
    { path: "/pages/dubs/styles/css/dubs.css", hash: "e65288e8", size: 20475 },
    // Директория: /pages/dubs/windows
    { path: "/pages/dubs/windows/win.sort.js", hash: "9d44e25e", size: 3329 },
    // Директория: /pages/login
    { path: "/pages/login/login.js", hash: "9bbe4e33", size: 3442 },
    // Директория: /pages/login/modules
    { path: "/pages/login/modules/mod.auth.js", hash: "e6f30867", size: 2343 },
    { path: "/pages/login/modules/mod.boot.js", hash: "28e1cc23", size: 3473 },
    { path: "/pages/login/modules/mod.say.js", hash: "04f64dfc", size: 3743 },
    { path: "/pages/login/modules/mod.scene.js", hash: "82c9c0ad", size: 14494 },
    { path: "/pages/login/modules/mod.view.js", hash: "f56fc35a", size: 3161 },
    // Директория: /pages/login/styles/css
    { path: "/pages/login/styles/css/login.css", hash: "8ab95f60", size: 13913 },
    // Директория: /pages/studio
    { path: "/pages/studio/studio.js", hash: "87da6465", size: 5980 },
    // Директория: /pages/studio/modules
    { path: "/pages/studio/modules/mod.genres.js", hash: "43a34cdd", size: 3076 },
    { path: "/pages/studio/modules/mod.mylist.js", hash: "f3703800", size: 5018 },
    { path: "/pages/studio/modules/mod.profile.js", hash: "6ed4528f", size: 16054 },
    { path: "/pages/studio/modules/mod.slider.js", hash: "1b70c6c4", size: 4554 },
    { path: "/pages/studio/modules/mod.titles.js", hash: "2da9072e", size: 22564 },
    { path: "/pages/studio/modules/mod.ui.js", hash: "8ac6fb2b", size: 4232 },
    // Директория: /pages/studio/styles/css
    { path: "/pages/studio/styles/css/studio.css", hash: "a34e4d2e", size: 55949 },
    // Директория: /pages/studio/windows
    { path: "/pages/studio/windows/win.genres.js", hash: "35333df2", size: 31929 },
    // Директория: /pages/user
    { path: "/pages/user/user.js", hash: "40a4bf47", size: 1740 },
    // Директория: /pages/user/blocks
    { path: "/pages/user/blocks/block.about.js", hash: "0fcf3f4b", size: 1267 },
    { path: "/pages/user/blocks/block.ach.js", hash: "82ef1602", size: 8238 },
    { path: "/pages/user/blocks/block.chars.js", hash: "c3f13f43", size: 7108 },
    { path: "/pages/user/blocks/block.cols.js", hash: "eaf607ce", size: 1925 },
    { path: "/pages/user/blocks/block.fav.js", hash: "8da1d20b", size: 1324 },
    { path: "/pages/user/blocks/block.friends.js", hash: "80b52d2b", size: 5359 },
    { path: "/pages/user/blocks/block.hist.js", hash: "27ad3d2e", size: 1894 },
    { path: "/pages/user/blocks/block.now.js", hash: "c25a966f", size: 9937 },
    { path: "/pages/user/blocks/block.recs.js", hash: "043977ef", size: 4865 },
    { path: "/pages/user/blocks/chars.few.js", hash: "8ce04684", size: 9228 },
    { path: "/pages/user/blocks/chars.hive.js", hash: "684a9da7", size: 1463 },
    { path: "/pages/user/blocks/now.place.js", hash: "dbd8740c", size: 5264 },
    // Директория: /pages/user/coins
    { path: "/pages/user/coins/coin.data.js", hash: "772639db", size: 1981 },
    { path: "/pages/user/coins/coin.draw.js", hash: "501548db", size: 6597 },
    { path: "/pages/user/coins/coin.glsl.js", hash: "5f009344", size: 5915 },
    { path: "/pages/user/coins/coin.js", hash: "8e977f89", size: 7654 },
    { path: "/pages/user/coins/coin.orbit.js", hash: "fe441b04", size: 7365 },
    // Директория: /pages/user/header
    { path: "/pages/user/header/frame.drawn.js", hash: "3655305d", size: 20983 },
    { path: "/pages/user/header/frame.js", hash: "e527f6df", size: 3310 },
    { path: "/pages/user/header/frame.volume.js", hash: "f581fbe2", size: 37696 },
    { path: "/pages/user/header/header.avatar.js", hash: "76db6242", size: 5902 },
    { path: "/pages/user/header/header.icons.js", hash: "a2192396", size: 7896 },
    { path: "/pages/user/header/header.js", hash: "f57a1fe5", size: 24216 },
    { path: "/pages/user/header/header.nick.js", hash: "ca50756f", size: 485 },
    { path: "/pages/user/header/header.numbers.js", hash: "d092ff80", size: 4759 },
    { path: "/pages/user/header/paint.js", hash: "356b5d3f", size: 7215 },
    { path: "/pages/user/header/scene.glsl.js", hash: "20d6dfc9", size: 15506 },
    { path: "/pages/user/header/scene.js", hash: "a9a27016", size: 5408 },
    { path: "/pages/user/header/scene.parts.js", hash: "bc6a8eda", size: 8898 },
    { path: "/pages/user/header/scene.picture.js", hash: "609601b5", size: 4552 },
    { path: "/pages/user/header/scene.shader.js", hash: "9b3586cc", size: 4995 },
    // Директория: /pages/user/modules
    { path: "/pages/user/modules/data.achievements.js", hash: "848fbd51", size: 29088 },
    { path: "/pages/user/modules/data.rare.js", hash: "0da7edd2", size: 11247 },
    { path: "/pages/user/modules/data.sets.js", hash: "9d6295d3", size: 79625 },
    { path: "/pages/user/modules/mod.advice.js", hash: "5db6c744", size: 2418 },
    { path: "/pages/user/modules/mod.blocks.js", hash: "ba65512a", size: 9223 },
    { path: "/pages/user/modules/mod.character.js", hash: "351dfec4", size: 7854 },
    { path: "/pages/user/modules/mod.collection.js", hash: "4626d1b4", size: 2403 },
    { path: "/pages/user/modules/mod.columns.js", hash: "8bb7a486", size: 2993 },
    { path: "/pages/user/modules/mod.dock.js", hash: "1a4a5cbd", size: 6540 },
    { path: "/pages/user/modules/mod.dom.js", hash: "4314c9cd", size: 1487 },
    { path: "/pages/user/modules/mod.field.js", hash: "ebd91878", size: 1271 },
    { path: "/pages/user/modules/mod.friends.js", hash: "8b03e86d", size: 5352 },
    { path: "/pages/user/modules/mod.heroes.js", hash: "1876adc8", size: 8100 },
    { path: "/pages/user/modules/mod.history.js", hash: "22c1c02d", size: 6334 },
    { path: "/pages/user/modules/mod.level.js", hash: "171a041a", size: 4375 },
    { path: "/pages/user/modules/mod.look.js", hash: "83207fc3", size: 1629 },
    { path: "/pages/user/modules/mod.photo.js", hash: "c044b6d9", size: 2961 },
    { path: "/pages/user/modules/mod.picker.js", hash: "8ae6af1e", size: 10522 },
    { path: "/pages/user/modules/mod.plain.js", hash: "60d95d36", size: 594 },
    { path: "/pages/user/modules/mod.poster.js", hash: "ab3bdc51", size: 6071 },
    { path: "/pages/user/modules/mod.rate.js", hash: "415665aa", size: 3534 },
    { path: "/pages/user/modules/mod.search.js", hash: "a20e2874", size: 3276 },
    { path: "/pages/user/modules/mod.sets.js", hash: "99f90dd8", size: 7083 },
    { path: "/pages/user/modules/mod.sort.js", hash: "176ea947", size: 3775 },
    { path: "/pages/user/modules/mod.source.js", hash: "b12dedf9", size: 15092 },
    { path: "/pages/user/modules/mod.taste.js", hash: "34eb93d5", size: 11406 },
    { path: "/pages/user/modules/mod.titles.js", hash: "e5baba08", size: 6439 },
    { path: "/pages/user/modules/mod.view.js", hash: "afbcb299", size: 2343 },
    { path: "/pages/user/modules/mod.who.js", hash: "cfebf6ac", size: 588 },
    // Директория: /pages/user/styles/css
    { path: "/pages/user/styles/css/user.css", hash: "0c61a2bf", size: 171907 },
    // Директория: /pages/user/windows
    { path: "/pages/user/windows/look.avatar.js", hash: "bed5d0c9", size: 8918 },
    { path: "/pages/user/windows/look.editor.js", hash: "a333f30e", size: 7143 },
    { path: "/pages/user/windows/look.face.js", hash: "30d620a9", size: 736 },
    { path: "/pages/user/windows/look.options.js", hash: "b448367e", size: 9165 },
    { path: "/pages/user/windows/look.parts.js", hash: "b315f841", size: 3675 },
    { path: "/pages/user/windows/look.person.js", hash: "dabf371e", size: 5836 },
    { path: "/pages/user/windows/look.scene.js", hash: "4633d23c", size: 8677 },
    { path: "/pages/user/windows/look.stage.js", hash: "ae1c514a", size: 5601 },
    { path: "/pages/user/windows/look.thumbs.js", hash: "5f52a35b", size: 5740 },
    { path: "/pages/user/windows/win.about.js", hash: "57efb4a4", size: 6474 },
    { path: "/pages/user/windows/win.ach.js", hash: "993240ba", size: 6750 },
    { path: "/pages/user/windows/win.achs.js", hash: "87c67ecb", size: 9844 },
    { path: "/pages/user/windows/win.addchar.js", hash: "5796e38a", size: 4040 },
    { path: "/pages/user/windows/win.addfriend.js", hash: "00c8b9b3", size: 4719 },
    { path: "/pages/user/windows/win.blocks.js", hash: "d377f129", size: 12534 },
    { path: "/pages/user/windows/win.coin.js", hash: "e0902044", size: 4868 },
    { path: "/pages/user/windows/win.col.js", hash: "6468648e", size: 10386 },
    { path: "/pages/user/windows/win.dubs.js", hash: "bd383b5a", size: 2072 },
    { path: "/pages/user/windows/win.friends.js", hash: "a70ad655", size: 6690 },
    { path: "/pages/user/windows/win.hist.js", hash: "da85aa88", size: 6004 },
    { path: "/pages/user/windows/win.look.js", hash: "f777816e", size: 23469 },
    { path: "/pages/user/windows/win.now.js", hash: "a13f449a", size: 7499 },
    { path: "/pages/user/windows/win.recs.js", hash: "bb70e409", size: 6458 },
    { path: "/pages/user/windows/win.report.js", hash: "92d6aea4", size: 7256 },
    { path: "/pages/user/windows/win.set.js", hash: "03b5daee", size: 7035 },
    // Директория: /style/css
    { path: "/style/css/collections.css", hash: "ed8f81e1", size: 20916 },
    { path: "/style/css/downloads.css", hash: "b40d169f", size: 38770 },
    { path: "/style/css/index.css", hash: "717038c7", size: 72517 },
    { path: "/style/css/list.css", hash: "c19ff6ea", size: 35374 },
    { path: "/style/css/main.css", hash: "c2a9b672", size: 977 },
    { path: "/style/css/pop.island.css", hash: "37494687", size: 6755 },
    { path: "/style/css/pop.update.css", hash: "b096770e", size: 6138 },
    { path: "/style/css/search.css", hash: "fdfe03bb", size: 97333 },
    { path: "/style/css/settings.css", hash: "aaacc310", size: 44682 },
    { path: "/style/css/ticons.css", hash: "f21da079", size: 72707 },
    { path: "/style/css/tplayer.css", hash: "3c2ae5d7", size: 23830 },
    { path: "/style/css/verify.css", hash: "fdfe046c", size: 7716 },
    { path: "/style/css/watch.css", hash: "37890552", size: 73809 },
    // Директория: /style/css/min
    { path: "/style/css/min/swiper-bundle.min.css", hash: "ee1a5395", size: 16482 },
    // Директория: /style/fonts
    { path: "/style/fonts/Inter.ttf", hash: "32204736", size: 804612 },
    { path: "/style/fonts/Manrope.ttf", hash: "cf98436d", size: 164936 },
    { path: "/style/fonts/NovaSquare.ttf", hash: "587aee63", size: 86120 },
    { path: "/style/fonts/RobotoMono.ttf", hash: "fb485e02", size: 181388 },
    // Директория: /style/menu/css
    { path: "/style/menu/css/menu.core.css", hash: "e9414822", size: 9041 },
    // Директория: /style/sheet/css
    { path: "/style/sheet/css/sheet.css", hash: "6e07110e", size: 29283 },
    // Директория: /style/win/css
    { path: "/style/win/css/win.advice.css", hash: "bc69eff9", size: 7873 },
    { path: "/style/win/css/win.anime.css", hash: "4fb42650", size: 39671 },
    { path: "/style/win/css/win.character.css", hash: "33bd2fdd", size: 17612 },
    { path: "/style/win/css/win.dub.css", hash: "92a62291", size: 32273 },
    { path: "/style/win/css/win.episode.css", hash: "2246f89b", size: 7921 },
    { path: "/style/win/css/win.notification.css", hash: "7bd61c3e", size: 5227 },
    { path: "/style/win/css/win.rate.css", hash: "56ae876f", size: 8542 },
    { path: "/style/win/css/win.report.css", hash: "3ce14977", size: 8559 },
    { path: "/style/win/css/win.rooms.create.css", hash: "34c4f3c8", size: 27374 },
    { path: "/style/win/css/win.rooms.css", hash: "91f49d02", size: 11941 },
    // Директория: /style/win/css/collections
    { path: "/style/win/css/collections/win.anime.css", hash: "e6588f90", size: 20538 },
    { path: "/style/win/css/collections/win.editor.css", hash: "30579b81", size: 11670 },
    { path: "/style/win/css/collections/win.selector.css", hash: "f1f899e0", size: 17948 },
    { path: "/style/win/css/collections/win.sorting.css", hash: "fb5fcef4", size: 7842 },
    { path: "/style/win/css/collections/win.viewer.css", hash: "61e9bd80", size: 14687 },
    // Директория: /style/win/css/setup
    { path: "/style/win/css/setup/win.notification.setup.css", hash: "6ccbe32d", size: 16275 },
    // Директория: /style/window/win/css
    { path: "/style/window/win/css/win.character.css", hash: "91a1b97f", size: 20104 },
    { path: "/style/window/win/css/win.editor.character.css", hash: "c240565a", size: 7585 },
    // Директория: /templates
    { path: "/templates/icons.pack.tpl", hash: "d5cf7441", size: 7542 },
    { path: "/templates/pop.island.tpl", hash: "62f6c3a7", size: 957 },
    { path: "/templates/pop.update.tpl", hash: "5d12f3a6", size: 1228 },
    { path: "/templates/win.episode.tpl", hash: "ed1ff119", size: 2189 },
    { path: "/templates/win.notification.tpl", hash: "04b72cdf", size: 3886 },
    { path: "/templates/win.rooms.create.tpl", hash: "d489c41f", size: 4525 },
    { path: "/templates/win.rooms.tpl", hash: "73cd7ed8", size: 8478 },
    { path: "/templates/win.verify.tpl", hash: "5c7ea6a1", size: 1506 },
    // Директория: /templates/collections
    { path: "/templates/collections/win.anime.tpl", hash: "45305a2b", size: 10530 },
    { path: "/templates/collections/win.editor.tpl", hash: "15a79287", size: 7925 },
    { path: "/templates/collections/win.selector.tpl", hash: "a2af913f", size: 23281 },
    { path: "/templates/collections/win.sorting.tpl", hash: "964c97f2", size: 5234 },
    { path: "/templates/collections/win.viewer.tpl", hash: "28ce29b9", size: 7461 },
    // Директория: /templates/settings
    { path: "/templates/settings/win.notification.setup.tpl", hash: "dd9fdf87", size: 6849 },
    // @asm:files:end
];

const servers = [
    "https://hub.tunime.app"
];

const log = console.log.bind(console, `[${version}]:[${hash}] ->`);
const err = console.error.bind(console, `[${version}]:[${hash}] ->`);
const warn = console.warn.bind(console, `[${version}]:[${hash}] ->`);

const worker = self;

const setup = {
    // Дефолтные значения
    defaults: {
        install: {
            channel: 'sw-update',
            activate: true,
            install: true,
            batchSize: 3
        }
        // Добавьте другие параметры здесь
    },

    // Кеш операции
    cache: {
        val: null,
        req: 'settings',
        key: 'pwa-settings',

        get: async function () {
            if (this.val) return this.val;
            try {
                const cache = await caches.open(this.key);
                const response = await cache.match(this.req);
                if (response) {
                    this.val = await response.json();
                    return this.val;
                }
                return null;
            } catch (error) {
                err('error get settings:', error);
                return null;
            }
        },

        set: async function (value) {
            try {
                const cache = await caches.open(this.key);
                const response = new Response(JSON.stringify(value));
                await cache.put(this.req, response);
                this.val = value;
                return true;
            } catch (error) {
                err('error set settings:', error);
                return false;
            }
        },

        clear: async function () {
            try {
                const cache = await caches.open(this.key);
                await cache.delete(this.req);
                this.val = null;
                return true;
            } catch (error) {
                err('error clear settings:', error);
                return false;
            }
        }
    },

    // Получить значение настройки
    getValue: async function (key, customDefault = null) {
        const all = await this.cache.get();
        const storedValue = all && all.hasOwnProperty(key) ? all[key] : null;

        // Используем дефолтные значения из setup.defaults или переданные customDefault
        const defaultValue = customDefault !== null ? customDefault : this.defaults[key] || null;

        if (storedValue === null) {
            return defaultValue;
        }

        if (typeof storedValue === 'object' && storedValue !== null && typeof defaultValue === 'object' && defaultValue !== null && !Array.isArray(defaultValue)) {
            return { ...defaultValue, ...storedValue };
        }

        return storedValue;
    },

    // Получить все настройки
    getAll: async function () {
        const stored = await this.cache.get() || {};
        const result = {};

        // Объединяем дефолтные значения с сохраненными
        for (const key in this.defaults) {
            result[key] = await this.getValue(key);
        }

        // Добавляем любые дополнительные настройки, которые не имеют дефолтов
        for (const key in stored) {
            if (!this.defaults.hasOwnProperty(key)) {
                result[key] = stored[key];
            }
        }

        return result;
    },

    // Получить дефолтные значения
    getDefaults: function () {
        return { ...this.defaults };
    },

    // Установить значение настройки
    setValue: async function (key, value) {
        const current = await this.cache.get() || {};
        current[key] = value;
        return await this.cache.set(current);
    },

    // Обновить настройки (глубокое слияние)
    update: async function (updates) {
        const current = await this.cache.get() || {};

        const merge = (target, source) => {
            return Object.keys(source).reduce((result, key) => {
                result[key] = source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])
                    ? merge(target[key] || {}, source[key])
                    : source[key];
                return result;
            }, { ...target });
        };

        return await this.cache.set(merge(current, updates));
    },

    // Сброс к дефолтным значениям
    reset: async function () {
        await this.cache.set(this.defaults);
        return await this.getAll();
    }
};

/**
 * Манифест установленных файлов: { [path]: hash }
 * Хранится в кеше настроек (pwa-settings), который переживает activate-очистку.
 * По нему определяем, какие файлы можно перенести из старого кеша.
 */
const manifest = {
    req: 'files-manifest',

    get: async function () {
        try {
            const cache = await caches.open(setup.cache.key);
            const response = await cache.match(this.req);
            return response ? await response.json() : null;
        } catch (error) {
            err('error get manifest:', error);
            return null;
        }
    },

    set: async function (files) {
        try {
            const map = {};
            for (const f of files) map[f.path] = f.hash;
            const cache = await caches.open(setup.cache.key);
            await cache.put(this.req, new Response(JSON.stringify(map)));
            return true;
        } catch (error) {
            err('error set manifest:', error);
            return false;
        }
    },

    clear: async function () {
        try {
            const cache = await caches.open(setup.cache.key);
            await cache.delete(this.req);
            return true;
        } catch (error) {
            return false;
        }
    }
};

/**
 * Оценивает объём предстоящей загрузки: сколько файлов/байт придётся скачать,
 * а сколько можно перенести из старого кеша (hash совпадает и файл реально в кеше).
 * @param {Array<{path:string, hash:string, size:number}>} files
 */
async function estimateDownload(files) {
    const total = files.length;
    const totalSize = files.reduce((sum, f) => sum + (f.size || 0), 0);

    let downloadCount = 0;
    let downloadSize = 0;

    try {
        const oldManifest = await manifest.get() || {};

        // Множество путей, реально лежащих в старых кешах приложения
        const names = await caches.keys();
        const cachedPaths = new Set();
        for (const name of names) {
            if (!name.startsWith(cachePrefix) || name === cacheName) continue;
            const cache = await caches.open(name);
            for (const request of await cache.keys()) {
                cachedPaths.add(new URL(request.url).pathname);
            }
        }

        for (const file of files) {
            const reusable = oldManifest[file.path] === file.hash && cachedPaths.has(file.path);
            if (!reusable) {
                downloadCount++;
                downloadSize += file.size || 0;
            }
        }
    } catch (error) {
        // При ошибке считаем, что качать придётся всё
        err('estimate error:', error);
        downloadCount = total;
        downloadSize = totalSize;
    }

    return {
        total,
        totalSize,
        downloadCount,
        downloadSize,
        downloadMB: +(downloadSize / 1024 / 1024).toFixed(2),
        reuseCount: total - downloadCount,
        reuseSize: totalSize - downloadSize
    };
}

const session = {
    // Проверить, была ли установка отклонена в текущем сеансе
    isInstallationRejectedInSession: async function () {
        const current = await setup.cache.get() || {};
        const sessionId = current.currentSessionId;
        const rejectedInSession = current.rejectedInSession;

        // Если нет sessionId, значит сессия еще не синхронизирована
        if (!sessionId) {
            return false;
        }

        return rejectedInSession === sessionId;
    },

    // Отметить установку как отклоненную в текущем сеансе
    markInstallationRejectedInSession: async function () {
        const current = await setup.cache.get() || {};
        const sessionId = current.currentSessionId;

        // Если нет sessionId, не можем отметить отклонение
        if (!sessionId) {
            warn('Cannot mark installation as rejected: no session ID');
            return false;
        }

        current.rejectedInSession = sessionId;
        return await setup.cache.set(current);
    },

    // Очистить отклонение (для принудительного сброса)
    clearRejection: async function () {
        const current = await setup.cache.get() || {};
        delete current.rejectedInSession;
        return await setup.cache.set(current);
    },

    // Установить sessionId (вызывается из основного потока)
    setSessionId: async function (sessionId) {
        const current = await setup.cache.get() || {};
        current.currentSessionId = sessionId;
        return await setup.cache.set(current);
    },

    // Получить текущий sessionId
    getCurrentSessionId: async function () {
        const current = await setup.cache.get() || {};
        return current.currentSessionId;
    }
}

worker.addEventListener('install', (event) => {
    /**
     * Запрашивает разрешение на установку
     * @param {BroadcastChannel} channel
     * @param {object} estimate - оценка загрузки из estimateDownload()
     * @returns {Promise<boolean>}
     */
    const requestInstallPermission = (channel, estimate) => {
        return new Promise((resolve, reject) => {
            const end = (bool) => {
                channel.removeEventListener('message', listener);
                if (bool) {
                    return resolve(bool);
                } else {
                    return reject(new Error('Installation rejected by user'));
                }
            }

            const listener = (event) => {
                switch (event.data.type) {
                    case 'INSTALL_APPROVED':
                        end(true);
                        break;
                    case 'INSTALL_REJECTED':
                        session.markInstallationRejectedInSession().then(() => {
                            log('Installation rejected for current session');
                            end(false);
                        });
                        break;
                    case 'INSTALL_RECEIVED':
                        clearTimeout(timer);
                        break;
                }
            }

            channel.addEventListener('message', listener);

            const timer = setTimeout(() => {
                end(true);
            }, 1000);

            channel.postMessage({
                type: 'INSTALL_PERMISSION_REQUEST',
                payload: { version, hash, cacheName, ...estimate }
            });
        });
    }

    event.waitUntil(
        setup.getValue('install').then(async (s) => {
            // Проверяем, была ли установка отклонена в текущем сеансе
            const isRejectedInSession = await session.isInstallationRejectedInSession();
            if (isRejectedInSession) {
                throw new Error('Installation was rejected');
            }

            const broadcast = new BroadcastChannel(s.channel);

            // Оценка: сколько реально нужно скачать, а сколько перенесётся из кеша
            const estimate = await estimateDownload(appShellFilesToCache);

            if (!s.install) {
                await requestInstallPermission(broadcast, estimate);
            }

            await setup.update({ 'source': 'worker' });

            broadcast.postMessage({
                type: 'NEW_VERSION',
                payload: { version, hash, cacheName, ...estimate }
            });

            // registration.active === null -> старого SW нет, это первый визит
            //
            // При ОБНОВЛЕНИИ (registration.active есть) поведение прежнее
            // один-в-один: попап с прогрессом -> полная докачка -> и только
            // потом skipWaiting и перезагрузка в готовую новую версию.
            const isFirstInstall = worker.registration.active === null;

            if (!isFirstInstall) {
                await caching(appShellFilesToCache, s);
            }

            if (s.activate) {
                worker.skipWaiting();
            }
        })
    );
});

worker.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        await worker.clients.claim();
        log('worker activated (fast activate, caching in background).');
    })());

    backgroundCaching();
});

async function backgroundCaching() {
    try {
        const cache = await caches.open(cacheName);
        const keys = await cache.keys();

        // Кэш неполон -> первая установка (или прерванная докачка)
        if (keys.length < appShellFilesToCache.length) {
            const s = await setup.getValue('install');
            await caching(appShellFilesToCache, s);
        }

        // Только когда текущий кэш полон, убираем старые
        const names = await caches.keys();
        await Promise.all(
            names.map(name => {
                if (name !== cacheName && name !== setup.cache.key && name !== mediaCache) {
                    return caches.delete(name);
                }
            })
        );

        log('background caching finished, old caches cleaned.');
    } catch (error) {
        err('background caching failed:', error);
    }
}

/**
 * Инкрементальное кеширование.
 * Файл с совпадающим hash переносится из старого кеша (без сети),
 * изменённый или новый — скачивается.
 * @param {Array<{path:string, hash:string, size:number}>} filesToCache
 */
async function caching(filesToCache, { channel, batchSize }) {
    const broadcast = new BroadcastChannel(channel);
    try {
        const cache = await caches.open(cacheName);
        const total = filesToCache.length;
        const totalSize = filesToCache.reduce((sum, f) => sum + (f.size || 0), 0);
        let processed = 0;
        let reusedCount = 0;
        let downloadedCount = 0;
        let downloadedSize = 0;

        if (total === 0) {
            warn('no files to cache.');
            return;
        }

        // Манифест предыдущей установки: { path: hash }
        const oldManifest = await manifest.get() || {};

        // Открываем старые кеши приложения (кроме текущего)
        const names = await caches.keys();
        const oldCaches = await Promise.all(
            names
                .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
                .map(name => caches.open(name))
        );

        // Ответ без url: в кеше лежит как ответ на сам path, а не на path?v=hash
        const plain = async (response) => new Response(await response.blob(), {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
        });

        const fromOldCaches = async (path) => {
            for (const oldCache of oldCaches) {
                const response = await oldCache.match(path);
                if (response) return response;
            }
            return null;
        };

        log(`caching ${total} files, ~${(totalSize / 1024 / 1024).toFixed(2)} MB (old caches: ${oldCaches.length}).`);

        const batch = async (files) => {
            const batchPromises = files.map(async (file) => {
                let success = true;
                let reused = false;
                try {
                    // hash не изменился — пробуем перенести из старого кеша
                    if (oldManifest[file.path] === file.hash) {
                        const old = await fromOldCaches(file.path);
                        if (old) {
                            await cache.put(file.path, await plain(old));
                            reused = true;
                            reusedCount++;
                        }
                    }

                    // изменён, новый или не найден в старом кеше — качаем
                    // мимо HTTP-кеша браузера и CDN, иначе в новый кеш может попасть старый файл
                    if (!reused) {
                        const response = await fetch(`${file.path}?v=${hash}`, { cache: 'reload' });
                        if (!response.ok) throw new Error(`HTTP ${response.status}`);
                        await cache.put(file.path, await plain(response));
                        downloadedCount++;
                        downloadedSize += file.size || 0;
                    }
                } catch (error) {
                    success = false;
                    err(`!failed to cache ${file.path}`, error);
                }

                processed++;
                const percent = ((processed / total) * 100).toFixed(2);
                broadcast.postMessage({
                    type: 'CACHE_PROGRESS',
                    payload: { total, processed, percent, file: file.path, size: file.size, success, reused }
                });

                return { file: file.path, success, reused };
            });
            await Promise.allSettled(batchPromises);
        };

        // Разбиваем файлы на батчи
        for (let i = 0; i < total; i += batchSize) {
            const batchFiles = filesToCache.slice(i, i + batchSize);
            await batch(batchFiles);
        }

        // Сохраняем манифест новой версии
        await manifest.set(filesToCache);

        log(`caching complete! reused: ${reusedCount}, downloaded: ${downloadedCount} (~${(downloadedSize / 1024 / 1024).toFixed(2)} MB).`);
        broadcast.postMessage({
            type: 'CACHE_COMPLETE',
            payload: { version, cacheName, reused: reusedCount, downloaded: downloadedCount, downloadedSize }
        });
    } catch (error) {
        err('!failed start caching!:', error);
        broadcast.postMessage({ type: 'CACHE_ERROR', payload: { error: error.message } });
    }
}

(() => {
    worker.addEventListener('fetch', event => {
        const url = new URL(event.request.url);

        // игнорировать чужие домены
        if (url.origin !== self.location.origin && !servers.includes(url.origin)) {
            return;
        }

        event.respondWith(handleRequest(event.request));
    });

    const handleRequest = async (request) => {
        const url = new URL(request.url);

        try {
            if (servers.some(s => url.href.startsWith(s))) {
                return fetch(new Request(request, {
                    headers: new Headers({
                        ...Object.fromEntries(request.headers),
                        Authorization: request.headers.get('Authorization') || version
                    })
                }));
            }

            if (url.pathname.startsWith('/javascript/pages/anime/')) {
                const response = await fetch(request);
                if (response.status !== 404) return response;

                return fetch('/javascript/pages/anime/default.js');
            }

            if (request.method === 'GET' && mediaPaths.some((path) => url.pathname.startsWith(path))) {
                return fromMedia(request);
            }

            const cache = await caches.open(cacheName);

            const cached = await cache.match(request);
            if (cached) return cached;

            if (url.pathname === "/") {
                return (await cache.match('/index.html')) || fetch(request);
            }

            return (await cache.match(url.pathname)) || fetch(request);

        } catch (e) {
            warn(`fetch error ${e}`);
            return fetch(request);
        }
    }

    const fromMedia = async (request) => {
        const cache = await caches.open(mediaCache);
        const cached = await cache.match(request);
        if (cached) return cached;

        const response = await fetch(request);
        // Нет места — файл просто загрузится ещё раз
        if (response.status === 200) cache.put(request, response.clone()).catch(() => { });
        return response;
    }
})(log('fetch event support enabled'));

(() => {
    const defaults = {
        title: 'Tunime',
        icon: '/images/icons/logo-x512-b.png',
        url: '/'
    };

    // Маппинг типов уведомлений на URL
    const routes = {
        co_watch_invite: (d) => `/watch.html?id=${d.animeId}&room=${d.roomId}`,
        new_episode: (d) => `/watch.html?id=${d.animeId}`,
    };

    /**
     * Безопасный парсинг данных push-события
     * @param {PushEvent} event
     * @returns {object|null}
     */
    const parsePushData = (event) => {
        if (!event.data) return null;
        try {
            return event.data.json();
        } catch {
            const text = event.data.text();
            return text ? { body: text } : null;
        }
    };

    /**
     * Определяет URL перехода по payload
     * @param {object} payload
     * @returns {string}
     */
    const resolveUrl = (payload) => {
        const inner = payload.data || {};
        if (payload.url) return payload.url;
        if (inner.type && routes[inner.type]) return routes[inner.type](inner);
        return defaults.url;
    };


    worker.addEventListener('push', (event) => {
        const data = parsePushData(event);

        if (!data) {
            warn('push: empty or invalid payload');
            return;
        }

        const options = {
            body: data.body || '',
            icon: data.icon || defaults.icon,
            badge: data.badge,
            image: data.image,
            tag: data.tag,
            silent: !!data.silent,
            data: {
                url: resolveUrl(data),
                payload: data.data || {}
            }
        };

        event.waitUntil(
            worker.registration.showNotification(data.title || defaults.title, options)
        );
    });

    worker.addEventListener('notificationclick', (event) => {
        event.notification.close();

        const { url, payload } = event.notification.data || {};
        const targetUrl = url || defaults.url;
        const message = { url: targetUrl, ...payload };

        event.waitUntil((async () => {

            const windowClients = await clients.matchAll({
                type: 'window',
                includeUncontrolled: true
            });

            // Ищем вкладку именно нашего приложения
            const client = windowClients.find(c =>
                new URL(c.url).origin === self.location.origin &&
                c.frameType === 'top-level'
            );

            if (client) {
                await client.focus();
                // Открытая вкладка сама решает, что делать (роутинг без перезагрузки)
                client.postMessage({
                    type: 'PUSH_NOTIFICATION_CLICK',
                    payload: message
                });
                return;
            }

            // Подстраховка для iOS: сохраняем клик, страница заберёт его
            // через PUSH_PENDING при старте (openWindow на iOS игнорирует url)
            await setup.setValue('pushPending', message);
            return clients.openWindow(targetUrl);
        })());
    });
})(log('notification enabled'));

(() => {
    const methods = {
        'ACTIVATE': () => {
            worker.skipWaiting();
            return { complete: true };
        },
        'META': async () => {
            const source = await setup.getValue('source', 'worker');
            return { version, hash, source };
        },
        'SETUP': async (payload) => {
            if (!payload || typeof payload !== 'object') {
                return { error: 'Invalid payload' };
            }
            await setup.update(payload);
            return { value: await setup.getAll() };
        },
        'SETUP_CLEAR': async () => {
            await setup.setValue('install', setup.defaults.install);
            return { complete: true };
        },
        'GET_SETUP': async ({ key = 'install', defaultValue = null }) => {
            return setup.getValue(key, defaultValue);
        },
        'GET_DEFAULTS': () => {
            return setup.getDefaults();
        },
        'NEW_SESSION': async (payload) => {
            if (!payload || typeof payload !== "string") {
                return { error: 'Invalid payload' };
            }
            await session.setSessionId(payload);
        },
        'RECACHE': async (payload) => {
            if (!payload?.channel) return { error: 'channel unset' };

            new BroadcastChannel(payload.channel).postMessage({
                type: 'NEW_VERSION',
                payload: { version, hash, cacheName }
            });

            // Полная перезакачка: удаляем кеш и манифест,
            // чтобы caching() не пытался переносить старые файлы
            await caches.delete(cacheName);
            await manifest.clear();

            const settings = await setup.getValue('install');

            caching(appShellFilesToCache, { ...settings, ...payload });
            return { process: true };
        },
        'PUSH_PENDING': async () => {
            const value = await setup.getValue('pushPending');
            if (value) await setup.setValue('pushPending', null);
            return value || null;
        },
    }

    worker.addEventListener('message', async ({ source: client, data }) => {
        const { type, payload } = data;

        if (!methods[type])
            return client.postMessage(JSON.stringify({ type }));
        const value = await methods[type](payload);

        client.postMessage(JSON.stringify({ type, payload: value }));
    });
})(log('message system ready'));