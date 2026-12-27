'use strict';
if(location.protocol==='file:'&&!window.localGames)location.replace('../Bevægelsesspil.html');
const $=id=>document.getElementById(id);
const games=[
  ['stjernefangeren','Stjernefangeren',2],['raevespurten','Rævespurten',1],['dragen','Dragen Dunder',2],
  ['frys','Frys!',2],['papir','Papirpiloten',1],['fly','Skyflyveren',1],
  ['haek','Hækkeløbet',4],['pirat','Piratbugten',4],['raket','Raketkapløbet',4]
];
const colors=Motion.colors, session=Motion.create();
const hub=window.HUB={session,photos:Array(4).fill(null),menu,enableSound};
let frame,selected=0,noticeTimer,filterCount=1;
function enableSound(){
  try{hub.audio??=new AudioContext();hub.audio.resume()}catch{}
}
function notice(message){
  clearTimeout(noticeTimer);
  $('status').hidden=!message;
  $('status').textContent=message;
  noticeTimer=setTimeout(()=>$('status').hidden=true,5000);
}
for(let i=0;i<145;i++){
  const star=document.createElement('i'),size=i%10?1+Math.random()*2:9+Math.random()*11;
  if(size>4)star.className='spark';
  star.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;width:'+size+'px;height:'+size+'px;animation-delay:-'+Math.random()*6+'s';
  $('sky').append(star);
}
const tiles=games.map(([id,name,count],i)=>{
  const tile=document.createElement('button');
  tile.className='tile';
  tile.setAttribute('aria-label',name+', '+(count===1?'1 spiller':'1 til '+count+' spillere'));
  tile.innerHTML='<img class="art" src="assets/card-'+id+'.jpg" alt=""><span class="number">'+(i+1)+'</span>'+
   (i>=4?'<span class="new">NY</span>':'')+'<span class="name">'+name+'</span><span class="players"><svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2"/>'+
   (count>1?'<path d="M16 3a4 4 0 0 1 0 8m2 3q4 1 4 6"/>':'')+'</svg>'+(count===1?'1':'1–'+count)+'</span>';
  tile.onclick=()=>play(i);
  $('grid').append(tile);
  return tile;
});
for(const button of $('filter').children)button.onclick=()=>{
  filterCount=Number(button.dataset.count);
  for(const other of $('filter').children)other.setAttribute('aria-pressed',other===button);
  tiles.forEach((tile,i)=>tile.hidden=games[i][2]<filterCount);
  if(tiles[selected].hidden)selected=tiles.findIndex(tile=>!tile.hidden);
  resetGesture();
};
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{notice('Fuld skærm er ikke tilgængelig i denne browser.')}
}
function menu(){
  if(!frame)return;
  frame.contentWindow?.dispatchEvent(new Event('leavegame'));
  frame.remove();frame=null;resetGesture();
  $('back').hidden=true;$('menu').hidden=false;
  tiles[selected]?.focus({preventScroll:true});
  window.scrollTo(0,hub.scroll);
}
function play(i){
  if(frame||!tiles[i]||tiles[i].hidden||$('studio').open)return;
  enableSound();selected=i;hub.scroll=scrollY;
  hub.count=filterCount;
  const [id,name]=games[i];
  const child=frame=document.createElement('iframe');
  child.id='game';child.title=name;child.allow='camera; autoplay; fullscreen';
  if(window.localGames)child.srcdoc=window.localGames[id].replace('<base href="spil/">','<base href="'+new URL("spil/",document.baseURI).href+'">');
  else child.src='spil/'+id+'.html';
  child.onload=()=>{
    if(child!==frame)return;
    const w=child.contentWindow;
    w.addEventListener('keydown',shortcuts);
    w.focus();
  };
  $('menu').hidden=true;$('back').hidden=false;
  document.body.append(child);
}
function shortcuts(e){
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||$('studio').open)return;
  const k=e.key.toLowerCase();
  if(k==='m'&&frame){e.preventDefault();menu()}
  else if(k==='f'&&!e.defaultPrevented)fullscreen();
  else if(!frame&&/^[1-9]$/.test(k))play(Number(k)-1);
}
$('back').onclick=menu;$('full').onclick=fullscreen;
addEventListener('keydown',shortcuts);

// One raised hand moves the selection, two confirm it. Return to neutral
// before navigating after a game or the photo studio.
let gesture='',since=0,neutral=false,previousState='',lastPreview=-1;
const bar=$('gestureBar').firstElementChild;
function resetGesture(){
  neutral=false;gesture='';since=0;bar.style.width='0';
}
function changeSelection(direction){
  do{selected=(selected+direction+tiles.length)%tiles.length}while(tiles[selected].hidden);
  tiles[selected].scrollIntoView({block:'nearest',behavior:'smooth'});
}
function controls(now,person){
  const hint=$('cameraGuide');
  const left=person?.left??-2,right=person?.right??-2;
  const action=person?.raised?'play':left>.42&&right<0?'prev':right>.42&&left<0?'next':'';
  if(person&&!action&&Math.max(left,right)<.12)neutral=true;
  if(gesture!==action||!neutral){gesture=action;since=now}
  const elapsed=neutral&&action?now-since:0;
  const duration=action==='play'?1300:690;
  bar.style.width=Math.min(100,elapsed/duration*100)+'%';
  hint.textContent=!person?(filterCount>1?'Spiller 1 skal stå i det blå felt.':'Stil dig, så du kan se dig selv.'):!neutral?'Sænk hænderne for at vælge.':
    action==='play'?'Hold begge hænder oppe…':action?'Sænk hånden for at stoppe.':'Løft en hånd for at skifte spil.';
  if(elapsed>=duration){
    if(action==='play'){play(selected);return}
    changeSelection(action==='prev'?-1:1);since=now;
  }
  $('movement').textContent=games[selected][1];
  tiles.forEach((tile,i)=>tile.classList.toggle('aim',i===selected));
}
function menuLoop(now){
  requestAnimationFrame(menuLoop);
  if(frame||studio.open)return;
  const {status,message}=session;
  const active=status==='ready',on=!['off','error'].includes(status);
  if(status!==previousState){
    resetGesture();previousState=status;
    $('menu').classList.toggle('watching',on);
    $('coach').hidden=!on;$('navigation').hidden=!active;
    $('camera').classList.toggle('active',on);
    $('photo').disabled=on&&!active;
    $('camera').querySelector('span').textContent=on?'Sluk kamera':'Tænd kamera';
    if(!active){
      $('movement').textContent='Gør dig klar';
      $('cameraGuide').textContent=message;
      tiles.forEach(tile=>tile.classList.remove('aim'));
      if(status==='error')notice(message);
      $('mirror').width=640;
    }
  }
  if(!on)return;
  const poses=session.sample(filterCount);
  const slots=Array.from({length:filterCount},(_,i)=>poses.find(a=>Math.floor(a.center*filterCount)===i));
  if(session.video.currentTime!==lastPreview){
    Motion.preview($('mirror'),session,slots);lastPreview=session.video.currentTime;
  }
  if(active)controls(now,slots[0]);
}
$('camera').onclick=()=>{
  if(['off','error'].includes(session.status)){enableSound();session.connect()}
  else session.stop();
};
requestAnimationFrame(menuLoop);

// A still is never taken automatically. Portrait-only access ends on close.
const video=$('preview'),studio=$('studio'),still=$('still');
let slot=0,timer,shooting=false,photoRequest=0,photoStream=null;
function cancelShot(){
  clearInterval(timer);shooting=false;$('tick').textContent='';
}
function choose(i){
  cancelShot();slot=i;
  const saved=hub.photos[i];
  $('slots').replaceChildren(...hub.photos.map((image,n)=>{
    const b=document.createElement('button');b.style.setProperty('--c',colors[n]);
    b.setAttribute('aria-label','Spiller '+(n+1));b.setAttribute('aria-pressed',i===n);
    if(image)b.append(image);else b.textContent=n+1;
    b.onclick=()=>choose(n);return b;
  }));
  still.hidden=!saved;
  if(saved)still.getContext('2d').drawImage(saved,0,0);
  $('info').textContent=saved?'Spiller '+(i+1)+' er klar.':'Placér ansigtet i cirklen.';
  $('capture').textContent='Tag foto';$('capture').disabled=!video.videoWidth||!video.srcObject?.active;
  $('retry').hidden=true;$('remove').hidden=!saved;
  const button=$('photo');
  button.querySelector('canvas')?.remove();
  const first=hub.photos.find(Boolean);
  button.querySelector('svg').style.display=first?'none':'';
  if(first){const mini=document.createElement('canvas');mini.width=mini.height=64;mini.getContext('2d').drawImage(first,0,0,64,64);button.prepend(mini)}
}
$('photo').onclick=async()=>{
  if(['opening','loading'].includes(session.status))return;
  const request=++photoRequest;
  studio.showModal();choose(0);
  try{
    let stream=session.stream;
    if(!stream){
      stream=await navigator.mediaDevices.getUserMedia(Motion.constraints);
      if(!studio.open||request!==photoRequest){stream.getTracks().forEach(t=>t.stop());return}
      photoStream=stream;
    }
    video.srcObject=stream;await video.play();
    if(studio.open&&request===photoRequest)choose(slot);
  }catch{if(studio.open)$('info').textContent='Tillad kameraet i browseren for at tage et billede.'}
};
$('capture').onclick=()=>{
  if(!$('retry').hidden){
    const image=document.createElement('canvas');image.width=image.height=384;
    image.getContext('2d').drawImage(still,0,0);
    hub.photos[slot]=image;choose(slot);return;
  }
  if(!video.videoWidth||!video.srcObject?.active||shooting)return;
  shooting=true;still.hidden=true;
  $('capture').disabled=true;
  let n=3;$('tick').textContent=n;
  timer=setInterval(()=>{
    if(--n){$('tick').textContent=n;return}
    cancelShot();
    if(!video.videoWidth||!video.srcObject?.active){choose(slot);$('info').textContent='Kameraet blev afbrudt. Åbn Spillerfoto igen.';return}
    const w=video.videoWidth,h=video.videoHeight,s=Math.min(w,h),g=still.getContext('2d');
    g.setTransform(-1,0,0,1,384,0);g.drawImage(video,(w-s)/2,(h-s)/2,s,s,0,0,384,384);g.resetTransform();
    still.hidden=false;$('retry').hidden=false;$('capture').disabled=false;
    $('capture').textContent='Brug foto';$('info').textContent='Skal det være dit spillerfoto?';
  },1000);
};
$('retry').onclick=()=>{choose(slot);still.hidden=true;$('info').textContent='Placér ansigtet i cirklen.'};
$('remove').onclick=()=>{hub.photos[slot]=null;still.getContext('2d').clearRect(0,0,384,384);choose(slot)};
$('close').onclick=()=>studio.close();
studio.onclose=()=>{
  cancelShot();video.srcObject=null;still.getContext('2d').clearRect(0,0,384,384);
  ++photoRequest;photoStream?.getTracks().forEach(t=>t.stop());photoStream=null;resetGesture();
};
addEventListener('pagehide',()=>{photoStream?.getTracks().forEach(t=>t.stop());if(studio.open)studio.close();hub.photos.fill(null);choose(0);if(frame)menu()});
