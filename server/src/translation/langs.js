// Idiomas de destino admitidos. El catálogo de la app tiene ~7 900 lenguas ISO 639-3, pero ninguna API de traducción
// cubre más de ~130: para el resto se responde 422 («no admitido») en vez de inventar texto. TRANSLATION_LANGS=all quita el filtro.
const GOOGLE = `af sq am ar hy as ay az bm eu be bn bho bs bg ca ceb zh co hr cs da dv doi nl en eo et ee fil fi fr fy gl ka de el gn gu ht ha haw he hi hmn hu is ig ilo id ga it ja jv kn kk km rw gom ko kri ku ckb ky lo la lv ln lt lg lb mk mai mg ms ml mt mi mr mni lus mn my ne no ny or om ps fa pl pt pa qu ro ru sm sa gd nso sr st sn sd si sk sl so es su sw sv tl tg ta tt te th ti ts tr tk ak uk ur ug uz vi cy xh yi yo zu`.split(' ');
const SET = new Set(GOOGLE);
// Códigos que la app puede mandar y que se tratan como otro código de la lista.
const ALIAS = { nb: 'no', nn: 'no', iw: 'he', jw: 'jv', fil: 'tl', cmn: 'zh', zho: 'zh', spa: 'es', eng: 'en', fra: 'fr', deu: 'de', por: 'pt', ita: 'it', rus: 'ru', jpn: 'ja', kor: 'ko', ara: 'ar', hin: 'hi' };

const names = new Intl.DisplayNames(['en'], { type: 'language' });
const SPECIAL = { zh: 'Simplified Chinese', tl: 'Filipino (Tagalog)', no: 'Norwegian (Bokmål)', ckb: 'Central Kurdish (Sorani)', ku: 'Kurdish (Kurmanji)', mni: 'Meiteilon (Manipuri)', gom: 'Konkani', nso: 'Sepedi (Northern Sotho)', doi: 'Dogri', lus: 'Mizo', kri: 'Krio', bho: 'Bhojpuri', mai: 'Maithili', ilo: 'Ilocano', hmn: 'Hmong', ceb: 'Cebuano', haw: 'Hawaiian' };

// → { code (canónico), name (para el prompt), google (para la API de Google) } | null si no se admite.
export function resolveLang(allow, ...candidates) {
  for (const raw of candidates) {
    const c = String(raw || '').toLowerCase();
    if (!/^[a-z]{2,3}$/.test(c) || c === 'es') continue;
    const code = ALIAS[c] || c;
    if (code === 'es') continue;
    if (allow === 'all' || SET.has(code)) {
      let name = SPECIAL[code]; if (!name) { try { name = names.of(code); } catch { /* sin nombre */ } }
      if (!name || name === code) { if (allow !== 'all') continue; name = code; }
      return { code, name, google: code === 'zh' ? 'zh-CN' : code === 'he' ? 'iw' : code };
    }
  }
  return null;
}
export const supportedCodes = allow => (allow === 'all' ? [] : [...SET].filter(c => c !== 'es').sort());
