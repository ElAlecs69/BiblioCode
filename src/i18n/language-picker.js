import LANGUAGES from './languages.json' with {type:'json'};

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const popular=['es','en','pt','fr','de','zh','hi','ar','ru','ja','ko','it','sw','tr','id','bn','ur','fa','vi','th','ha','yo','ig','am','zu','xh'];
let outsideHandlerBound=false;
const byCode=new Map(LANGUAGES.map(x=>[x.code,x]));
const displayCache=new Map();
export const languageCount=LANGUAGES.length;
export function languageRecord(code){return byCode.get(code)||LANGUAGES.find(x=>x.code3===code)||null}
export function languageLabel(item){
  if(!item)return 'Español';
  if(displayCache.has(item.code))return displayCache.get(item.code);
  let native='';
  try{const d=new Intl.DisplayNames([item.code],{type:'language'}).of(item.code);if(d&&d!==item.code)native=d}catch{}
  // El nombre nativo se muestra como etiqueta principal; el código ISO se presenta
  // en su propia insignia. El nombre inglés sigue disponible para búsqueda y title.
  const label=native||item.name;
  displayCache.set(item.code,label);return label;
}
export function mountLanguagePicker(root,{value='es',onChange=()=>{},placeholder='Buscar idioma…'}={}){
  if(!root)return;
  let selected=languageRecord(value)||languageRecord('es'),query='';
  root.classList.add('lang-picker');
  root.innerHTML=`<div class="lp-current"><span class="lp-globe" aria-hidden="true">🌐</span><span class="lp-current-label" data-no-translate="true">${esc(languageLabel(selected))}</span><span class="lp-code" data-no-translate="true">${esc(selected.code.toUpperCase())}</span></div>
    <label class="lp-search-label"><span class="lp-search-icon" aria-hidden="true">⌕</span><input class="lp-search" type="search" autocomplete="off" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" role="combobox" aria-expanded="false" aria-controls="${root.id||'language-picker'}-results"></label>
    <div class="lp-results" id="${esc(root.id||'language-picker')}-results" role="listbox" hidden></div>
    <small class="lp-count">${languageCount.toLocaleString()} registros ISO 639-3 · no equivalen a traducciones</small>`;
  const input=root.querySelector('.lp-search'),results=root.querySelector('.lp-results'),current=root.querySelector('.lp-current-label'),codeNode=root.querySelector('.lp-code');
  const popularItems=()=>popular.map(languageRecord).filter(Boolean);
  const render=()=>{
    const q=query.trim().toLocaleLowerCase();
    let items;
    if(!q)items=popularItems();
    else {
      // Acepta nombres oficiales en inglés, nombres nativos, códigos ISO 639-1 y 639-3.
      items=LANGUAGES.filter(x=>x.name.toLocaleLowerCase().includes(q)||x.code.toLowerCase().includes(q)||x.code3.toLowerCase().includes(q));
      if(!items.length)items=LANGUAGES.filter(x=>languageLabel(x).toLocaleLowerCase().includes(q));
      items=items.slice(0,60);
    }
    results.innerHTML=items.map(x=>`<button type="button" class="lp-option${x.code===selected.code?' selected':''}" role="option" aria-selected="${x.code===selected.code}" data-lang="${esc(x.code)}"><span data-no-translate="true" title="${esc(x.name)}">${esc(languageLabel(x))}</span><code class="lp-option-code" data-no-translate="true">${esc(x.code.toUpperCase())}</code></button>`).join('')||'<p class="lp-empty">No se encontraron idiomas.</p>';
    results.hidden=false;input.setAttribute('aria-expanded','true');
  };
  input.addEventListener('focus',render);
  input.addEventListener('input',()=>{query=input.value;render()});
  input.addEventListener('keydown',e=>{
    if(e.key==='Escape'){results.hidden=true;input.setAttribute('aria-expanded','false');input.blur()}
    if(e.key==='Enter'){const first=results.querySelector('[data-lang]');if(first){e.preventDefault();first.click()}}
  });
  results.addEventListener('click',e=>{
    const b=e.target.closest('[data-lang]');if(!b)return;
    selected=languageRecord(b.dataset.lang)||selected;current.textContent=languageLabel(selected);codeNode.textContent=selected.code.toUpperCase();input.value='';query='';results.hidden=true;input.setAttribute('aria-expanded','false');
    onChange(selected);
  });
  if(!outsideHandlerBound){document.addEventListener('pointerdown',e=>{document.querySelectorAll('.lang-picker').forEach(p=>{if(!p.contains(e.target)){const list=p.querySelector('.lp-results'),field=p.querySelector('.lp-search');if(list)list.hidden=true;if(field)field.setAttribute('aria-expanded','false')}})});outsideHandlerBound=true;}
  return {get value(){return selected},focus(){input.focus()},setValue(code){selected=languageRecord(code)||selected;current.textContent=languageLabel(selected);codeNode.textContent=selected.code.toUpperCase()}};
}
