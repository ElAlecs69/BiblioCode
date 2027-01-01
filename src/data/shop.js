import {shopCatalog,shopItem,shopReward} from '../wasm/client-logic.js';

const catalog=shopCatalog();
export const RAR=catalog.rarities;
export const PRICE=catalog.prices;
export const TYPE=catalog.types;
export const CAT=catalog.items;
export const SELL=catalog.sell;
export const LV=catalog.levels;
export const XPL=catalog.xpPerLevel;
export const PASS_PRICE=catalog.passPrice;
export const PROT_PRICE=catalog.protectionPrice;
export const MULT_PRICE=catalog.multiplierPrice;
export const HP_PRICE=catalog.healthPrice;
export const MULT_MIN=catalog.multiplierMinimum;
export const item=id=>shopItem(id)??undefined;
export const reward=(level,premium)=>shopReward(level,premium);
