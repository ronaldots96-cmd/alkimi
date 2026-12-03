(() => {
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dialog=document.querySelector('[data-media-dialog]');
  const image=dialog.querySelector('[data-media-image]'),video=dialog.querySelector('[data-media-video]');
  const title=dialog.querySelector('#media-title'),count=dialog.querySelector('[data-media-count]');
  const navigation=dialog.querySelector('[data-media-navigation]');
  const photos=[...document.querySelectorAll('[data-gallery-item][data-media-kind="photo"]')];
  let currentPhoto=-1,opener;
  const resetVideo=()=>{video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.replaceChildren();video.load();};
  const show=(item,trigger)=>{
    if(typeof dialog.showModal!=='function')return false;
    const isPhoto=item.kind==='photo';resetVideo();title.textContent=item.label;
    image.hidden=!isPhoto;video.hidden=isPhoto;navigation.hidden=!isPhoto;
    currentPhoto=isPhoto?(item.index ?? photos.indexOf(trigger)):-1;
    count.textContent=isPhoto?`${String(currentPhoto+1).padStart(2,'0')} / ${String(photos.length).padStart(2,'0')}`:'Alkimi class film';
    if(isPhoto){image.alt=item.alt;image.src=item.src;}
    else{
      video.setAttribute('aria-label',item.label);if(item.poster)video.poster=item.poster;
      if(item.captions){const track=document.createElement('track');Object.assign(track,{kind:'captions',src:item.captions,srclang:'en',label:'English',default:true});video.append(track);}
      video.src=item.src;
    }
    if(!dialog.open){opener=trigger;dialog.showModal();document.documentElement.classList.add('has-media-dialog');}
    // Playback remains inside the original click gesture for Safari and future voiced videos.
    if(!isPhoto)video.play().catch(()=>{/* Native controls remain available. */});
    return true;
  };
  const showPhoto=(index,trigger)=>{const n=(index+photos.length)%photos.length;const anchor=photos[n];show({kind:'photo',index:n,src:anchor.href,label:anchor.dataset.mediaLabel,alt:anchor.querySelector('img').alt},trigger||opener||anchor);};
  document.addEventListener('practice:show-photo',event=>{const n=Number(event.detail?.index);if(Number.isInteger(n))showPhoto(n,event.detail?.opener);});
  document.addEventListener('practice:show-video',event=>{const item=event.detail;if(item?.src)show({kind:'video',src:item.src,poster:item.poster,label:item.label},item.opener);});
  document.querySelectorAll('[data-gallery-item]').forEach(anchor=>anchor.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    if(show({kind:anchor.dataset.mediaKind,src:anchor.href,label:anchor.dataset.mediaLabel,alt:anchor.querySelector('img').alt,poster:anchor.dataset.mediaPoster},anchor))event.preventDefault();
  }));
  dialog.querySelector('[data-media-close]').addEventListener('click',()=>dialog.close());
  dialog.querySelector('[data-media-previous]').addEventListener('click',()=>showPhoto(currentPhoto-1));
  dialog.querySelector('[data-media-next]').addEventListener('click',()=>showPhoto(currentPhoto+1));
  dialog.addEventListener('keydown',event=>{if(currentPhoto<0||!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();showPhoto(currentPhoto+(event.key==='ArrowRight'?1:-1));});
  dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))dialog.close();});
  dialog.addEventListener('close',()=>{resetVideo();image.removeAttribute('src');document.documentElement.classList.remove('has-media-dialog');opener?.focus({preventScroll:true});});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();});
  addEventListener('pagehide',()=>video.pause());
  // Empty slots are non-interactive until a genuine recording is configured.
  document.querySelectorAll('[data-video-slot]').forEach(slot=>{
    const src=slot.dataset.videoSrc?.trim();if(!src)return;
    const button=slot.querySelector('[data-video-launch]');button.hidden=false;
    slot.querySelector('[data-video-pending]')?.remove();const status=slot.querySelector('[data-video-status]');if(status)status.textContent='Watch story';
    if(slot.dataset.videoPoster&&!slot.querySelector('img')){const poster=document.createElement('img');poster.src=slot.dataset.videoPoster;poster.alt='';poster.loading='lazy';slot.querySelector('.practice-story__frame').prepend(poster);}
    button.addEventListener('click',()=>{const item={kind:'video',src,label:slot.dataset.videoLabel,poster:slot.dataset.videoPoster,captions:slot.dataset.videoCaptions};if(!show(item,button))location.assign(src);});
  });
  document.querySelector('[data-booking-preview][href="#preview-note"]')?.addEventListener('click',event=>{event.preventDefault();const note=document.getElementById('preview-note');note.focus({preventScroll:true});note.scrollIntoView({block:'nearest',behavior:reduced()?'instant':'smooth'});});
})();
