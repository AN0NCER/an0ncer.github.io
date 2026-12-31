import "./watch/utils/util.polyfill-promise.js";

import { Main } from "../core/main.core.js";
import { LTransition } from "./watch/mod_transition.js";
import { tLoad } from "./watch/mod.resource.js";
import { IPlayer } from "./watch/mod_player.js";
import { AutoScrollEpisodes } from "./watch/utils/util.scroll.js";
import { Functional } from "./watch/mod_ui.js";
import { History } from "./watch/mod_history.js";
import { tChronologyVoice } from "./watch/mod.chronology.js";
import { ClearParams } from "../modules/functions.js";
import { Private } from "./watch/mod_private.js";
import { Rooms, Tunime } from "../modules/api.tunime.js";
import { ASynch } from "./watch/mod.synch.js";
import { URate } from "./watch/mod.urate.js";
import { Tracker } from "./watch/mod.track.js";
import { asksToAdd, InitNotices } from "./watch/mod.notice.js";
import { Trial } from "./watch/mod.trial.js";
import { Detour } from "./watch/mod.detour.js";
import { WatchLog } from "./watch/mod.watchlog.js";
import { Popup } from "../modules/tun.popup.js";
import { Island } from "../modules/tun.island.js";
import { InitDub } from "./watch/mod.dub/mod.window.js";
import { franDubStart } from "./watch/mod.dub/mod.frandub.js";
import { markVoice } from "./watch/utils/util.voice.js";

//ID ресурса из Shikimori
export const $ID = new URLSearchParams(window.location.search).get("id");
//Продолжение просмотра
export let $CONTINUE = new URLSearchParams(window.location.search).get("continue");
//Наведение на плеер
export const $SHOWPLAYER = new URLSearchParams(window.location.search).get("player");

export const Player = IPlayer.Init({ standart: $PARAMETERS.player.standart });

export const $ROOM = new URLSearchParams(window.location.search).get("room");

export const $CID = new URLSearchParams(window.location.search).get("cid");

//Озвучка с прошлого аниме франшизы
const $DUB = Number(new URLSearchParams(window.location.search).get("dub")) || undefined;

ClearParams(['continue', 'player', 'iss', 'room', 'dub']);

/**
 * Озвучка, подобранная на пробе, выбранная для всех частей франшизы или та, с которой перешли, — только если это аниме
 * ещё не смотрели: нет синхронизации (её проверяет вызывающий код) и записи в истории.
 * В комнате озвучку выбирает владелец.
 * @returns {Promise<{kodik_dub?: number | number[]}>}
 */
async function franchiseStart() {
    if ($ROOM) return {};
    if (Trial.dub) return { kodik_dub: Trial.dub };
    if (History().get().some(x => x.id == $ID)) return {};
    const all = await franDubStart($ID);
    if (all.length) return { kodik_dub: all };
    return $DUB ? { kodik_dub: $DUB } : {};
}

export let $RULES = undefined;

const { promise: $MOD, resolve: modResolver } = Promise.withResolvers();
export { $MOD };

//Авторизируем пользователя
Main(async (e) => {
    //Место остановки запрашиваем сразу: к запуску плеера ответ уже будет
    if (e && !$PARAMETERS.anime.syncnote) WatchLog.preload();

    if ($PARAMETERS.anime.customstyle) {
        try {
            const start = Date.now();
            const data = await import(`/javascript/pages/anime/${$ID}.js`);
            $RULES = data.default;
            console.log(`[mod.${$ID}] - load: ${Date.now() - start}ms.`);
        } catch (err) {
            console.log(`[mod.${$ID}] - ${err}`);
        } finally {

        }
    }

    try {
        await import('./watch/mod.ui/mod.controllers.js');
    } catch (err) {
        console.log(err);
    }

    Functional();

    if ($CID && $PARAMETERS.anime.collectioninanime) {
        import('./watch/mod.cid.js').then(({ InitCidCollection }) => InitCidCollection());
    }

    import('./watch/mod.collection.js').then(({ InitCollection }) => InitCollection(e));

    URate.on('init', (rate) => {
        ASynch.synch(rate);
    }, { replay: true });

    //Автоматически проскролит до выбраного эпизода
    Player.on('loaded', ({ count }) => {
        if (count == 1) {
            AutoScrollEpisodes();
        }
    });

    Player.CMessage.on('error', ({ value }) => {
        //Если ошибка Tunime плеера критическа то переключаем на обычный плеер Kodik
        if (!value || !value?.severity || value.severity === 'fatal') {
            Player.Switch();
        }
    });

    //Запоминаем выбранную озвучку вместе с местом остановки
    Player.CTranslation.on('selected', ({ id, user_handler, chosen }) => {
        if (Trial.active) {
            //Включилась не та, что подобрали: её выбрали для всей франшизы
            if (user_handler || id !== Trial.dub) Trial.dub = user_handler ? id : undefined;
            return;
        }

        const episode = Player.CEpisodes.selected;
        if (id && (chosen || (user_handler && episode == 1))) {
            ASynch.save(episode, id, WatchLog.place(episode));
        }
    });

    //Событие отправки выбора озвучки первого просмотра 
    Player.CMessage.on('play', () => {
        markVoice();
    });

    //Подписываемся на обработчик событий выбора эпизода
    //Этот обработчик будет сохранять последние выбраное аниме
    Player.CEpisodes.on('selected', ({ episode, translation, user_handler }) => {
        //Серию выбрал момент из заметки или возврат из него — место остановки не меняется
        if (user_handler && !Detour.selected(episode)) {
            ASynch.save(episode, translation);

            //Добавляем истоию просмотра
            History().add(false, 0, 0, episode);
        }
    });

    //Подписываемся на обработчик событий пауза плеера
    Player.CMessage.on('pause', ({ time }) => {
        if (!Detour.active && !Trial.active) History().add(true, time);
        WatchLog.position();
    });

    //Считаем просмотр серии по времени плеера
    Player.CMessage.on('tick', ({ time, duration }) => {
        if (Private.INCOGNITO) return;
        Tracker.tick(Player.CEpisodes.selected, time, duration, Trial.active);
    });

    //Начали смотреть, ничего не выбирая: озвучка этого аниме больше не меняется сама. В комнате её выбрал владелец
    Tracker.on('started', ({ episode }) => {
        if (Player.isOwner && !Trial.active) ASynch.begin(episode, Player.CTranslation.id);
    });

    Trial.init();

    //Журнал просмотра: события начала и конца серии
    WatchLog.init();

    //Проба стала просмотром. После журнала, чтобы начало серии не ушло дважды; будет вопрос — ждём ответа
    Tracker.on('started', () => {
        if (Trial.active && !asksToAdd()) Trial.commit();
    });

    WatchLog.onRemove(() => ASynch.forget());

    //Отметка досмотренных серий в списке и плашки
    InitNotices();

    //Момент из заметки: место остановки не меняется, плашка предлагает вернуться
    Detour.init({
        save: ({ ep, pos, dur, dub }) => {
            ASynch.save(ep, dub ?? Player.CTranslation.id, { ep, pos, dur });
            History().add(false, 0, 0, ep);
        }
    });

    Player.CMessage.on('play', () => {
        const episode = Player.CEpisodes.selected;

        //Продолжаем с места, где остановились: оно свежее истории устройства
        const resume = ASynch.resume(episode);

        //В комнате позицию задаёт владелец
        if (resume !== null && Player.isOwner) {
            Player.PControl.Exec("seek", { seconds: resume });
            Tracker.resume(episode, resume);
            $CONTINUE = false;
            return;
        }

        if ($CONTINUE != null && $CONTINUE != false) {
            //Получаем историю спика продолжение просмотра
            let history = History().get();
            //Находим ID елемента из истории
            let id = history.findIndex((x) => { return x.id == $ID });

            //Если найдено и совпадают текущии эпизоды
            if (id != -1 && episode == history[id].episode) {
                //Воспроизводим с остановившегося момента
                Player.PControl.Exec("seek", { seconds: history[id].duration })
                Tracker.resume(episode, history[id].duration);
                //Устанавливаем что продолжение было включено
                $CONTINUE = false;
            }
        }
    });

    //Обработчик события следующего эпизода
    Player.CMessage.on('next', (e) => {
        if (!$PARAMETERS.player.autonekst) return;
        if (Player.CEpisodes.count == Player.CEpisodes.selected) return;
        const next_episode = Player.CEpisodes.selected + 1;
        Detour.next(next_episode);
        Player.PControl.Exec("set_episode", { episode: next_episode });
        // TODO: Возможный баг во время совместного просмотра
        Player.CEpisodes.Select(next_episode);
        ASynch.save(next_episode, Player.CTranslation.id);
        History().add(false, 0, 0, next_episode);
    });

    //Альтернативный полный экран видеоплеера
    //Видео на весь экран: плашки ждут выхода
    Player.CMessage.on('screen', ({ value }) => {
        Island.block('screen', !!value?.full);
    });

    //Полный экран плеера Kodik на iPhone странице не виден: пока идёт видео, плашки ждут паузы
    const unseen = () => Player.name === 'kodik' && !(document.fullscreenEnabled || document.webkitFullscreenEnabled);

    Player.CMessage.on('play', () => Island.block('playing', unseen()));
    Player.CMessage.on('pause', () => Island.block('playing', false));
    Player.CMessage.on('ended', () => Island.block('playing', false));

    //Плеер перезагрузился: он не на весь экран и не играет
    Player.on('loaded', () => {
        Island.block('screen', false);
        Island.block('playing', false);
    });

    Player.CMessage.on("fullscreen", ({ value }) => {
        Island.block('player', !!value.full);

        if (value.full) {
            $('.player').addClass('fullscreen');
        } else {
            $('.player').removeClass('fullscreen');
        }
    });

    //Переключение плеера через Tunime player
    Player.CMessage.on("switch", () => {
        Player.Switch();
    })

    //Начинает загрузку плеера после получения синхронизированных данных
    ASynch.on('loaded', async (data) => {
        Trial.arm(data);
        Player.Init(data ? data : await franchiseStart());
    }, { replay: true, once: true });

    //Загружаем аниме
    tLoad(async (e) => {
        try {
            if ($RULES) {
                $RULES.on.load();
            }
        } finally {
            modResolver();
        }
        await LTransition.Loaded(() => {
            if ($SHOWPLAYER || $ROOM) {
                const element = document.querySelector(".landscape-player");
                element.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                    inline: "nearest",
                });
            }

            if ($ROOM) {
                ConnectToRoom($ROOM);
            }
            Tunime.mark.anime($ID);
        });
        History().shikiData = e;
        History().custom.init();
        tChronologyVoice();
    }, { logged: e }).catch((err) => {
        if (err.message.startsWith('mod.resource.e.'))
            return document.location.replace(`/404a.html?id=${encodeURIComponent($ID)}`);
        console.log(err);
    });
});

function ConnectToRoom(id) {
    Rooms.join(id).then(async (response) => {
        if (!response.complete || !response.parsed) {
            if (response.status === 404) {
                return new Popup('wss', 'Комната не существует', 301);
            }
            return new Popup('wss', 'Не удалось войти', 301);
        }

        const { RoomGuest } = await import("../pages/watch/room.guest.client.js");

        RoomGuest({
            wsUrl: response.value.data.wsUrl,
            onopen: () => {
                new Popup('wss', 'Присоединился в комнату');
            }
        });
    });
}

// Окно «Озвучки» и кнопка выбора озвучки под плеером
InitDub();
