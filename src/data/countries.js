import {countryCatalog,countryByCode,countryFlag} from '../wasm/client-logic.js';

export const COUNTRIES=countryCatalog();
export const flag=countryFlag;
export const countryOf=countryByCode;
