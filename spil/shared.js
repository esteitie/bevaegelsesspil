'use strict';
const Arcade=(()=>{
  let hub;
  try{hub=parent.HUB}catch{}
  const colors=Motion.colors, session=hub?.session||Motion.create();

  function portrait(g,p,x,y,r,saved=true){
    const photo=saved&&hub?.photos[p.i], camera=session.source;
    const a=p.pose;
    if(!photo&&!a)return;
    g.save();
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle='#182444';g.fill();
    g.strokeStyle=p.c;g.lineWidth=r*.16;g.stroke();g.clip();
    if(photo)g.drawImage(photo,x-r,y-r,2*r,2*r);
    else{
      const head=a.points[0],size=a.torso*camera.height*.86;
      g.translate(x,y);g.scale(-1,1);
      g.drawImage(camera,head.x*camera.width-size/2,head.y*camera.height-size*.55,size,size,-r,-r,r*2,r*2);
    }
    g.restore();
  }

  // Paint live pixels in the game world. Position the body at the feet or at
  // the waist for seated riders. Landmark positions and pixels share a transform.
  function actor(g,p,x,y,unit,seated=false){
    const a=p.pose;
    if(!a)return;
    const points=a.points;
    const ankles=[points[27],points[28]].filter(Motion.valid);
    const floor=ankles.length?Math.max(...ankles.map(pt=>pt.y))+a.torso*.15:a.hy+1.6*a.torso;
    const anchor=seated?a.hy:floor;
    if(!a.layer){
      portrait(g,p,x,y-(seated?.52:1.55)*unit,(seated?.59:1.18)*unit,false);
      return;
    }
    const h=unit/a.torso,w=h*a.aspect;
    const ox=x-a.hx*w,oy=y-anchor*h;
    g.save();
    g.beginPath();g.rect(x-2.1*unit,y-4.8*unit,4.2*unit,4.82*unit);g.clip();
    Motion.mirror(g,a.layer,ox,oy,w,h);
    g.restore();
  }

  // Use the entire sensor, even if a portrait screen and camera differ in aspect.
  function stage(g,players,w,h){
    const aspect=session.source.width/session.source.height;
    const width=Math.min(w,h*aspect),height=width/aspect;
    const x=(w-width)/2,y=(h-height)/2;
    if(players.every(p=>p.pose?.layer)){
      for(const p of players)Motion.mirror(g,p.pose.layer,x,y,width,height);
    }else{
      g.save();g.globalAlpha=.84;Motion.mirror(g,session.source,x,y,width,height);g.restore();
    }
    return pt=>({x:x+(1-pt.x)*width,y:y+pt.y*height,v:pt.visibility??1});
  }

  function glow(g,x,y,r,col){
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,col);grad.addColorStop(1,col.slice(0,7)+'00');
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function light(g,w,h,t,type){
    g.save();g.globalCompositeOperation='screen';
    if(type==='dance'){
      for(let i=0;i<5;i++){
        const x=w*(.1+.2*i),dx=Math.sin(t*1.9+i)*w*.22,c=['#f746e7','#36baff','#ffd65e'][i%3];
        const beam=g.createLinearGradient(x,0,x+dx,h);
        beam.addColorStop(0,c+'88');beam.addColorStop(1,c+'00');
        g.fillStyle=beam;g.beginPath();g.moveTo(x,0);g.lineTo(x+dx-w*.16,h);g.lineTo(x+dx+w*.16,h);g.fill();
        glow(g,x+dx,h*.94,w*.11,c+'70');
      }
    }else if(type==='ice'){
      g.strokeStyle='#ccfbffb0';g.lineWidth=2;
      for(let i=0;i<22;i++){
        g.save();g.translate(i*439%w,(i*313+t*65)%h);g.rotate(t*.45+i);
        const s=(6+i%10)*h/770;
        g.beginPath();
        for(let j=0;j<6;j++){g.rotate(Math.PI/3);g.moveTo(0,0);g.lineTo(s,0);g.moveTo(s*.8,s*.22);g.lineTo(s*.55,0);g.lineTo(s*.8,-s*.22)}
        g.stroke();g.restore();
      }
    }else{
      const stars=type==='stars';
      if(!stars)glow(g,w*.75,h*.08,h*.55,'#fff5b565');
      for(let i=1;i<=55;i++){
        const x=((i*.618+t*(stars?.002:.014))%1)*w,y=((i*.731+t*(stars?.01:.047))%1)*h;
        g.globalAlpha=.35+.33*Math.sin(t*2+i);
        g.fillStyle=stars?'#dbfaff':'#fff7b2';
        const s=(i%4+1)*h/910;
        g.beginPath();g.ellipse(x,y,s,stars?s:s*.55,i+t,0,7);g.fill();
        if(stars&&i%3===0){g.fillRect(x-s*3,y-1,s*6,2);g.fillRect(x-1,y-s*3,2,s*6)}
      }
    }
    g.restore();
  }
  return {hub,colors,session,portrait,actor,stage,light,glow};
})();
