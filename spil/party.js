'use strict';
let round,period,cycle;
function setupGame(){
  round=1;period=3;cycle=0;
  for(const p of players)Object.assign(p,{jump:0,cool:0,hit:0,boost:0,last:0,vel:0,drift:0,goal:Math.random()<.5?-1:1,judged:false});
}
function gesture(p){
  const a=p.pose;
  if(game==='haek'){
    const up=(p.base-a.sy)/a.torso>.17||(a.both&&Math.min(a.left,a.right)>.22);
    if(up&&!p.up&&p.cool<=0){
      p.jump=.93;p.cool=1.08;sound(275+65*p.i,.17,510);
    }
    if(!up)p.base+=(a.sy-p.base)*.09;
    p.up=up;
  }else if(game==='pirat'){
    const lean=a.lean-p.centerLean+(a.sx-p.origin)*1.8;
    p.side=clamp(lean/.25,-1,1);
  }else if(a.both&&p.cool<=0){
    const dir=a.left>.08&&a.right<-.08?-1:a.right>.08&&a.left<-.08?1:0;
    if(dir&&p.last!==dir){
      p.last=dir;p.cool=.12;p.boost=.27;p.vel=Math.min(110,p.vel+26);
      sound(270+p.i*65,.12,440,.07);
    }
  }
}
function playGame(dt){
  background();cycle+=dt;
  for(const p of players){
    p.cool-=dt;p.hit=Math.max(0,p.hit-dt);p.boost=Math.max(0,p.boost-dt);
    p.jump=Math.max(0,p.jump-dt);
    if(p.updated)gesture(p);
  }
  if(game==='haek')hurdles(dt);
  else if(game==='pirat')pirates(dt);
  else rockets(dt);
  const title=game==='raket'?Math.ceil(30-clock)+' s':'Runde '+round+' / 12';
  rectangle(W*.5-126*S,16*S,252*S,55*S,27*S,'#14143cdb');
  label(title,W*.5,45*S,35*S,'#ffde5c');
  if(game!=='raket'&&cycle>=period){
    cycle-=period;round++;period=Math.max(1.75,period-.11);
    for(const p of players){
      p.judged=false;p.goal=Math.random()<.5?-1:1;
    }
  }
  if(game==='raket'?clock>=30:round>12){
    const high=Math.max(...players.map(p=>Math.floor(p.score)));
    const best=players.filter(p=>Math.floor(p.score)===high);
    const unit=game==='raket'?' m':' point';
    const title=count===1?'Flot klaret!':best.length>1?'Uafgjort!':'Spiller '+(best[0].i+1)+' vinder!';
    finish(title,players.map(p=>'P'+(p.i+1)+' · '+Math.floor(p.score)+unit).join('     '));
  }
}
function award(p,ok,x,y){
  p.judged=true;
  if(ok){p.score+=10;p.boost=.52;burst(x,y,'#ffdf42');sound(659+90*p.i,.28,1318)}
  else{p.hit=.5;burst(x,y,'#ff715d',14);sound(142,.28,48)}
}
function marker(p,x,y,w,unit=''){
  const h=Math.min(S*51,w*.29);
  rectangle(x-w/2,y-h/2,w,h,h*.4,'#0e133bdb');
  Arcade.portrait(g,p,x-w/2+h*.55,y,h*.36);
  label('P'+(p.i+1)+'   '+Math.floor(p.score)+unit,x+h*.23,y+h*.03,h*.58,p.c,w-h*1.25);
}
function hurdles(dt){
  const lane=H*.68/count,size=Math.min(lane*.76,S*242,W*.28),x=W*.285,impact=period-.44;
  const bg=art['bg-haek'];
  if(bg.naturalWidth){
    const w=W*1.35;
    g.drawImage(bg,-W*.175*(1+Math.sin(clock*.58)),0,w,H*.43);
  }
  rectangle(0,H*.28,W,H*.72,0,gradient(0,H*.28,0,H,'#b53836','#ee6b4c','#b72d3d'));
  for(const p of players){
    const y=H*.28+lane*p.i;
    const floor=y+lane*.8;
    rectangle(0,y,W,3*S,0,'#ffdebd');
    for(let i=0;i<11;i++)rectangle((i*.11-(clock*.335)%.11)*W,y+lane*.9,W*.045,S*2,0,'#ffffff90');
    marker(p,W*.105,y+lane*.5,Math.min(W*.185,S*180));
    const obstacle=x+W*.74*(1-cycle/impact);
    const h=size*.37,jump=4*p.jump/.93*(1-p.jump/.93);
    if(cycle>=impact&&!p.judged)award(p,jump>.36,x,floor-size*.55);
    g.save();g.translate(obstacle,floor);
    if(p.hit)g.rotate((.5-p.hit)*3);
    ellipse(0,0,h*.85,h*.09,'#501d325d');
    rectangle(-h*.2,-h,h*.22,h,h*.04,'#243253');rectangle(-h*.6,-.08*h,h*1.18,h*.1,1,'#243253');
    for(let i=-2;i<3;i++)rectangle(i*h*.24-h*.12,-h,h*.245,h*.22,0,i%2?'#fa3749':'white');
    g.restore();
    if(impact-cycle<.78&&impact>cycle&&state==='play')label('HOP!',x+W*.2,y+lane*.32,Math.min(size*.3,40*S),'#ffdf44');
    ellipse(x,floor,size*.34*(1-jump*.55),size*.065,'#47112f65');
    Arcade.actor(g,p,x,floor-size*.66*jump,size*.31);
    if(p.boost||p.hit)label(p.hit?'Av!':'+10',x+size*.75,y+lane*.45,size*.29,p.hit?'#ff9b88':'#ffdd42');
  }
}
function pirates(dt){
  const w=W/count,s=Math.min(S*1.12,w/390),phase=clamp(cycle/(period-.35));
  for(const p of players){
    const cx=(p.i+.5)*w,y=H*.76,offset=Math.min(w*.23,S*180);
    if(p.i)rectangle(cx-w/2,H*.13,2,H*.76,0,'#fff9');
    marker(p,cx,H*.15,Math.min(w*.86,S*178));
    p.drift+=(p.side-p.drift)*(1-Math.exp(-13*dt));
    const x=cx+offset*p.drift;
    if(phase===1&&!p.judged)award(p,p.drift*p.goal>.48,x,y);
    const danger=cx-offset*p.goal,good=cx+offset*p.goal;
    if(!p.judged){
      ellipse(danger,y,60*s,22*s,'#fe2644ab');ellipse(danger,y,45*s,16*s,'#7c1234bf');
      label('×',danger,y,50*s,'#fff');
      Arcade.glow(g,good,y,80*s,'#ffe85ecc');
      const coin=art.coin;
      if(coin.naturalWidth)g.drawImage(coin,good-29*s,y-45*s+Math.sin(clock*5)*8*s,58*s,61*s);
    }
    // Boat rocks on the swell. A cannonball follows an arc into the marked spot.
    g.save();g.translate(x,y+Math.sin(clock*4+p.i)*6*s);g.scale(s,s);
    g.rotate(Math.sin(clock*3+p.i)*.075+(p.drift-p.side)*.13+p.hit*.55);
    ellipse(0,12,70,17,'#04375165');
    for(let j=0;j<7;j++)ellipse(Math.sin(j*34+clock*5)*56,6+j*2,18,4,'#ffffffaa');
    Arcade.actor(g,p,0,-30,77,true);
    polygon(gradient(0,-38,0,10,'#ffc372','#833617','#4b231d'),[-76,-34],[76,-34],[49,8],[0,20],[-49,8]);
    rectangle(-77,-40,154,10,5,p.c);
    for(let j=-1;j<2;j++)ellipse(j*34,-15,6,6,'#ffe293');
    g.restore();
    if(!p.judged){
      const bx=cx+(danger-cx)*phase,by=H*.27+H*.49*phase-Math.sin(phase*Math.PI)*H*.11,r=s*(12+30*phase);
      Arcade.glow(g,bx,by,r*1.9,'#ff6849be');
      ellipse(bx,by,r,r,gradient(bx-r,by-r,bx+r,by+r,'#b8c2ec','#343550','#050622','#222548'));
      ellipse(bx-r*.36,by-r*.45,r*.23,r*.14,'#fff9');
    }else label(p.hit?'Plask!':'+10',cx,H*.55,49*s,p.hit?'#ff938d':'#ffde41');
  }
}
function rockets(dt){
  Arcade.light(g,W,H,clock,'stars');
  const w=W/count,s=Math.min(S*1.22,w/225);
  for(const p of players){
    p.vel*=Math.exp(-1.6*dt);p.score+=p.vel*dt;
    const x=(p.i+.5)*w,y=H*(.70-.35*clamp(p.score/2200))+Math.sin(clock*3+p.i)*3*S;
    if(p.i)rectangle(w*p.i,H*.16,2,H*.73,0,'#ffffff38');
    marker(p,x,H*.15,Math.min(w*.9,S*200),' m');
    for(let j=0;j<26;j++){
      const v=(j*.618+p.score*.002+clock*.08)%1;
      rectangle(w*(p.i+(j*.437)%1),v*H,S*1.6,S*(4+p.vel*.35),1,'#b4eaff83');
    }
    g.save();g.translate(x,y);g.scale(s,s);g.rotate(p.last*p.boost*.36);
    const flame=(p.vel*.62+p.boost*95+15)*(1+.12*Math.sin(clock*39));
    Arcade.glow(g,0,60,flame,'#ff963dc4');
    polygon('#ff843a',[-21,55],[0,60+flame],[21,55]);polygon('#fff89d',[-14,55],[0,55+flame*.78],[14,55]);
    for(const side of [-1,1])polygon(p.c,[side*21,2],[side*52,32],[side*59,68],[side*21,42]);
    rectangle(-24,43,48,19,5,'#8e9aca');
    g.fillStyle=gradient(-36,0,40,0,'#939dce','white',p.c,'#5764ae');
    g.beginPath();g.moveTo(0,-92);g.bezierCurveTo(42,-58,46,16,24,49);g.lineTo(-24,49);g.bezierCurveTo(-46,16,-42,-58,0,-92);g.fill();
    polygon(p.c,[-25,-56],[0,-95],[25,-56]);
    ellipse(0,-9,34,35,'#253057');
    ellipse(0,-9,30,31,gradient(-22,-30,24,17,'#0278b9','#97efff'));
    // Keep arms visible outside the cockpit so the next stroke is easy to see.
    Arcade.actor(g,p,0,20,36,true);
    rectangle(-23,19,46,5,2,p.c);
    g.restore();
    const dir=p.last===-1?1:-1;
    const prompt=dir===1?'Højre ↑':'↑ Venstre';
    const width=166*s;
    rectangle(x-width/2,H*.88-21*s,width,44*s,21*s,'#12123bec');
    label(prompt,x,H*.88,33*s,p.c);
  }
}
