// Música de fondo generada con WebAudio (sin archivos). Dos pistas: «calm» (lecciones) y «boss» (jefes finales).
// Respeta el botón de sonido y el ajuste «Música». pause()/resume() la congelan junto con el juego.
import {isMuted} from './audio.js';
let ac,master,noise,timer=null,cur=null,step=0,nextT=0,enabled=true;
const mf=m=>440*Math.pow(2,(m-69)/12);
const ctx=()=>{if(ac)return ac;ac=new(window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.55;master.connect(ac.destination);
  const b=ac.createBuffer(1,ac.sampleRate*.5,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;noise=b;return ac};
function voice(m,t,d,type,v,att=.01){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=mf(m);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+att);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.05)}
function kick(t,v=.28){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.13);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(master);o.start(t);o.stop(t+.18)}
function hat(t,v=.05){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type='highpass';f.frequency.value=7000;
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+.06)}

// Cada pista: bpm y una función que programa el paso `i` (corchea) en el instante t.
const TRACKS={
  // Tranquila: do–la menor–fa–sol, arpegios suaves, bajo largo y alguna nota de melodía pentatónica.
  calm:{bpm:78,play(i,t,d){
    const ch=[[48,0,4,7],[45,0,3,7],[41,0,4,7],[43,0,4,7]][(i>>3)&3],k=i&7,root=ch[0];
    voice(root+12+ch[[1,2,3,2,1,3,2,3][k]],t,d*2.2,'triangle',.05,.02);
    if(k===0){voice(root,t,d*7,'sine',.08,.05);voice(root+12+ch[2],t,d*7,'sine',.03,.2)}
    if(k===4)voice(root+7,t,d*3,'sine',.05,.03);
    if(k%2===0&&Math.random()<.4){const pent=[0,2,4,7,9];voice(root+24+pent[Math.random()*5|0],t+d*.02,d*3,'sine',.04,.03)}}},
  // Jefe: la menor–fa–sol–mi, bajo en corcheas, bombo y platillo, melodía en onda cuadrada.
  boss:{bpm:148,play(i,t,d){
    const ch=[[45,0,3,7],[41,0,4,7],[43,0,4,7],[40,0,4,7]][(i>>3)&3],k=i&7,root=ch[0];
    voice(root-12+(k===3||k===7?12:0),t,d*.9,'sawtooth',.07,.005);
    if(k%2===0)kick(t,k===0||k===4?.3:.18);
    if(k%2===1)hat(t,.045);
    if(k===4)hat(t,.08);
    voice(root+24+ch[[1,2,3,2,3,2,1,2][k]],t,d*.8,'square',.035,.005);
    if(k===0)voice(root+12,t,d*7,'sawtooth',.025,.08)}}
};
function tick(){
  if(!ac||!cur||ac.state!=='running')return;
  const T=TRACKS[cur],d=30/T.bpm;if(nextT<ac.currentTime)nextT=ac.currentTime+.05;
  while(nextT<ac.currentTime+.35){if(enabled&&!isMuted())try{T.play(step,nextT,d)}catch(e){}step++;nextT+=d}
}
export const music={
  play(name){
    if(!TRACKS[name])return;
    try{ctx();ac.resume?.();if(cur===name&&timer)return;
      cur=name;step=0;nextT=0;master.gain.cancelScheduledValues(ac.currentTime);master.gain.setValueAtTime(.0001,ac.currentTime);master.gain.linearRampToValueAtTime(.55,ac.currentTime+.8);
      clearInterval(timer);timer=setInterval(tick,60)}catch(e){}
  },
  stop(){clearInterval(timer);timer=null;cur=null;try{if(ac){master.gain.cancelScheduledValues(ac.currentTime);master.gain.setValueAtTime(.0001,ac.currentTime)}}catch(e){}},
  pause(){try{ac?.suspend?.()}catch(e){}},
  resume(){try{if(cur)ac?.resume?.()}catch(e){}},
  enable(v){enabled=!!v}
};
