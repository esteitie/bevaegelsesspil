'use strict';
const {setupGame,playGame}=(()=>{
const ROUND = 60;               // sekunder pr. runde
/* ---------- billeder (Higgsfield) ---------- */
const IMG = {};
for(const n of ['bg-stjerne.jpg','star.png','apple.png','balloon.png','gem.png']){
  const i = new Image(); i.onload = () => i.ok = true; i.src = '../assets/' + n; IMG[n.split('.')[0]] = i;
}
const ok = n => IMG[n] && IMG[n].ok;
let trails = [];
const sCatch = () => {beep(660,.08,'triangle'); setTimeout(()=>beep(990,.12,'triangle'),60)};
const sBig = () => [523,659,784,1047].forEach((f,i)=>setTimeout(()=>beep(f,.14,'square',.15),i*70));
const sHop = () => beep(300,.3,'sawtooth',.15,2.5);
/* ---------- ting der falder ---------- */
const KINDS = [
  {k:'star', col:'#ffd23f', pts:1, r:46, w:6},
  {k:'apple', col:'#ff4f5e', pts:1, r:42, w:4},
  {k:'balloon', col:'#ff4f9a', pts:2, r:44, w:2},
  {k:'gem', col:'#5cf2c5', pts:3, r:38, w:1},
];
const WSUM = KINDS.reduce((a,b)=>a+b.w,0);
let items = [], bursts = [], floats = [];
function pickKind(){let r = Math.random()*WSUM; for(const k of KINDS){if((r-=k.w)<0) return k} return KINDS[0]}
function spawn(speed){
  const k = pickKind(), s = Math.min(W,H)/900;
  items.push({...k, r:k.r*s, x: W/2+(Math.random()-.5)*Math.min(W,H*session.source.width/session.source.height)*.78, y:-60*s, vy:(110+Math.random()*60)*speed*s, rot:Math.random()*6, vr:(Math.random()-.5)*2, sway:Math.random()*6});
}
function burst(x,y,col,n=18){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2, v=150+Math.random()*350; bursts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,col})}}
function floatText(x,y,t,col){floats.push({x,y,t,col,life:1})}

/* ---------- tegning ---------- */
function star(x,y,r,rot){g.beginPath();for(let i=0;i<10;i++){const a=rot+i*Math.PI/5, rr=i%2?r*.45:r; g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath()}
function drawItem(it){
  const SPR = {star:'star', apple:'apple', balloon:'balloon', gem:'gem'}[it.k];
  if(ok(SPR)){
    const im = IMG[SPR], w = it.r*(it.k === 'balloon' ? 1.9 : 2.3), h = w*im.height/im.width;
    g.save(); g.translate(it.x, it.y);
    if(it.k === 'star') g.rotate(it.rot*.4); else if(it.k !== 'balloon') g.rotate(Math.sin(it.sway)*.15);
    g.shadowColor = it.col; g.shadowBlur = it.r*.9;
    g.drawImage(im, -w/2, it.k === 'balloon' ? -w*.55 : -h/2, w, h);
    g.restore(); return;
  }
  g.save(); g.translate(it.x,it.y); g.lineWidth=Math.max(3,it.r*.12); g.strokeStyle='#1b1f5e';
  if(it.k==='star'){star(0,0,it.r,it.rot); g.fillStyle=it.col; g.fill(); g.stroke(); g.fillStyle='#fff8'; star(-it.r*.1,-it.r*.15,it.r*.3,it.rot); g.fill()}
  else if(it.k==='apple'){g.beginPath(); g.arc(0,0,it.r,0,7); g.fillStyle=it.col; g.fill(); g.stroke();
    g.fillStyle='#53d16a'; g.beginPath(); g.ellipse(it.r*.35,-it.r*1.05,it.r*.35,it.r*.17,-.5,0,7); g.fill(); g.stroke();
    g.fillStyle='#fff6'; g.beginPath(); g.arc(-it.r*.35,-it.r*.35,it.r*.22,0,7); g.fill()}
  else if(it.k==='balloon'){g.beginPath(); g.moveTo(0,it.r); g.quadraticCurveTo(it.r*.2,it.r*1.6,-it.r*.1,it.r*2.1); g.stroke();
    g.beginPath(); g.ellipse(0,0,it.r*.85,it.r,0,0,7); g.fillStyle=it.col; g.fill(); g.stroke();
    g.fillStyle='#fff7'; g.beginPath(); g.ellipse(-it.r*.3,-it.r*.4,it.r*.15,it.r*.28,-.4,0,7); g.fill()}
  else {g.rotate(it.rot*.3); g.beginPath(); g.moveTo(0,-it.r); g.lineTo(it.r*.9,-it.r*.2); g.lineTo(0,it.r); g.lineTo(-it.r*.9,-it.r*.2); g.closePath(); g.fillStyle=it.col; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-it.r*.9,-it.r*.2); g.lineTo(it.r*.9,-it.r*.2); g.stroke()}
  g.restore();
}

let left,spawnAcc,hopNext,hopLeft;
function setupGame(){
  items=[];bursts=[];floats=[];trails=[];
  left=ROUND;spawnAcc=0;hopNext=8+Math.random()*4;hopLeft=0;
  for(const p of players)Object.assign(p,{chain:0,caught:null,hopGot:false,jumpT:0,jumped:false,pulse:0});
}
function playGame(dt,now){
  background();
  Arcade.light(g,W,H,clock,'stars');
  const map=Arcade.stage(g,players,W,H);
  for(const p of players){
    const a=p.pose;
    p.sh=map({x:1-a.sx,y:a.sy});
    p.hands=[[15,19],[16,20]].map(([w,f])=>{
      const wrist=map(a.points[w]),finger=Motion.valid(a.points[f])?map(a.points[f]):wrist;
      return {x:wrist.x+(finger.x-wrist.x)*.8,y:wrist.y+(finger.y-wrist.y)*.8,v:wrist.v};
    });
    const up=(p.base-a.sy)/a.torso;
    if(up>.19&&!p.jumped){p.jumpT=.55;p.jumped=true}
    if(up<.09){p.jumped=false;p.base+=(a.sy-p.base)*.05}
  }
  if(state === 'play'){
    left -= dt;
    const speed = 1 + (ROUND - left)/ROUND * 1.2;
    spawnAcc += dt * (0.9 + (ROUND-left)/ROUND*1.6) * (count===2 ? 1.6 : 1);
    while(spawnAcc > 1){ spawnAcc -= 1; spawn(speed) }
    hopNext -= dt;
    if(hopNext <= 0 && hopLeft <= 0){ hopLeft = 3; players.forEach(p => p.hopGot = false); sHop() }
    if(hopLeft > 0){
      hopLeft -= dt;
      players.forEach(p => { if(p.jumpT > 0 && !p.hopGot){ p.hopGot = true; p.score += 5; p.pulse = 1; sBig(); burst(p.sh.x, p.sh.y, p.c, 40); floatText(p.sh.x, p.sh.y - 80*S, '+5 HOP!', p.c) } });
      if(hopLeft <= 0) hopNext = 9 + Math.random()*6;
    }
    for(const it of items){
      it.vy+=dt*24*S;it.y += it.vy*dt; it.rot += it.vr*dt; it.sway += dt*2; it.x += Math.sin(it.sway)*30*dt*S;
      for(const p of players){ if(it.dead) continue;
        for(const h of p.hands){ if(h.v < .36 || h.y>p.sh.y+H*.22) continue;
          if(Math.hypot(h.x-it.x, h.y-it.y) < it.r + 55*S){
            it.dead = true;
            p.chain=(now-(p.caught||-5000)<2000?(p.chain||0)+1:1);p.caught=now;
            if(p.chain%4===0){p.score+=3;floatText(it.x,it.y-68*S,'Serie +3!','#ffd23f');sBig()}
            p.score += it.pts; p.pulse = 1; burst(it.x,it.y,it.col); floatText(it.x,it.y,'+'+it.pts,p.c);
            it.pts > 1 ? sBig() : sCatch(); break;
          }}}
    }
    items = items.filter(it => !it.dead && it.y < H + 120*S);
    if(left<=0){result();return}
  }
  players.forEach(p => { p.jumpT = Math.max(0, p.jumpT - dt); p.pulse = Math.max(0, p.pulse - dt*2) });

  // ting
  for(const it of items){
    if(it.k==='star'||it.k==='gem'){
      const l=it.vy*.42,trail=g.createLinearGradient(it.x,it.y-l,it.x,it.y);
      trail.addColorStop(0,it.col+'00');trail.addColorStop(1,it.col+'ab');
      g.fillStyle=trail;g.beginPath();g.moveTo(it.x-it.r*.55,it.y);g.lineTo(it.x-Math.sin(it.sway)*15,it.y-l);g.lineTo(it.x+it.r*.55,it.y);g.fill();
    }
    drawItem(it);
  }
  // partikler
  for(const b of bursts){ b.x += b.vx*dt; b.y += b.vy*dt; b.vy += 600*dt; b.life -= dt*1.4;
    g.globalAlpha = Math.max(0,b.life); g.fillStyle = b.col; star(b.x, b.y, 12*S*b.life+3, b.life*4); g.fill() }
  g.globalAlpha = 1; bursts = bursts.filter(b => b.life > 0);
  for(const f of floats){ f.y -= 90*dt; f.life -= dt*1.2; g.globalAlpha = Math.max(0,f.life); text(f.t,f.x,f.y,64*S,f.col) }
  g.globalAlpha = 1; floats = floats.filter(f => f.life > 0);

  // stjernestøv efter hænderne
  for(const tr of trails){ tr.life -= dt*2; tr.y += 30*dt; g.globalAlpha = Math.max(0, tr.life); g.fillStyle = '#fff'; star(tr.x, tr.y, 7*S*tr.life + 2, tr.life*3); g.fill() }
  g.globalAlpha = 1; trails = trails.filter(tr => tr.life > 0);
  // hænder og hoveder
  for(const p of players){ 
    for(const h of p.hands){ if(h.v < .36) continue;
      if(Math.random() < .5) trails.push({x:h.x + (Math.random()-.5)*30*S, y:h.y + (Math.random()-.5)*30*S, life:1, col:p.c});
      g.save(); g.shadowColor = p.c; g.shadowBlur = 30*S;
      g.beginPath(); g.arc(h.x,h.y,(55+12*p.pulse)*S,0,7); g.fillStyle=p.c+'55'; g.fill(); g.lineWidth=10*S; g.strokeStyle=p.c; g.stroke();
      g.beginPath(); g.arc(h.x,h.y,14*S,0,7); g.fillStyle='#fff'; g.fill(); g.restore() }
    if(p.jumpT > 0 && p.sh) text('HOP', p.sh.x, p.sh.y - 30*S, 40*S, '#fff');
  }


  for(const p of players){
    const x=p.i?W-58*S:58*S;
    Arcade.portrait(g,p,x,60*S,37*S);
    text(String(p.score),x+(p.i?-50:50)*S,60*S,73*S,p.c,p.i?'right':'left');
  }
  text(String(Math.ceil(left)),W/2,60*S,76*S,left<10?'#ff648a':'#fff');
  if(hopLeft>0)text('HOP!',W/2,H*.2,118*S*(1+Math.sin(now/90)*.08),'#ff4f9a');
}
return {setupGame,playGame};
})();
