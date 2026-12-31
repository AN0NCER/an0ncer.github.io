import { Main } from "../core/main.core.js";
import { TMenu } from "../core/menu.core.js";
import { InitCollections } from "./list/mod.collections.js";
import { InitCore } from "./list/mod_core.js"
import { InitRate } from "./list/mod.rate/mod.window.js";
import { InitSearch } from "./list/mod_search.js";
import { InitUI } from "./list/mod_ui.js";

InitCollections();

Main(async (e) => {
    if (!e)
        return window.location.href = "login.html";

    TMenu.init();
    InitCore();
    InitSearch();
    InitRate();
    InitUI();
});
