let ac,mute=false;
export function tone(f,t,d,ty='sine',v=.14){if(mute)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain(),t0=ac.currentTime+t;o.type=ty;o.frequency.value=f;g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.001,t0+d);o.connect(g);g.connect(ac.destination);o.start(t0);o.stop(t0+d)}catch(e){}}
export const sfx={tap:()=>tone(660,0,.06,'triangle',.08),ok:()=>{tone(523,0,.12);tone(784,.1,.25)},no:()=>{tone(200,0,.3,'sawtooth',.09);tone(150,.12,.3,'sawtooth',.09)},win:()=>[523,659,784,1047,1319].forEach((f,k)=>tone(f,k*.11,.3)),ach:()=>[784,988,1319].forEach((f,k)=>tone(f,k*.09,.22,'triangle',.12)),chest:()=>[392,523,659,784,1047].forEach((f,k)=>tone(f,k*.07,.2,'square',.07))};
export const toggleMute=()=>(mute=!mute);
export const isMuted=()=>mute;
export const setMute=v=>{mute=!!v};
