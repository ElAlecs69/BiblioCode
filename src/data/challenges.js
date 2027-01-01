import {monthlyChallengesCatalog} from '../wasm/client-logic.js';

const catalog=monthlyChallengesCatalog();
export const MONTHS=catalog.months;
export const MONTH_ART=catalog.art;
