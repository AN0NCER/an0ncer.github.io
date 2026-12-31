import { Tunime } from "../../../modules/api.tunime.js";
import { $ID } from "../../watch.js";
import { ASynch } from "../mod.synch.js";

/** Засчитывает выбранную озвучку: один раз на каждый новый выбор */
export function markVoice() {
    const [now, was] = ASynch.getDiff();
    if (!now || now.kodik_dub === was?.kodik_dub) return;

    Tunime.mark.voice($ID, now.kodik_dub);
    ASynch.difference = now;
}
