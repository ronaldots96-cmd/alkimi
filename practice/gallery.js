/* Native photo-gallery motion. Video layout comparisons live in video-options.js. */
(() => {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const allowMotion=()=>!motion.matches&&!navigator.connection?.saveData;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const set=(element,key,value)=>element.style.setProperty(key,value);
  // Four copies of one six-column masonry tile wrap along both axes.
  const viewport=document.querySelector('[data-infinite-gallery]');
  const library=viewport.querySelector('[data-photo-library]');
  const originals=[...library.querySelectorAll('[data-media-kind="photo"]')];
  const toolbar=document.querySelector('[data-photo-toolbar]');
  let world,tileWidth=1,tileHeight=1,x=0,y=0,tx=0,ty=0,vx=0,vy=0;
  let galleryFrame=0,galleryTime=0,galleryVisible=false,drag=null,suppressClickUntil=0,lastScroll=scrollY;
  const wrap=(n,size)=>-(((-n%size)+size)%size);
  const paint=()=>{
    if(!world)return;
    set(world,'--pan-x',`${wrap(x,tileWidth).toFixed(3)}px`);
    set(world,'--pan-y',`${wrap(y,tileHeight).toFixed(3)}px`);
  };
  const galleryTick=now=>{
    galleryFrame=0;
    if(!world||!galleryVisible||document.hidden)return;
    const dt=Math.min(32,now-(galleryTime||now-16));galleryTime=now;
    if(drag?.moved){x=tx;y=ty;}
    else{
      tx+=vx*dt;ty+=vy*dt;
      const friction=Math.exp(-dt/200);vx*=friction;vy*=friction;
      const ease=1-Math.exp(-dt/160);x+=(tx-x)*ease;y+=(ty-y)*ease;
    }
    paint();
    if(drag?.moved||Math.abs(tx-x)+Math.abs(ty-y)>.08||Math.abs(vx)+Math.abs(vy)>.006)galleryFrame=requestAnimationFrame(galleryTick);
  };
  const wake=()=>{if(world&&galleryVisible&&!galleryFrame&&!document.hidden){galleryTime=0;galleryFrame=requestAnimationFrame(galleryTick);}};
  const stop=()=>{cancelAnimationFrame(galleryFrame);galleryFrame=0;vx=vy=0;drag=null;viewport.classList.remove('is-dragging');};
  const measureGallery=()=>{
    if(!world)return;
    const mobile=innerWidth<=700;
    const gap=parseFloat(getComputedStyle(world).getPropertyValue('--infinite-gap'))||28;
    const cell=Math.max(mobile?144:clamp(innerWidth*.18,180,260),viewport.clientWidth/6,(viewport.clientHeight+48-gap*3)/5.1);
    set(world,'--infinite-cell',`${cell}px`);
    const tile=world.firstElementChild;
    const oldW=tileWidth,oldH=tileHeight;
    tileWidth=tile.offsetWidth;tileHeight=tile.offsetHeight;
    if(oldW===1){x=tx=-tileWidth*.24;y=ty=-tileHeight*.16;}
    else{x=tx=x/oldW*tileWidth;y=ty=y/oldH*tileHeight;}
    paint();
  };
  const buildGallery=()=>{
    world=document.createElement('div');world.className='infinite-world';world.setAttribute('aria-hidden','true');
    for(let copy=0;copy<4;copy++){
      const tile=document.createElement('div');tile.className='infinite-tile';
      for(let col=0;col<6;col++){
        const column=document.createElement('div');column.className='infinite-column';
        for(let row=0;row<3;row++){
          const index=(col+row*6)%originals.length;
          const original=originals[index],anchor=document.createElement('a');
          anchor.className='infinite-photo';anchor.href=original.href;anchor.tabIndex=-1;anchor.dataset.infiniteIndex=String(index);anchor.draggable=false;
          set(anchor,'--photo-entry-delay',`${((index*3+copy*2)%7)*.075}s`);
          const img=original.querySelector('img').cloneNode(true);img.draggable=false;img.alt='';
          anchor.append(img);column.append(anchor);
        }
        tile.append(column);
      }
      world.append(tile);
    }
    viewport.append(world);library.hidden=true;toolbar.hidden=false;
    viewport.classList.add('is-infinite');viewport.tabIndex=0;
    viewport.setAttribute('role','group');viewport.setAttribute('aria-label','Class photo gallery. Drag to explore, or use arrow keys. Use View photos to open the accessible photo viewer.');
    viewport.setAttribute('aria-describedby','photo-controls-hint');
    measureGallery();
    if(galleryVisible)viewport.classList.add('is-infinite-visible');
  };
  const configureGallery=()=>{
    if(allowMotion()){
      if(!world)buildGallery();else measureGallery();
    }else{
      stop();world?.remove();world=null;library.hidden=false;toolbar.hidden=true;
      viewport.classList.remove('is-infinite','is-infinite-visible');viewport.removeAttribute('tabindex');viewport.removeAttribute('role');viewport.removeAttribute('aria-label');viewport.removeAttribute('aria-describedby');
    }
  };
  const galleryObserver=new IntersectionObserver(entries=>{
    galleryVisible=entries[0].isIntersecting;
    if(galleryVisible){if(world)viewport.classList.add('is-infinite-visible');wake();}
    else stop();
  },{threshold:.08});
  galleryObserver.observe(viewport);
  viewport.addEventListener('pointerdown',event=>{
    if(!world||event.button!==0)return;
    vx=vy=0;tx=x;ty=y;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,time:performance.now(),touch:event.pointerType==='touch',moved:false};
  });
  viewport.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.moved){
      const totalX=event.clientX-drag.startX,totalY=event.clientY-drag.startY;
      if(drag.touch&&Math.abs(totalY)>Math.abs(totalX)&&Math.abs(totalY)>6){drag=null;return;}
      if(Math.hypot(totalX,totalY)<6)return;
      drag.moved=true;viewport.setPointerCapture(event.pointerId);viewport.classList.add('is-dragging');
    }
    if(event.cancelable)event.preventDefault();
    const now=performance.now(),dt=Math.max(8,now-drag.time);
    tx+=dx;if(!drag.touch)ty+=dy;
    vx=clamp(vx*.6+dx/dt*.4,-3,3);vy=drag.touch?0:clamp(vy*.6+dy/dt*.4,-3,3);
    Object.assign(drag,{x:event.clientX,y:event.clientY,time:now});wake();
  });
  const endDrag=event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const moved=drag.moved;drag=null;viewport.classList.remove('is-dragging');
    if(viewport.hasPointerCapture(event.pointerId))viewport.releasePointerCapture(event.pointerId);
    if(moved){suppressClickUntil=performance.now()+350;vx*=.28;vy*=.28;wake();}
  };
  viewport.addEventListener('pointerup',endDrag);viewport.addEventListener('pointercancel',event=>{endDrag(event);vx=vy=0;});
  viewport.addEventListener('lostpointercapture',()=>{if(drag){drag=null;viewport.classList.remove('is-dragging');}});
  viewport.addEventListener('dragstart',event=>event.preventDefault());
  viewport.addEventListener('click',event=>{
    const anchor=event.target.closest('[data-infinite-index]');if(!anchor)return;
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(performance.now()<suppressClickUntil)return;
    document.dispatchEvent(new CustomEvent('practice:show-photo',{detail:{index:Number(anchor.dataset.infiniteIndex),opener:viewport}}));
  });
  viewport.addEventListener('wheel',event=>{
    if(!world||drag||event.ctrlKey)return;
    tx-=event.deltaX*.8;ty-=event.deltaY*1.2;wake();
  },{passive:true});
  viewport.addEventListener('keydown',event=>{
    if(!world||event.target!==viewport)return;
    const moves={ArrowLeft:[130,0],ArrowRight:[-130,0],ArrowUp:[0,130],ArrowDown:[0,-130]};
    if(event.key in moves){event.preventDefault();tx+=moves[event.key][0];ty+=moves[event.key][1];wake();}
    if(event.key==='Enter'){event.preventDefault();document.dispatchEvent(new CustomEvent('practice:show-photo',{detail:{index:0,opener:viewport}}));}
    if(event.key==='Escape')stop();
  });
  document.querySelector('[data-view-photos]').addEventListener('click',event=>{
    document.dispatchEvent(new CustomEvent('practice:show-photo',{detail:{index:0,opener:event.currentTarget}}));
  });
  addEventListener('scroll',()=>{
    const dy=scrollY-lastScroll;lastScroll=scrollY;
    if(world&&galleryVisible&&!drag){ty-=dy*.28;wake();}
  },{passive:true});
  const resize=()=>measureGallery();
  addEventListener('resize',resize,{passive:true});
  new ResizeObserver(()=>measureGallery()).observe(viewport);
  const configure=()=>configureGallery();
  motion.addEventListener?.('change',configure);navigator.connection?.addEventListener?.('change',configure);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  addEventListener('blur',stop);
  configure();document.fonts?.ready.then(resize);
})();
