// How far each string is from true pitch, in cents
import fs from 'fs'; globalThis.window={}; const S=new Function(fs.readFileSync(import.meta.dirname+'/../site/sound.js','utf8')+';return Sound')();
for(const hz of [196,293.66,440,659.26,1318.5]){const sr=48000,b=S._render(hz,sr);let best=0,bl=0;const n=24000,o=9600;
 const L0=sr/hz; const ac=l=>{let s=0;for(let i=0;i<n;i++)s+=b[o+i]*b[o+i+l];return s}; const m=Math.round(10*L0);let v=[];for(let l=m-8;l<=m+8;l++){const a=ac(l);if(a>best){best=a;bl=l}}
 const a=ac(bl-1),c=ac(bl+1),f=bl+(a-c)/(2*(a-2*best+c)); const rms=(t)=>Math.sqrt(b.slice(t*sr,t*sr+2400).reduce((s,x)=>s+x*x,0)/2400);
 console.log(hz,'cents off',(1200*Math.log2(sr*10/f/hz)).toFixed(1),'rms 0/.5/1/2s',[0,.5,1,2].map(t=>rms(t).toFixed(4)).join(' '),'nan',b.some(x=>x!==x))}
