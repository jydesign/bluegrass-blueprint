// Screenshots: CHROME=/path/to/chrome node shot.mjs "name|width|height|#model|optional page script" ...
import {chromium} from 'playwright-core'; import http from 'http'; import fs from 'fs';
const here=import.meta.dirname, root=here+'/../site', out=here+'/shots/'; fs.mkdirSync(out,{recursive:true});
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p=='/')p='/index.html';try{r.setHeader('content-type',p.endsWith('js')?'text/javascript':p.endsWith('woff2')?'font/woff2':p.endsWith('txt')?'text/plain':'text/html');r.end(fs.readFileSync(root+p))}catch{r.statusCode=404;r.end()}}).listen(+(process.env.P||8123));
const b=await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}).catch(e=>{console.log(e.message.slice(0,600));process.exit(1)});
const steps=process.argv.slice(2);
for(const s of steps){const [name,w,h,hash,act]=s.split('|');const pg=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+(process.env.D||1)});
 pg.on('console',m=>console.log(name,m.type(),m.text().slice(0,700)));pg.on('pageerror',e=>console.log(name,'ERR',e.message,e.stack.slice(0,300)));
 pg.setDefaultTimeout(20000);const t=Date.now();await pg.goto('http://localhost:'+(process.env.P||8123)+'/'+(hash||''));await pg.waitForTimeout(1500);if(act)await eval('(async()=>{'+act+'})()');await pg.waitForTimeout(1500);
 await pg.screenshot({path:out+name+'.png'});console.log(name,Date.now()-t,'ms');await pg.close();}
await b.close();srv.close();
