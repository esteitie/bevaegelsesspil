'use strict';
const {setupGame,playGame,pauseGame,resumeGame}=(()=>{
const ROUNDS = 8;
const sFreeze = () => { beep(1400,.5,'sine',.2,.3); beep(700,.5,'triangle',.15,.3) };
const sOk = () => [784,988,1319].forEach((f,i)=>setTimeout(()=>beep(f,.12,'triangle',.13),i*70));
const sOut = () => beep(300,.4,'sawtooth',.2,.4);
// fire små melodier (egne), en ny hver gang musikken starter
const SONGS = [
  {bpm:124, mel:[72,0,76,0,79,0,76,0, 77,0,81,0,79,0,0,0, 76,0,79,0,84,0,79,0, 77,76,74,0,72,0,0,0], bass:[48,48,53,53,55,55,48,48]},
  {bpm:136, mel:[67,67,69,0,71,0,74,0, 72,0,71,69,67,0,0,0, 69,69,71,0,72,0,76,0, 74,0,72,71,69,0,0,0], bass:[43,43,45,45,47,47,43,43]},
  {bpm:116, mel:[76,0,0,74,72,0,74,0, 76,0,79,0,76,0,0,0, 81,0,0,79,76,0,74,0, 72,0,74,0,72,0,0,0], bass:[45,45,41,41,43,43,45,45]},
  {bpm:144, mel:[79,0,77,0,76,0,74,0, 72,0,74,0,76,0,79,0, 81,0,79,0,77,0,76,0, 74,0,76,0,72,0,0,0], bass:[48,48,43,43,45,45,43,43]},
];
let noise = null, musicTimer = null, mStep = 0, mNext = 0, song = SONGS[0];
const N = n => 440*Math.pow(2,(n-69)/12);
function nbuf(){ if(noise) return noise; noise = audio.createBuffer(1, audio.sampleRate*.3, audio.sampleRate); const d = noise.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1; return noise }
function tone(f,t,d,type,vol){ const o = audio.createOscillator(), v = audio.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(vol,t); v.gain.exponentialRampToValueAtTime(.001,t+d); o.connect(v).connect(audio.destination); o.start(t); o.stop(t+d+.02) }
function kick(t){ const o = audio.createOscillator(), v = audio.createGain(); o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(45,t+.15); v.gain.setValueAtTime(.5,t); v.gain.exponentialRampToValueAtTime(.001,t+.2); o.connect(v).connect(audio.destination); o.start(t); o.stop(t+.22) }
function hiss(t,d,vol,hp){ const s = audio.createBufferSource(), f = audio.createBiquadFilter(), v = audio.createGain(); s.buffer = nbuf(); f.type = 'highpass'; f.frequency.value = hp; v.gain.setValueAtTime(vol,t); v.gain.exponentialRampToValueAtTime(.001,t+d); s.connect(f).connect(v).connect(audio.destination); s.start(t); s.stop(t+d+.02) }
function sched(){
  const e8 = 30/song.bpm;
  while(mNext < audio.currentTime + .15){
    const t = mNext, i = mStep % 32;
    if(mStep % 4 === 0) kick(t);
    if(mStep % 4 === 2) hiss(t,.14,.25,1500);
    hiss(t,.04,.07,7000);
    if(song.mel[i]) tone(N(song.mel[i]),t,e8*1.5,'square',.06);
    if(mStep % 2 === 0) tone(N(song.bass[(mStep>>2)%8]),t,e8*1.8,'triangle',.22);
    mStep++; mNext += e8;
  }
}
function musicOn(){ if(!audio) return; song = SONGS[Math.floor(Math.random()*SONGS.length)]; mStep = 0; mNext = audio.currentTime + .05; clearInterval(musicTimer); musicTimer = setInterval(sched, 40); sched() }
function musicOff(){ clearInterval(musicTimer); musicTimer = null }
const KEY = [0,11,12,13,14,15,16,23,24,25,26,27,28];

addEventListener('leavegame',musicOff);
addEventListener('pagehide',musicOff);
function pauseGame(){musicOff()}
function resumeGame(){
  if(phase==='dance')musicOn();
  for(const p of players){p.hist=[];p.move=0}
}
function fill(pl,p,dt,mapPt){
  const pts = KEY.map(i => mapPt(p[i]));
  const sh = {x:(pts[1].x+pts[2].x)/2, y:(pts[1].y+pts[2].y)/2}, hip = {x:(pts[7].x+pts[8].x)/2, y:(pts[7].y+pts[8].y)/2};
  const T = Math.max(40, Math.hypot(hip.x-sh.x, hip.y-sh.y));
  // bevægelse: hvor meget punkterne har flyttet sig de sidste ~0,25 sek, i torso-længder pr. sekund
  // (et længere vindue gør, at kameraets små rystelser ikke tæller som bevægelse)
  const tnow = clock;
  pl.hist = (pl.hist || []).filter(h => tnow - h.t < 1); pl.hist.push({t:tnow, pts});
  const old = pl.hist.find(h => tnow - h.t <= .35);
  if(old && tnow - old.t > .15){
    let sum = 0, n = 0;
    pts.forEach((q,i) => { const o = old.pts[i]; if(q.v > .55 && o.v > .55){ sum += Math.hypot(q.x-o.x, q.y-o.y); n++ } });
    const m = n ? sum/n/T/(tnow - old.t) : 0;
    pl.move += (Math.min(8, m) - pl.move) * Math.min(1, dt*5);
  }
  pl.pts = pts; pl.T = T; pl.sh = sh;

}
/* ---------- spillets gang ---------- */
const POSES = ['som en isstatue', 'på ét ben som en flamingo', 'med armene op som et træ', 'som et uhyggeligt monster', 'som en robot', 'som en superhelt', 'med et kæmpe smil', 'som en frø'];

let phase,phaseT,phaseLen,round,poseTxt,snow=[],floats=[];
const FREEZE = 3.2, GRACE = .7, LIMIT = .45, DANCE = .5;

function setupGame(){
  for(const p of players)Object.assign(p,{move:0,meter:0,pts:[],hist:[],last:clock});
  round=0;floats=[];startDance();
}
function startDance(){ phase = 'dance'; phaseT = 0; phaseLen = 5 + Math.random()*7; round++; musicOn(); players.forEach(p => { p.out = false; p.shake = 0; p.danced = 0 }) }
function startFreeze(){ phase = 'freeze'; phaseT = 0; phaseLen = FREEZE; musicOff(); sFreeze(); poseTxt = POSES[Math.floor(Math.random()*POSES.length)];
  snow = Array.from({length:60}, () => ({x:Math.random()*W, y:-Math.random()*H, v:80+Math.random()*120, r:3+Math.random()*6})) }
function endFreeze(){
  for(const p of players){
    if(!p.out && p.danced>=.8){ p.score += 5; floatText(p.sh.x, p.sh.y - p.T*1.4, '+5 Frosset!', '#9ee8ff') }
  }
  players.some(p => !p.out&&p.danced>=.8) ? sOk() : 0;
  if(round>=ROUNDS){musicOff();result()}
  else startDance();
}
function floatText(x,y,t,col){ floats.push({x,y,t,col,life:1.4}) }
const BONES = [[1,2],[1,3],[3,5],[2,4],[4,6],[1,7],[2,8],[7,8],[7,9],[9,11],[8,10],[10,12]];
function drawBody(p, col, wob){
  const pts = p.pts; if(!pts.length) return;
  const ox = wob ? Math.sin(performance.now()/30)*10*S : 0;
  g.save(); g.globalAlpha=p.out?.87:.42; g.shadowColor = col; g.shadowBlur = 28*S; g.lineCap = 'round';
  for(const [w, c] of [[18*S, col], [6*S, '#ffffffcc']]){
    for(const [a,b] of BONES){ if(pts[a].v < .4 || pts[b].v < .4) continue;
      g.beginPath(); g.moveTo(pts[a].x+ox,pts[a].y); g.lineTo(pts[b].x+ox,pts[b].y); g.lineWidth = w; g.strokeStyle = c; g.stroke() }
    g.beginPath(); g.arc(pts[0].x+ox, pts[0].y, 40*S, 0, 7); g.lineWidth = w*.7; g.strokeStyle = c; g.stroke();
    g.shadowBlur = 0;
  }

  g.restore();
}
function meter(x, y, w, h, v, col, label){
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(x,y,w,h,h/2); g.fill();
  g.fillStyle = col; g.beginPath(); g.roundRect(x,y,Math.max(h, w*Math.min(1,v)),h,h/2); g.fill();
  if(label) text(label, x + w/2, y - h*.9, h*1.1, '#fff');
}

function playGame(dt,now){
  const t=clock;
  background();
  const map=Arcade.stage(g,players,W,H);
  for(const p of players){
    if(p.updated||!p.pts.length){
      fill(p,p.pose.points,Math.min(.2,clock-p.last),map);
      p.last=clock;
    }
  }
  if(state === 'play'){
    phaseT += dt;
    if(phase === 'dance'){
      for(const p of players){ 
        const on = p.move > DANCE;
        if(on)p.danced+=dt;
        p.meter += on ? dt*Math.min(2.5, p.move)*.45 : 0;
        if(p.meter >= 1){ p.meter -= 1; p.score += 1; floatText(p.sh.x, p.sh.y - p.T*1.3, '+1', p.c) }
      }
      if(phaseT >= phaseLen) startFreeze();
    } else {
      for(const p of players){ if(p.out) continue;
        if(phaseT > GRACE){ p.shake = p.move > LIMIT ? p.shake + dt : Math.max(0, p.shake - dt*.5);
          if(p.shake > .35){ p.out = true; sOut(); floatText(p.sh.x, p.sh.y - p.T*1.4, 'Du rørte dig!', '#ff4f9a') } }
      }
      if(phaseT >= phaseLen) endFreeze();
    }
  }

  const frozen=phase==='freeze';
  Arcade.light(g,W,H,t,frozen?'ice':'dance');
  // rimfrost i kanterne når man fryser
  if(frozen){ const fr = Math.min(1, phaseT*3), vg = g.createRadialGradient(W/2, H/2, Math.min(W,H)*.35, W/2, H/2, Math.max(W,H)*.7);
    vg.addColorStop(0, 'rgba(200,240,255,0)'); vg.addColorStop(1, `rgba(220,248,255,${.75*fr})`); g.fillStyle = vg; g.fillRect(0,0,W,H) }
  // snefnug når man fryser
  if(frozen){ for(const f of snow){ f.y += f.v*dt; if(f.y > H) f.y = -10; g.fillStyle = '#ffffffcc'; g.beginPath(); g.arc(f.x + Math.sin(t*2+f.r)*10, f.y, f.r*S, 0, 7); g.fill() } }

  for(const p of players){ 
    
    const col = frozen ? (p.out ? '#ff4f9a' : '#9ee8ff') : p.c;
    drawBody(p, col, frozen && p.out);
    if(state === 'play'){
      const top = p.sh.y - p.T*1.05;
      if(phase === 'dance') meter(p.sh.x - 90*S, top - 40*S, 180*S, 22*S, p.meter, p.c, '');
      else if(!p.out && phaseT > GRACE) meter(p.sh.x - 90*S, top - 40*S, 180*S, 22*S, Math.min(1, p.move/(LIMIT*1.6)), p.move > LIMIT ? '#ff4f9a' : '#9ee8ff', '');
    }
  }
  for(const f of floats){ f.y -= 70*dt; f.life -= dt; g.globalAlpha = Math.max(0,Math.min(1,f.life)); text(f.t,f.x,f.y,60*S,f.col) }
  g.globalAlpha = 1; floats = floats.filter(f => f.life > 0);

  players.forEach(p=>{
    const x=p.i?W-58*S:58*S;
    Arcade.portrait(g,p,x,60*S,37*S);
    text(String(p.score),x+(p.i?-50:50)*S,60*S,65*S,p.c,p.i?'right':'left');
  });
  if(state === 'play'){
    if(phase==='freeze'&&players.some(p=>p.danced<.8))text('Dans mere i næste runde for at få bonus!',W/2,H*.78,39*S,'#ffec92');
    text('Runde ' + round + ' af ' + ROUNDS, W/2, H - 95*S, 34*S, '#ffffffcc');
    if(phase === 'dance'){
      const pul = 1 + Math.sin(t*10)*.05;
      text('DANS!', W/2, H*.11, 104*S*pul, '#ffd23f');
      for(let i=0;i<5;i++){ const x = W*(.1 + i*.2), y = H*.3 + Math.sin(t*4 + i)*20*S; text('♪', x, y, 60*S, ['#ff4f9a','#3ec5ff','#ffd23f','#5cf2c5','#ff8a1f'][i]) }
      if(players.some(p => p.move < DANCE) && phaseT > 1.5) text('Ryst hele kroppen!', W/2, H*.21, 43*S, '#fff');
    } else {
      text('FRYS!', W/2, H*.11, 110*S, '#9ee8ff');
      text(poseTxt, W/2, H*.21, 43*S, '#fff');
      const left = Math.max(0, phaseLen - phaseT);
      g.beginPath(); g.arc(W*.1, H*.3, 42*S, -Math.PI/2, -Math.PI/2 + Math.PI*2*left/phaseLen); g.lineWidth = 16*S; g.strokeStyle = '#9ee8ff'; g.lineCap = 'round'; g.stroke();
    }
  }

}
return {setupGame,playGame,pauseGame,resumeGame};
})();
