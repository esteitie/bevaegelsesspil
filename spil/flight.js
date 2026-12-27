'use strict';
let stage,fold,quality,anim,armed,phaseStart,launch,power,altitude,distance,speed,lift,air,pilot,rings,gates,lives,flash;
let creaseProgress=0,aimError=0,samples=0;
const directions=[-1,1,-1,1];
const foldNames=['Fold venstre hjørne','Fold højre hjørne','Bøj venstre vinge','Bøj højre vinge'];
function setupGame(){
  stage=game==='papir'?'fold':'sky';fold=0;quality=0;anim=0;armed=false;phaseStart=0;launch=0;
  distance=0;altitude=.51;lift=0;air=[];power=0;creaseProgress=0;
  pilot={x:.5,y:.53,roll:0,pitch:0};rings=0;lives=3;flash=0;
  gates=Array.from({length:24},(_,i)=>{
    const x=i===0?.5:.5+Math.sin(i*1.52)*.275,y=i===0?.53:.5+Math.sin(i*1.13)*.23;
    return {x,y,time:3+2.35*i-.014*i*i,stormX:x<.5?x+.32:x-.32,stormY:y,second:i>6&&i%3===0};
  });
}
function playGame(dt){
  background();
  const p=players[0],a=p.pose;
  if(stage==='sky'){sky(dt,p,a);return}
  if(stage==='glide'){glide(dt,a);return}
  if(anim){
    anim=Math.max(0,anim-dt);
    if(!anim){
      fold++;armed=false;creaseProgress=0;
      if(fold===4)stage='launch';
    }
  }
  const launching=stage==='launch',d=directions[fold]||1;
  const tall=W/H<1;
  const x=tall?W*.5:W*.28,y=tall?H*.48:H*.73;
  const unit=Math.min(W*(tall?.255:.137),H*(tall?.138:.224));
  const paperX=tall?W*.5:W*.745,paperY=tall?H*.675:H*.45;
  const tipY=tall?H*.87:H*.855;
  rectangle(x-unit*1.85,y-unit*2.56,unit*3.7,unit*2.61,unit*.22,'#17184547');
  Arcade.actor(g,p,x,y,unit,true);
  label(launching?'Klar til kast!':(fold+1)+' / 4   '+foldNames[fold],W*.5,H*.085,53*S,'#ffdf55');
  let instruction='';
  if(launching){
    const height=a.both?Math.min(a.left,a.right):null;
    if(height!==null&&p.updated){
      if(Math.max(a.left,a.right)<-.35){armed=true;phaseStart=clock}
      if(armed&&height>.21){
        launch=clamp(.65/Math.max(.15,clock-phaseStart));
        stage='glide';speed=11+quality*1.5+launch*5;lift=.16+launch*.16;
        for(let i=0;i<18;i++)air.push({x:24+i*24,h:.31+Math.sin(i*1.67)*.14+i%2*.22});
        sound(220,.65,1150);
      }
    }
    paper(paperX,paperY,unit/98,-.1-clamp((height??-1)+.7)*.23);
    label('Præcision  '+Math.round(quality*25)+' %',paperX,paperY+unit*.91,32*S);
    instruction=armed?'Sving begge hænder op for at kaste!':'Sænk begge hænder';
  }else{
    const hand=a.points[d<0?15:16],side=d<0?'venstre':'højre';
    const out=d*(1-hand.x-a.sx)*a.aspect/a.torso;
    const dy=(hand.y-a.sy)/a.torso;
    const chestX=x+(a.sx-a.hx)*unit*a.aspect/a.torso;
    const chestY=y-unit*.8;
    const from=chestX+d*unit*1.16;
    const targetX=armed?chestX:from;
    if(!anim&&Motion.valid(hand)&&p.updated){
      if(!armed&&out>.85&&dy<.68&&dy>-.85){
        armed=true;aimError=0;samples=0;sound(440,.13,660);
      }
      if(armed){
        if(dy>.9){armed=false;creaseProgress=0}
        else{
          creaseProgress=clamp((1.04-out)/.79);
          aimError+=Math.abs(dy-.2);samples++;
          if(out<.31&&dy<.66&&dy>-.56){
            power=clamp(1-aimError/samples*.75,.25,1);
            quality+=power;anim=.54;creaseProgress=1;
            burst(paperX,paperY,'#ffde49');sound(390+power*420,.25,1200);
          }
        }
      }
    }
    if(!anim){
      g.save();g.strokeStyle='#fffbcc';g.lineWidth=4*S;g.setLineDash([8*S,9*S]);g.beginPath();g.moveTo(from,chestY);g.lineTo(chestX,chestY);g.stroke();g.restore();
      const r=unit*(.21+Math.sin(clock*6)*.024);
      ellipse(targetX,chestY,r,r,'#ffe34280');
      g.strokeStyle='#fff9bd';g.lineWidth=5*S;g.stroke();
      label(armed?(d<0?'→':'←'):'★',targetX,chestY,r*1.18,'#ffde49');
      if(Motion.valid(hand)){
        const hx=chestX+d*out*unit,hy=y+(hand.y-a.hy)*unit/a.torso;
        ellipse(hx,hy,.124*unit,.124*unit,'#29eaffbf');g.strokeStyle='#fff';g.lineWidth=3*S;g.stroke();
      }
    }
    sheet(paperX,paperY,unit/189);
    instruction=anim?(power>.7?'Flot fold!':'Godt!'):armed?'Før hånden ind til brystet':'Ræk '+side+' hånd ud til stjernen';
  }
  label(instruction,W/2,tipY,39*S);
}

function sheet(x,y,s){
  g.save();g.translate(x,y);g.scale(s,s);
  const base=gradient(-155,-174,160,176,'#fff','#e7effe','#fdf8ee');
  const progress=n=>fold>n?1:fold===n?creaseProgress:0;
  const tip=[0,-199];
  // Reflect points around the diagonal crease, seen from above.
  const crease=Math.tan(Math.PI/8);
  const hinge=155/crease-199;
  for(const [i,d] of [-1,1].entries()){
    const t=progress(i),wing=progress(i+2);
    const reflect=(x,y)=>{
      const shift=2*wing*(x-crease*(y+199))/(1+crease*crease);
      return [d*(x-shift),y+shift*crease];
    };
    const edge=[155*d,hinge];
    const elbow=reflect(155,-44);
    const corner=[155*d*(1-t),-199+155*t];
    g.save();
    g.shadowColor='#18255265';g.shadowBlur=14*s;g.shadowOffsetY=9*s;
    polygon(base,tip,edge,[155*d,199],[0,199]);
    g.shadowBlur=0;g.shadowOffsetY=0;
    g.clip();
    for(let j=0;j<16;j++)rectangle(-155,-148+j*23,310,1,0,'#83acf06b');
    rectangle(-1,-198,2,397,0,'#98a9c5');
    g.restore();
    if(wing===0){
      polygon(base,tip,edge,elbow);
      polygon(t>.5?gradient(0,-195,d*144,-44,'#eff7ff','#b6cbea'):base,tip,elbow,corner);
    }else{
      const paper=gradient(0,0,d*150,0,'#a1b6d4','#ffffff','#dce9ff');
      polygon(paper,tip,edge,elbow);
      polygon('#ff8737',reflect(144,-33),reflect(143,9),reflect(130,20),reflect(130,-19));
    }
    if(!anim&&directions[fold]===d){
      g.strokeStyle='#ed6e25';g.lineWidth=4;g.setLineDash([9,7]);g.beginPath();g.moveTo(...tip);g.lineTo(155*d,fold<2?-44:hinge);g.stroke();g.setLineDash([]);
      label(d===-1?'→':'←',d*113,fold<2?-144:57,62,'#ffdf4a');
    }
  }
  g.restore();
}
function paper(x,y,s,angle){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);
  g.shadowColor='#08265855';g.shadowBlur=14*s;g.shadowOffsetY=6*s;
  const nose=[110,-22];
  polygon('#afc1dc',nose,[-101,-44],[-52,42]);g.shadowBlur=0;g.shadowOffsetY=0;
  polygon(gradient(0,-46,0,9,'#fffbef','#f3f9ff','#a6c4e7'),nose,[-101,-44],[-62,-5]);
  polygon('#ff8c35',[-83,-42],[-71,-41],[-38,-7],[-50,-6]);
  polygon('#8c9fc0',nose,[-62,-5],[-52,42]);
  polygon('#cedbf3',nose,[-52,42],[-30,5]);
  polygon(gradient(0,2,0,54,'#ffffff','#dee8fb','#fff9ed'),nose,[-30,5],[1,55]);
  polygon('#ff813b',[-16,2],[-8,1],[22,40],[14,46]);
  if(Arcade.hub?.photos[0])Arcade.portrait(g,players[0],16,15,14);
  g.restore();
}
function glide(dt,a){
  const angle=a.both?clamp((a.left+a.right)*.65+.25,-1,1):0;
  // Pitch trades airspeed for altitude. Below glide speed the wings stall.
  const authority=clamp((speed-5)/8);
  lift+=dt*(angle*.38*authority+speed*.016-.34-lift*1.67);
  speed=Math.max(5,speed-dt*(.52+Math.max(0,angle)*1.5+angle*.38));
  altitude+=lift*dt;
  if(altitude>.71){altitude=.71;lift=Math.min(lift,0)}
  distance+=speed*dt;
  const x=W*.25,y=H*(.9-altitude),scale=Math.min(W*.04,H*.064);
  for(const a of air){
    const ax=x+(a.x-distance)*scale,ay=H*(.9-a.h);
    if(a.got||ax<-50||ax>W+50)continue;
    Arcade.glow(g,ax,ay,78*S,'#fffbbbcc');
    label('↑',ax,ay,78*S,'#faff91');
    if(Math.abs(ax-x)<65*S&&Math.abs(ay-y)<82*S){
      a.got=true;lift=.31;speed+=1.8;burst(ax,ay,'#fff89d');sound(560,.31,1240);
    }
  }
  ellipse(x,H*.91,62*S*(1-altitude),9*S,'#1c462f6b');
  g.strokeStyle='#ffffffbb';g.lineWidth=3*S;g.setLineDash([10*S,8*S]);g.beginPath();g.moveTo(x-33*S,y);g.lineTo(0,y+lift*H*.46);g.stroke();g.setLineDash([]);
  const slope=-Math.atan2(lift*18,speed);
  Arcade.actor(g,players[0],x-9*S,y-4*S,60*S,true);
  paper(x,y,S,slope);
  label(Math.floor(distance)+' m',W*.5,H*.085,62*S,'#ffde49');
  label(speed<9?'Lav fart · Sænk næsen':'Løft og sænk armene · Fang pilene for at få opdrift',W*.66,H*.17,30*S,speed<9?'#ffde49':'#fff',W*.61);
  if(altitude<=.015){
    const meters=Math.floor(distance),best=Arcade.hub?.bestFlight||0;
    if(Arcade.hub)Arcade.hub.bestFlight=Math.max(meters,best);
    finish(meters+' meter!',Math.round(quality*25)+' % præcision · '+(meters>best?'Ny rekord!':'Bedste kast i dag er '+best+' m'));
  }
}
function sky(dt,p,a){
  const k=1-Math.exp(-7*dt);
  const tilt=a.both?clamp(a.left-a.right,-1,1):0;
  const tx=.5+(a.sx-p.origin)*1.6+(a.lean-p.centerLean)*.85+tilt*.23;
  const ty=a.both?.47-(a.left+a.right)*.29:pilot.y;
  pilot.roll+=(clamp((tx-pilot.x)*5,-.65,.65)-pilot.roll)*k;
  pilot.pitch+=(clamp((ty-pilot.y)*3,-.25,.25)-pilot.pitch)*k;
  pilot.x+=k*(clamp(tx,.09,.91)-pilot.x);pilot.y+=k*(clamp(ty,.17,.82)-pilot.y);
  const x=pilot.x*W,y=pilot.y*H,scale=Math.min(H,W),radius=scale*.162;
  flash=Math.max(0,flash-dt);
  const vanX=W*(.55-pilot.x*.1),vanY=H*(.46-pilot.y*.1);
  for(let j=0;j<68;j++){
    const z=((clock*.61+j*.619)%1)**3,ang=j*2.39;
    const ax=Math.cos(ang)*W*.86,ay=Math.sin(ang)*H*.82;
    g.strokeStyle='rgba(255,255,255,'+z*.74+')';g.lineWidth=2*S;
    g.beginPath();g.moveTo(vanX+ax*z,vanY+ay*z);g.lineTo(vanX+ax*z*1.13,vanY+ay*z*1.13);g.stroke();
  }
  for(const gate of [...gates].reverse()){
    const time=gate.time-clock;
    if(time>4.5||time<-.38)continue;
    const depth=1/(1+time*1.35);
    const px=v=>vanX+(v*W-vanX)*depth,py=v=>vanY+(v*H-vanY)*depth;
    const cx=px(gate.x),cy=py(gate.y),r=radius*depth;
    if(gate.done&&gate.passed&&time>-.35){
      g.save();g.globalAlpha=clamp(1+time/.35);
      g.strokeStyle='#ffdf62';g.lineWidth=r*.066;g.beginPath();g.arc(cx,cy,r*(1-time*4),0,7);g.stroke();g.restore();
    }
    if(!gate.done){
      g.save();g.globalAlpha=clamp(4.5-time);g.translate(cx,cy);
      g.shadowColor='#ffa31a';g.shadowBlur=20*S;
      g.strokeStyle=gradient(0,-r,0,r,'#fffbbc','#ffbd26','#ff7a0a','#fff38b');
      g.beginPath();g.arc(0,0,r,0,7);g.lineWidth=.117*r;g.stroke();g.shadowBlur=0;
      g.lineWidth=r*.023;g.strokeStyle='#fff9b7';g.stroke();
      for(let j=0;j<8;j++){const a=clock+j*Math.PI/4;ellipse(Math.cos(a)*r,Math.sin(a)*r,r*.039,r*.039,'white')}
      g.restore();
      const obstacles=[[gate.stormX,gate.stormY]];
      if(gate.second)obstacles.push([gate.x,gate.y<.5?gate.y+.34:gate.y-.34]);
      if(art.storm.naturalWidth)for(const [sx,sy] of obstacles){
        if(time<1.6){
          const bolt=px(sx),top=py(sy)+r*.45;
          Arcade.glow(g,bolt,top,r*.8,'#ce85ffc4');
          polygon('#fffbbc',[bolt,top],[bolt-r*.18,top+r*.29],[bolt,top+r*.26],[bolt-r*.15,top+r*.57],[bolt+r*.18,top+r*.18],[bolt+r*.04,top+r*.18]);
        }
        g.drawImage(art.storm,px(sx)-r,py(sy)-r,r*2,r*2);
      }
      if(time<=0){
        gate.done=true;
        if(obstacles.some(([sx,sy])=>Math.hypot(x-sx*W,y-sy*H)<radius*.93)){
          lives--;flash=.47;burst(x,y,'#ff7146');sound(170,.45,48);
        }else if(Math.hypot(x-gate.x*W,y-gate.y*H)<radius){
          rings++;gate.passed=true;burst(x,y,'#ffda45',38);sound(617,.3,1160);
        }
      }
    }
  }
  plane(x,y,S,pilot.roll,pilot.pitch);
  if(!a.both)label('Vis begge hænder',W/2,H*.19,34*S);
  else if(clock<3.1)label('Armene ud som vinger!',W/2,H*.19,34*S);
  if(flash)rectangle(0,0,W,H,0,'rgba(255,67,39,'+flash*.55+')');
  label('◯  '+rings+' / 24',W*.15,H*.08,43*S,'#ffdc45',W*.28);
  label('♥'.repeat(lives),W*.85,H*.08,47*S,'#ff677b');
  if(!lives||clock>gates.at(-1).time+.45)finish(!lives?'Nødlanding!':rings>=12?'I mål!':'Sigt efter 12 ringe!', 'Du fløj gennem '+rings+' ud af 24 ringe.');
}
function plane(x,y,s,roll,pitch){
  g.save();g.translate(x,y);g.rotate(roll);g.scale(s,s);
  // Project wing tips, fuselage and tail from a chase camera.
  const body=(z,h)=>z*(.42+pitch)+h;
  for(const side of [-1,1]){
    const tip=side*118/(1-side*Math.sin(roll)*.17);
    const trail=gradient(tip,0,tip,144,'#fffbdfac','#ffffff00');
    polygon(trail,[tip,-6],[tip+side*7,138],[tip+side*21,138],[tip+side*5,-6]);
    polygon(gradient(0,-32,0,20,'#ff9b55','#ff3724','#a61327'),[0,body(-48,-4)],[tip,-16],[tip+side*3,-3],[0,body(15,9)]);
    polygon('#fff4bb',[tip*.77,-16],[tip*.87,-16],[tip*.87,0],[tip*.77,2]);
    ellipse(tip,-10,5,8,side>0?'#64ffaa':'#ff7258');
  }
  for(const side of [-1,1]){
    const ax=side*67;
    ellipse(ax,-9,12,16,gradient(ax-11,0,ax+12,0,'#841634','#ff813d','#f82429','#8a0926'));
    ellipse(ax,-10,7,9,'#292043');
    g.save();g.translate(ax,-10);g.scale(1,.75);
    ellipse(0,0,27,27,'#ffffff21');
    g.rotate(clock*47);
    for(let j=0;j<3;j++){
      g.rotate(Math.PI*2/3);
      rectangle(-2,-27,4,26,2,'#fff6');rectangle(-2,-27,4,5,2,'#ffef97cb');
    }
    ellipse(0,0,5,6,'#ffd966');g.restore();
  }
  ellipse(0,body(-35,-5),32,35,gradient(-30,0,30,0,'#7b1024','#fd5423','#ffcf69','#cb2021'));
  ellipse(0,body(-32,-13),25,27,gradient(0,-60,0,0,'#d7fafa','#1696cb','#131943'));
  Arcade.actor(g,players[0],0,body(-32,-2),52,true);
  polygon(gradient(-23,0,20,0,'#af0f24','#ff9055','#d40d1a'),[-29,-11],[29,-11],[9,body(86,4)],[-9,body(86,4)]);
  if(Arcade.hub?.photos[0])Arcade.portrait(g,players[0],0,body(5,-3),13);
  const tail=body(84,4);
  rectangle(-46,tail-9,92,12,6,gradient(0,tail-8,0,tail+3,'#ff9b4a','#c60e20'));
  rectangle(-6,tail-35,12,40,5,gradient(-6,0,6,0,'#ffac34','#ffe692','#ee451a'));
  for(const side of [-1,1])rectangle(side*38-3,tail-9,6,12,2,'#fff7c0');
  g.restore();
}
