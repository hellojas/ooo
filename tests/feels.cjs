// Playwright suite for public/feels. Serves public/ statically, drives each toy, asserts via window.__feels.
// Usage: node tests/feels.cjs [shotDir]
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public'),SHOTS=process.argv[2]||null,PORT=4391;
const MIME={'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.css':'text/css'};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(PORT);
const U=p=>`http://localhost:${PORT}/feels/${p}`;
(async()=>{
const b=await chromium.launch();const log=[];let fails=0;
async function page(ctxOpts={}){const ctx=await b.newContext({viewport:{width:1280,height:800},...ctxOpts});const p=await ctx.newPage();p.errs=[];
  p.on('pageerror',e=>p.errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))p.errs.push('CONSOLE '+m.text().slice(0,160))});return p}
const F=p=>p.evaluate(()=>window.__feels);
async function step(name,fn){try{await fn();log.push('ok   '+name)}catch(e){fails++;log.push('FAIL '+name+': '+String(e.message).split('\n')[0].slice(0,200))}}
const shot=async(p,n)=>{if(SHOTS)await p.screenshot({path:path.join(SHOTS,n+'.png')})};
const noErr=p=>{if(p.errs.length)throw new Error(p.errs.join(' | '))};

// hub
await step('hub: three cards link out',async()=>{const p=await page();await p.goto(U(''));const hrefs=await p.$$eval('a.card',as=>as.map(a=>a.getAttribute('href')));if(hrefs.join()!=='awe/,dread/,glee/')throw new Error(hrefs);if((await p.locator('.list span').count())<80)throw new Error('emotion list short');await shot(p,'hub');noErr(p);await p.context().close()});

// awe
await step('awe: hold zooms out, captions advance, home returns',async()=>{const p=await page();await p.goto(U('awe/?speed=4'));await p.waitForTimeout(800);
  const c0=(await F(p)).caption;await p.mouse.move(640,400);await p.mouse.down();await p.waitForTimeout(2500);let s=await F(p);await shot(p,'awe-mid');await p.waitForTimeout(2500);s=await F(p);await p.mouse.up();
  if(s.z<8)throw new Error('z only '+s.z.toFixed(2));if(s.caption===c0)throw new Error('caption stuck');if(!s.audio)throw new Error('audio not started');
  await p.waitForTimeout(1200);await shot(p,'awe-far');log.push(`     z=${s.z.toFixed(1)} "${s.caption}"`);
  await p.click('#home');await p.waitForTimeout(2500);const h=await F(p);if(Math.abs(h.z)>.05)throw new Error('home failed z='+h.z);
  await p.keyboard.down('ArrowDown');await p.waitForTimeout(1500);await p.keyboard.up('ArrowDown');if((await F(p)).z>-1)throw new Error('inward failed');noErr(p);await p.context().close()});
await step('awe: very far is numerically stable',async()=>{const p=await page();await p.goto(U('awe/?speed=40'));await p.mouse.move(640,400);await p.mouse.down();await p.waitForTimeout(6000);await p.mouse.up();const s=await F(p);
  if(!(s.z>100)||!isFinite(s.z))throw new Error('z '+s.z);if(s.layers>12)throw new Error('cache grew '+s.layers);
  const lit=await p.evaluate(()=>{const c=document.getElementById('c'),x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<x.length;i+=64)if(x[i]+x[i+1]+x[i+2]>60)n++;return n});if(lit<50)throw new Error('canvas dark at far zoom: '+lit);
  log.push(`     z=${s.z.toFixed(0)} "${s.caption}" lit=${lit}`);await shot(p,'awe-googol');noErr(p);await p.context().close()});

// dread
await step('dread: full arc fires every beat in order and ends',async()=>{const p=await page({timezoneId:'America/New_York'});await p.goto(U('dread/?speed=12'));await p.fill('#name','Jas');await p.click('#nf button');
  await p.waitForTimeout(400);if((await F(p)).tasks.length!==4)throw new Error('seed tasks');
  await p.fill('#add','practice piano');await p.click('#af button');await p.waitForTimeout(300);if(!(await F(p)).tasks.includes('practice piano'))throw new Error('add failed');
  for(let i=0;i<20;i++){await p.mouse.move(100+i*30,300+(i%5)*40);await p.waitForTimeout(40)}
  await p.waitForTimeout(3500);await shot(p,'dread-early');
  await p.waitForTimeout(3500);const mid=await F(p);await shot(p,'dread-mid');
  // swap: check two boxes, one should come undone
  await p.locator('#list input').nth(0).check({force:true});await p.waitForTimeout(150);await p.locator('#list input').nth(1).check({force:true});await p.waitForTimeout(900);
  await p.waitForTimeout(6000);await shot(p,'dread-late');
  const typed=await (async()=>{await p.fill('#add','');await p.type('#add','hello');return p.inputValue('#add')})();
  await p.waitForTimeout(5000);const s=await F(p);
  const want=['praise','blink','swap','time','eyes','corner','flinch','misname','move','rewrite','drain','flat','behind','we','eat','fine','swarm','end'];
  if(s.fired.join()!==want.join())throw new Error('beats '+s.fired.join());if(!s.ended)throw new Error('not ended');
  if(!/^it's/.test(typed))throw new Error('typing not eaten: '+typed);
  if(!(await p.locator('#end.on').count()))throw new Error('end card hidden');if(await p.title()!=="I'll keep it")throw new Error('title '+await p.title());
  log.push(`     mid t=${mid.t.toFixed(0)} fired=${mid.fired.length}; end tasks=${s.tasks.length}`);await p.waitForTimeout(3500);await shot(p,'dread-end');noErr(p);await p.context().close()});
await step('dread: mobile narrow viewport, eyes spawn without hanging',async()=>{const p=await page({...devices['iPhone 13']});await p.goto(U('dread/?speed=30'));await p.fill('#name','J');await p.tap('#nf button');await p.waitForTimeout(6000);
  const s=await F(p);if(!s.fired.includes('swarm'))throw new Error('stalled at '+s.fired.slice(-1));await shot(p,'dread-mobile');noErr(p);await p.context().close()});

// glee
await step('glee: 22 presses reach chaos, bodies capped, perf ok',async()=>{const p=await page();await p.goto(U('glee/'));
  for(let i=0;i<22;i++){await p.keyboard.press('Space');await p.waitForTimeout(i<9?350:250);if(i===4)await shot(p,'glee-5');if(i===9)await shot(p,'glee-10')}
  await p.waitForTimeout(2500);const s=await F(p);if(s.level!==22)throw new Error('level '+s.level);if(s.bodies<200)throw new Error('few bodies '+s.bodies);if(s.bodies>420)throw new Error('over cap '+s.bodies);
  if(!(await p.locator('#less').isVisible()))throw new Error('no less button');log.push(`     bodies=${s.bodies} fps=${s.fps} cap="${s.caption}"`);if(s.fps<30)throw new Error('fps '+s.fps);
  await shot(p,'glee-max');await p.click('#less');await p.waitForTimeout(200);if(await p.locator('#no').evaluate(e=>getComputedStyle(e).opacity)<.5)throw new Error('less did not say no');noErr(p);await p.context().close()});
await step('glee: grab and fling a blob',async()=>{const p=await page();await p.goto(U('glee/'));await p.click('#more');await p.waitForTimeout(2500);
  const pos=await p.evaluate(()=>{const t=window.__feels;return null});
  // find the blob by scanning the canvas for color near the floor
  const pt=await p.evaluate(()=>{const c=document.getElementById('c'),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data,w=c.width,s=devicePixelRatio;for(let y=c.height-2;y>0;y-=3)for(let i=0;i<w;i+=3){if(d[(y*w+i)*4+3]>200)return[i/s,y/s-12]}return null});
  if(!pt)throw new Error('no blob drawn');await p.mouse.move(pt[0],pt[1]);await p.mouse.down();await p.waitForTimeout(100);if(!(await F(p)).grabbing)throw new Error('grab missed at '+pt);
  await p.mouse.move(pt[0]-100,pt[1]-200,{steps:3});await p.mouse.move(pt[0]-250,pt[1]-450,{steps:2});await p.mouse.up();noErr(p);await p.context().close()});
await step('glee: touch taps on mobile',async()=>{const p=await page({...devices['Pixel 7']});await p.goto(U('glee/'));for(let i=0;i<6;i++){await p.tap('#more');await p.waitForTimeout(250)}const s=await F(p);if(s.level!==6)throw new Error('level '+s.level);await shot(p,'glee-mobile');noErr(p);await p.context().close()});

console.log(log.join('\n'));console.log(fails?`\n${fails} FAILED`:'\nall passed');await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.log('HARNESS',e);process.exit(1)});
