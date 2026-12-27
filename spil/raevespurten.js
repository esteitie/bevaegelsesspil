'use strict';
const {setupGame,playGame}=(()=>{
/* ---------- billeder (Higgsfield) ---------- */
const IMG = {};
for(const n of ['bg-raev.jpg','fox.png','log.png','bar.png','crates.png','tree.png','bush.png','coin.png']){
  const i = new Image(); i.onload = () => i.ok = true; i.src = '../assets/' + n; IMG[n.split('.')[0]] = i;
}
const ok = n => IMG[n] && IMG[n].ok;
const sCoin = () => {beep(988,.07,'square',.12); setTimeout(()=>beep(1319,.14,'square',.12),60)};
const sJump = () => beep(330,.25,'triangle',.22,2.2);
const sLane = () => beep(520,.06,'sine',.15,1.4);
const sHit = () => {beep(160,.35,'sawtooth',.3,.4); beep(90,.4,'square',.2,.5)};
const sOver = () => [523,440,349,262].forEach((f,i)=>setTimeout(()=>beep(f,.25,'triangle',.22),i*170));
const sBest = () => [523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>beep(f,.18,'square',.13),i*90));

const body={};
function track(dt){
  const a=players[0].pose,p=a.points;
  const shY=a.sy,torso=a.torso;
  body.sw+=(Math.max(.04,Math.abs(p[11].x-p[12].x))-body.sw)*.1;
  body.bx=(a.sx+a.hx)/2;
  // hop og duk: skuldrenes højde i forhold til den normale højde
  if(body.base == null) body.base = shY;
  const d = shY - body.base;                       // negativ = op, positiv = ned
  if(d < -torso*.2){ body.upT += dt; if(!body.jumped){ body.jumped = true; onJump() } }
  else { body.jumped = false; body.upT = 0 }
  body.duck = d > torso*.3;
  body.downT = body.duck ? body.downT + dt : 0;
  if(Math.abs(d) < torso*.12) body.base += d * .06;
  if(body.upT > 1.5 || body.downT > 3){ body.base = shY; body.upT = body.downT = 0 }   // har flyttet sig, start forfra

  // bane: hvor kroppen står i forhold til midten
  const off = (body.bx - body.cx) / body.sw;
  let ln = body.lane;
  const IN = .8, OUT = .5;
  if(ln === 0){ if(off < -IN) ln = -1; else if(off > IN) ln = 1 }
  else if(ln === -1){ if(off > IN) ln = 1; else if(off > -OUT) ln = 0 }
  else { if(off < -IN) ln = -1; else if(off < OUT) ln = 0 }
  if(ln !== body.lane){ body.lane = ln; if(state === 'play') setLane(ln) }
  if(ln === 0) body.cx += (body.bx - body.cx) * .004;   // ret langsomt midten til, hvis man glider

  // Swinging arms or lifting knees gives the runner extra speed.
  const knees=Motion.valid(p[25])&&Motion.valid(p[26])?(p[25].y-p[26].y)/torso:0;
  const stride=Math.abs(knees)>.14?knees:(a.both?(a.left-a.right)*.6:0);
  if(Math.abs(stride)>.16&&Math.sign(stride)!==body.step){
    body.step=Math.sign(stride);body.pace=Math.min(1,body.pace+.32);
  }
  body.pace=Math.max(0,body.pace-dt*.72);
}
/* ---------- verden ---------- */
const D = 4, ZMAX = 75, JUMP = .9;
let HY, GY, LW;                                    // horisont, jordlinje, banebredde
function layout(){ HY = H*.36; GY = H*.93; LW = Math.min(W*.2, H*.34) }
function proj(z){ const k = D / (Math.max(z, -D*.85) + D); return {k, y: HY + (GY - HY)*k} }
function laneX(l, k){ return W/2 + l*LW*k }

const fox = {lane:0, pos:0, jumpT:0, duckT:0, inv:0, run:0};
let objs = [], decor = [], parts = [], floats = [];

let dist,coins,lives,elapsed,speed,spawnAcc,shake;
let best=0,newBest=false,introT=0,clouds=[];
try{best=Number(localStorage.getItem('raevespurten-best'))||0}catch{}
for(let i = 0; i < 6; i++) clouds.push({x:Math.random(), y:.05 + Math.random()*.18, s:.6 + Math.random()*.8});
function initDecor(){
  decor = [];
  for(let i = 0; i < 30; i++){
    const side = i % 2 ? 1 : -1;
    decor.push({side, off: 2.3 + Math.random()*1.8, z: i*ZMAX/30 + Math.random()*2, kind: Math.random() < .65 ? 'tree' : 'bush', hue: Math.random()});
  }
}
initDecor();

function setLane(l){ l = Math.max(-1, Math.min(1, l)); if(l !== fox.lane){ fox.lane = l; sLane() } }
function onJump(){ if(state === 'play' && fox.jumpT <= 0){ fox.jumpT = JUMP; sJump() } }
const score = () => Math.floor(dist) + coins*10;

function resetGame(){
  objs = []; parts = []; floats = []; dist = 0; coins = 0; lives = 3; elapsed = 0; speed = 13; spawnAcc = 14; newBest = false;
  fox.lane = 0; fox.pos = 0; fox.jumpT = 0; fox.duckT = 0; fox.inv = 0;
}

function setupGame(){
  resetGame();shake=0;introT=0;initDecor();
  const a=players[0].pose;
  Object.assign(body,{cx:(players[0].origin+a.hx)/2,base:players[0].base,height:a.torso,sw:Math.max(.055,Math.abs(a.points[11].x-a.points[12].x)),
    upT:0,downT:0,lane:0,jumped:false,duck:false,pace:0,step:0});
}
function makeRow(z){
  const allowBar = elapsed > 20, r = Math.random();
  let row = [null, null, null];
  if(r < .16) row = ['log','log','log'];
  else if(allowBar && r < .26) row = ['bar','bar','bar'];
  else {
    const n = Math.random() < .5 ? 1 : 2, lanes = [0,1,2].sort(() => Math.random() - .5);
    for(let i = 0; i < n; i++){ const q = Math.random(); row[lanes[i]] = allowBar ? (q < .45 ? 'wall' : q < .75 ? 'log' : 'bar') : (q < .5 ? 'wall' : 'log') }
  }
  if(row.every(t => t === 'wall')) row[Math.floor(Math.random()*3)] = null;
  row.forEach((t, i) => { if(t) objs.push({type:t, lane:i-1, z}) });
  // mønter i en bane uden mur
  const free = [0,1,2].filter(i => row[i] !== 'wall'), cl = free[Math.floor(Math.random()*free.length)] - 1;
  if(Math.random() < .8) for(let i = 0; i < 5; i++) objs.push({type:'coin', lane:cl, z: z + 4 + i*2});
}

function hit(o){
  if(fox.inv > 0) return;
  o.hit = true; lives--; fox.inv = 1.8; shake = .5; sHit();
  const p = proj(0); burst(laneX(fox.pos, 1), p.y - LW*.5, '#ffffff', 24);
  floatText(laneX(fox.pos,1), p.y - LW*1.1, 'Av!', '#ff4f5e');
  if(lives <= 0){
    if(score() > best){ best = score(); newBest = true; try{localStorage.setItem('raevespurten-best', best)}catch{} setTimeout(sBest, 700) }
    sOver();

    finish(newBest?'Ny rekord!':'Flot løbet!',score()+' point · '+coins+' mønter · Rekord '+best);
  }
}
function burst(x,y,col,n=16){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2, v=150+Math.random()*350; parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-200,life:1,col})}}
function floatText(x,y,t,col){floats.push({x,y,t,col,life:1})}

function rrect(x,y,w,h,r){ g.beginPath(); g.roundRect(x,y,w,h,r) }
function blob(list){ g.beginPath(); for(const [x,y,r] of list){ g.moveTo(x+r,y); g.arc(x,y,r,0,Math.PI*2) } g.fill() }

function drawSky(t){
  if(ok('bg-raev')){
    const im = IMG['bg-raev'], HOR = .72;                 // billedets horisont (græskanten)
    let dw = W*1.08, dh = dw*im.height/im.width;
    if(dh*HOR < HY + 4){ dh = (HY + 4)/HOR; dw = dh*im.width/im.height }
    const px = -fox.pos*W*.015 - (dw - W)/2;
    g.drawImage(im, px, HY - dh*HOR, dw, dh);
    // lette skyer der driver forbi foran billedet
    g.fillStyle = '#ffffff55';
    for(const c of clouds){
      c.x -= .004*c.s*(state === 'play' ? 1 : .3)/60; if(c.x < -.2) c.x = 1.2;
      const x = c.x*W, y = c.y*H*.8, r = LW*.12*c.s;
      blob([[x,y,r],[x+r*1.1,y-r*.4,r*1.2],[x+r*2.3,y,r*.9]]);
    }
    return;
  }
  const gr = g.createLinearGradient(0,0,0,HY); gr.addColorStop(0,'#58c4ff'); gr.addColorStop(1,'#c9f0ff');
  g.fillStyle = gr; g.fillRect(0,0,W,HY+2);
  g.fillStyle = '#ffffffee';
  for(const c of clouds){
    c.x -= .004*c.s*(state === 'play' ? 1 : .3)/60; if(c.x < -.2) c.x = 1.2;
    const x = c.x*W, y = c.y*H, r = LW*.18*c.s;
    blob([[x,y,r],[x+r*1.1,y-r*.4,r*1.2],[x+r*2.3,y,r*.9]]);
  }
}
function drawGround(){
  const gg = g.createLinearGradient(0, HY, 0, H); gg.addColorStop(0,'#7ccf4e'); gg.addColorStop(1,'#3f9a2f');
  g.fillStyle = gg; g.fillRect(0, HY, W, H - HY);
  const BAND = 5, off = dist % (BAND*2);
  for(let i = 15; i >= -1; i--){
    const z1 = i*BAND - off, z2 = z1 + BAND; if(z2 < -3) continue;
    const a = proj(Math.max(z1,-3)), b = proj(z2), even = ((i % 2) + 2) % 2 === 0;
    // græsstriber som en nyslået plæne
    g.fillStyle = even ? '#ffffff10' : '#00000010'; g.fillRect(0, b.y, W, a.y - b.y + 1);
    // grusvej
    const ra = LW*1.6*a.k, rb = LW*1.6*b.k;
    g.fillStyle = even ? '#d7a76a' : '#cf9e60';
    g.beginPath(); g.moveTo(W/2-ra,a.y); g.lineTo(W/2+ra,a.y); g.lineTo(W/2+rb,b.y); g.lineTo(W/2-rb,b.y); g.fill();
    // småsten på vejen
    g.fillStyle = '#a97c48';
    for(let j = 0; j < 5; j++){ const fx = ((i*37 + j*53) % 100)/100*2 - 1, fz = (j/5), y = a.y + (b.y - a.y)*fz, k = a.k + (b.k - a.k)*fz;
      g.beginPath(); g.ellipse(W/2 + fx*LW*1.45*k, y, LW*.025*k, LW*.012*k, 0, 0, 7); g.fill() }
    // græskant langs vejen
    g.fillStyle = even ? '#4e9a34' : '#58a83b';
    for(const sd of [-1,1]){ const e1 = LW*1.6, e2 = LW*1.72;
      g.beginPath(); g.moveTo(W/2+sd*e1*a.k,a.y); g.lineTo(W/2+sd*e2*a.k,a.y); g.lineTo(W/2+sd*e2*b.k,b.y); g.lineTo(W/2+sd*e1*b.k,b.y); g.fill() }
    // spor i gruset mellem banerne
    if(even){ g.fillStyle = '#ffffff40';
      for(const l of [-.5,.5]){ const w1 = LW*.03*a.k, w2 = LW*.03*b.k, x1 = W/2+l*LW*a.k, x2 = W/2+l*LW*b.k;
        g.beginPath(); g.moveTo(x1-w1,a.y); g.lineTo(x1+w1,a.y); g.lineTo(x2+w2,b.y); g.lineTo(x2-w2,b.y); g.fill() } }
  }
  // dis ved horisonten, så det ser dybt ud
  const hz = g.createLinearGradient(0, HY - 2, 0, HY + (GY - HY)*.3);
  hz.addColorStop(0, 'rgba(225,244,255,.85)'); hz.addColorStop(1, 'rgba(225,244,255,0)');
  g.fillStyle = hz; g.fillRect(0, HY - 2, W, (GY - HY)*.3 + 2);
}
function shadow(x, y, w){ g.fillStyle = '#0000002e'; g.beginPath(); g.ellipse(x, y, w, w*.18, 0, 0, 7); g.fill() }
function fade(z){ return Math.max(0, Math.min(1, (ZMAX - z)/10)) }

function drawDecor(d){
  const p = proj(d.z), u = LW*p.k, x = W/2 + d.side*d.off*LW*p.k;
  g.globalAlpha = fade(d.z);
  if(d.kind === 'tree' && ok('tree')){ const im = IMG.tree, h = u*(1.7 + d.hue*.7), w = h*im.width/im.height; shadow(x, p.y, w*.35); g.drawImage(im, x - w/2, p.y - h, w, h); g.globalAlpha = 1; return }
  if(d.kind !== 'tree' && ok('bush')){ const im = IMG.bush, w = u*(.6 + d.hue*.3), h = w*im.height/im.width; g.drawImage(im, x - w/2, p.y - h*.95, w, h); g.globalAlpha = 1; return }
  if(d.kind === 'tree'){
    g.fillStyle = '#8b5a2b'; g.fillRect(x - u*.09, p.y - u*.7, u*.18, u*.7);
    g.fillStyle = d.hue < .5 ? '#2f9e44' : '#3cb371';
    blob([[x, p.y - u*1.05, u*.5],[x - u*.3, p.y - u*.8, u*.35],[x + u*.3, p.y - u*.8, u*.35]]);
    if(d.hue > .7){ g.fillStyle = '#ff4f5e'; for(const [a,b] of [[-.2,-1.1],[.2,-.9],[0,-.75],[.3,-1.2]]){ g.beginPath(); g.arc(x+a*u, p.y+b*u, u*.07, 0, 7); g.fill() } }
  } else {
    g.fillStyle = '#4caf50'; blob([[x, p.y - u*.18, u*.25],[x - u*.22, p.y - u*.1, u*.18],[x + u*.22, p.y - u*.1, u*.18]]);
    g.fillStyle = ['#ffd23f','#ff4f9a','#fff'][Math.floor(d.hue*3)];
    for(const a of [-.2,0,.2]){ g.beginPath(); g.arc(x + a*u, p.y - u*.3 - Math.abs(a)*u*.2, u*.05, 0, 7); g.fill() }
  }
  g.globalAlpha = 1;
}

function drawObj(o, t){
  const p = proj(o.z), u = LW*p.k, x = laneX(o.lane, p.k), y = p.y;
  g.globalAlpha = fade(o.z) * (o.hit ? .4 : 1);
  g.lineWidth = Math.max(1.5, u*.04); g.strokeStyle = '#3b2412'; g.lineJoin = 'round';
  const SPR = {log:'log', bar:'bar', wall:'crates'}[o.type];
  if(SPR && ok(SPR)){
    const im = IMG[SPR];
    if(o.type === 'log'){ const w = u*.98, h = w*im.height/im.width; shadow(x, y, w*.5); g.drawImage(im, x - w/2, y - h*.92, w, h) }
    else if(o.type === 'bar'){ const w = u*1.02, h = u*1.12; shadow(x - w*.45, y, u*.08); shadow(x + w*.45, y, u*.08); g.drawImage(im, x - w/2, y - h, w, h) }
    else { const w = u*.92, h = w*im.height/im.width; shadow(x, y, w*.55); g.drawImage(im, x - w/2, y - h, w, h) }
    g.globalAlpha = 1; return;
  }
  if(o.type === 'coin' && ok('coin')){
    if(o.got){ g.globalAlpha = 1; return }
    const r = u*.19, cy = y - u*.42 - Math.sin(t*4 + o.z)*u*.05, sx = Math.max(.15, Math.abs(Math.cos(t*3 + o.z*.5)));
    shadow(x, y, r*.7);
    g.save(); g.translate(x, cy); g.scale(sx, 1); g.drawImage(IMG.coin, -r, -r*1.06, r*2, r*2.12); g.restore();
    g.globalAlpha = 1; return;
  }
  if(o.type === 'log'){
    const w = u*.86, h = u*.3;
    rrect(x - w/2, y - h, w, h, h/2); g.fillStyle = '#9c6634'; g.fill(); g.stroke();
    g.strokeStyle = '#7a4c22'; g.beginPath(); g.moveTo(x - w*.3, y - h*.6); g.lineTo(x + w*.1, y - h*.6); g.moveTo(x - w*.1, y - h*.3); g.lineTo(x + w*.3, y - h*.3); g.stroke();
    g.fillStyle = '#e8c48c'; g.strokeStyle = '#3b2412';
    g.beginPath(); g.ellipse(x + w/2 - h*.35, y - h/2, h*.32, h*.46, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(x + w/2 - h*.35, y - h/2, h*.14, h*.2, 0, 0, 7); g.stroke();
  } else if(o.type === 'bar'){
    const w = u*.9, top = y - u*1.02, bh = u*.2;
    g.fillStyle = '#6b4a2b'; for(const s of [-1,1]){ g.fillRect(x + s*w/2 - u*.05, top, u*.1, y - top) }
    rrect(x - w/2 - u*.04, top, w + u*.08, bh, bh*.3); g.fillStyle = '#fff'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#ff4f5e';
    for(let i = -2; i < 8; i++){ g.beginPath(); const sx = x - w/2 + i*w/6; g.moveTo(sx, top + bh); g.lineTo(sx + w/12, top + bh); g.lineTo(sx + w/12 + bh, top); g.lineTo(sx + bh, top); g.fill() }
    g.restore(); rrect(x - w/2 - u*.04, top, w + u*.08, bh, bh*.3); g.stroke();
  } else if(o.type === 'wall'){
    const s = u*.44;
    for(const [cx, cy] of [[-.5,0],[.5,0],[0,1],[-.5,2],[.5,2]].slice(0, 3)){
      const bx = x + cx*s - s/2, by = y - (cy+1)*s;
      g.fillStyle = '#d99a4e'; g.fillRect(bx, by, s, s); g.strokeRect(bx, by, s, s);
      g.strokeStyle = '#8a5a26'; g.beginPath(); g.moveTo(bx + s*.12, by + s*.12); g.lineTo(bx + s*.88, by + s*.88); g.moveTo(bx + s*.88, by + s*.12); g.lineTo(bx + s*.12, by + s*.88); g.stroke();
      g.strokeRect(bx + s*.08, by + s*.08, s*.84, s*.84); g.strokeStyle = '#3b2412';
    }
  } else if(o.type === 'coin'){
    if(o.got){ g.globalAlpha = 1; return }
    const r = u*.15, cy = y - u*.4 - Math.sin(t*4 + o.z)*u*.05, sx = Math.max(.15, Math.abs(Math.cos(t*3 + o.z*.5)));
    g.save(); g.translate(x, cy); g.scale(sx, 1);
    g.beginPath(); g.arc(0,0,r,0,7); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#c98a00'; g.stroke();
    g.beginPath(); for(let i = 0; i < 10; i++){ const a = -Math.PI/2 + i*Math.PI/5, rr = i % 2 ? r*.25 : r*.55; g.lineTo(Math.cos(a)*rr, Math.sin(a)*rr) } g.closePath(); g.fillStyle = '#fff3a8'; g.fill();
    g.restore();
  }
  g.globalAlpha = 1;
}

function jumpH(){ return fox.jumpT > 0 ? 4*(fox.jumpT/JUMP)*(1-fox.jumpT/JUMP)*LW*.85 : 0 }
function ducking(){ return fox.duckT > 0 }
function drawFox(t){

  const p=proj(0),cx=laneX(fox.pos,1),x=cx+LW*.255,h=jumpH(),s=LW*.60,duck=ducking();
  const runner=players[0];
  shadow(cx-LW*.08,p.y,LW*.24);
  // A fixed reference height keeps the player's actual crouch visible.
  const unit=LW*.265*clamp(runner.pose.torso/body.height,.7,1.08);
  Arcade.actor(g,runner,cx-LW*.08,p.y-h,unit);
  // skygge
  g.fillStyle = '#00000033'; g.beginPath(); g.ellipse(x, p.y, s*.38*(1 - h/(LW*2)), s*.09, 0, 0, 7); g.fill();
  if(fox.inv > 0 && Math.floor(t*12) % 2) return;
  if(ok('fox')){
    const im = IMG.fox, run = state === 'play' && h === 0, ph = fox.run*13;
    const fh = LW*.68, fw = fh*im.width/im.height, bob = run ? Math.abs(Math.sin(ph))*LW*.05 : 0;
    g.save(); g.translate(x, p.y - h - bob);
    g.rotate((fox.lane - fox.pos)*-.35 + (run ? Math.sin(ph)*.07 : 0));
    if(duck) g.scale(1.18, .58); else if(h > 0) g.scale(1.06, 1.06);
    g.drawImage(im, -fw/2, -fh, fw, fh);

    if(Arcade.hub?.photos[0])Arcade.portrait(g,runner,fw*.03,-fh*.554,fh*.108);
    g.restore();
    return;
  }
  g.save(); g.translate(x, p.y - h);
  const tilt = (fox.lane - fox.pos) * -.35; g.rotate(tilt);
  if(duck) g.scale(1.12, .6);
  g.lineWidth = s*.035; g.strokeStyle = '#22305e'; g.lineJoin = 'round';
  // ben
  const ph = h > 0 ? .6 : Math.sin(fox.run*14);
  g.fillStyle = '#5a2e12';
  for(const sd of [-1,1]){ const lift = h > 0 ? s*.06 : Math.max(0, sd*ph)*s*.12;
    rrect(x*0 + sd*s*.12 - s*.07, -s*.22 - lift, s*.14, s*.22, s*.06); g.fill(); g.stroke() }
  // krop
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.ellipse(0, -s*.42, s*.27, s*.3, 0, 0, 7); g.fill(); g.stroke();
  // rygsæk
  rrect(-s*.17, -s*.6, s*.34, s*.3, s*.07); g.fillStyle = '#3ec5ff'; g.fill(); g.stroke();
  rrect(-s*.11, -s*.42, s*.22, s*.09, s*.03); g.fillStyle = '#1d8fd1'; g.fill();
  // hoved
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(0, -s*.84, s*.23, 0, 7); g.fill(); g.stroke();
  for(const sd of [-1,1]){
    g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(sd*s*.06, -s*.98); g.lineTo(sd*s*.2, -s*1.2); g.lineTo(sd*s*.22, -s*.88); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#22305e'; g.beginPath(); g.moveTo(sd*s*.12, -s*1.0); g.lineTo(sd*s*.19, -s*1.13); g.lineTo(sd*s*.19, -s*.96); g.closePath(); g.fill();
  }
  // hale
  const sw = Math.sin(t*9)*.25;
  g.save(); g.translate(0, -s*.22); g.rotate(sw);
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.ellipse(0, s*.12, s*.13, s*.22, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, s*.27, s*.09, s*.08, 0, 0, 7); g.fill();
  g.restore();
  g.restore();
}

function drawHearts(){
  const s = LW*.16;
  for(let i = 0; i < 3; i++){
    const x = W - s*1.4 - i*s*1.4, y = s*1.1;
    g.fillStyle = i < lives ? '#ff4f5e' : '#ffffff55'; g.strokeStyle = '#22305e'; g.lineWidth = s*.12;
    g.beginPath(); g.moveTo(x, y + s*.45); g.bezierCurveTo(x - s*.9, y - s*.1, x - s*.4, y - s*.7, x, y - s*.25);
    g.bezierCurveTo(x + s*.4, y - s*.7, x + s*.9, y - s*.1, x, y + s*.45); g.fill(); g.stroke();
  }
}

function playGame(dt){
  const t=clock;
  layout();track(dt);

  {
    elapsed += dt; introT += dt;
    speed = Math.min(26, 11 + elapsed*.1 + 4*body.pace);
    const step = speed*dt; dist += step;
    spawnAcc += step;
    const gap = Math.max(17, 27 - elapsed*.06);
    if(spawnAcc >= gap){ spawnAcc = 0; makeRow(ZMAX) }
    for(const o of objs) o.z -= step;
    for(const d of decor){ d.z -= step; if(d.z < -2){ d.z += ZMAX + 2; d.off = 2.3 + Math.random()*1.8; d.hue = Math.random() } }
    fox.run += dt;
    if(body.duck) fox.duckT = .35;
    const pl = Math.round(fox.pos), jh = jumpH();
    for(const o of objs){
      if(o.done || o.z > .5 || o.z + step < -.8 || o.lane !== pl) continue;
      if(o.type === 'coin'){ o.done = o.got = true; coins++; sCoin();burst(laneX(fox.pos,1),GY-LW*.55-jh,'#ffdc4a',7); const p = proj(0); floatText(laneX(fox.pos,1), p.y - LW*1.2 - jh, '+10', '#ffd23f'); continue }
      if(o.type === 'log' && jh > LW*.2) continue;
      if(o.type === 'bar' && ducking()) continue;
      o.done = true; hit(o); if(state !== 'play') break;
    }
    objs = objs.filter(o => o.z > -3);
  }
  {
    fox.pos += (fox.lane - fox.pos) * Math.min(1, dt*12);
    fox.jumpT = Math.max(0, fox.jumpT - dt); fox.duckT = Math.max(0, fox.duckT - dt); fox.inv = Math.max(0, fox.inv - dt);
  }
  shake = Math.max(0, shake - dt);

  /* tegn */
  g.save();
  if(shake > 0) g.translate((Math.random()-.5)*shake*30, (Math.random()-.5)*shake*30);
  drawSky(t); drawGround();
  Arcade.light(g,W,H,t,'leaves');
  {
    g.strokeStyle='#fff9d255';g.lineWidth=2;
    for(let i=0;i<32;i++){
      const k=((i*.39+dist*.035)%1)**2,dx=(i%2?1:-1)*W*(.52+i%6*.1);
      g.beginPath();g.moveTo(W/2+dx*k,HY+k*H*.62);g.lineTo(W/2+dx*k*1.07,HY+k*H*.663);g.stroke();
    }
  }
  const far = [...decor.map(d => ({z:d.z, f:() => drawDecor(d)})), ...objs.map(o => ({z:o.z, f:() => drawObj(o, t)}))].sort((a,b) => b.z - a.z);
  far.filter(e => e.z > .3).forEach(e => e.f());
  drawFox(t);
  far.filter(e => e.z <= .3).forEach(e => e.f());
  if(fox.jumpT <= 0 && Math.random() < dt*14){ const p0 = proj(0);
    parts.push({x: laneX(fox.pos,1) + (Math.random()-.5)*LW*.25, y: p0.y - 4, vx:(Math.random()-.5)*80, vy:-60 - Math.random()*80, life:.7, col:'#e8cfa4', dust:true}) }
  for(const b of parts){ b.x += b.vx*dt; b.y += b.vy*dt; b.vy += (b.dust ? 0 : 900)*dt; b.life -= dt*1.4;
    g.globalAlpha = Math.max(0,b.life)*(b.dust ? .6 : 1); g.fillStyle = b.col; g.beginPath(); g.arc(b.x,b.y,b.dust ? LW*(.09 - b.life*.08) + 2 : LW*.03*b.life+2,0,7); g.fill() }
  g.globalAlpha = 1; parts = parts.filter(b => b.life > 0);
  for(const f of floats){ f.y -= 120*dt; f.life -= dt*1.3; g.globalAlpha = Math.max(0,f.life); text(f.t,f.x,f.y,LW*.3,f.col) }
  g.globalAlpha = 1; floats = floats.filter(f => f.life > 0);
  g.restore();
  const vg = g.createRadialGradient(W/2, H*.55, Math.min(W,H)*.45, W/2, H*.55, Math.max(W,H)*.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,40,.35)'); g.fillStyle = vg; g.fillRect(0,0,W,H);

  const S = LW;
  {
    g.fillStyle = 'rgba(20,30,70,.45)'; rrect(S*.06, S*.04, S*1.5, S*.82, S*.2); g.fill();
    text(score()+'', S*.15, S*.25, S*.42, '#fff', 'left');
    text('● '+coins, S*.15, S*.62, S*.26, '#ffd23f', 'left');
    drawHearts();
  }
  if(state === 'play' && !paused){
    // hjælp: hvad skal man gøre ved den næste forhindring i ens bane
    const pl = Math.round(fox.pos);
    const next = objs.filter(o => !o.done && o.type !== 'coin' && o.lane === pl && o.z > 2 && o.z < 24).sort((a,b) => a.z - b.z)[0];
    if(next){
      const pul = 1 + Math.sin(t*12)*.06;
      const tip = next.type === 'log' ? ['HOP!', '#ffd23f'] : next.type === 'bar' ? ['DUK DIG!', '#3ec5ff'] : ['SKIFT BANE!', '#ff4f9a'];
      text(tip[0], W/2, H*.24, S*.55*pul, tip[1]);
    } else if(introT < 4) text('Træd til siden for at skifte bane', W/2, H*.27, S*.22, '#fff');
  }

}
return {setupGame,playGame};
})();
