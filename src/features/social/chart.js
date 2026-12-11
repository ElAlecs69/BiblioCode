// Gráfica de líneas en SVG (sin librerías). series: [{name,color,vals}]; todas comparten ejes.
const nice=v=>{const e=Math.pow(10,Math.floor(Math.log10(v))),f=v/e;return (f<=1?1:f<=2?2:f<=5?5:10)*e};
export function lineChart({labels,series,h=250}){
  const W=600,H=h,L=46,R=14,T=14,B=30,peak=Math.max(0,...series.flatMap(s=>s.vals)),step=nice(Math.max(peak,4)/4),max=step*4;
  const x=i=>L+(labels.length<2?(W-L-R)/2:i*(W-L-R)/(labels.length-1)),y=v=>T+(H-T-B)*(1-v/max);
  const grid=[0,1,2,3,4].map(k=>`<line x1="${L}" x2="${W-R}" y1="${y(k*step)}" y2="${y(k*step)}" style="stroke:var(--line)" stroke-width="2"/><text x="${L-8}" y="${y(k*step)+4}" text-anchor="end" style="fill:var(--mu)" font-size="12">${k*step}</text>`).join('');
  const xl=labels.map((t,i)=>`<text x="${x(i)}" y="${H-8}" text-anchor="middle" style="fill:var(--tx)" font-size="12">${t}</text>`).join('');
  const lines=series.map(s=>`<polyline fill="none" style="stroke:${s.color}" stroke-width="2.5" stroke-linejoin="round" points="${s.vals.map((v,i)=>x(i)+','+y(v)).join(' ')}"/>`
    +s.vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4.5" style="fill:${s.color}"><title>${s.name}: ${v} EXP</title></circle>`).join('')).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de EXP: ${series.map(s=>s.name+' '+s.vals.reduce((a,b)=>a+b,0)+' EXP').join(', ')}">${grid}${xl}${lines}</svg>`;
}
