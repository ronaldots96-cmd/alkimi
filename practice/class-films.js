/* Centered class-film carousel. Embla is local; original video proportions are preserved. */
(() => {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const animate=()=>!motion.matches&&!navigator.connection?.saveData;
  const section=document.querySelector('.class-films');
  if(!section)return;
  const videos=[...document.querySelectorAll('video')];
  const pauseAll=()=>videos.forEach(video=>video.pause());
  const mediaObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{if(!entry.isIntersecting)entry.target.pause();});
  },{threshold:0});
  videos.forEach(video=>{
    video.addEventListener('play',()=>videos.forEach(other=>{if(other!==video&&!other.paused)other.pause();}));
    mediaObserver.observe(video);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll();});
  addEventListener('pagehide',pauseAll);

  const carousel=section.querySelector('[data-embla]');
  const viewport=carousel.querySelector('[data-embla-viewport]');
  const slides=[...carousel.querySelectorAll('.class-films__slide')];
  let embla;
  if(typeof EmblaCarousel==='function'){
    slides.forEach(slide=>{
      const video=slide.querySelector('video');
      const launch=document.createElement('button');launch.type='button';
      launch.className='class-films__launch';launch.dataset.emblaPlay='';
      launch.setAttribute('aria-label',`Play ${video.getAttribute('aria-label')}`);
      launch.innerHTML='<span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m8 5 12 7-12 7Z"/></svg></span>';
      video.controls=false;video.parentElement.append(launch);
      launch.addEventListener('click',()=>{
        video.controls=true;video.play().catch(()=>{/* Native controls remain available. */});
        video.focus({preventScroll:true});
      });
      video.addEventListener('play',()=>{
        launch.hidden=true;slide.classList.add('is-playing');
      });
      const showPosterControl=()=>{launch.hidden=false;slide.classList.remove('is-playing');};
      video.addEventListener('pause',showPosterControl);video.addEventListener('ended',showPosterControl);
    });
    carousel.classList.add('is-ready');
    embla=EmblaCarousel(viewport,{
      align:'center',containScroll:false,loop:false,startIndex:1,duration:animate()?25:0,
      // Swipe the poster. Leave all native video controls free for playback and seeking.
      watchDrag:(_api,event)=>!event.target.closest('video,a,button:not([data-embla-play])'),
    });
    const previous=carousel.querySelector('[data-embla-prev]');
    const next=carousel.querySelector('[data-embla-next]');
    const dots=[...carousel.querySelectorAll('[data-embla-dot]')];
    const update=()=>{
      const selected=embla.selectedScrollSnap();
      previous.disabled=!embla.canScrollPrev();next.disabled=!embla.canScrollNext();
      carousel.querySelector('[data-embla-count]').textContent=`${String(selected+1).padStart(2,'0')} / ${String(slides.length).padStart(2,'0')}`;
      slides.forEach((slide,index)=>{
        slide.classList.toggle('is-selected',index===selected);
        if(index!==selected){const video=slide.querySelector('video');video.pause();video.controls=false;}
      });
      dots.forEach((dot,index)=>dot.setAttribute('aria-pressed',String(index===selected)));
    };
    previous.addEventListener('click',()=>embla.scrollPrev());
    next.addEventListener('click',()=>embla.scrollNext());
    dots.forEach((dot,index)=>dot.addEventListener('click',()=>embla.scrollTo(index)));
    viewport.addEventListener('keydown',event=>{
      if(event.target!==viewport||!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();event.key==='ArrowLeft'?embla.scrollPrev():embla.scrollNext();
    });
    slides.forEach((slide,index)=>{
      slide.addEventListener('focusin',()=>embla.scrollTo(index));
      slide.querySelector('video').addEventListener('play',()=>embla.scrollTo(index));
    });
    embla.on('pointerDown',()=>slides.forEach(slide=>slide.querySelector('video').pause()));
    embla.on('select',update);embla.on('reInit',update);update();
  }

  // Short, one-time entrance. The wrapper is independent of the draggable track.
  if(animate())section.classList.add('has-film-entrance');
  const heading=section.querySelector('[data-film-heading]');
  const entrance=section.querySelector('[data-film-entrance]');
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    section.classList.add(entry.target===heading?'is-heading-visible':'is-media-visible');
    observer.unobserve(entry.target);
  }),{threshold:.05});
  observer.observe(heading);observer.observe(entrance);
  section.addEventListener('focusin',()=>{section.classList.add('is-heading-visible','is-media-visible');});
  const configure=()=>{
    if(!animate())section.classList.remove('has-film-entrance');
    embla?.reInit({duration:animate()?25:0});
  };
  motion.addEventListener('change',configure);navigator.connection?.addEventListener('change',configure);
})();
