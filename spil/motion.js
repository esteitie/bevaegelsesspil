'use strict';
// One camera and one detector for the menu and every game, including local srcdoc frames.
const Motion = (() => {
  const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  const colors = ['#48dfff','#ffad44','#ff70b6','#68efaa'];
  const constraints = {video:{width:{ideal:1280},height:{ideal:720},facingMode:'user'},audio:false};
  const valid = pt => pt && (pt.visibility ?? 1) > .36 && Number.isFinite(pt.x+pt.y);
  const buffer = () => document.createElement('canvas');
  const fit = (canvas,width,height) => {
    if(canvas.width!==width || canvas.height!==height){
      canvas.width=width;
      canvas.height=height;
    }
  };

  function pose(points,aspect,layer){
    if(!points || ![0,11,12].every(i=>valid(points[i])))return null;
    // Keep landmarks in camera coordinates. All gameplay coordinates are mirrored.
    const sx=1-(points[11].x+points[12].x)/2, sy=(points[11].y+points[12].y)/2;
    const hips=valid(points[23])&&valid(points[24]);
    const hx=hips?1-(points[23].x+points[24].x)/2:sx;
    const hy=hips?(points[23].y+points[24].y)/2:sy+Math.abs(points[11].x-points[12].x)*aspect*1.35;
    const torso=Math.max(.065,hy-sy);
    const hand=i=>valid(points[i])?(sy-points[i].y)/torso:null;
    const left=hand(15),right=hand(16),both=left!==null && right!==null;
    const raised=both && Math.min(left,right)>.42;
    const crossed=both && (points[16].x-points[15].x)*aspect>torso*.16
      && Math.min(left,right)>-.75 && Math.max(left,right)<.32;
    return {points,layer,aspect,sx,sy,hx,hy,hips,torso,left,right,both,raised,crossed,
      lean:(sx-hx)*aspect/torso,center:.75*hx+.25*sx};
  }

  // Keep the mask in camera coordinates. Mirroring happens at draw time.
  // Never save a video frame to storage. Only the current frame is needed.
  function cutout(layer,mask,source,offset=0){
    const w=mask.width,h=mask.height;
    fit(layer,source.width,source.height);
    const ctx=layer.getContext('2d');
    const alpha=mask.getAsFloat32Array();
    const pixels=layer.alpha?.width===w&&layer.alpha?.height===h?layer.alpha:ctx.createImageData(w,h);
    layer.alpha=pixels;
    for(let i=0;i<alpha.length;i++)pixels.data[4*i+3]=(alpha[i]-.24)*485;
    if(w!==layer.width)ctx.clearRect(0,0,layer.width,layer.height);
    ctx.putImageData(pixels,offset,0);
    ctx.globalCompositeOperation='source-in';
    ctx.drawImage(source,0,0);
    ctx.globalCompositeOperation='source-over';
    return layer;
  }

  function create(){
    const video=document.createElement('video');
    video.muted=true;
    video.playsInline=true;
    const source=buffer(), crop=buffer(), layers=Array.from({length:4},buffer);
    const ctx=source.getContext('2d',{alpha:false});
    const sub=crop.getContext('2d',{alpha:false});
    let detector=null, token=0, lastVideo=-1, lastFrame=-1, masks=true;
    let split=false,changing=false,zones=[],next=0,videoAt=0;
    const session={video,source,stream:null,poses:[],status:'off',message:'',frame:0,stamp:0,connect,stop,sample};
    const set=(status,message='')=>{session.status=status;session.message=message};
    function stop(reason=''){
      token++;
      session.stream?.getTracks().forEach(t=>t.stop());
      session.stream=null;video.srcObject=null;
      if(!changing)detector?.close();
      detector=null;changing=false;split=false;zones=[];
      session.poses=[];lastVideo=-1;lastFrame=-1;
      for(const canvas of [source,crop,...layers]){canvas.width=1;canvas.height=1;delete canvas.alpha}
      set(reason?'error':'off',reason);
    }
    async function connect(){
      if(!['off','error'].includes(session.status))return;
      const run=++token;
      set('opening','Tillad kameraet i browseren');
      try{
        const stream=await navigator.mediaDevices.getUserMedia(constraints);
        if(run!==token){stream.getTracks().forEach(t=>t.stop());return}
        session.stream=stream;
        stream.getVideoTracks()[0].onended=()=>{if(run===token)stop('Kameraet blev afbrudt. Tænd det igen.')};
        video.srcObject=stream;
        await video.play();
        if(run!==token)return;
        set('loading','Starter kropssporing…');
        const {PoseLandmarker,FilesetResolver}=await import(LIB+'/vision_bundle.mjs');
        const files=await FilesetResolver.forVisionTasks(LIB+'/wasm');
        const make=(delegate,matte)=>PoseLandmarker.createFromOptions(files,{
          baseOptions:{modelAssetPath:MODEL,delegate},runningMode:'VIDEO',numPoses:4,
          minPoseDetectionConfidence:.45,minTrackingConfidence:.5,outputSegmentationMasks:matte
        });
        if(run!==token)return;
        masks=true;
        const loaded=await make('CPU',true).catch(()=>make('GPU',true)).catch(()=>{
          masks=false;
          return make('CPU',false);
        });
        if(run!==token){loaded.close();return}
        detector=loaded;
        set('ready');
      }catch(error){
        if(run!==token)return;
        const reason=session.status==='loading'?'Kropssporingen kunne ikke hentes. Tjek internetforbindelsen og prøv igen.':
          error.name==='NotAllowedError'?'Tillad kameraet i browseren, og prøv igen.':
          'Kameraet kan ikke åbnes. Tjek adgang, og luk andre apps, der bruger kameraet.';
        stop(reason);
      }
    }
    async function configure(group){
      const current=detector,run=token;
      changing=true;session.poses=[];zones=[];
      try{
        // A separate strip per person prevents a small player from being
        // missed in a wide frame. Never track between two different strips.
        await current.setOptions(group?
          {runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.35}:
          {runningMode:'VIDEO',numPoses:4,minPoseDetectionConfidence:.45});
        if(run===token){changing=false;split=group;lastVideo=-1}
      }catch{
        if(run===token){changing=false;stop('Kropssporingen kunne ikke skifte antal spillere. Prøv igen.')}
      }finally{if(run!==token)current.close()}
    }
    function sample(people=0){
      const now=performance.now();
      if(session.status!=='ready')return [];
      if(!session.stream?.active){stop('Kameraet blev afbrudt. Tænd det igen.');return []}
      if(changing)return [];
      if(split!==(people>=3)){configure(!split);return []}
      const fresh=video.currentTime!==lastVideo;
      if(fresh)videoAt=now;
      if(video.readyState<2||now-videoAt>350||(!split&&(!fresh||now-lastFrame<33))){
        if(now-session.stamp>350)session.poses=[];
        return session.poses;
      }
      lastVideo=video.currentTime;lastFrame=now;
      // Align rows for the model's float masks, including unusual camera sizes.
      const w=Math.ceil(Math.min(video.videoWidth,720)/4)*4,h=Math.round(w*video.videoHeight/video.videoWidth/4)*4;
      const aspect=w/h;
      fit(source,w,h);ctx.drawImage(video,0,0,w,h);
      let result;
      try{
        let offset=0,slot=0;
        if(split){
          // Rotate through the fields so rendering can continue between scans.
          if(zones.length!==people){zones=Array(people).fill(null);next=0}
          slot=next;next=(next+1)%people;
          const width=Math.ceil(w/people*1.17/8)*8;
          offset=Math.round((slot+.5)*w/people-width/2);
          fit(crop,width,h);sub.clearRect(0,0,width,h);sub.drawImage(source,-offset,0);
          result=detector.detect(crop);
        }else result=detector.detectForVideo(source,now);
        const found=result.landmarks.map((lm,i)=>{
          if(split)for(const pt of lm)pt.x=(offset+pt.x*crop.width)/w;
          const a=pose(lm,aspect,null);
          if(!a||split&&Math.floor((1-a.center)*people)!==slot)return null;
          const mask=result.segmentationMasks?.[i];
          let layer=null;
          if(masks&&mask){
            try{layer=cutout(layers[split?slot:i],mask,source,offset)}catch{masks=false}
          }
          a.layer=layer;
          return a;
        }).filter(Boolean);
        if(split)zones[slot]=found[0]||null;
        session.poses=(split?zones.filter(Boolean):found).sort((a,b)=>a.center-b.center);
        session.frame++;
        session.stamp=performance.now();
      }catch{
        stop('Kropssporingen stoppede. Prøv at tænde kameraet igen.');
      }finally{result?.close()}
      return session.poses;
    }
    addEventListener('pagehide',()=>stop());
    return session;
  }

  function mirror(g,image,x,y,w,h){
    g.save();g.translate(x+w,y);g.scale(-1,1);g.drawImage(image,0,0,w,h);g.restore();
  }

  function preview(canvas,session,slots){
    const v=session.video;
    if(v.readyState<2||!v.videoWidth)return;
    const w=760,h=Math.round(w*v.videoHeight/v.videoWidth);
    fit(canvas,w,h);
    const g=canvas.getContext('2d');
    mirror(g,v,0,0,w,h);
    for(let i=0;i<slots.length;i++){
      const p=slots[i],color=colors[i],cw=w/slots.length;
      g.lineWidth=5;g.strokeStyle=color;
      if(slots.length>1){
        g.strokeRect(i*cw,0,cw,h);
        g.fillStyle=color;g.fillRect(i*cw,0,46,36);
        g.fillStyle='#14133d';g.font='bold 22px system-ui';g.fillText('P'+(i+1),i*cw+7,27);
      }
      if(!p)continue;
      for(const j of [15,16]){
        const hand=p.points[j];
        if(!valid(hand))continue;
        g.beginPath();g.arc((1-hand.x)*w,hand.y*h,14,0,Math.PI*2);
        g.fillStyle=p.raised?'#8cffb8':color;g.fill();
        g.strokeStyle='white';g.lineWidth=3;g.stroke();
      }
    }
  }

  return {create,preview,mirror,colors,constraints,valid};
})();
