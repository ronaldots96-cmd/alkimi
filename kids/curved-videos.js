/* CurvedLensCarousel: native WebGL adaptation of the component supplied by Ronaldo.
   The mesh, lens deformation, chromatic rim and spring are retained; cards use local video textures. */
(() => {
  const root=document.querySelector('[data-curved-videos]');if(!root)return;
  const stage=root.querySelector('[data-lens-stage]'),canvas=root.querySelector('[data-lens-canvas]');
  const fallback=root.querySelector('[data-lens-fallback]'),media=root.querySelector('[data-lens-media]');
  const videos=[...root.querySelectorAll('[data-lens-video]')],n=videos.length;
  if(!n)return;
  const playButton=root.querySelector('[data-lens-play]'),controls=root.querySelector('[data-lens-controls]');
  const title=root.querySelector('[data-lens-title]'),count=root.querySelector('[data-lens-count]');
  const status=root.querySelector('[data-lens-status]'),full=root.querySelector('[data-lens-full]');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const wrap=i=>((i%n)+n)%n;
  const pad=i=>String(i).padStart(2,'0');
  let index=0,pos=0,velocity=0,target=0,W=1,H=1,cw=1,ch=1,step=1;
  let visible=false,raf=0,last=0,intro=0,introStart=-1,drag=null,suppressUntil=0,renderer=null;
  const VERT=`attribute vec2 aPos;
    uniform vec2 uRes,uSize;uniform float uX,uBend,uVel,uIntro;
    varying vec2 vUv;varying float vX;
    void main(){
      vec2 p=vec2(uX+(aPos.x-.5)*uSize.x,(aPos.y-.5)*uSize.y);
      p.y-=(1.-uIntro)*uSize.y*.9;
      vec2 z=p/(uRes*.5);float x=clamp(z.x,-1.4,1.4);
      z.y*=1.+uBend*x*x;
      z.y+=uVel*.05*sin(aPos.x*3.14159)*(aPos.y-.5);
      z.x*=1.-.06*uBend*x*x;
      vUv=aPos;vX=x;gl_Position=vec4(z,0.,1.);
    }`;
  const FRAG=`precision highp float;
    uniform sampler2D uTex;uniform vec2 uSize;uniform float uAspect,uVel,uIntro,uReady;
    varying vec2 vUv;varying float vX;
    float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
    void main(){
      float a=uSize.x/uSize.y;vec2 uv=vUv-.5;
      if(uAspect>a)uv.y*=uAspect/a;else uv.x*=a/uAspect;
      uv+=.5;
      float ca=(.0012+.0045*vX*vX)*(1.+abs(uVel)*1.2);
      vec3 c=vec3(.063,.067,.059);
      if(uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.)
        c=vec3(texture2D(uTex,uv+vec2(ca,0.)).r,texture2D(uTex,uv).g,texture2D(uTex,uv-vec2(ca,0.)).b);
      c=mix(vec3(.063,.067,.059),c,uReady);
      c*=1.-.42*min(1.,vX*vX);
      float d=box((vUv-.5)*uSize,uSize*.5,14.);
      c+=smoothstep(-5.,0.,d)*.10;
      float al=(1.-smoothstep(-.75,.75,d))*uIntro;
      gl_FragColor=vec4(c*al,al);
    }`;
  const syncPlay=()=>{
    const playing=!videos[index].paused&&!videos[index].ended;
    playButton.setAttribute('aria-pressed',String(playing));
    playButton.setAttribute('aria-label',`${playing?'Pause':'Play'} ${videos[index].dataset.title}`);
    playButton.querySelector('svg').innerHTML=playing?'<path d="M9 5v14M15 5v14" fill="none" stroke="currentColor" stroke-width="3"/>':'<path d="m8 5 12 7-12 7Z" fill="currentColor" stroke="none"/>';
    root.querySelector('[data-lens-play-text]').textContent=playing?'Pause video':'Play video';
  };
  const pauseAll=()=>{videos.forEach(video=>video.pause());syncPlay();};
  const showCopy=()=>{
    const text=videos[index].dataset.title;
    title.classList.remove('is-copy-visible');title.setAttribute('aria-label',text);
    const line=document.createElement('span');line.className='lens-line';line.setAttribute('aria-hidden','true');
    let letter=0;
    text.split(' ').forEach((word,i)=>{
      if(i)line.append(document.createTextNode(' '));
      const span=document.createElement('span');span.className='lens-word';
      [...word].forEach(ch=>{const e=document.createElement('span');e.className='lens-character';e.textContent=ch;e.style.setProperty('--lens-letter-delay',`${60+letter++*24}ms`);span.append(e);});line.append(span);
    });
    title.replaceChildren(line);
    requestAnimationFrame(()=>requestAnimationFrame(()=>title.classList.add('is-copy-visible')));
    count.innerHTML=`${pad(index+1)} <i>/ ${pad(n)}</i>`;
    root.querySelector('[data-lens-progress]').style.transform=`scaleX(${(index+1)/n})`;
    full.href=videos[index].dataset.src;
    full.setAttribute('aria-label',`Open full video: ${text}`);
    status.textContent=`Video ${index+1} of ${n}: ${text}`;
    root.dataset.lensIndex=String(index);syncPlay();
  };
  const select=next=>{
    const value=wrap(next);if(value===index)return;
    pauseAll();index=value;
    videos.forEach((video,i)=>{video.hidden=i!==index;});
    if(!renderer&&!videos[index].getAttribute('src'))videos[index].src=videos[index].dataset.src;
    showCopy();
  };
  const compile=(gl,type,src)=>{
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw new Error('Lens shader unavailable');}return s;
  };
  const release=()=>{
    cancelAnimationFrame(raf);raf=0;
    if(!renderer)return;
    const r=renderer;renderer=null;r.disposed=true;
    r.entries.forEach(entry=>r.gl.deleteTexture(entry.texture));r.gl.deleteBuffer(r.buffer);r.gl.deleteProgram(r.program);
  };
  const initializeGL=()=>{
    const gl=canvas.getContext('webgl',{premultipliedAlpha:true,antialias:true,alpha:true});if(!gl)return false;
    let vertex,fragment,program,buffer;
    try{
      vertex=compile(gl,gl.VERTEX_SHADER,VERT);fragment=compile(gl,gl.FRAGMENT_SHADER,FRAG);
      program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
      gl.deleteShader(vertex);gl.deleteShader(fragment);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Lens program unavailable');
      gl.useProgram(program);
      const mesh=[];
      for(let y=0;y<12;y++)for(let x=0;x<36;x++){
        const x0=x/36,x1=(x+1)/36,y0=y/12,y1=(y+1)/12;
        mesh.push(x0,y0,x1,y0,x0,y1,x0,y1,x1,y0,x1,y1);
      }
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);
      const attr=gl.getAttribLocation(program,'aPos');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
      const u={};['uRes','uSize','uX','uBend','uVel','uIntro','uTex','uAspect','uReady'].forEach(k=>u[k]=gl.getUniformLocation(program,k));
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      const r={gl,program,buffer,u,count:mesh.length/2,entries:[],disposed:false};renderer=r;
      videos.forEach(video=>{
        const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([16,17,15,255]));
        [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(([p,v])=>gl.texParameteri(gl.TEXTURE_2D,p,v));
        const entry={texture,aspect:406/720,ready:false,lastTime:-1};r.entries.push(entry);
        const img=new Image();img.decoding='async';
        img.onload=()=>{if(r.disposed)return;gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);entry.aspect=img.naturalWidth/img.naturalHeight;entry.ready=true;kick();};
        img.src=video.poster;
      });
      return true;
    }catch(_){if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);renderer=null;return false;}
  };
  const isRevealed=()=>!root.closest('[data-film-scene]')?.classList.contains('is-film-scene')||root.dataset.lensEntered==='true';
  const measure=()=>{
    W=Math.max(1,stage.clientWidth);H=Math.max(1,stage.clientHeight);
    ch=Math.round(Math.min(H*.78,W<640?W*.91:H*.86));cw=Math.round(ch*406/720);step=cw*1.14;
    root.style.setProperty('--lens-card-width',`${cw}px`);root.style.setProperty('--lens-card-height',`${ch}px`);
    if(renderer){const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);renderer.gl.viewport(0,0,canvas.width,canvas.height);}
    kick();
  };
  const draw=()=>{
    if(!renderer)return;
    const {gl,u,entries}=renderer;gl.useProgram(renderer.program);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uRes,W,H);gl.uniform2f(u.uSize,cw,ch);gl.uniform1f(u.uBend,.55);
    gl.uniform1f(u.uVel,clamp(velocity*.12,-1,1));gl.uniform1i(u.uTex,0);
    entries.forEach((entry,i)=>{
      const video=videos[i];
      if(video.readyState>=2&&video.currentTime!==entry.lastTime){
        try{gl.bindTexture(gl.TEXTURE_2D,entry.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);entry.aspect=video.videoWidth/video.videoHeight;entry.ready=true;entry.lastTime=video.currentTime;}catch(_){/* Retain the valid poster if a frame is not available. */}
      }
    });
    // Render virtual repetitions, not extra downloads or extra players. Three films can loop seamlessly.
    const span=Math.ceil(W/(2*step))+2;
    for(let slot=Math.floor(pos)-span;slot<=Math.ceil(pos)+span;slot++){
      const d=slot-pos,x=d*step;if(Math.abs(x)>W*.5+step*1.5)continue;
      const entry=entries[wrap(slot)],t=clamp((intro-Math.abs(d)*.08)/.6,0,1),e=1-Math.pow(1-t,3);
      gl.bindTexture(gl.TEXTURE_2D,entry.texture);gl.uniform1f(u.uX,x);gl.uniform1f(u.uIntro,e);gl.uniform1f(u.uAspect,entry.aspect);gl.uniform1f(u.uReady,entry.ready?1:0);gl.drawArrays(gl.TRIANGLES,0,renderer.count);
    }
  };
  const frame=now=>{
    raf=0;if(!renderer||!visible||document.hidden)return;
    if(!isRevealed()){draw();last=0;return;}
    const dt=last?Math.min(.033,(now-last)/1000):1/60;last=now;
    if(intro<1){if(introStart<0)introStart=now;intro=Math.min(1,(now-introStart)/1100);}
    if(!drag?.moved){const a=(target-pos)*121-velocity*22;velocity+=a*dt;pos+=velocity*dt;}
    select(Math.round(pos));draw();
    const moving=drag?.moved||Math.abs(target-pos)>.0005||Math.abs(velocity)>.001||intro<1;
    const playing=!videos[index].paused&&!videos[index].ended;
    if(moving||playing)raf=requestAnimationFrame(frame);
    else{pos=target;velocity=0;last=0;draw();}
  };
  function kick(){if(renderer&&visible&&!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
  const configure=()=>{
    pauseAll();release();intro=0;introStart=-1;last=0;pos=target=Math.round(pos);velocity=0;
    const useGL=!motion.matches&&!navigator.connection?.saveData&&initializeGL();
    root.classList.add('is-lens-enhanced');root.classList.toggle('is-webgl-carousel',useGL);root.classList.toggle('is-flat-carousel',!useGL);
    root.dataset.lensRenderer=useGL?'webgl':'flat';
    canvas.hidden=!useGL;fallback.hidden=true;media.hidden=false;controls.hidden=false;playButton.hidden=!useGL;
    videos.forEach((video,i)=>{video.hidden=i!==index;video.controls=!useGL;video.tabIndex=useGL?-1:0;video.setAttribute('aria-hidden',String(useGL));});
    if(!useGL&&!videos[index].getAttribute('src'))videos[index].src=videos[index].dataset.src;
    measure();syncPlay();
  };
  const go=dir=>{
    pauseAll();target=Math.round(target)+dir;
    if(!renderer||!visible){pos=target;velocity=0;select(Math.round(target));}
    else kick();
  };
  const toggle=()=>{
    pos=target=Math.round(pos);velocity=0;select(Math.round(pos));
    const video=videos[index];
    if(!video.paused){video.pause();syncPlay();return;}
    videos.forEach((v,i)=>{if(i!==index)v.pause();});
    if(!video.getAttribute('src'))video.src=video.dataset.src;
    video.play().then(()=>{syncPlay();kick();}).catch(()=>{status.textContent='Use Open full video to watch this class film.';syncPlay();});
  };
  videos.forEach(video=>{
    ['play','pause','ended'].forEach(name=>video.addEventListener(name,()=>{syncPlay();kick();}));
    video.addEventListener('loadeddata',kick);video.addEventListener('seeked',kick);
    video.addEventListener('error',()=>{status.textContent='Video unavailable. Try Open full video.';syncPlay();});
  });
  playButton.addEventListener('click',toggle);
  root.querySelector('[data-lens-prev]').addEventListener('click',()=>go(-1));
  root.querySelector('[data-lens-next]').addEventListener('click',()=>go(1));
  full.addEventListener('click',event=>{
    pauseAll();pos=target=Math.round(pos);velocity=0;select(Math.round(pos));draw();
    if(typeof document.querySelector('[data-media-dialog]')?.showModal==='function'){
      event.preventDefault();const video=videos[index];
      document.dispatchEvent(new CustomEvent('kids:show-video',{detail:{src:video.dataset.src,poster:video.poster,label:video.dataset.title,opener:full}}));
    }
  });
  root.addEventListener('keydown',event=>{
    if(event.target.closest('video'))return;
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();go(event.key==='ArrowRight'?1:-1);}
    else if((event.key==='Enter'||event.key===' ')&&event.target===root){event.preventDefault();toggle();}
  });
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    drag={id:event.pointerId,start:event.clientX,startY:event.clientY,pos,lastX:event.clientX,time:performance.now(),flick:0,moved:false,touch:event.pointerType==='touch'};
    target=pos;velocity=0;
  });
  canvas.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.start,dy=event.clientY-drag.startY;
    if(!drag.moved){
      if(drag.touch&&Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>6){drag=null;return;}
      if(Math.hypot(dx,dy)<6)return;
      drag.moved=true;canvas.setPointerCapture(event.pointerId);root.classList.add('is-lens-dragging');pauseAll();
    }
    if(event.cancelable)event.preventDefault();
    const now=performance.now(),dt=Math.max(8,now-drag.time)/1000;
    drag.flick=clamp(drag.flick*.6+(-(event.clientX-drag.lastX)/step/dt)*.4,-6,6);
    drag.lastX=event.clientX;drag.time=now;velocity=drag.flick;pos=drag.pos-dx/step;kick();
  });
  const end=event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const ended=drag;drag=null;root.classList.remove('is-lens-dragging');
    if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);
    if(ended.moved){target=Math.round(pos+clamp(ended.flick*.18,-2,2));velocity=ended.flick;suppressUntil=performance.now()+300;kick();}
    else if(event.type==='pointerup'&&performance.now()>suppressUntil){
      const r=canvas.getBoundingClientRect(),offset=Math.round((event.clientX-r.left-W/2)/step);
      if(offset===0)toggle();else go(offset);
    }
  };
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',event=>{if(drag)drag.flick=0;end(event);});
  canvas.addEventListener('lostpointercapture',()=>{if(drag){drag=null;target=Math.round(pos);kick();root.classList.remove('is-lens-dragging');}});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pauseAll();release();canvas.hidden=true;root.classList.remove('is-webgl-carousel');root.classList.add('is-flat-carousel');root.dataset.lensRenderer='flat';videos.forEach(v=>{v.controls=true;v.tabIndex=0;v.setAttribute('aria-hidden','false');});if(!videos[index].getAttribute('src'))videos[index].src=videos[index].dataset.src;playButton.hidden=true;});
  canvas.addEventListener('webglcontextrestored',configure);
  root.addEventListener('kids:lens-reveal',kick);
  root.addEventListener('kids:lens-hide',pauseAll);
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)kick();else{pauseAll();cancelAnimationFrame(raf);raf=0;last=0;}},{threshold:0});observer.observe(root);
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)pauseAll();},{threshold:.1}).observe(stage);
  new ResizeObserver(measure).observe(stage);
  motion.addEventListener?.('change',configure);navigator.connection?.addEventListener?.('change',configure);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseAll();cancelAnimationFrame(raf);raf=0;}else kick();});
  addEventListener('pagehide',()=>{pauseAll();cancelAnimationFrame(raf);raf=0;});
  configure();showCopy();
})();
