/* Five independent directions, sharing three real clips. No auto-play or fake slides. */
(() => {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const saveData=()=>Boolean(navigator.connection?.saveData);
  const animate=()=>!motion.matches&&!saveData();
  const videos=[...document.querySelectorAll('video')];
  const pauseOthers=current=>videos.forEach(video=>{if(video!==current&&!video.paused)video.pause();});
  const mediaObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{if(!entry.isIntersecting)entry.target.pause();});
  },{threshold:0});
  videos.forEach(video=>{
    video.addEventListener('play',()=>pauseOthers(video));
    mediaObserver.observe(video);
  });
  const pauseAll=()=>videos.forEach(video=>video.pause());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll();});
  addEventListener('pagehide',pauseAll);
  // One stable player, source changed in the original click gesture for iOS.
  const playlist=document.querySelector('[data-playlist]');
  const player=playlist.querySelector('[data-playlist-player]');
  const tracks=[...playlist.querySelectorAll('[data-playlist-track]')];
  tracks.forEach((track,index)=>track.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(track.getAttribute('aria-current')!=='true'){
      player.pause();player.removeAttribute('src');player.replaceChildren();
      player.poster=track.dataset.poster;player.src=track.dataset.src;
      player.setAttribute('aria-label',track.dataset.title);player.load();
      tracks.forEach(item=>item.setAttribute('aria-current',String(item===track)));
      playlist.querySelector('[data-playlist-caption]').textContent=`0${index+1} / ${track.dataset.title}`;
    }
    const bounds=player.getBoundingClientRect();
    if(bounds.top<85||bounds.bottom>innerHeight)player.scrollIntoView({block:'center',behavior:'instant'});
    player.play().catch(()=>{/* Native play remains available if the OS blocks playback. */});
  }));
  // Vanilla Embla, pinned local distribution, non-looping, no autoplay plugin.
  const carousel=document.querySelector('[data-embla]');
  const viewport=carousel.querySelector('[data-embla-viewport]');
  const slides=[...carousel.querySelectorAll('.vo-slide')];
  if(typeof EmblaCarousel==='function'){
    // Poster area accepts a swipe; native controls remain free for seeking.
    slides.forEach(slide=>{
      const video=slide.querySelector('video');
      const launch=document.createElement('button');launch.type='button';
      launch.className='vo-carousel-launch';launch.dataset.emblaPlay='';
      launch.setAttribute('aria-label',`Play ${video.getAttribute('aria-label')}`);
      launch.innerHTML='<span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m8 5 12 7-12 7Z"/></svg></span>';
      video.parentElement.append(launch);
      launch.addEventListener('click',()=>{video.play().catch(()=>{});video.focus({preventScroll:true});});
      video.addEventListener('play',()=>{launch.hidden=true;});
      video.addEventListener('pause',()=>{launch.hidden=false;});
      video.addEventListener('ended',()=>{launch.hidden=false;});
    });
    carousel.classList.add('is-ready');
    const embla=EmblaCarousel(viewport,{
      align:'center',containScroll:false,loop:false,startIndex:1,
      duration:animate()?25:0,
      watchDrag:(_api,event)=>!event.target.closest('video,a,button:not([data-embla-play])'),
    });
    const previous=carousel.querySelector('[data-embla-prev]');
    const next=carousel.querySelector('[data-embla-next]');
    const dots=[...carousel.querySelectorAll('[data-embla-dot]')];
    const update=()=>{
      const selected=embla.selectedScrollSnap();
      previous.disabled=!embla.canScrollPrev();next.disabled=!embla.canScrollNext();
      carousel.querySelector('[data-embla-count]').textContent=`0${selected+1} / 03`;
      slides.forEach((slide,index)=>{
        slide.classList.toggle('is-selected',index===selected);
        if(index!==selected)slide.querySelector('video').pause();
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
    slides.forEach((slide,index)=>slide.addEventListener('focusin',()=>embla.scrollTo(index)));
    slides.forEach((slide,index)=>slide.querySelector('video').addEventListener('play',()=>embla.scrollTo(index)));
    embla.on('select',update);embla.on('reInit',update);update();
    const configure=()=>embla.reInit({duration:animate()?25:0});
    motion.addEventListener('change',configure);navigator.connection?.addEventListener('change',configure);
  }
  // Native details remain usable without JavaScript. Only one expanded chapter.
  const chapters=[...document.querySelectorAll('.vo-chapter')];
  chapters.forEach(chapter=>chapter.addEventListener('toggle',()=>{
    if(chapter.open)chapters.forEach(other=>{if(other!==chapter)other.open=false;});
    else chapter.querySelector('video').pause();
  }));
  // Each heading enters once; all content remains in normal document flow.
  const headings=[...document.querySelectorAll('[data-vo-reveal]')];
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('is-vo-visible');reveal.unobserve(entry.target);}
  }),{threshold:.15});
  headings.forEach(heading=>{if(animate())heading.classList.add('is-vo-motion');reveal.observe(heading);});
  const revealAll=()=>{if(!animate())headings.forEach(heading=>heading.classList.add('is-vo-visible'));};
  motion.addEventListener('change',revealAll);navigator.connection?.addEventListener('change',revealAll);
})();
