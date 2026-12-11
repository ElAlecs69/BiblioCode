// Clic en un edificio del paisaje → globo con curiosidades (mismo estilo que los personajes del mundo).
import {openTalk,closeTalk} from '../world/talk.js';
import {FACTS} from './facts.js';
import {W,H} from './scene.js';

export function bindSights(cv,sc,root){
  const find=e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H,p=3;
    return sc.hits.find(h=>FACTS[h.k]&&x>=h.x-p&&x<=h.x+h.w+p&&y>=h.y-13&&y<=h.y+h.h+p)};   // -13: incluye el marcador «!»
  cv.addEventListener('pointermove',e=>{cv.style.cursor=find(e)?'pointer':''});
  cv.addEventListener('click',e=>{const h=find(e);if(!h)return closeTalk(root);openTalk(root,FACTS[h.k],0,0,true)});
  return {hit:e=>!!find(e),close:()=>closeTalk(root)};
}
