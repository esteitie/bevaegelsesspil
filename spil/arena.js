'use strict';
const $=id=>document.getElementById(id);
const game=document.body.dataset.game, session=Arcade.session;
const cv=$('scene'),g=cv.getContext('2d'),colors=Arcade.colors;
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const [capacity,bg,rules]={
  stjernefangeren:[2,'stjerne','Grib stjernerne med hænderne. Når du ser HOP, skal du hoppe for at få ekstra point.'],
  raevespurten:[1,'raev','Stå i midten. Træd til siden for at skifte bane, hop over stammer og duk dig under bomme.'],
  dragen:[2,'drage','Bask med armene for at stige. Hold dem ud til siden for at svæve. Fang mønterne, og undgå tordenskyerne.'],
  frys:[2,'frys','Dans til musikken. Når musikken stopper, skal du stå helt stille.'],
  papir:[1,'papir','Fold flyet ved at føre hånden fra siden ind til brystet. Kast med begge arme, og styr med hænderne.'],
  fly:[1,'fly','Hold armene som vinger. Læn dig til siden, og løft eller sænk armene. Flyv gennem 12 ringe, og undgå skyerne.'],
  haek:[4,'haek','Hop på stedet, når en hæk nærmer sig. Du kan også løfte begge hænder. Hver hæk giver 10 point.'],
  pirat:[4,'pirat','Læn dig mod guldmønten, og bliv der, til kanonkuglen lander. Ret dig op for at komme tilbage i midten.'],
  raket:[4,'raket','Løft skiftevis venstre og højre hånd over skulderen. Jo hurtigere du skifter, jo højere flyver du.']
}[game];
const art={};
for(const id of ['bg-'+bg+'.jpg','storm.png','star.png','coin.png']){
  const im=new Image();im.src='../assets/'+id;art[id.split('.')[0]]=im;
}
const meter=$('meter').firstElementChild;
const choice=Arcade.hub?.count;
let W,H,S,DPR,state='lobby',count=1,players=[],clock=0,particles=[],audio,previous=0;
let requested=choice>1&&choice<=capacity?choice:0,waitingCount=1,waitingSince=0;
let ready=0,heldTime=0,exitTime=0,armedForStart=false,paused=false,returnTime=0;
function resize(){
  DPR=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;
  S=Math.min(W,H)/(['dragen','raevespurten','stjernefangeren','frys'].includes(game)?900:800);
  cv.width=W*DPR;cv.height=H*DPR;g.setTransform(DPR,0,0,DPR,0,0);
}
resize();addEventListener('resize',resize);
function enableSound(){
  Arcade.hub?.enableSound();
  try{audio??=Arcade.hub?.audio||new AudioContext();audio.resume()}catch{}
}
function sound(f=660,d=.2,end=f,volume=.12){
  if(!audio)return;
  const o=audio.createOscillator(),v=audio.createGain(),now=audio.currentTime;
  o.type='triangle';o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,now+d);
  v.gain.value=volume;v.gain.exponentialRampToValueAtTime(.001,now+d);
  o.connect(v).connect(audio.destination);o.start();o.stop(now+d);
}
function label(t,x,y,size,color='#fff',max=W*.94){
  g.save();g.font='800 '+size+'px Baloo,system-ui';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  g.lineWidth=size*.145;g.strokeStyle='#14133dd9';g.strokeText(t,x,y,max);g.fillStyle=color;g.fillText(t,x,y,max);g.restore();
}
function rectangle(x,y,w,h,r,c){
  g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function ellipse(x,y,rx,ry,c){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();
}
function polygon(c,...points){
  g.fillStyle=c;g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();g.fill();
}
function gradient(x,y,x2,y2,...cols){
  const grad=g.createLinearGradient(x,y,x2,y2);
  cols.forEach((c,i)=>grad.addColorStop(i/(cols.length-1),c));return grad;
}
function burst(x,y,c,n=22){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.28,s=(85+Math.random()*340)*S;
    particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-95*S,c:i%3?c:'#fff',life:.6+Math.random()*.45});
  }
}
function drawEffects(dt){
  g.save();
  for(const p of particles){
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=480*S*dt;p.life-=dt;
    g.globalAlpha=clamp(p.life*2);
    g.save();g.translate(p.x,p.y);g.rotate(p.life*10);rectangle(-5*S,-3*S,10*S,6*S,S,p.c);g.restore();
  }
  g.restore();particles=particles.filter(p=>p.life>0);
}
function background(){
  const im=art['bg-'+bg];
  if(!im.naturalWidth)return;
  const k=Math.max(W/im.width,H/im.height)*1.07;
  const w=k*im.width,h=k*im.height;
  g.drawImage(im,(W-w)*.5+Math.sin(clock*.22)*W*.03,(H-h)*.5,w,h);
}

// Shared HUD and sound for the four original games.
function text(t,x,y,size,color='#fff',align='center',outline=true){
  size=Math.min(size,W*.94/Math.max(1,String(t).length*.53));
  g.save();g.font='800 '+size+'px Baloo,system-ui';g.textAlign=align;g.textBaseline='middle';
  if(outline){g.lineJoin='round';g.lineWidth=size*.14;g.strokeStyle='#14133d';g.strokeText(t,x,y)}
  g.fillStyle=color;g.fillText(t,x,y);g.restore();
}
function beep(f,d=.12,type='sine',vol=.25,slide=0){
  if(!audio)return;
  const t=audio.currentTime,o=audio.createOscillator(),v=audio.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);
  v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(v).connect(audio.destination);o.start(t);o.stop(t+d+.02);
}
function finish(headline,summary){
  state='over';heldTime=0;armedForStart=false;
  $('lobby').hidden=false;
  document.querySelector('h1').textContent=headline;
  $('rules').textContent=summary;
  sound(523,.5,1046);burst(W*.16,H*.35,'#ffd44a',50);burst(W*.84,H*.35,'#59e8ff',50);
}
function result(unit='point'){
  let title='Flot klaret!';
  if(count===2){
    const [a,b]=players;
    title=a.score===b.score?'Uafgjort!':(a.score>b.score?'Blå':'Orange')+' vinder!';
  }
  finish(title,players.map(p=>(count===1?'':'P'+(p.i+1)+' · ')+p.score+' '+unit).join('     '));
}

$('rules').textContent=rules;
$('view').style.backgroundImage='url("../assets/card-'+game+'.jpg")';
$('go').onclick=()=>{enableSound();session.connect()};
$('return').hidden=!Arcade.hub;
function select(n){
  heldTime=0;armedForStart=false;count=n;
  players=Array.from({length:count},(_,i)=>({i,c:colors[i],pose:null,seen:-Infinity,score:0,side:0}));
  $('lineup').replaceChildren(...players.map(p=>{
    const box=document.createElement('span');box.style.setProperty('--c',p.c);
    return box;
  }));
  for(const b of $('count').children)b.setAttribute('aria-pressed',+b.value===requested);
}
if(capacity>1){
  for(let n=0;n<=capacity;n++){
    const button=document.createElement('button');
    button.value=n;button.textContent=n||'Auto';
    button.setAttribute('aria-label',n?n+(n===1?' spiller':' spillere'):'Find antal spillere');
    button.onclick=()=>{requested=n;select(n||waitingCount)};
    $('count').append(button);
  }
}
select(requested||1);
function slotsFor(poses){
  const slots=Array(count).fill(null);
  for(const a of poses){
    const i=clamp(Math.floor(a.center*count),0,count-1);
    const center=players[i].pose?.center??(i+.5)/count;
    if(!slots[i]||Math.abs(a.center-center)<Math.abs(slots[i].center-center))slots[i]=a;
  }
  return slots;
}
function watch(poses,now,choosing){
  const n=clamp(poses.length,1,capacity);
  if(n!==waitingCount){waitingCount=n;waitingSince=now}
  if(choosing&&!requested&&n!==count&&now-waitingSince>550)select(n);
  const slots=slotsFor(poses);
  for(const p of players){
    const a=slots[p.i];
    p.updated=!!a&&p.pose!==a;
    if(p.updated){
      p.pose=a;p.seen=now;
      if(state==='ready'&&ready<=1.5&&!a.raised){
        // Average the neutral pose across camera frames, so one jittery
        // shoulder measurement cannot decide a jump or the centre of a lane.
        const k=1/++p.samples;
        p.base+=(a.sy-p.base)*k;
        p.origin+=(a.sx-p.origin)*k;
        p.centerLean+=(a.lean-p.centerLean)*k;
      }
    }
  }
  return slots;
}
function progress(message,fraction){
  if($('message').textContent!==message)$('message').textContent=message;
  $('meter').hidden=fraction===null;
  meter.style.width=clamp(fraction||0)*100+'%';
}
function lobby(slots,dt){
  $('lobby').hidden=false;
  const online=session.status==='ready',canConnect=['off','error'].includes(session.status);
  $('go').hidden=!canConnect;
  $('go').textContent=session.status==='error'?'Prøv igen':'Tænd kamera';
  $('count').hidden=capacity<2||paused||state==='ready';
  $('lineup').hidden=!online;
  $('mirror').style.visibility=canConnect?'hidden':'visible';
  if(!canConnect)Motion.preview($('mirror'),session,slots);
  if(!online){
    heldTime=0;armedForStart=false;returnTime=0;
    progress(session.message||'Kameraet viser dig inde i spillet. Træd tilbage, så hele kroppen er med.',null);
    return;
  }
  const visible=slots.every(Boolean);
  for(const p of players){
    const a=slots[p.i];
    const message='P'+(p.i+1)+(a?.raised?' ↑':a?' ✓':' …');
    const box=$('lineup').children[p.i];
    if(box.textContent!==message)box.textContent=message;
  }
  if(paused){
    returnTime=visible?returnTime+dt:0;
    progress(visible?'Klar igen…':count===1?'Stil dig foran kameraet igen.':'Gå tilbage i jeres farvefelter.',returnTime/.85);
    if(returnTime>=.85){
      paused=false;returnTime=0;$('lobby').hidden=true;
      document.querySelector('h1').textContent=document.title;
      if(typeof resumeGame==='function')resumeGame();
    }
    return;
  }
  if(state==='ready'){
    if(!visible){progress('Find din plads i billedet igen.',0);return}
    if(ready<=1.5&&slots.some(a=>a.raised)){
      progress('Sænk armene, og stå lige.',1-ready/3);return;
    }
    const last=Math.ceil(ready);ready-=dt;
    if(ready<=0){
      clock=0;particles=[];state='play';$('lobby').hidden=true;
      for(const p of players)Object.assign(p,{score:0,up:p.pose.raised});
      setupGame();sound(780,.32,1240);
    }else{
      if(Math.ceil(ready)!==last)sound(392);
      progress('Sænk armene · '+Math.ceil(ready),1-ready/3);
    }
    return;
  }
  if(!visible||(!requested&&count!==waitingCount)){
    heldTime=0;
    progress(count===1?'Træd tilbage, så kameraet kan se dig.':'Stil jer i hvert jeres farvefelt.',0);
    return;
  }
  if(slots.every(a=>!a.raised))armedForStart=true;
  const raised=armedForStart&&slots.every(a=>a.raised);
  heldTime=raised?heldTime+dt:Math.max(0,heldTime-dt*3);
  const action=state==='over'?'spille igen':'starte';
  progress(!armedForStart?'Sænk hænderne først':raised?'Hold hænderne oppe…':
    (count===1?'Løft begge hænder':'Løft begge hænder samtidig')+' for at '+action,heldTime/1.2);
  if(heldTime>=1.2){
    enableSound();state='ready';ready=3;heldTime=0;
    for(const p of players)Object.assign(p,{samples:0,base:p.pose.sy,origin:p.pose.sx,centerLean:p.pose.lean});
    document.querySelector('h1').textContent=document.title;$('rules').textContent=rules;
    sound(392);
  }
}
function frame(now){
  const dt=clamp((now-previous)/1000,0,.12);previous=now;
  const choosing=state==='lobby'||state==='over';
  const poses=session.sample(count),slots=watch(poses,now,choosing);
  if(Arcade.hub){
    exitTime=poses.some(a=>a.crossed)?exitTime+dt:0;
    $('exit').hidden=exitTime<.32;
    $('exit').firstElementChild.style.width=clamp(exitTime/2)*100+'%';
    if(exitTime>=2){Arcade.hub.menu();return}
  }
  if(state==='play'&&!paused&&(session.status!=='ready'||players.some(p=>now-p.seen>520))){
    paused=true;returnTime=0;document.querySelector('h1').textContent='Pause';
    if(typeof pauseGame==='function')pauseGame();
  }
  if(state!=='play'||paused){
    background();lobby(slots,dt);
  }else if(slots.every(Boolean)){
    // Never score, advance the clock or repeat a movement on a lost pose.
    clock+=dt;playGame(dt,now);
  }
  if(!paused)drawEffects(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
