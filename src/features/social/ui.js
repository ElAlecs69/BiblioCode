// Utilidades HTML y de identidad social implementadas en Rust/WASM.
import {socialUi} from '../../wasm/client-logic.js';

export const esc=s=>socialUi({action:'escape',value:s});
export const fmt=n=>socialUi({action:'format',value:n});
export const hue=s=>socialUi({action:'hue',name:s});
export const ava=name=>socialUi({action:'avatar',name});
export const fl=code=>socialUi({action:'flag',code});
export const who=(id,name)=>socialUi({action:'who',id,name});
export const modal=(title,body,label)=>socialUi({action:'modal',title,body,label});
