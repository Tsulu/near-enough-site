// Near Enuff: the game. Plain JavaScript, no build step.
import {makeApi} from './api.js';

const CFG=window.NE_CONFIG||{};
const PI=Math.PI;
const $=id=>document.getElementById(id);
// ---- Day number: day 0 is the launch date (config.js `epoch`, same as ne_epoch() in the database) ----
const [EY,EM,ED]=(CFG.epoch||'2026-12-30').split('-').map(Number);
const today=new Date();
const day=Math.max(0,Math.round((Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())-Date.UTC(EY,EM-1,ED))/864e5));
const no=day+1;
// Where shared results and invites point.
const SHARE=CFG.siteUrl||new URL('./',location.href).href;
// Today's questions arrive one at a time from the server; answers only after you've thrown.
let Q=[null,null,null,null,null];
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hash=(a,b)=>{const s=Math.sin(a*12.9898+b*78.233)*43758.5453;return s-Math.floor(s)};

const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:n<10?2:n<1000?1:0});
const words=n=>n>=1e12?(n/1e12).toPrecision(3)/1+' trillion':n>=1e9?(n/1e9).toPrecision(3)/1+' billion':n>=1e6?(n/1e6).toPrecision(3)/1+' million':'';
function parseNum(s){
  s=s.trim().toLowerCase().replace(/[,\s_]/g,'');
  if(!s)return NaN;
  if(/^\d*\.?\d+(e\d+)?$/.test(s))return Number(s);
  const m=s.match(/^(\d*\.?\d+)(k|thousand|m|mil|million|b|bn|billion|t|tn|trillion)$/);
  if(!m)return NaN;
  return parseFloat(m[1])*({k:1e3,thousand:1e3,m:1e6,mil:1e6,million:1e6,b:1e9,bn:1e9,billion:1e9,t:1e12,tn:1e12,trillion:1e12}[m[2]]);
}

// ---- Scoring: real dartboard parts, rarer = smaller ----
// r = outer edge of the zone on the board (1 = outside of the double ring)
const ZONES=[
  {max:1.05,r:.075,pts:20,name:'BULLSEYE',    chalk:'#f2c94c',em:'🟡'},
  {max:1.2, r:.17, pts:12,name:'OUTER BULL',  chalk:'#f28c38',em:'🟠'},
  {max:5,   r:1,   pts:5, name:'ON THE BOARD',chalk:'#5ab8f0',em:'🔵'}
];
const MISS={pts:0,name:'MISSED',chalk:'#8a8f8c',em:'❌'};
const TH=[0,...ZONES.map(z=>Math.log10(z.max))],RE=[0,...ZONES.map(z=>z.r)];
// A dart's colour is its result: grey miss, blue board, orange outer bull, gold bull, magenta Robin Hood.
const ROBIN='#ff5ad1',RH=Math.log10(1.01);
const eCol=e=>e<=RH?ROBIN:(ZONES.find(z=>e<=Math.log10(z.max))||MISS).chalk;
const dc=r=>eCol(r.e);
function score(g,a,k){
  const e=Math.abs(Math.log10(g/a));
  const zi=ZONES.findIndex(z=>e<=Math.log10(z.max));
  const r=zi<0?Math.min(1.19,1.04+(e-TH[3])*.08):RE[zi]+(RE[zi+1]-RE[zi])*(e-TH[zi])/(TH[zi+1]-TH[zi]);
  const z=zi<0?MISS:ZONES[zi],ang=rng(day*131+k*17+5)()*2*PI;
  return {e,r,zi,z,pts:z.pts,robin:e<=Math.log10(1.01),none:g==null,x:r*Math.cos(ang),y:r*Math.sin(ang)};}
// Hidden extra: within 1% is a "Robin Hood" (darts slang for a dart lodged in another dart). Same 20 points, its own moment.
const zname=r=>r.none?'TOO SLOW':r.robin?'ROBIN HOOD':r.z.name;
const LIMIT=25000;let clock=null;

// ---- Pixel art ----
const cv=$('scene'),ctx=cv.getContext('2d');
const RGB={};const rgb=h=>RGB[h]||(RGB[h]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
const tone=(h,f)=>'rgb('+rgb(h).map(v=>Math.min(255,Math.round(v*f))).join(',')+')';
const BY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const NUMS=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const FONT={0:'111101101101111',1:'010110010010111',2:'111001111100111',3:'111001111001111',4:'101101111001001',5:'111100111001111',6:'111100111101111',7:'111001001001001',8:'111101111101111',9:'111101111001111','N':'101111111111101','o':'000000111101111','.':'000000000000010'};
function pixText(x,s,cx,cy){
  const w=s.length*4-1;let x0=cx-Math.floor(w/2);const y0=cy-2;
  for(const ch of s){const b=FONT[ch];if(b)for(let i=0;i<15;i++)if(b[i]==='1')x.fillRect(x0+i%3,y0+Math.floor(i/3),1,1);x0+=4}
}
function boardPx(x,y,R){
  const d=Math.hypot(x,y)/R;
  if(d<=.075)return'#b8332b';
  if(d<=.17)return'#2f6b3a';
  if(d<=1){
    const a=(Math.atan2(y,x)+PI/2+PI/20+4*PI)%(2*PI),dark=Math.floor(a/(PI/10))%2===0;
    if((d>.56&&d<=.63)||d>.92)return dark?'#b8332b':'#2f6b3a';
    return dark?'#1d1816':'#e3d2a4';
  }
  if(d<=1.22)return'#151110';
  return'#3a2a20';
}
// Static scene: plank wall, wainscot, board cabinet with chalkboard doors, the board and the lamp, lit by a dithered pool of light.
function makeScene(w,h,g,doors){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d'),img=x.createImageData(w,h),d=img.data;
  const {R,cx,cy}=g,r=rng(7),PW=Math.max(5,Math.round(R/5)),shade=[];
  for(let i=0;i<w/PW+2;i++)shade.push(r());
  const dOK=doors&&cx-2.8*R>=2&&cx+2.8*R<=w-2;g.doors=dOK;
  const rail=Math.floor(cy+1.85*R);
  for(let y=0;y<h;y++)for(let X=0;X<w;X++){
    const bx=X-cx+.5,by=y-cy+.5,ax=Math.abs(bx),ay=Math.abs(by),dist=Math.hypot(bx,by)/R;
    let col;
    if(dist<=1.27)col=boardPx(bx,by,R);
    else if(ax<=1.34*R&&ay<=1.34*R)col=(ax>1.29*R||ay>1.29*R)?((by<-1.29*R&&by>-1.32*R)||(bx<-1.29*R&&bx>-1.32*R)?'#8a5a34':'#6b4226'):'#21140d';
    else if(dOK&&ay<=1.34*R&&ax>=1.38*R&&ax<=2.8*R){const inner=ay<=1.24*R&&ax>=1.48*R&&ax<=2.7*R;col=inner?(hash(X,y)<.04?'#2c3a33':'#1f2a25'):(by<-1.3*R?'#8a5a34':'#6b4226')}
    else if(y>=rail&&y<rail+2)col=y===rail?'#8a5a34':'#4a2c1c';
    else{
      const p=Math.floor(X/PW),seam=X%PW===0;
      col=seam?'#1c110b':(shade[p]>.5?'#43281a':'#3a2216');
      if(!seam&&hash(p*7+X%PW,Math.floor(y/4))<.06)col='#2e1b11';
      if(y>rail)col=seam?'#1c110b':(Math.floor((y-rail)/Math.max(6,R*.4))%2?'#2f1c12':'#352015');
    }
    const lx=bx/(R*2.7),ly=(by+R*.35)/(R*2.4);
    const L=Math.min(1,(1-Math.min(1,Math.hypot(lx,ly)))*1.3+.1);
    const q=Math.min(4,Math.floor(L*4+BY[(y&3)*4+(X&3)]/16)),f=.3+.7*q/4;
    const c3=rgb(col),i=(y*w+X)*4;
    d[i]=Math.min(255,c3[0]*f*1.06);d[i+1]=c3[1]*f;d[i+2]=c3[2]*f*.9;d[i+3]=255;
  }
  x.putImageData(img,0,0);
  if(R>=26){x.fillStyle='#d9c99c';NUMS.forEach((n,i)=>{const a=i*PI/10-PI/2;pixText(x,String(n),Math.round(cx+Math.cos(a)*1.11*R),Math.round(cy+Math.sin(a)*1.11*R))})}
  // lamp: green enamel shade on a cord, warm bulb
  const ly=Math.round(cy-1.95*R),sw=Math.round(R*.8),sh=Math.max(4,Math.round(R*.2));
  x.fillStyle='#0c0704';x.fillRect(cx,0,1,Math.max(0,ly-sh));
  for(let i=0;i<sh;i++){const ww=Math.round(sw*(.35+.65*i/sh));x.fillStyle=i===0?'#5d9a78':i<sh-1?'#2e5a44':'#1b3528';x.fillRect(cx-Math.floor(ww/2),ly-sh+i,ww,1);x.fillStyle='#4b8a68';x.fillRect(cx-Math.floor(ww/2),ly-sh+i,1,1)}
  x.fillStyle='#fff1b8';x.fillRect(cx-2,ly,5,2);x.fillStyle='#f7d08a';x.fillRect(cx-3,ly,1,1);x.fillRect(cx+3,ly,1,1);x.fillRect(cx-1,ly+2,3,1);
  return c;
}
// A landed dart seen from behind: flights in an X, shaft end in the middle.
const SPR=['FF...FF','Fff.ffF','.ffsff.','..scs..','.ffsff.','Fff.ffF','FF...FF'];
function dartAt(x,px,py,col,m=1){
  const P={F:tone(col,.55),f:col,s:'#5e636b',c:'#f2f2ea'};
  x.fillStyle='rgba(0,0,0,.45)';
  SPR.forEach((row,j)=>[...row].forEach((ch,i)=>{if(ch!=='.')x.fillRect(px+(i-2)*m,py+(j-2)*m,m,m)}));
  SPR.forEach((row,j)=>[...row].forEach((ch,i)=>{if(ch!=='.'){x.fillStyle=P[ch];x.fillRect(px+(i-3)*m,py+(j-3)*m,m,m)}}));
}

// ---- Layout ----
let S=3,W=0,H=0,G={R:30,cx:50,cy:50},bg=null,shown=0,mode='board',parts=[];
const panel=$('panel');
function layout(){
  S=Math.max(2,Math.min(6,Math.round(Math.min(innerWidth,innerHeight*.9)/150)));
  W=Math.ceil(innerWidth/S);H=Math.ceil(innerHeight/S);
  cv.width=W;cv.height=H;cv.style.width=W*S+'px';cv.style.height=H*S+'px';
  const top=Math.ceil($('top').getBoundingClientRect().bottom/S)+4;
  const bot=Math.floor(panel.getBoundingClientRect().top/S)-3;
  const avail=Math.max(50,bot-top);
  const R=Math.max(18,Math.floor(Math.min(W*.36,avail*.37)));
  G={R,cx:Math.floor(W/2),cy:Math.floor(top+avail/2)};
  bg=makeScene(W,H,G,true);
  $('stamp').style.top=Math.round((G.cy-G.R*.6)*S)+'px';
  if(mode==='board')draw();
}
// Chalk on the cabinet doors, written as HTML laid over the canvas so it stays crisp:
// today's specials (the scoring zones) on the left, tonight's darts, total and streak on the right.
const doorL=document.createElement('div'),doorR=document.createElement('div');
doorL.className=doorR.className='door';doorL.hidden=doorR.hidden=true;
doorL.setAttribute('aria-hidden','true');doorR.setAttribute('aria-hidden','true');
document.body.append(doorL,doorR);
let doorKey='';
function doorBox(el,x0){const r=cv.getBoundingClientRect(),w=1.22*G.R*S;Object.assign(el.style,{left:r.left+x0*S+'px',top:r.top+(G.cy-1.24*G.R)*S+'px',width:w+'px',height:2.48*G.R*S+'px',fontSize:Math.max(12,Math.min(26,w/11.5))+'px'})}
function tally(n){let s='';for(let i=0;i<n;i++){if(i%5===0)s+='<span class="grp">';s+=i%5===4?'<i class="x"></i></span>':'<i></i>'}if(n%5)s+='</span>';return s}
function chalk(){
  doorL.hidden=doorR.hidden=!G.doors;
  if(!G.doors)return;
  doorBox(doorL,G.cx-2.7*G.R);doorBox(doorR,G.cx+1.48*G.R);
  const s=stats(),streak=s.last>=day-1?s.streak:0,rs=results().slice(0,shown),k=st.guesses.length,now=st.phase==='ask'?k:-1;
  const key=[no,shown,k,st.phase,streak].join();if(key===doorKey)return;doorKey=key;
  const m=(c,n,p,w)=>`<li style="--c:${c}"><b>${n}</b><i></i><em>${p}</em><small>${w}</small></li>`;
  doorL.innerHTML=`<h4>TODAY'S<br>SPECIALS</h4><ul class="menu">${m(ZONES[0].chalk,'BULLSEYE',20,'within 5%')}${m(ZONES[1].chalk,'OUTER BULL',12,'within 20%')}${m(ZONES[2].chalk,'ON THE BOARD',5,'within 5×')}${m(ROBIN,'ROBIN HOOD','★','within 1%')}</ul><p>5 darts · 25s each<br>one board for everyone</p>`;
  const rows=[0,1,2,3,4].map(i=>{const r=rs[i];
    return r?`<li><span>${i+1}</span><b style="background:${dc(r)}"></b><em>${r.pts}</em></li>`
      :`<li class="${i===now?'now':'todo'}"><span>${i+1}</span><b></b><em>${i===now?'◀':'–'}</em></li>`}).join('');
  doorR.innerHTML=`<h4>No.${no}</h4><ol class="sc">${rows}</ol><hr><div class="tot">${rs.reduce((a,r)=>a+r.pts,0)}<small>/100</small></div>`+
    (streak?`<div class="tally">${tally(Math.min(streak,20))}</div><p>${streak} night streak</p>`:`<p>play tonight to<br>start a streak</p>`);
}
addEventListener('resize',()=>{doorKey=''});
function draw(ox=0,oy=0){
  ctx.fillStyle='#120a06';ctx.fillRect(0,0,W,H);
  ctx.drawImage(bg,ox,oy);
  chalk();
  results().slice(0,shown).forEach((r,k)=>dartAt(ctx,G.cx+ox+Math.round(r.x*G.R),G.cy+oy+Math.round(r.y*G.R),dc(r),G.R>=44?2:1));
  for(const p of parts){ctx.fillStyle=p.c;ctx.fillRect(Math.round(p.x)+ox,Math.round(p.y)+oy,1,1)}
}

// ---- Flight cutscene: side view, the pub smearing past, air lines peeling off the dart ----
let fl=null;
function flyInit(){
  const r=rng(day*7+shown*3+1);fl=[];
  for(let i=0;i<90;i++){const layer=i%3;fl.push({x:r()*W*1.3,y:Math.floor(r()*H),len:3+r()*(10+layer*22),sp:(.12+layer*.32)*(.7+r()*.6),layer,
    c:layer===2?'#fff3d6':layer===1?(r()<.5?'#f2b75b':'#c98a3a'):(r()<.5?'#4a2c1c':'#5a3622')})}
}
function dartSide(x,cx,cy,Lp,col){
  const x0=Math.round(cx-Lp/2),fL=Math.round(Lp*.3),shL=Math.round(Lp*.13),bL=Math.round(Lp*.33),tL=Lp-fL-shL-bL,fh=Math.max(3,Math.round(Lp/11));
  for(let i=0;i<fL;i++){
    const t=i/fL,hh=Math.max(1,Math.round(fh*(1-t*.8)));
    x.fillStyle=i<2?tone(col,.55):(i>fL*.35&&i<fL*.5)?tone(col,1.25):col;
    x.fillRect(x0+i,cy-hh,1,hh);x.fillRect(x0+i,cy+2,1,hh);
  }
  x.fillStyle='#2a2a30';x.fillRect(x0,cy,fL+shL,2);
  const bx=x0+fL+shL;
  x.fillStyle='#9aa0a8';x.fillRect(bx,cy-1,bL,4);
  x.fillStyle='#d4d8de';x.fillRect(bx,cy-1,bL,1);
  x.fillStyle='#5e636b';x.fillRect(bx,cy+2,bL,1);
  x.fillStyle='#4a4e55';for(let i=2;i<bL-1;i+=3)x.fillRect(bx+i,cy,1,2);
  x.fillStyle='#ecece4';x.fillRect(bx+bL,cy,tL,1);
  x.fillStyle='#a8a8a0';x.fillRect(bx+bL,cy+1,Math.round(tL*.6),1);
  return {x0,x1:bx+bL+tL};
}
function drawFly(T,dt,speed,col){
  ctx.fillStyle='#1a0f0a';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#24150d';ctx.fillRect(0,Math.round(H*.64),W,H);
  ctx.fillStyle='#3a2216';ctx.fillRect(0,Math.round(H*.64),W,1);
  for(const s of fl){
    s.x-=s.sp*dt*speed;if(s.x+s.len<0){s.x=W+Math.random()*W*.3;s.y=Math.floor(Math.random()*H)}
    ctx.globalAlpha=s.layer===2?.85:.7;ctx.fillStyle=s.c;
    ctx.fillRect(Math.round(s.x),s.y,Math.max(1,Math.round(s.len*(.3+.7*speed))),1);
  }
  ctx.globalAlpha=1;
  const Lp=Math.max(44,Math.min(130,Math.round(W*.55))),cy=Math.round(H*.45+Math.sin(T/70)*1.2),cx=Math.round(W/2+Math.sin(T/400)*2);
  // air lines: dashes racing backwards off the body
  const ph=Math.floor(T*.25*speed)%12,body=Math.round(Lp/11)+3;
  ctx.fillStyle='#fff6e0';
  [[-body-1,.9],[body+3,.9],[-body-5,.55],[body+7,.55],[-3,.3],[5,.3]].forEach(([dy,a],j)=>{
    ctx.globalAlpha=a;const y=cy+dy,start=cx+Math.round(Lp*.25)-j*3;
    for(let x=start-ph;x>start-Lp*1.2;x-=12)ctx.fillRect(x,y,7,1);
  });
  ctx.globalAlpha=1;
  const d=dartSide(ctx,cx,cy,Lp,col);
  // air bunching up at the tip
  ctx.fillStyle='#fff6e0';ctx.globalAlpha=.8;
  [[1,-2],[2,-1],[3,0],[3,1],[2,2],[1,3]].forEach(([a,b])=>ctx.fillRect(d.x1+a,cy+b,1,1));
  ctx.globalAlpha=1;
}

// ---- Sound ----
let actx=null;
let muted=store.get('ne:mute')===true;
function audio(){if(muted)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume()}catch(e){}}
// Shot-clock tick for the last five seconds, higher as time runs out.
function blip(sec){
  if(!actx||muted)return;try{const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.type='square';o.frequency.value=sec===1?990:660;g.gain.setValueAtTime(.06,t);g.gain.exponentialRampToValueAtTime(.001,t+.07);o.connect(g).connect(actx.destination);o.start(t);o.stop(t+.08)}catch(e){}
}
function whoosh(D){
  if(!actx||muted)return;try{
    const t=actx.currentTime,sec=D/1000,len=Math.ceil(actx.sampleRate*sec),b=actx.createBuffer(1,len,actx.sampleRate),ch=b.getChannelData(0);
    for(let i=0;i<len;i++)ch[i]=Math.random()*2-1;
    const s=actx.createBufferSource(),f=actx.createBiquadFilter(),g=actx.createGain();s.buffer=b;f.type='bandpass';f.Q.value=1.2;
    f.frequency.setValueAtTime(600,t);f.frequency.exponentialRampToValueAtTime(1800,t+sec);
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.12,t+.15);g.gain.setValueAtTime(.12,t+sec-.1);g.gain.exponentialRampToValueAtTime(.001,t+sec);
    s.connect(f).connect(g).connect(actx.destination);s.start(t);
  }catch(e){}
}
function thunk(zi){
  if(!actx||muted)return;try{
    const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();
    o.type='square';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(40,t+.12);
    g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g).connect(actx.destination);o.start(t);o.stop(t+.2);
    if(zi===0||zi===1)[523,659,784,1047].slice(0,zi===0?4:2).forEach((fq,i)=>{const b=actx.createOscillator(),bg=actx.createGain(),s=t+.12+i*.09;b.type='square';b.frequency.value=fq;bg.gain.setValueAtTime(.0001,t);bg.gain.setValueAtTime(.07,s);bg.gain.exponentialRampToValueAtTime(.001,s+.16);b.connect(bg).connect(actx.destination);b.start(s);b.stop(s+.18)});
  }catch(e){}
}

const run=(D,f)=>new Promise(ok=>{let t0=null,last=null;const s=t=>{if(t0===null)t0=last=t;const p=Math.min(1,(t-t0)/D);f(p,t-last);last=t;p<1?requestAnimationFrame(s):ok()};requestAnimationFrame(s)});
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
const offText=e=>{const r=10**e;return r>=2?'×'+r.toFixed(r<10?1:0)+' OFF':Math.round((r-1)*100)+'% OFF'};

async function throwDart(r,k,done){
  const zi=r.zi<0?3:r.zi,hud=$('hud'),stamp=$('stamp');
  document.body.classList.add('throwing');shown=k;
  if(!reduce){
    // 1. Cut to the flight. The counter closes in; close throws get a slow-motion tail.
    mode='fly';flyInit();document.body.classList.add('flying');
    const D=r.none?900:1300+[1900,1200,500,250][zi],e0=Math.max(r.e+.8,Math.log10(40));
    whoosh(D);
    let T=0;
    await run(D,(p,dt)=>{
      const slow=zi<=1?1-.8*Math.max(0,Math.min(1,(p-.5)/.4)):1;
      const kk=1-(1-p)**2.4,ec=Math.max(r.e,e0+(r.e-e0)*kk);
      T+=dt*slow;drawFly(T,Math.min(dt,40),slow,eCol(ec));
      hud.style.color=eCol(ec);hud.innerHTML=r.none?'TIME!':offText(ec)+(slow<.6?'<small>CLOSING IN…</small>':'');
    });
    document.body.classList.remove('flying');
    // 2. Hard cut: one bright frame, then the board.
    ctx.fillStyle='#fff6dc';ctx.fillRect(0,0,W,H);
    await wait(55);
  }
  mode='board';shown=k+1;
  const px=G.cx+Math.round(r.x*G.R),py=G.cy+Math.round(r.y*G.R),pr=rng(k+9);
  parts=Array.from({length:12},()=>({x:px,y:py,vx:(pr()-.5)*.09,vy:-pr()*.09,c:pr()<.5?'#d9c99c':'#8a7a5a'}));
  thunk(r.zi);
  stamp.style.color=dc(r);stamp.innerHTML=`${zname(r)}${r.pts?'!':''}<small>+${r.pts}${r.robin?' · WITHIN 1%':''}</small>`;
  stamp.className='';void stamp.offsetWidth;stamp.className='on';
  if(reduce){parts=[];draw()}
  else await run(520,(p,dt)=>{
    for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=.0004*dt}
    if(p>.8)parts=[];
    const a=Math.round((1-p)*(zi===0?4:2.5));draw(Math.round((Math.random()-.5)*2*a),Math.round((Math.random()-.5)*2*a));
  });
  parts=[];draw();
  await wait(zi===0?1300:950);
  stamp.className='';
  document.body.classList.remove('throwing');
  done();
}

// ---- State ----
let api=null,ME=null,BOARD=null,DIST=null,busy=false,startMsg='';
let ROUNDS=store.get('ne:rounds')||{};
let st={day,guesses:[],phase:'loading',deadline:0};
const results=()=>st.guesses.map((g,k)=>score(g,Q[k].a,k));
const save=()=>store.set('ne3:day:'+day,{phase:st.phase,n:st.guesses.length});
const msgOf=e=>{const m=e?.message||String(e);return /fetch|network|load failed/i.test(m)?"Couldn't reach the server. Check your connection and try again.":m};

// Finished rounds are kept as ROUNDS[dayNumber] = {s: score, z: zone of each dart (0 bull … 3 miss), rh: Robin Hoods}.
function statsFrom(d){
  const ks=Object.keys(d).map(Number).sort((a,b)=>a-b);let best=0,run=0,prev=null;
  for(const k of ks){run=prev!==null&&k===prev+1?run+1:1;best=Math.max(best,run);prev=k}
  const last=ks.length?ks[ks.length-1]:-9,hist={},z=[];let rh=0,top=0,sum=0;
  for(const k of ks){hist[k]=d[k].s;z.push(...(d[k].z||[]));rh+=d[k].rh||0;top=Math.max(top,d[k].s);sum+=d[k].s}
  return {last,streak:last>=day-1?run:0,best,played:ks.length,hist,bulls:z.filter(v=>v===0).length,outer:z.filter(v=>v===1).length,rh,top,avg:ks.length?Math.round(sum/ks.length):0,
    hat:ks.some(k=>(d[k].z||[]).filter(v=>v===0).length>=3),perfect:top>=100};
}
const stats=()=>statsFrom(ROUNDS);
function finish(){
  const rs=results();
  ROUNDS[day]={s:rs.reduce((a,r)=>a+r.pts,0),z:rs.map(r=>r.zi<0?3:r.zi),rh:rs.filter(r=>r.robin).length};
  store.set('ne:rounds',ROUNDS);
  refreshRounds();loadDist();loadBoard();
}
async function refreshRounds(){
  try{const r=await api.rounds();if(r&&typeof r==='object'){ROUNDS=r;store.set('ne:rounds',r);meta();if(mode==='board'&&!document.body.classList.contains('throwing'))draw();paintProfile(true)}}catch(e){}
}
async function loadDist(){try{DIST=await api.dist(day)}catch(e){DIST=null}updateCurve()}
async function loadBoard(){
  if(!api||api.mode!=='live'||!ME||ME.anon){BOARD=null;return}
  try{BOARD=await api.board(day)}catch(e){}
  if(profOpen()&&psec!=="friends")paintProfile(true);else paintBoard();rankLine();
}
// Rebuild today's round from what the server has saved (so reloading or switching device carries on).
async function loadToday(){
  const ds=await api.today(day),h=store.get('ne3:day:'+day);
  Q=[null,null,null,null,null];
  for(const d of ds)Q[d.k]={q:d.q,u:d.u,a:d.a,src:d.src};
  st.guesses=ds.filter(d=>d.thrown).map(d=>d.guess);
  const n=st.guesses.length,open=ds.find(d=>!d.thrown);
  st.deadline=open?Date.now()+open.left_ms:0;
  const seenReveal=h?.phase==='reveal'&&h.n===n;
  if(n===5)st.phase=seenReveal?'reveal':'end';
  else if(open)st.phase='ask';
  else if(n>0)st.phase=seenReveal?'reveal':'ask';
  else st.phase='intro';
}
function meta(){$('meta').innerHTML=`No.${no} · STREAK <b>${stats().streak}</b>`}
function delta(g,a){
  const r=g/a;if(r===1)return'spot on';
  const pc=x=>{const v=x*100;return(v<1?v.toFixed(1):Math.round(v))+'%'};
  if(r>1)return r<2?pc(r-1)+' high':'×'+r.toPrecision(2)+' too high';
  return r>.5?pc(1-r)+' low':'×'+(1/r).toPrecision(2)+' too low';
}
const sw=c=>`<span class="sw" style="background:${c}"></span>`;
function fail(e,retry){
  clearInterval(clock);
  panel.innerHTML=`<h2>NO SIGNAL AT THE BAR</h2><p>${esc(msgOf(e))}</p><button id="retry">TRY AGAIN</button>`;
  $('retry').onclick=()=>{panel.innerHTML='<p class="dim">Trying again…</p>';retry()};
}

function render(){
  clearInterval(clock);
  meta();
  const k=st.guesses.length;
  if(st.phase==='loading'){
    panel.innerHTML=`<h2>NEAR ENUFF</h2><p class="dim">Chalking up today's board…</p>`;
  }else if(st.phase==='error'){
    panel.innerHTML=`<h2>THE PUB'S SHUT</h2><p>${esc(st.err||'Something went wrong.')}</p><button id="retry">TRY AGAIN</button>`;
    $('retry').onclick=()=>location.reload();
  }else if(st.phase==='intro'){
    panel.innerHTML=`<div class="kick">BOARD No.${day+1}</div><h2 class="title">FIVE NUMBERS. FIVE DARTS.</h2>${rulesHTML()}
<button id="start" class="go">STEP UP TO THE OCHE</button>`;
    $('start').onclick=()=>{audio();st.phase='ask';save();render()};
  }else if(st.phase==='ask'&&!Q[k]){
    // Ask the server for this dart's question. That starts its 25-second clock.
    panel.innerHTML=`<div class="step">DART ${k+1} OF 5</div><p class="q dim">Chalking up the question…</p>`;
    if(!busy){busy=true;api.draw(day,k).then(r=>{busy=false;Q[k]={q:r.q,u:r.u};st.deadline=Date.now()+r.left_ms;render();$('guess')?.focus()}).catch(e=>{busy=false;fail(e,render)})}
  }else if(st.phase==='ask'){
    const q=Q[k];
    panel.innerHTML=`<div class="step">DART ${k+1} OF 5</div>
<div class="timer" id="timer" role="timer" aria-label="Time left"><b><i id="tbar"></i></b><span id="tnum">${LIMIT/1000}</span></div>
<p class="q">${esc(q.q)}</p>
<form id="f" novalidate><div class="row"><input id="guess" inputmode="decimal" autocomplete="off" placeholder="your guess" aria-label="Your guess in ${esc(q.u)}"><span class="unit">${esc(q.u)}</span></div>
<div class="prev" id="prev">Shorthand works: 2.5m, 40k, 3 billion</div>
<button id="lock">THROW</button></form>`;
    const inp=$('guess');
    inp.oninput=()=>{const v=parseNum(inp.value);$('prev').className='prev';$('prev').textContent=inp.value.trim()?(isFinite(v)&&v>0?'= '+fmt(v)+(words(v)?' ('+words(v)+')':'')+' '+q.u:'Not a number yet'):'Shorthand works: 2.5m, 40k, 3 billion'};
    // The server saves the guess first and only then sends the answer back.
    const send=async g=>{
      try{
        const r=await api.throw(day,k,g);busy=false;
        Q[k].a=r.a;Q[k].src=r.src;st.guesses.push(r.guess);st.phase='reveal';save();
        throwDart(results()[k],k,render);
      }catch(e){fail(e,()=>send(g))}
    };
    const lock=g=>{
      if(busy)return;busy=true;clearInterval(clock);
      $('lock').disabled=true;inp.disabled=true;inp.blur();audio();
      $('prev').className='prev';$('prev').textContent='Throwing…';
      send(g);
    };
    let lastSec=null;
    const upd=()=>{
      const left=Math.max(0,st.deadline-Date.now()),sec=Math.ceil(left/1000);
      $('tbar').style.width=(left/LIMIT*100).toFixed(1)+'%';$('tnum').textContent=sec;
      $('timer').classList.toggle('warn',sec<=5);
      if(sec!==lastSec&&sec<=5&&sec>0&&lastSec!==null)blip(sec);
      lastSec=sec;
      if(left<=0){const v=parseNum(inp.value);lock(isFinite(v)&&v>0?v:null)}
    };
    clock=setInterval(upd,100);upd();
    $('f').onsubmit=e=>{
      e.preventDefault();
      const v=parseNum(inp.value);
      if(!(isFinite(v)&&v>0)){$('prev').className='prev err';$('prev').textContent='Enter a number above zero.';inp.focus();return}
      lock(v);
    };
  }else if(st.phase==='reveal'){
    const q=Q[k-1],g=st.guesses[k-1],r=results()[k-1],last=k===5;
    panel.innerHTML=`<div class="step">DART ${k} OF 5</div>
<div class="res" style="color:${dc(r)}">${zname(r)} +${r.pts}${r.robin?' (within 1%)':''}</div>
<p class="q">${esc(q.q)}</p>
<div class="big">${fmt(q.a)} <span style="font:22px 'VT323',monospace">${esc(q.u)}</span></div>
<p>${g==null?'Time ran out before you threw.':`You said ${fmt(g)}, ${delta(g,q.a)}.`}</p>
<p class="dim">Source: ${esc(q.src)}</p>
<button id="next">${last?'TALLY UP':'NEXT DART'}</button>`;
    $('next').onclick=()=>{st.phase=last?'end':'ask';if(last)finish();save();render()};
    $('next').focus({preventScroll:true});
  }else{
    const rs=results(),tot=rs.reduce((s,r)=>s+r.pts,0),s=stats();
    panel.innerHTML=`<div class="endgrid">
<div class="shotcol"><img id="shot" alt="Share image: today's dartboard and score"></div>
<div>
<div class="step">No.${no} · ROUND OVER</div>
<div class="big">${tot}<span style="font-size:.5em">/100</span></div>
<div class="chips">${rs.map(r=>`<span class="chip" style="background:${dc(r)}">${r.pts}</span>`).join('')}</div>
<canvas id="curve" width="111" height="40" aria-label="How your score compares with other players"></canvas>
<p class="pct" id="pct"></p>
<p class="dim note" id="pnote"></p>
<p class="pct" id="rank"></p>
<div class="row"><button id="cpi">COPY IMAGE</button><button class="alt" id="cpt">COPY TEXT</button><button class="alt" id="seeReg">FRIENDS</button></div>
<p class="dim" id="msg" style="margin-top:10px">The picture shows your darts and score, never the answers. Long-press or right-click it to save.</p>
<p class="cd">NEXT BOARD IN <span class="cdt"></span></p>
<p class="dim">Streak ${s.streak} · best ${s.best} · <a href="#" id="seeStats">see your stats</a></p>
</div>
</div>
<ul class="list">${Q.map((q,i)=>`<li>${sw(dc(rs[i]))}<span>${esc(q.q)}<br><span class="dim">you ${st.guesses[i]==null?'ran out of time':fmt(st.guesses[i])} · answer ${fmt(q.a)} ${esc(q.u)}</span></span><span>${rs[i].pts}</span></li>`).join('')}</ul>`;
    const text=`Near Enuff No.${no} · ${tot}/100\n${rs.map(r=>r.robin?'🟣':r.z.em).join('')}\n${SHARE}`;
    $('seeStats').onclick=e=>{e.preventDefault();openStats(e.target)};
    $('seeReg').onclick=e=>openProfile('today',e.currentTarget);
    updateCurve();rankLine();tick();
    let blob=null;
    makeImage(rs,tot).then(b=>{blob=b;$('shot').src=URL.createObjectURL(b)}).catch(()=>$('shot')?.remove());
    const msg=t=>$('msg').textContent=t;
    $('cpt').onclick=async()=>{try{await navigator.clipboard.writeText(text);msg('Copied: '+text.replace(/\n/g,' '))}catch(e){msg('Copying is blocked here. Your result: '+text.replace(/\n/g,' '))}};
    $('cpi').onclick=async()=>{
      try{if(!blob)throw 0;await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);msg('Image copied. Paste it into your group chat.')}
      catch(e){
        // Phones often can't copy images but can share them.
        try{const f=new File([blob],'near-enuff-'+no+'.png',{type:'image/png'});if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f],text});msg('Shared.');return}}catch(x){if(x?.name==='AbortError')return}
        msg('This browser blocked copying the image. Long-press or right-click the picture to save it.');
      }
    };
  }
  document.body.classList.toggle('end',st.phase==='end');
  shown=st.guesses.length;
  requestAnimationFrame(layout);
}

// ---- Top bar: how to play, stats, sound ----
// The scoring card, used on the start panel and in How to play (full adds the fine print).
function rulesHTML(full){
  const z=(c,pts,name,rule)=>`<li style="--z:${c}"><b>${pts}</b><span>${name}</span><small>${rule}</small></li>`;
  return `<p class="lead">Guess each number. The closer you are, the closer your dart lands to the bull.</p>
<ul class="zones">
${z(ZONES[0].chalk,20,'BULLSEYE','within 5%')}
${z(ZONES[1].chalk,12,'OUTER BULL','within 20%')}
${z(ZONES[2].chalk,5,'ON THE BOARD','within 5×')}
${z(MISS.chalk,0,'MISSED','further out')}
<li class="rh" style="--z:#ff5ad1">${ICON.r}<span>ROBIN HOOD</span><small>within 1% · a bullseye plus a badge</small></li>
</ul>
<ul class="facts">
<li><i>25s</i>a dart, then it throws itself</li>
<li><i>%</i>10% out is 10% out, whatever the size</li>
<li><i>1×</i>same board for everyone, new at midnight</li>
</ul>${full?`<p class="dim small">Your dart's colour shows how close you were: watch it change as it flies. When time runs out, whatever you've typed gets thrown, and an empty box is a miss.</p>`:''}`;
}
const pad=n=>String(n).padStart(2,'0');
function tick(){
  const n=new Date(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1)-n;
  if(t<=1000){setTimeout(()=>location.reload(),1500);return}
  const s=Math.floor(t/1000),txt=`${pad(Math.floor(s/3600))}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;
  document.querySelectorAll('.cdt').forEach(e=>e.textContent=txt);
}
setInterval(tick,1000);
let opener=null;
function openModal(title,html,from){
  opener=from||document.activeElement;
  $('modal').dataset.view='';
  $('mTitle').textContent=title;$('mBody').innerHTML=html;$('modal').hidden=false;$('mClose').focus();tick();
}
function closeModal(){$('modal').hidden=true;$('modal').classList.remove('wide');$('modal').dataset.view='';opener?.focus?.()}
$('mClose').onclick=closeModal;
$('modal').onclick=e=>{if(e.target===$('modal'))closeModal()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').hidden)closeModal()});
function saveNote(){
  if(!api||api.mode!=='live')return'Saved in this browser only (demo mode).';
  return ME?.anon?'Saved to a guest account on this device. Sign in to keep it on every device.':'Saved to your account, so it follows you to any device.';
}
function openStats(from){
  const s=stats(),h=s.hist||{},vals=Object.values(h);
  const B=[[0,19],[20,39],[40,59],[60,79],[80,100]],cnt=B.map(([a,b])=>vals.filter(v=>v>=a&&v<=b).length),mx=Math.max(1,...cnt);
  const td=h[day],tb=td==null?-1:B.findIndex(([a,b])=>td>=a&&td<=b);
  openModal('YOUR STATS',`<div class="nums"><div><b>${s.played}</b><span>played</span></div><div><b>${s.avg}</b><span>average</span></div><div><b>${s.streak}</b><span>streak</span></div><div><b>${s.best}</b><span>best streak</span></div></div>
<div class="step">YOUR SCORES</div>
<div class="bars">${B.map(([a,b],i)=>`<div><span>${a}–${b}</span><i class="${i===tb?'on':''}" style="width:${Math.max(4,cnt[i]/mx*100)}%">${cnt[i]||''}</i></div>`).join('')}</div>
${vals.length?'':'<p class="dim">Finish today\'s five to start your record.</p>'}
<p class="cd">NEXT BOARD IN <span class="cdt"></span></p>
<p class="dim">${saveNote()}</p>`,from);
}
// Testing only: shows in demo mode, never on the live site (the server won't let a round be replayed).
$('bReset').onclick=e=>{
  openModal('RESET (DEMO)',`<p>Replay today lets you throw today's five again. Wipe everything clears your whole demo record.</p>
<div class="row"><button id="rToday">REPLAY TODAY</button><button class="rst" id="rAll">WIPE EVERYTHING</button></div>`,e.currentTarget);
  const fresh=async()=>{store.set('ne:rounds',ROUNDS);closeModal();await loadToday();render()};
  $('rToday').onclick=()=>{api.resetDay(day);delete ROUNDS[day];localStorage.removeItem('ne3:day:'+day);fresh()};
  $('rAll').onclick=()=>{api.wipe();ROUNDS={};clearLocal();fresh()};
};
$('bHelp').onclick=e=>openModal('HOW TO PLAY',rulesHTML(true)+'<p class="dim"><a href="privacy.html">Privacy</a> · <a href="mailto:contact@nearenuff.com">Contact</a></p>',e.currentTarget);
$('bStats').onclick=e=>openStats(e.currentTarget);
function setSound(){
  const b=$('bSound');b.setAttribute('aria-pressed',String(!muted));b.setAttribute('aria-label',muted?'Sound off':'Sound on');
  $('sOn').style.display=muted?'none':'';$('sOff').style.display=muted?'':'none';
}
$('bSound').onclick=()=>{muted=!muted;store.set('ne:mute',muted);setSound()};
setSound();
function clearLocal(){try{Object.keys(localStorage).filter(k=>/^ne(3)?:/.test(k)&&k!=='ne:mute').forEach(k=>localStorage.removeItem(k))}catch(e){}}

// ---- Your tab: account, friends, trophies ----
// Trophies: streak ones are pints, feats are targets.
const TROPHIES=[
  {n:'First round',d:'Finish a round',ok:s=>s.played>=1,ic:'t'},
  {n:'Regular',d:'3-day streak',ok:s=>s.best>=3,ic:'p'},
  {n:'Local',d:'7-day streak',ok:s=>s.best>=7,ic:'p'},
  {n:'Part of the furniture',d:'30-day streak',ok:s=>s.best>=30,ic:'p'},
  {n:'Landlord',d:'100-day streak',ok:s=>s.best>=100,ic:'p'},
  {n:'First bullseye',d:'Hit a bullseye',ok:s=>s.bulls>=1,ic:'t'},
  {n:'Hat trick',d:'3 bullseyes in one round',ok:s=>s.hat,ic:'t'},
  {n:'Robin Hood',d:'Within 1%',ok:s=>s.rh>=1,ic:'r'},
  {n:'Perfect night',d:'Score 100',ok:s=>s.perfect,ic:'s'}
];
const ICON={
  p:'<svg viewBox="0 0 8 10" shape-rendering="crispEdges"><path fill="#f3efe0" d="M1 0h6v3H1z"/><path fill="#e0a43a" d="M1 3h6v6H1z"/><path fill="#b97a22" d="M6 3h1v6H6z"/><path fill="#5a3622" d="M1 9h6v1H1z"/></svg>',
  t:'<svg viewBox="0 0 9 9" shape-rendering="crispEdges"><path fill="#3a7bd5" d="M2 0h5v1H2zM1 1h7v1H1zM0 2h9v5H0zM1 7h7v1H1zM2 8h5v1H2z"/><path fill="#f28c38" d="M2 2h5v5H2z"/><path fill="#f2c94c" d="M3 3h3v3H3z"/><path fill="#b8332b" d="M4 4h1v1H4z"/></svg>',
  r:'<svg viewBox="0 0 9 9" shape-rendering="crispEdges"><path fill="#ff5ad1" d="M0 4h7v1H0zM6 2h1v5H6zM7 3h1v3H7zM8 4h1v1H8z"/><path fill="#f3efe0" d="M0 2h1v2H0zM1 3h1v1H1zM0 5h1v2H0zM1 5h1v1H1z"/></svg>',
  s:'<svg viewBox="0 0 9 9" shape-rendering="crispEdges"><path fill="#f2c94c" d="M4 0h1v2H4zM3 2h3v1H3zM0 3h9v1H0zM1 4h7v1H1zM2 5h5v1H2zM1 6h3v1H1zM5 6h3v1H5zM1 7h2v2H1zM6 7h2v2H6z"/></svg>'
};
const ZC=z=>[ZONES[0].chalk,ZONES[1].chalk,ZONES[2].chalk,MISS.chalk][z]??'#3b4a43';
let ptab='today',psec='me',pmsg='',pdel=false,pname=false;
const profOpen=()=>!$('modal').hidden&&$('modal').dataset.view==='profile';
const say=t=>{pmsg=t;const el=$('pMsg');if(el)el.textContent=t};
// Called with 'today' or 'all' from the round-over screen and invite links: those go straight to Friends.
function openProfile(tab,from){
  if(tab){ptab=tab;psec='friends'}
  pdel=false;pname=false;
  $('modal').classList.add('wide');openModal('YOUR TAB','',from);$('modal').dataset.view='profile';
  paintProfile();loadBoard();
}
// The last seven boards as little chalk bars, today on the right.
function formBars(s){
  let h='';
  for(let d=day-6;d<=day;d++){
    const v=s.hist[d],lbl=d===day?'TODAY':'';
    h+=v===undefined
      ?`<div class="fb none" title="No.${d+1}: not played"><i></i><span>${lbl||'·'}</span></div>`
      :`<div class="fb" title="No.${d+1}: ${v}"><em>${v}</em><i style="height:${Math.max(4,v)}%"></i><span>${lbl||'·'}</span></div>`;
  }
  return `<div class="form" aria-label="Your last seven boards">${h}</div>`;
}
function paintProfile(soft){
  if(!profOpen())return;
  // Don't wipe what someone is typing just because fresh numbers arrived.
  if(soft&&$('mBody').contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
  const s=stats(),live=api?.mode==='live',guest=!ME||ME.anon;
  const got=TROPHIES.filter(t=>t.ok(s)).length,nf=(BOARD||[]).filter(r=>!r.me).length;
  // Who you are, as a small card at the top.
  const nm=guest?'GUEST':(ME.name||'You'),ini=guest?'?':esc((ME.name||'?').trim().charAt(0).toUpperCase()||'?');
  let who,acts='';
  if(!api||!ME)who='<span class="dim">Connecting…</span>';
  else if(!live)who='<b>DEMO MODE</b><span class="dim">Not connected to a server. Stats stay in this browser.</span>';
  else if(guest){who=`<b>${nm}</b><span class="dim">Stats saved on this device only</span>`;if(psec!=='friends')acts='<button id="pIn" class="sm">SIGN IN WITH GOOGLE</button>'}
  else if(pname)who=`<form id="pNameF" class="row nf"><input id="pName" maxlength="24" value="${esc(ME.name)}" aria-label="Your name"><button class="sm">SAVE</button><button type="button" class="alt sm" id="pNameX">CANCEL</button></form>`;
  else{who=`<b>${esc(nm)}</b><span class="dim">Signed in · the name friends see</span>`;acts='<button class="alt sm" id="pNameE">RENAME</button><button class="alt sm" id="pOut">SIGN OUT</button>'}
  const card=`<div class="pid"><div class="av" aria-hidden="true">${ini}</div><div class="pwho">${who}</div>${acts?`<div class="pacts">${acts}</div>`:''}</div>`;
  const seg=(id,label)=>`<button role="tab" aria-selected="${psec===id}" class="${psec===id?'on':''}" data-sec="${id}">${label}</button>`;
  const segs=`<div class="seg" role="tablist">${seg('me','STATS')}${live?seg('friends',`FRIENDS${nf?` <small>${nf}</small>`:''}`):''}${seg('trophies',`TROPHIES <small>${got}/${TROPHIES.length}</small>`)}</div>`;
  let body='';
  if(psec==='me'){
    body=!s.played
      ?`<div class="empty">${ICON.t}<p>Your tab's empty.<br><span class="dim">Finish today's board and your numbers start here.</span></p></div>`
      :`<div class="kpi"><div class="gold"><b>${s.top}</b><span>best score</span></div><div><b>${s.streak}</b><span>day streak</span></div><div><b>${s.avg}</b><span>average</span></div><div><b>${s.played}</b><span>played</span></div></div>
<div class="step">LAST 7 BOARDS</div>${formBars(s)}
<ul class="tally">
<li><i style="background:${ZC(0)}"></i>Bullseyes<b>${s.bulls}</b></li>
<li><i style="background:${ZC(1)}"></i>Outer bulls<b>${s.outer}</b></li>
<li><i class="rh"></i>Robin Hoods<b>${s.rh}</b></li>
<li><i class="bs"></i>Best streak<b>${s.best}</b></li>
</ul>`;
  }else if(psec==='friends'){
    body=guest
      ?`<div class="empty">${ICON.p}<p>Darts are better with mates.<br><span class="dim">Sign in to swap codes and see each other's scores every day.</span></p><button id="pIn2">SIGN IN WITH GOOGLE</button></div>`
      :`<div class="invite"><div><span class="dim">YOUR CODE</span><b class="code">${esc(ME.code)}</b></div><button id="pInv" class="sm">COPY INVITE LINK</button></div>
<form id="pAddF" class="row addf"><input id="pAdd" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ADD A FRIEND'S CODE" aria-label="A friend's code"><button class="sm">ADD</button></form>
<div class="seg mini" role="tablist"><button role="tab" aria-selected="${ptab==='today'}" class="${ptab==='today'?'on':''}" id="tToday">TODAY</button><button role="tab" aria-selected="${ptab==='all'}" class="${ptab==='all'?'on':''}" id="tAll">ALL TIME</button></div>
<div id="pBoard"></div>`;
  }else{
    body=`<div class="tprog"><i style="width:${Math.round(got/TROPHIES.length*100)}%"></i></div>
<div class="tro">${TROPHIES.map(t=>{const ok=t.ok(s);return `<div class="${ok?'got':'lock'}" title="${t.d}">${ICON[t.ic]}<b>${t.n}</b><span>${ok?'EARNED':t.d}</span></div>`}).join('')}</div>`;
  }
  $('mBody').innerHTML=`${card}<p class="pmsg" id="pMsg" role="status">${esc(pmsg)}</p>${segs}<div class="psec">${body}</div><div class="pfoot" id="pFoot"></div>`;
  $('mBody').querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>{psec=b.dataset.sec;pmsg='';paintProfile();if(psec==='friends')loadBoard()});
  const on=(id,ev,f)=>{const el=$(id);if(el)el[ev]=f};
  on('pIn2','onclick',async()=>{say('Off to Google…');try{await api.signIn()}catch(e){say(msgOf(e))}});
  on('pIn','onclick',async()=>{say('Off to Google…');try{await api.signIn()}catch(e){say(msgOf(e))}});
  on('pOut','onclick',async()=>{say('Signing out…');try{await api.signOut()}catch(e){}clearLocal();location.reload()});
  on('pNameE','onclick',()=>{pname=true;paintProfile();$('pName').focus();$('pName').select()});
  on('pNameX','onclick',()=>{pname=false;paintProfile()});
  on('pNameF','onsubmit',async e=>{e.preventDefault();try{const r=await api.setName($('pName').value);ME.name=r.name;pname=false;paintProfile();say('Name saved.');loadBoard()}catch(x){say(msgOf(x))}});
  on('pInv','onclick',async()=>{
    const link=SHARE+(SHARE.includes('?')?'&':'?')+'add='+ME.code,text=`Come and throw darts with me on Near Enuff: ${link}`;
    try{await navigator.clipboard.writeText(text);say('Invite link copied. Paste it into your group chat.')}catch(e){say('Copying is blocked here. Your link: '+link)}
  });
  on('pAddF','onsubmit',async e=>{
    e.preventDefault();const c=$('pAdd').value.trim();if(!c){$('pAdd').focus();return}
    say('Adding…');
    try{const r=await api.addFriend(c);if(r.error)say(r.error);else{$('pAdd').value='';say(`You and ${r.name} are now friends.`);loadBoard()}}catch(x){say(msgOf(x))}
  });
  on('tToday','onclick',()=>{ptab='today';paintProfile();paintBoard()});
  on('tAll','onclick',()=>{ptab='all';paintProfile();paintBoard()});
  paintBoard();paintFoot();
}
function paintFoot(){
  const el=$('pFoot');if(!el)return;
  const live=api?.mode==='live',what=ME?.anon?'data':'account';
  if(!live||!pdel){
    el.innerHTML=`<p class="dim"><a href="privacy.html">Privacy</a> · <a href="mailto:contact@nearenuff.com">Contact</a>${live?` · <button class="link" id="pDel">Delete my ${what}</button>`:''}</p>`;
    if($('pDel'))$('pDel').onclick=()=>{pdel=true;paintFoot()};
    return;
  }
  el.innerHTML=`<p>This deletes your ${what}, every score and your friends list for good. It can't be undone.</p>
<div class="row"><button class="rst" id="pDelY">DELETE FOR GOOD</button><button class="alt" id="pDelN">KEEP IT</button></div>`;
  $('pDelN').onclick=()=>{pdel=false;paintFoot()};
  $('pDelY').onclick=async()=>{$('pDelY').disabled=true;try{await api.deleteMe();clearLocal();location.reload()}catch(e){say(msgOf(e));$('pDelY').disabled=false}};
}
function paintBoard(){
  const el=$('pBoard');if(!el)return;
  if(!BOARD){el.innerHTML='<p class="dim">Loading…</p>';return}
  const mine=ROUNDS[day],others=BOARD.filter(r=>!r.me),nm=r=>r.me?'You':(r.name||'A regular');
  let h='';
  if(ptab==='today'){
    if(!mine){const n=others.filter(r=>r.thrown).length;h=`<p>Finish today's five to see your friends' scores.${n?` ${n} of them ${n===1?'has':'have'} thrown already.`:''}</p>`}
    else{
      const rows=BOARD.filter(r=>r.today).sort((a,b)=>b.today.s-a.today.s),wait=others.filter(r=>!r.thrown);
      h=`<ul class="lb">${rows.map((r,i)=>`<li class="${r.me?'me':''}"><span class="rk">${i+1}</span><span>${esc(nm(r))}</span><span class="dz">${(r.today.z||[]).map(z=>`<i style="background:${ZC(z)}"></i>`).join('')}</span><b>${r.today.s}</b></li>`).join('')}</ul>`
        +(wait.length?`<p class="dim" style="margin-top:8px">Still to throw: ${wait.map(r=>esc(nm(r))).join(', ')}</p>`:'');
    }
  }else{
    const rows=[...BOARD].sort((a,b)=>b.bulls-a.bulls||b.avg-a.avg||b.played-a.played);
    h=`<ul class="lb">${rows.map((r,i)=>`<li class="${r.me?'me':''}"><span class="rk">${i+1}</span><span>${esc(nm(r))}<br><span class="dim">${r.played?`${r.played} played · avg ${r.avg} · best ${r.top}`:'not played yet'}</span></span>${r.me?'<span></span>':`<button class="x" data-rm="${esc(r.id)}" aria-label="Remove ${esc(nm(r))} from your friends">×</button>`}<b>${r.bulls}<small> bulls</small></b></li>`).join('')}</ul>`;
  }
  if(!others.length)h+='<p class="dim" style="margin-top:8px">No friends yet. Copy your invite link and send it to the group chat.</p>';
  el.innerHTML=h;
  el.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{
    if(!b.dataset.sure){b.dataset.sure='1';b.textContent='REMOVE?';b.classList.add('sure');return}
    b.disabled=true;
    try{await api.removeFriend(b.dataset.rm);BOARD=BOARD.filter(r=>r.id!==b.dataset.rm);paintBoard();say('Removed.')}catch(e){say(msgOf(e))}
  });
}
// On the round-over screen: where you placed among your friends today.
function rankLine(){
  const el=$('rank');if(!el)return;
  const rows=(BOARD||[]).filter(r=>r.today).sort((a,b)=>b.today.s-a.today.s),i=rows.findIndex(r=>r.me);
  el.textContent=i<0||rows.length<2?'':`You're #${i+1} of ${rows.length} friends today.`;
}
$('bProfile').onclick=e=>openProfile(null,e.currentTarget);

// ---- How you compare: real scores once enough people have finished today; until then, a
// simulation of 20,000 players whose guesses miss by a normal spread of half a power of ten.
const MIN_REAL=30;
let SIM=null;
function simMap(){
  if(SIM)return SIM;
  const r=rng(424242),m={};
  const gauss=()=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*PI*r())};
  for(let i=0;i<20000;i++){let s=0;for(let k=0;k<5;k++){const e=Math.abs(gauss()*.5),zi=ZONES.findIndex(z=>e<=Math.log10(z.max));s+=zi<0?0:ZONES[zi].pts}m[s]=(m[s]||0)+1}
  return SIM=m;
}
function percentile(tot,m){
  let below=0,eq=0,n=0;for(const k in m){const c=m[k];n+=c;if(+k<tot)below+=c;else if(+k===tot)eq+=c}
  return n?Math.max(1,Math.min(99,Math.round(100*(below+eq/2)/n))):50;
}
function updateCurve(){
  const c=$('curve');if(!c||st.phase!=='end')return;
  const tot=results().reduce((s,r)=>s+r.pts,0),real=DIST&&DIST.n>=MIN_REAL,m=real?DIST.scores:simMap();
  drawCurve(c,tot,m);
  $('pct').innerHTML=`Better than about <b>${percentile(tot,m)}%</b> of ${real?'players today':'players'}`;
  $('pnote').textContent=real?`Out of ${Number(DIST.n).toLocaleString()} people who've finished today.`:`Estimated from how people usually guess, until ${MIN_REAL} people have finished today.`;
}
// Pixel histogram in 10-point bins, your bin in gold with a marker above it.
function drawCurve(c,tot,m){
  const x=c.getContext('2d'),bins=new Array(11).fill(0);
  for(const k in m)bins[Math.min(10,Math.floor(+k/10))]+=m[k];
  const mx=Math.max(1,...bins),you=Math.min(10,Math.floor(tot/10));
  x.fillStyle='#1d2622';x.fillRect(0,0,c.width,c.height);
  bins.forEach((b,i)=>{
    const h=Math.max(1,Math.round(b/mx*24)),bx=1+i*10;
    x.fillStyle=i===you?'#f2c94c':'#4b5d55';x.fillRect(bx,31-h,9,h);
    x.fillStyle=i===you?'#9a6f22':'#2f3b36';x.fillRect(bx,31-h,9,1);
  });
  const mx2=1+you*10+4;x.fillStyle='#fff3c4';x.fillRect(mx2,0,1,3);x.fillRect(mx2-1,1,3,1);x.fillRect(mx2-2,0,5,1);
  x.fillStyle='#3b4a43';x.fillRect(0,32,c.width,1);
  x.fillStyle='#9fb0a6';pixText(x,'0',3,37);pixText(x,'100',104,37);
}

async function makeImage(rs,tot){
  try{await document.fonts.load("24px 'Press Start 2P'")}catch(e){}
  const g={R:38,cx:60,cy:54},sc=makeScene(120,104,g,false),sx=sc.getContext('2d');
  rs.forEach((r,k)=>dartAt(sx,g.cx+Math.round(r.x*g.R),g.cy+Math.round(r.y*g.R),dc(r)));
  const c=document.createElement('canvas');c.width=720;c.height=920;const x=c.getContext('2d');x.imageSmoothingEnabled=false;
  x.fillStyle='#3a2216';x.fillRect(0,0,720,128);x.fillStyle='#6b4226';x.fillRect(0,120,720,8);
  x.textBaseline='middle';x.fillStyle='#f6e7b8';x.font="28px 'Press Start 2P', monospace";x.fillText('NEAR ENUFF',36,62);
  x.textAlign='right';x.fillStyle='#f2c94c';x.font="20px 'Press Start 2P', monospace";x.fillText('No.'+no,684,62);x.textAlign='left';
  x.drawImage(sc,0,128,720,624);
  x.fillStyle='#6b4226';x.fillRect(0,752,720,8);x.fillStyle='#1d2622';x.fillRect(0,760,720,120);
  x.fillStyle='#ffffff';x.font="40px 'Press Start 2P', monospace";x.fillText(String(tot),36,822);
  const w=x.measureText(String(tot)).width;x.fillStyle='#9fb0a6';x.font="20px 'Press Start 2P', monospace";x.fillText('/100',44+w,830);
  rs.forEach((r,k)=>{const bx=684-(5-k)*64+8;x.fillStyle='#0c0704';x.fillRect(bx-3,793,62,62);x.fillStyle=dc(r);x.fillRect(bx,796,56,56);x.fillStyle='rgba(0,0,0,.3)';x.fillRect(bx,846,56,6);x.fillRect(bx+50,796,6,56);x.fillStyle='#120a06';x.font="16px 'Press Start 2P', monospace";x.textAlign='center';x.fillText(String(r.pts),bx+28,822);x.textAlign='left'});
  x.fillStyle='#131a17';x.fillRect(0,880,720,40);x.fillStyle='#9fb0a6';x.font="11px 'Press Start 2P', monospace";x.textAlign='center';x.fillText(SHARE.replace(/^https?:\/\//,''),360,901);x.textAlign='left';
  return new Promise(ok=>c.toBlob(ok,'image/png'));
}

// ---- Start ----
const ro=new ResizeObserver(()=>{if(mode==='board')layout()});ro.observe(panel);
addEventListener('resize',()=>{if(mode==='board')layout()});
document.fonts?.ready?.then(()=>{if(mode==='board')layout()});

async function boot(){
  const params=new URLSearchParams(location.search);
  const inv=params.get('add');
  if(inv&&/^[A-Za-z0-9]{4,8}$/.test(inv))store.set('ne:invite',inv.toUpperCase());
  render();
  try{api=await makeApi(CFG);ME=await api.me();await loadToday()}
  catch(e){st.phase='error';st.err=msgOf(e);render();return}
  // Tidy the address bar (invite codes, Google's sign-in leftovers).
  if(['add','error','error_description','error_code','code'].some(k=>params.has(k))){
    const err=params.get('error_description');
    history.replaceState(null,'',location.pathname+location.hash.replace(/^#.*error.*$/,''));
    if(err)startMsg="Google sign-in didn't finish: "+err;
  }
  $('bReset').hidden=!(api.mode==='demo'&&new URLSearchParams(location.search).has('test'));
  render();
  refreshRounds();
  if(st.phase==='end')loadDist();
  loadBoard();
  const pend=store.get('ne:invite');
  if(pend&&api.mode==='live'){
    if(!ME.anon){
      localStorage.removeItem('ne:invite');
      if(pend!==ME.code){
        let r;try{r=await api.addFriend(pend)}catch(e){r={error:msgOf(e)}}
        pmsg=r.error||`You and ${r.name} are now friends.`;openProfile('all');return;
      }
    }else{pmsg="A friend invited you. Sign in with Google to add them, then you'll see each other's scores.";openProfile('today');return}
  }
  if(startMsg){pmsg=startMsg;openProfile()}
}
boot();
