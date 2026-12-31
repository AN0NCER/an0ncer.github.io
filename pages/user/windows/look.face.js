import { levelProgress } from "../header/header.numbers.js";
import { loadFace } from "../header/scene.picture.js";

/** Что сейчас на аватаре, для маленьких картинок @returns {Promise<{ src: string | null, portrait: boolean, view?: any, aspect?: number, progress: number }>} */
export async function faceOf(look, { source, draft }) {
    const image = await loadFace(look, draft.own.avatar);
    const user = source.head.data;

    return {
        src: image?.src ?? user?.avatar ?? null,
        portrait: !!image && look.avatar !== 'own',
        ...image && { view: look.face, aspect: image.naturalWidth / image.naturalHeight },
        progress: user ? levelProgress(user.anime) : 0
    };
}
