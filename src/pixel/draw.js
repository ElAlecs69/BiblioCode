export const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
export const rect=(c,col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x|0,y|0,w,h)};
export function disc(c,col,cx,cy,r){c.fillStyle=col;for(let y=-r;y<=r;y++){const w=Math.round(Math.sqrt(r*r-y*y));c.fillRect((cx-w)|0,(cy+y)|0,2*w+1,1)}}
export const bands=(c,W,H,cols)=>{const h=Math.ceil(H/cols.length);cols.forEach((col,i)=>rect(c,col,0,i*h,W,h+1))};
export function sprite(c,rows,pal,x,y){rows.forEach((r,j)=>{for(let i=0;i<r.length;i++)if(r[i]!=='.')rect(c,pal[r[i]],x+i,y+j,1,1)})}
