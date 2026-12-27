'use strict';
const {setupGame,playGame}=(()=>{
const ROUND = 90;
/* ---------- billeder (Higgsfield) ---------- */
const IMG = {};
for(const n of ['bg-drage.jpg','dragon.png','dragon2.png','storm.png','coin.png','gem.png']){
  const i = new Image(); i.onload = () => i.ok = true; i.src = '../assets/' + n; IMG[n.split('.')[0]] = i;
}
const ok = n => IMG[n] && IMG[n].ok;
let bgX = 0;
const sFlap = () => beep(220,.12,'triangle',.12,1.8);
const sCoin = () => {beep(988,.07,'square',.1); setTimeout(()=>beep(1319,.14,'square',.1),60)};
const sRing = () => [659,784,988,1319].forEach((f,i)=>setTimeout(()=>beep(f,.12,'triangle',.14),i*60));
const sZap = () => {beep(140,.4,'sawtooth',.25,.4); beep(70,.5,'square',.15,.5)};

function track(pl){
  const a=pl.pose;
  if(!a.both){pl.glide=false;pl.armed=false;return}
  const up=(a.left+a.right)/2;
  pl.armA=up;
  if(up>.12)pl.armed=true;
  if(pl.armed&&up<-.33){pl.armed=false;flap(pl)}
  const spread=Math.abs(a.points[15].x-a.points[16].x)*a.aspect/a.torso;
  pl.glide=Math.abs(up)<.35&&spread>1.55;
}
function flap(pl){
  if(state !== 'play' || pl.stun > .6) return;
  pl.vy = Math.min(pl.vy, 0) - 480*S; pl.vy = Math.max(pl.vy, -680*S); pl.flapT = .35; sFlap();
}

/* ---------- verden ---------- */
let left;
let scroll = 0, speed = 300, items = [], parts = [], floats = [], spawnX = 0, clouds = [], hills = [];
const GROUND = () => H*.88, TOP = () => H*.18;
function resetWorld(){
  items = []; parts = []; floats = []; scroll = 0; spawnX = W*.9; speed = 300*S;
  clouds = Array.from({length:7}, () => ({x:Math.random()*W*1.5, y:H*(.08+Math.random()*.4), s:.6+Math.random()*.9, k:.2+Math.random()*.3}));
  hills = Array.from({length:6}, (_,i) => ({x:i*W*.35, h:.12+Math.random()*.12, w:.3+Math.random()*.2}));
}

function setupGame(){
  for(const p of players)Object.assign(p,{y:H*.52,vy:0,armA:0,stun:0,glide:false,armed:false,flapT:0,trail:[],
    xf:p.i?.4:.205,belly:p.i?'#ffe0b8':'#c9f0ff'});
  resetWorld();left=ROUND;
}
function spawnChunk(){
  // ét mønster ad gangen, ude til højre
  const x0 = W + 100*S, r = Math.random(), gy = GROUND(), ty = TOP();
  const mid = ty + (gy - ty)*(.2 + Math.random()*.6);
  const hard = 1 - left/ROUND;
  if(r < .38){                       // bue af mønter
    const n = 6, up = Math.random() < .5 ? -1 : 1;
    for(let i=0;i<n;i++) items.push({k:'coin', x:x0 + i*70*S, y: mid + up*Math.sin(i/(n-1)*Math.PI)*140*S});
    return 6*70*S + 260*S;
  }
  if(r < .58){                       // ring giver ekstra point
    items.push({k:'ring', x:x0, y:mid});
    return 380*S;
  }
  if(r < .9){                        // tordensky med mønter over eller under
    const cy = ty + (gy - ty)*(.25 + Math.random()*.5);
    items.push({k:'storm', x:x0 + 80*S, y:cy, ph:Math.random()*6});
    const safe = cy < (ty+gy)/2 ? cy + 220*S : cy - 220*S;
    for(let i=0;i<3;i++) items.push({k:'coin', x:x0 + i*80*S, y:safe});
    if(hard > .5 && Math.random() < .5) items.push({k:'storm', x:x0 + 420*S, y: cy < (ty+gy)/2 ? gy - 90*S : ty + 90*S, ph:Math.random()*6});
    return 520*S;
  }
  items.push({k:'gem', x:x0, y: ty + 50*S});      // diamant højt oppe: flyv op!
  return 320*S;
}
function burst(x,y,col,n=16){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2, v=120+Math.random()*320; parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,col})}}
function floatText(x,y,t,col){floats.push({x,y,t,col,life:1})}
function cloud(x,y,s,col){ g.fillStyle=col; g.beginPath(); for(const [dx,dy,r] of [[-60,10,40],[-20,-15,52],[30,-5,46],[70,12,34],[0,18,44]]) { g.moveTo(x+dx*s+r*s,y+dy*s); g.arc(x+dx*s,y+dy*s,r*s,0,7) } g.fill() }
function drawBg(t){
  if(ok('bg-drage')){
    const im = IMG['bg-drage'], k = H*1.02/im.height, w = im.width*k;
    let x0 = -(bgX % (2*w));
    for(let i = 0; x0 + i*w < W; i++){
      const x = x0 + i*w, flip = i % 2 === 1;
      if(flip){ g.save(); g.translate(x + w, 0); g.scale(-1, 1); g.drawImage(im, 0, 0, w, H*1.02); g.restore() }
      else g.drawImage(im, x, 0, w, H*1.02);
    }
    for(const c of clouds){
      Arcade.glow(g,c.x,c.y,c.s*S*105,'#ffffff51');
      Arcade.glow(g,c.x+40*S,c.y,c.s*S*82,'#ffffff64');
    }
    const floor=GROUND();
    for(let i=0;i<3;i++){
      const gg=g.createLinearGradient(0,floor-40*S,0,H);
      gg.addColorStop(0,['#bcee8f','#98db58','#80c142'][i]);
      gg.addColorStop(1,['#79c957','#4caa50','#318456'][i]);g.fillStyle=gg;
      g.beginPath();g.moveTo(0,H);
      for(let x=0;x<=W+10;x+=10){
        const z=x/S+scroll*(.22+i*.27);
        g.lineTo(x,floor+(i*32-14+Math.sin(z*.012)*12+Math.sin(z*.026)*6)*S);
      }
      g.lineTo(W,H);g.fill();
    }
    for(let i=0;i<75;i++){
      const x=((i*.618-scroll*S/W)%1+1)%1*W,y=H*(.955+i%6*.009);
      g.fillStyle=i%3?'#d8fb8888':'#ffe899';g.beginPath();g.ellipse(x,y,5*S,2.4*S,-.4,0,7);g.fill();
    }
    return;
  }
  const sk = g.createLinearGradient(0,0,0,H); sk.addColorStop(0,'#5fc8ff'); sk.addColorStop(1,'#d8f4ff'); g.fillStyle = sk; g.fillRect(0,0,W,H);
  g.fillStyle = '#fff6c2'; g.beginPath(); g.arc(W*.85, H*.16, 70*S, 0, 7); g.fill();
  for(const c of clouds){ cloud(c.x, c.y, c.s*S*1.2, '#ffffffd0') }
  for(const h of hills){ g.fillStyle = '#7fd38a'; g.beginPath(); g.ellipse(h.x, GROUND()+20*S, W*h.w, H*h.h, 0, Math.PI, 0); g.fill() }
  g.fillStyle = '#5fbf55'; g.fillRect(0, GROUND(), W, H - GROUND());
  g.fillStyle = '#4aa543'; for(let x = -(scroll % (80*S)); x < W; x += 80*S){ g.beginPath(); g.moveTo(x, GROUND()); g.lineTo(x+20*S, GROUND()-14*S); g.lineTo(x+40*S, GROUND()); g.fill() }
}
function drawItem(it, t){
  g.save(); g.translate(it.x, it.y);
  if(it.k === 'coin' && ok('coin')){ const sx = Math.abs(Math.cos(t*4 + it.x*.01)); g.scale(.35 + .65*sx, 1); g.drawImage(IMG.coin, -30*S, -32*S, 60*S, 64*S); g.restore(); return }
  if(it.k === 'gem' && ok('gem')){ g.rotate(Math.sin(t*3)*.2); g.shadowColor = '#5cf2c5'; g.shadowBlur = 30*S; g.drawImage(IMG.gem, -40*S, -33*S, 80*S, 66*S); g.restore(); return }
  if(it.k === 'storm' && ok('storm')){
    const fl = Math.sin(t*5 + it.ph) > .3;
    if(fl){ g.shadowColor = '#ffe066'; g.shadowBlur = 40*S }
    g.drawImage(IMG.storm, -110*S, -95*S, 220*S, 211*S);
    if(fl){ g.globalAlpha = .5; g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(-6*S,70*S); g.lineTo(14*S,70*S); g.lineTo(2*S,100*S); g.lineTo(18*S,100*S); g.lineTo(-14*S,150*S); g.lineTo(-4*S,110*S); g.lineTo(-18*S,110*S); g.closePath(); g.fill() }
    g.restore(); return;
  }
  if(it.k === 'ring'){ g.shadowColor = '#ff4f9a'; g.shadowBlur = 25*S }
  if(it.k === 'coin'){ const sx = Math.abs(Math.cos(t*4 + it.x*.01)); g.scale(.4 + .6*sx, 1);
    g.beginPath(); g.arc(0,0,26*S,0,7); g.fillStyle='#ffd23f'; g.fill(); g.lineWidth=5*S; g.strokeStyle='#c98a00'; g.stroke();
    g.fillStyle='#fff4b0'; g.beginPath(); g.arc(-7*S,-7*S,7*S,0,7); g.fill() }
  else if(it.k === 'ring'){ g.lineWidth = 16*S; g.strokeStyle = '#ff4f9a'; g.beginPath(); g.ellipse(0,0,40*S,90*S,0,0,7); g.stroke();
    g.lineWidth = 6*S; g.strokeStyle = '#fff'; g.beginPath(); g.ellipse(0,0,40*S,90*S,0,0,7); g.stroke(); if(!it.got) text('+5', 0, -120*S, 40*S, '#ff4f9a') }
  else if(it.k === 'gem'){ g.rotate(Math.sin(t*3)*.2); g.beginPath(); g.moveTo(0,-34*S); g.lineTo(30*S,-8*S); g.lineTo(0,34*S); g.lineTo(-30*S,-8*S); g.closePath();
    g.fillStyle='#5cf2c5'; g.fill(); g.lineWidth=5*S; g.strokeStyle='#14806a'; g.stroke() }
  else if(it.k === 'storm'){
    cloud(0, 0, 1.5*S, '#56607a'); cloud(6*S, -8*S, 1.25*S, '#6c7794');
    g.fillStyle='#fff'; g.beginPath(); g.arc(-30*S,-5*S,9*S,0,7); g.arc(25*S,-5*S,9*S,0,7); g.fill();
    g.fillStyle='#222'; g.beginPath(); g.arc(-28*S,-3*S,4*S,0,7); g.arc(27*S,-3*S,4*S,0,7); g.fill();
    g.lineWidth=4*S; g.strokeStyle='#222'; g.beginPath(); g.moveTo(-42*S,-22*S); g.lineTo(-20*S,-14*S); g.moveTo(37*S,-22*S); g.lineTo(15*S,-14*S); g.stroke();
    if(Math.sin(t*5 + it.ph) > .3){ g.fillStyle='#ffd23f'; g.beginPath(); g.moveTo(-6*S,40*S); g.lineTo(14*S,40*S); g.lineTo(2*S,72*S); g.lineTo(18*S,72*S); g.lineTo(-14*S,120*S); g.lineTo(-4*S,82*S); g.lineTo(-18*S,82*S); g.closePath(); g.fill() }
  }
  g.restore();
}
function drawDragon(p, x, t){
  const y = p.y, s = 1.05*S;
  g.save(); g.translate(x, y);
  if(p.stun > 0) g.rotate(Math.sin(p.stun*25)*.4); else g.rotate(Math.max(-.5, Math.min(.5, p.vy/(1400*S))));
  // vinger følger spillerens arme

  const wa=clamp(p.armA,-1,1.2);
  const spr=IMG[p.i?'dragon2':'dragon'];
  for(const back of [1, 0]){

    if(!back){
      if(spr.ok)g.drawImage(spr,-100*s,-95*s,200*s,159*s);
      Arcade.actor(g,p,-25*s,-20*s,65*s,true);
    }
    g.save(); g.translate(spr ? -12*s : -10*s, spr ? -38*s : -20*s);
    if(spr){ const wg = g.createLinearGradient(0, 0, -90*s, -80*s); wg.addColorStop(0, back ? p.c + 'aa' : p.c); wg.addColorStop(1, back ? '#ffffff88' : p.belly);
      g.rotate(-wa*.9 - (back ? .25 : 0)); g.fillStyle = wg; g.strokeStyle = '#ffffffaa'; g.lineWidth = 3*s;
      g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(-20*s,-90*s,-95*s,-85*s); g.quadraticCurveTo(-70*s,-55*s,-80*s,-35*s); g.quadraticCurveTo(-45*s,-35*s,-50*s,-12*s); g.quadraticCurveTo(-25*s,-15*s,0,0); g.fill(); g.stroke();
      g.restore(); continue } g.rotate(-wa*.9 - (back ? .25 : 0));
    g.fillStyle = back ? p.c+'99' : p.c; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(-20*s,-90*s,-95*s,-85*s); g.quadraticCurveTo(-70*s,-55*s,-80*s,-35*s); g.quadraticCurveTo(-45*s,-35*s,-50*s,-12*s); g.quadraticCurveTo(-25*s,-15*s,0,0); g.fill();
    g.restore();
  }

  if(p.stun>0)text('Av!',0,-146*s,44*S);
  g.restore();
}
function playGame(dt){
  const t=clock,gy=GROUND(),ty=TOP();
  for(const p of players)if(p.updated)track(p);
  if(state === 'play'){
    left -= dt;
    speed = (300 + (1 - left/ROUND)*220)*S;
    scroll += speed*dt; bgX += speed*.12*dt;
    spawnX -= speed*dt; if(spawnX < W){ spawnX = W + spawnChunk() }
    for(const it of items) it.x -= speed*dt;
    for(const c of clouds){ c.x -= speed*c.k*dt; if(c.x < -200*S){ c.x = W + 200*S; c.y = H*(.08+Math.random()*.4) } }
    for(const h of hills){ h.x -= speed*.35*dt; if(h.x < -W*h.w){ h.x += W*2.1 } }
    for(const p of players){
      const glide = p.glide;
      const grav = (glide && p.vy > 0 ? 380 : 1100)*S;
      p.vy += (grav-p.vy*Math.abs(p.vy)*.00085/S)*dt; if(glide && p.vy > 160*S) p.vy = 160*S;
      p.y += p.vy*dt;
      if(p.y > gy - 40*S){ p.y = gy - 40*S; p.vy = 0 }
      if(p.y < ty){ p.y = ty; p.vy = Math.max(0, p.vy) }
      p.flapT = Math.max(0, p.flapT - dt); p.stun = Math.max(0, p.stun - dt);
      const x = W*p.xf;
      for(const it of items){ if(it.got) continue;
        const dx = it.x - x, dy = it.y - p.y;
        if(it.k === 'coin' && Math.hypot(dx,dy) < 70*S){ it.got = true; p.score += 1; sCoin(); burst(it.x,it.y,'#ffd23f',8) }
        if(it.k === 'gem' && Math.hypot(dx,dy) < 80*S){ it.got = true; p.score += 3; sRing(); burst(it.x,it.y,'#5cf2c5',20); floatText(it.x,it.y-40*S,'+3','#5cf2c5') }
        if(it.k === 'ring' && Math.abs(dx) < 30*S && Math.abs(dy) < 80*S){ it.got = true; p.score += 5; sRing(); burst(it.x,it.y,'#ff4f9a',30); floatText(it.x,it.y-60*S,'+5',p.c) }
        if(it.k === 'storm' && p.stun <= 0 && Math.abs(dx) < 95*S && Math.abs(dy) < 70*S){ p.stun = 1.2; p.vy = 200*S; const lost = Math.min(p.score, 3); p.score -= lost; sZap(); burst(x,p.y,'#ffd23f',20); if(lost) floatText(x,p.y-60*S,'-'+lost,'#ff4f5e') }
      }
    }
    items = items.filter(it => it.x > -200*S && !(it.got && it.k !== 'ring'));

    if(left<=0){result('mønter');return}
  }

  drawBg(t);
  Arcade.light(g,W,H,t,'sun');
  for(const p of players){
    const x=W*p.xf;
    p.trail??=[];p.trail.push({x:x-53*S,y:p.y+12*S,age:0});
    for(const a of p.trail){a.x-=speed*dt;a.age+=dt}
    p.trail=p.trail.filter(a=>a.age<.52);
    for(const a of p.trail){g.globalAlpha=(.52-a.age)*.55;g.fillStyle=p.belly;g.beginPath();g.arc(a.x,a.y,(.53-a.age)*31*S,0,7);g.fill()}
    g.globalAlpha=1;
    g.fillStyle='#15375647';g.beginPath();g.ellipse(x,gy+9*S,(40+p.y/H*62)*S,10*S,0,0,7);g.fill();
    if(p.flapT>0)Arcade.glow(g,x,p.y,140*S,p.c+'88');
  }
  for(const it of items) drawItem(it, t);
  for(const p of players) drawDragon(p, W*p.xf, t);
  for(const b of parts){ b.x += b.vx*dt; b.y += b.vy*dt; b.vy += 500*dt; b.life -= dt*1.5; g.globalAlpha = Math.max(0,b.life); g.fillStyle = b.col; g.beginPath(); g.arc(b.x,b.y,7*S*b.life+2,0,7); g.fill() }
  g.globalAlpha = 1; parts = parts.filter(b => b.life > 0);
  for(const f of floats){ f.y -= 80*dt; f.life -= dt*1.2; g.globalAlpha = Math.max(0,f.life); text(f.t,f.x,f.y,60*S,f.col) }
  g.globalAlpha = 1; floats = floats.filter(f => f.life > 0);

  for(const p of players){
    const x=p.i?W-58*S:58*S;
    Arcade.portrait(g,p,x,60*S,37*S);
    text(String(p.score),x+(p.i?-50:50)*S,60*S,70*S,p.c,p.i?'right':'left');
    if(p.glide)text('Svæver…',W*p.xf,p.y+80*S,30*S);
  }
  text(String(Math.ceil(left)),W/2,60*S,80*S,left<10?'#ff648a':'#fff');
  if(clock<5)text('Bask med armene!',W/2,H*.2,53*S,'#ffd23f');
}
return {setupGame,playGame};
})();
