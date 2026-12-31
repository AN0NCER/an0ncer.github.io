import { Users } from "../../modules/api.shiki.js";
import { Sleep } from "../../modules/functions.js";
import { AnimeLoaded } from "./mod_animes.js";
import { ShowNotifyWindow } from "./mod_window.js";
import { OAuth } from "../../core/main.core.js";
import { THeader } from "../settings/mod.header.js";

export const AvaLoader = new class {
    #class = 'auth-loading';

    get #wrapper() {
        return document.querySelector('.ava-wrapper');
    }

    start() {
        // Пользователь ни разу не авторизовывался — лоадер не нужен,
        // иконка работает как кнопка входа
        if (!OAuth.user && !OAuth.access) return;

        const el = this.#wrapper;
        if (!el) return;

        // Сразу рисуем сохранённые данные (то, что и так делает ShowUser,
        // но не дожидаясь ответа сервера)
        const user = OAuth.user;
        if (user?.image?.['x160']) {
            el.style.setProperty('--p-ava-img', `url('${user.image['x160']}')`);
            $('.profile-content > .page-title').text(user.nickname);
        }

        $('.profile-content > .username').text('Авторизация…');
        el.classList.add(this.#class);
    }

    /**
     * @param {boolean} logged - чем закончилась авторизация
     */
    stop(logged = false) {
        this.#wrapper?.classList.remove(this.#class);

        // Успех: ShowUser(true) сам поставит "С возвращением".
        // Неудача: возвращаем исходный текст, чтобы не висело "Авторизация…"
        if (!logged) {
            $('.profile-content > .username').text('Авторизация');
        }
    }
}

/**
 * Отображение авторизованого пользователя
 * @param {boolean} looged 
 */
export function ShowUser(looged = false) {
    if (!looged) return;

    let data = OAuth.user;

    $('.ava-wrapper').css('--p-ava-img', `url('${data.image['x160']}')`);
    $('.profile-content > .page-title').text(data.nickname);
    $('.profile-content > .username').text('С возвращением');

    userNotification(data.id);
}

export function InitHeader() {
    THeader.init({
        events: {
            onprofil: () => {
                let location = "login.html";
                if (OAuth.auth)
                    location = "user.html";

                window.location.href = location;
            },
            onbutton: () => {
                ShowNotifyWindow();
            },
            onsearch: (value) => {
                value = value.trim();
                if (value.length <= 0) {
                    return;
                }
                window.location.href = '/search.html?q=' + value;
            }
        }
    });
}

//Отображение количество уведомлений на аккаунте пользователя
function userNotification(id) {
    AnimeLoaded(() => {
        Users.unread_messages(id, async (response) => {
            if (response.failed) {
                if (response.status == 429) {
                    await Sleep(1000);
                    return userNotification(id);
                }
                return;
            }

            //Смотрим только на количество notifications
            let count = response.messages + response.news + response.notifications;

            if (count > 0) {
                $('#account-edit').append(`<span class="count">${count}</span>`)
            }
        }).GET();
    });
}
