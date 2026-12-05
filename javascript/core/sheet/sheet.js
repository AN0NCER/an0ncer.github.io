// Точка входа окон: ядро и модули, которые подключаются к каждому окну.

export { TSheet } from "./sheet.core.js";
export { Module, ModuleManager } from "./sheet.module.js";
export { sheetConfig, FX, LITE_OFF } from "./sheet.config.js";
export { viewOf } from "./sheet.view.js";
export * as SheetStack from "./sheet.stack.js";

import "./modules/sm.drag.js";
import "./modules/sm.backdrop.js";
import "./modules/sm.corners.js";
import "./modules/sm.history.js";
import "./modules/sm.keyboard.js";
import "./modules/sm.pageback.js";
import "./modules/sm.haptic.js";
import "./modules/sm.head.js";
import "./modules/sm.desk.js";
import "./modules/sm.swipe.js";
import "./modules/sm.land.js";
