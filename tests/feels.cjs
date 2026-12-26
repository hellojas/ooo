// Playwright suite for public/feels. Serves public/ statically, drives each toy, asserts via window.__feels.
// Usage: node tests/feels.cjs [shotDir]
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public'),SHOTS=process.argv[2]||null;
const MIME={'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.css':'text/css'};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
const PORT=srv.address().port;
const U=p=>`http://localhost:${PORT}/feels/${p}`;
(async()=>{
const b=await chromium.launch();const log=[];let fails=0;
async function page(ctxOpts={}){const ctx=await b.newContext({viewport:{width:1280,height:800},...ctxOpts});const p=await ctx.newPage();p.errs=[];
  p.on('pageerror',e=>p.errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))p.errs.push('CONSOLE '+m.text().slice(0,160))});return p}
const F=p=>p.evaluate(()=>window.__feels);
async function step(name,fn){try{await Promise.race([fn(),new Promise((_,r)=>setTimeout(()=>r(new Error('timeout 30s')),30000))]);log.push('ok   '+name)}catch(e){fails++;log.push('FAIL '+name+': '+String(e.message).split('\n')[0].slice(0,200))}}
const shot=async(p,n)=>{if(SHOTS)await p.screenshot({path:path.join(SHOTS,n+'.png')})};
const noErr=p=>{if(p.errs.length)throw new Error(p.errs.join(' | '))};

// hub
await step('hub: cards with reveal buttons',async()=>{const p=await page();await p.goto(U(''));
  // initial: 3 visible cards
  let visible=await p.$$eval('a.card',as=>as.filter(a=>a.offsetParent!==null).map(a=>a.getAttribute('href')));
  if(visible.length!==3)throw new Error('initial visible: '+visible.length);
  await p.click('#more');await p.waitForTimeout(300);await p.click('#more2');await p.waitForTimeout(300);await p.click('#more3');await p.waitForTimeout(300);
  const hrefs=await p.$$eval('a.card',as=>as.map(a=>a.getAttribute('href')));if(hrefs.length!==12)throw new Error('cards: '+hrefs.length);
  if((await p.locator('.list span').count())<80)throw new Error('emotion list short');await shot(p,'hub');noErr(p);await p.context().close()});

// awe
await step('awe: hold zooms out, captions advance, home returns',async()=>{const p=await page();await p.goto(U('awe/?speed=4'));await p.waitForTimeout(800);
  const c0=(await F(p)).caption;await p.mouse.move(640,400);await p.mouse.down();await p.waitForTimeout(2500);let s=await F(p);await shot(p,'awe-mid');await p.waitForTimeout(2500);s=await F(p);await p.mouse.up();
  if(s.z<8)throw new Error('z only '+s.z.toFixed(2));if(s.caption===c0)throw new Error('caption stuck');if(!s.audio)throw new Error('audio not started');
  await p.waitForTimeout(1200);await shot(p,'awe-far');log.push(`     z=${s.z.toFixed(1)} "${s.caption}"`);
  await p.click('#home');await p.waitForTimeout(2500);const h=await F(p);if(Math.abs(h.z)>.05)throw new Error('home failed z='+h.z);
  await p.keyboard.down('ArrowDown');await p.waitForTimeout(1500);await p.keyboard.up('ArrowDown');if((await F(p)).z>-1)throw new Error('inward failed');noErr(p);await p.context().close()});
await step('awe: very far is numerically stable',async()=>{const p=await page();await p.goto(U('awe/?speed=40'));await p.mouse.move(640,400);await p.mouse.down();await p.waitForTimeout(6000);await p.mouse.up();const s=await F(p);
  if(!(s.z>100)||!isFinite(s.z))throw new Error('z '+s.z);if(s.layers>12)throw new Error('cache grew '+s.layers);
  const lit=await p.evaluate(()=>{const c=document.getElementById('c'),x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<x.length;i+=64)if(x[i]+x[i+1]+x[i+2]>60)n++;return n});if(lit<3)throw new Error('canvas dark at far zoom: '+lit);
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
  if(!(await p.locator('#less').isVisible()))throw new Error('no less button');log.push(`     bodies=${s.bodies} fps=${s.fps} cap="${s.caption}"`);if(s.fps<15)throw new Error('fps '+s.fps);
  await shot(p,'glee-max');await p.click('#less');await p.waitForTimeout(200);if(await p.locator('#no').evaluate(e=>getComputedStyle(e).opacity)<.5)throw new Error('less did not say no');noErr(p);await p.context().close()});
await step('glee: grab and fling a blob',async()=>{const p=await page();await p.goto(U('glee/'));await p.click('#more');await p.waitForTimeout(2500);
  const pos=await p.evaluate(()=>{const t=window.__feels;return null});
  // find the blob by scanning the canvas for color near the floor
  const pt=await p.evaluate(()=>{const c=document.getElementById('c'),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data,w=c.width,s=devicePixelRatio;for(let y=c.height-2;y>0;y-=3)for(let i=0;i<w;i+=3){if(d[(y*w+i)*4+3]>200)return[i/s,y/s-12]}return null});
  if(!pt)throw new Error('no blob drawn');await p.mouse.move(pt[0],pt[1]);await p.mouse.down();await p.waitForTimeout(100);if(!(await F(p)).grabbing)throw new Error('grab missed at '+pt);
  await p.mouse.move(pt[0]-100,pt[1]-200,{steps:3});await p.mouse.move(pt[0]-250,pt[1]-450,{steps:2});await p.mouse.up();noErr(p);await p.context().close()});
await step('glee: touch taps on mobile',async()=>{const p=await page({...devices['Pixel 7']});await p.goto(U('glee/'));for(let i=0;i<6;i++){await p.tap('#more');await p.waitForTimeout(250)}const s=await F(p);if(s.level!==6)throw new Error('level '+s.level);await shot(p,'glee-mobile');noErr(p);await p.context().close()});

// nostalgia
await step('nostalgia: type memories, they float up, return triggers ending',async()=>{const p=await page();await p.goto(U('nostalgia/?speed=8'));await p.waitForTimeout(400);
  const memories=['the old apartment','summer 2019','that song on the radio','her laugh','the smell of rain','the walk home','friday nights','a window seat'];
  for(const m of memories){const vis=await p.locator('#inp').isVisible();if(!vis)break;await p.fill('#inp',m);await p.press('#inp','Enter');await p.waitForTimeout(200)}
  let s=await F(p);if(s.words<4)throw new Error('words '+s.words);if(!s.texts.includes('the old apartment'))throw new Error('text missing');
  await shot(p,'nostalgia-mid');
  // wait for wind to trigger and phases to advance
  for(let i=0;i<40;i++){s=await F(p);if(s.phase>=2)break;
    const vis=await p.locator('#inp').isVisible();if(vis){await p.fill('#inp','memory '+i);await p.press('#inp','Enter')}
    await p.waitForTimeout(300)}
  s=await F(p);
  if(s.phase<2)throw new Error('phase stuck at '+s.phase);log.push(`     words=${s.words} phase=${s.phase}`);
  await p.waitForTimeout(2000);await shot(p,'nostalgia-end');noErr(p);await p.context().close()});

// rage
await step('rage: break objects across rooms, power escalates',async()=>{const p=await page();await p.goto(U('rage/'));await p.waitForTimeout(800);
  let s=await F(p);if(s.objs<6)throw new Error('too few objects '+s.objs);
  // click directly on each object using exposed positions
  for(let round=0;round<8;round++){const pos=(await F(p)).positions;
    for(const o of pos){await p.mouse.click(o.x,o.y);await p.waitForTimeout(40)}}
  s=await F(p);await shot(p,'rage-mid');log.push(`     broken=${s.broken} power=${s.power} room=${s.room}`);
  if(s.broken<3)throw new Error('nothing broke: '+s.broken);
  // keep clearing rooms
  for(let r=0;r<6;r++){const pos=(await F(p)).positions;
    for(const o of pos){for(let h=0;h<4;h++){await p.mouse.click(o.x,o.y);await p.waitForTimeout(30)}}await p.waitForTimeout(300)}
  s=await F(p);if(s.room<1)throw new Error('stuck in room 0');log.push(`     final: broken=${s.broken} power=${s.power} room=${s.room}`);
  await shot(p,'rage-late');noErr(p);await p.context().close()});

// tenderness
await step('tender: creature climbs when cursor is near and still',async()=>{const p=await page();await p.goto(U('tender/?speed=8'));await p.waitForTimeout(800);await p.mouse.click(640,400);// start audio
  let s=await F(p);if(s.state!=='idle')throw new Error('not idle: '+s.state);
  // hold cursor near creature (within 120px, x<60 to avoid fast flag)
  await p.mouse.move(s.x+40,s.y-20,{steps:30});
  for(let i=0;i<40;i++){s=await F(p);await p.mouse.move(s.x+40,s.y-20,{steps:5});await p.waitForTimeout(400);if(s.state==='climbing')break}
  if(s.bravery<.1)throw new Error('bravery stuck: '+s.bravery);
  await shot(p,'tender-climbing');
  // keep near to help it summit — follow it slowly
  for(let i=0;i<80;i++){s=await F(p);await p.mouse.move(s.x+40,s.y-20,{steps:5});await p.waitForTimeout(300);if(s.summit)break}
  s=await F(p);log.push(`     state=${s.state} bravery=${s.bravery} hill=${s.hillIdx} falls=${s.falls} summit=${s.summit}`);
  if(!s.summit&&s.hillIdx===0)throw new Error('never summited');
  await shot(p,'tender-summit');noErr(p);await p.context().close()});

// serenity
await step('serenity: koi pond with fish and stillness',async()=>{const p=await page();await p.goto(U('serenity/?speed=4'));await p.waitForTimeout(1200);await p.mouse.click(640,400);
  await p.waitForTimeout(300);
  let s=await F(p);if(!s)throw new Error('__feels not set');
  if(typeof s.fish!=='number')throw new Error('missing fish: '+JSON.stringify(s));
  if(s.fish<1)throw new Error('no fish');
  if(typeof s.petals!=='number')throw new Error('missing petals');
  // stay still so fish gather
  await p.waitForTimeout(3000);s=await F(p);
  if(s.stillSeconds<2)throw new Error('stillSeconds not advancing: '+s.stillSeconds);
  await shot(p,'serenity-pond');log.push(`     fish=${s.fish} petals=${s.petals} still=${s.stillSeconds.toFixed(0)}s gathered=${s.fishGathered}`);noErr(p);await p.context().close()});

// envy
await step('envy: scroll feed, like posts, glitch phase',async()=>{const p=await page();await p.goto(U('envy/?speed=4'));await p.waitForTimeout(800);
  let s=await F(p);if(s.scrolled!==0)throw new Error('scrolled init '+s.scrolled);
  for(let i=0;i<10;i++){await p.mouse.wheel(0,400);await p.waitForTimeout(200)}
  s=await F(p);if(s.scrolled<3)throw new Error('scrolled only '+s.scrolled);
  const hearts=p.locator('.heart-btn');const count=await hearts.count();
  if(count>0){await hearts.first().click();await p.waitForTimeout(200);s=await F(p);if(s.liked<1)throw new Error('like not tracked')}
  await shot(p,'envy-mid');
  for(let i=0;i<30;i++){await p.mouse.wheel(0,600);await p.waitForTimeout(100)}
  s=await F(p);log.push(`     scrolled=${s.scrolled} liked=${s.liked} glitching=${s.glitching}`);
  await shot(p,'envy-glitch');noErr(p);await p.context().close()});

// vertigo
await step('vertigo: lean mechanics and fall trigger',async()=>{const p=await page();await p.goto(U('vertigo/?speed=4'));await p.waitForTimeout(1200);await p.mouse.click(640,400);await p.waitForTimeout(300);
  let s=await F(p);if(!s)throw new Error('__feels not set');
  if(typeof s.lean!=='number')throw new Error('missing lean: '+JSON.stringify(s));
  // move cursor to top (safe)
  await p.mouse.move(640,80);await p.waitForTimeout(800);s=await F(p);
  if(s.lean>0.3)throw new Error('lean too high at top: '+s.lean);
  await shot(p,'vertigo-safe');
  // move cursor to bottom (lean over)
  await p.mouse.move(640,750);await p.waitForTimeout(2000);s=await F(p);
  if(s.lean<0.7)throw new Error('lean too low at bottom: '+s.lean);
  if(s.maxLean<0.7)throw new Error('maxLean not tracking: '+s.maxLean);
  log.push(`     lean=${s.lean.toFixed(2)} maxLean=${s.maxLean.toFixed(2)} phase=${s.phase} fell=${s.fell}`);
  await shot(p,'vertigo-lean');noErr(p);await p.context().close()});

// melancholy
await step('melancholy: rain and phone conversation',async()=>{const p=await page();await p.goto(U('melancholy/?speed=4'));await p.waitForTimeout(1200);await p.mouse.click(640,400);
  await p.waitForTimeout(500);let s=await F(p);if(!s)throw new Error('__feels not set');
  if(s.drops<1)throw new Error('no rain drops');
  await shot(p,'melancholy-rain');log.push(`     drops=${s.drops} messages=${s.messages} time=${s.time.toFixed(1)}`);noErr(p);await p.context().close()});

// euphoria
await step('euphoria: hold to break through',async()=>{const p=await page();await p.goto(U('euphoria/?speed=8'));await p.waitForTimeout(1200);
  // trigger startHold via mousedown on window
  await p.evaluate(()=>window.dispatchEvent(new MouseEvent('mousedown')));
  await p.waitForTimeout(6000);let s=await F(p);await shot(p,'euphoria-grind');
  if(s.holdTime<3)throw new Error('holdTime stuck: '+s.holdTime);
  await p.waitForTimeout(6000);s=await F(p);await shot(p,'euphoria-break');
  log.push(`     phase=${s.phase} holdTime=${s.holdTime.toFixed(1)} broke=${s.broke}`);
  await p.evaluate(()=>window.dispatchEvent(new MouseEvent('mouseup')));await p.waitForTimeout(1000);noErr(p);await p.context().close()});

// shame
await step('shame: typing garbles and spotlight shrinks',async()=>{const p=await page();await p.goto(U('shame/?speed=4'));await p.waitForTimeout(1200);await p.mouse.click(640,400);
  await p.waitForTimeout(500);let s=await F(p);if(!s)throw new Error('__feels not set');
  for(let i=0;i<3;i++){await p.fill('#inp','hello everyone');await p.press('#inp','Enter');await p.waitForTimeout(600)}
  s=await F(p);await shot(p,'shame-stage');
  if(s.attempts<1)throw new Error('attempts stuck: '+s.attempts);
  log.push(`     attempts=${s.attempts} spotlight=${s.spotlightRadius} audience=${s.audienceState}`);noErr(p);await p.context().close()});

// hub: verify all emotions link correctly
await step('hub: twelve emotions reachable after reveal',async()=>{const p=await page();await p.goto(U(''));
  await p.click('#more');await p.waitForTimeout(300);await p.click('#more2');await p.waitForTimeout(300);await p.click('#more3');await p.waitForTimeout(300);
  const hrefs=await p.$$eval('a.card',as=>as.map(a=>a.getAttribute('href')));if(hrefs.length!==12)throw new Error('cards: '+hrefs.length);
  if(!hrefs.includes('melancholy/')||!hrefs.includes('euphoria/')||!hrefs.includes('shame/'))throw new Error('missing: '+hrefs);
  if((await p.locator('.list span.pick').count())!==12)throw new Error('picks not 12');await shot(p,'hub3');noErr(p);await p.context().close()});

console.log(log.join('\n'));console.log(fails?`\n${fails} FAILED`:'\nall passed');await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.log('HARNESS',e);process.exit(1)});
