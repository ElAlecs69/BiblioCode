// Utilidades de dibujo para las animaciones introductorias. El texto NO se pinta en el lienzo pixelado (salía difuso):
// txt() lo encola y el reproductor lo dibuja nítido en una capa superpuesta a la resolución real de la pantalla.
import {box} from '../../world/iso.js';
import {localizedText} from '../../i18n/i18n.js';
export const M=[1,1,1],W=160,H=90;
export const sky=(g,a,b)=>{for(let y=0;y<H;y++){const k=y/H;g.fillStyle=`rgb(${a[0]+(b[0]-a[0])*k|0},${a[1]+(b[1]-a[1])*k|0},${a[2]+(b[2]-a[2])*k|0})`;g.fillRect(0,y,W,1)}};
export const land=(g,y0,p=[[134,166,76],[124,156,68]])=>{for(let d=y0>>2;d<(H>>2)+3;d++)for(let k=-11;k<=11;k++){if((k+d)&1)continue;box(g,80+k*8,d*4+3,8,3,p[((d+k)>>1)&1],M)}};
export const txt=(g,s,x,y,c='#fff',f=8,al='center')=>{(g.L||(g.L=[])).push([localizedText(s),x,y,c,f,al])};
