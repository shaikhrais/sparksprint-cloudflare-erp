// Bounded native scrolling and accessible controls. All cards/links remain
// usable without JS, no autoplay, no analytics/fetch or fabricated state.
export function carouselState({left,width,scrollWidth,cards}){
 const max=Math.max(0,scrollWidth-width),position=Math.max(0,Math.min(max,left));
 const offsets=cards.map(c=>Math.max(0,Math.min(max,c.left)));
 const firstSnap=offsets[0]??0;
 const visible=cards.map((c,i)=>c.left+c.width>position+2&&c.left<position+width-2?i:-1).filter(i=>i>=0);
 return {max,position,firstSnap,start:position<firstSnap+2,end:max-position<2,first:visible.length?visible[0]+1:0,last:visible.length?visible.at(-1)+1:0,total:cards.length,offsets};
}
export function nextOffset(state,direction){
 if(direction==='home')return state.firstSnap;if(direction==='end')return state.max;
 if(direction==='next')return state.offsets.find(x=>x>state.position+2)??state.max;
 return state.offsets.findLast(x=>x<state.position-2)??state.firstSnap;
}
export function mountCarousel(root){
 const track=root.querySelector('[data-ss-carousel-track]'),controls=root.querySelector('[data-ss-carousel-controls]'),prev=root.querySelector('[data-ss-carousel-prev]'),next=root.querySelector('[data-ss-carousel-next]'),status=root.querySelector('[data-ss-carousel-status]');
 if(!track||!controls||!prev||!next||!status||root.dataset.ssCarouselBound)return false;
 root.dataset.ssCarouselBound='true';
 function measure(){
  const rect=track.getBoundingClientRect(),left=track.scrollLeft;
  return carouselState({left,width:track.clientWidth,scrollWidth:track.scrollWidth,cards:[...track.children].map(c=>{const r=c.getBoundingClientRect();return {left:r.left-rect.left-track.clientLeft+left,width:r.width}})});
 }
 function updateControls(){
  const s=measure();controls.hidden=s.max<3;
  track.tabIndex=s.max<3?-1:0;prev.setAttribute('aria-disabled',String(s.start));next.setAttribute('aria-disabled',String(s.end));
  return s;
 }
 function update(){
  const s=updateControls();
  const label=s.first===s.last?'Item '+s.first+' of '+s.total:'Items '+s.first+'–'+s.last+' of '+s.total;
  if(status.textContent!==label)status.textContent=label;
 }
 function move(direction){
  const s=measure();if(s.max<3||direction==='prev'&&s.start||direction==='next'&&s.end)return;
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({left:nextOffset(s,direction),behavior:reduced?'auto':'smooth'});
 }
 prev.addEventListener('click',()=>move('prev'));next.addEventListener('click',()=>move('next'));
 track.addEventListener('keydown',e=>{if(e.target!==track)return;const direction={ArrowLeft:'prev',ArrowRight:'next',Home:'home',End:'end'}[e.key];if(direction){e.preventDefault();move(direction)}});
 let timer,frame;track.addEventListener('scroll',()=>{
  // Keep button state in sync with actual snapped geometry; debounce only
  // the spoken status so assistive technology is not flooded while scrolling.
  if(typeof requestAnimationFrame==='function'){if(frame===undefined)frame=requestAnimationFrame(()=>{frame=undefined;updateControls()})}else updateControls();
  clearTimeout(timer);timer=setTimeout(update,100);
 },{passive:true});
 if(typeof ResizeObserver==='function')new ResizeObserver(update).observe(track);
 else globalThis.addEventListener?.('resize',update);
 update();return true;
}
if(typeof document!=='undefined')for(const root of document.querySelectorAll('[data-ss-carousel]'))mountCarousel(root);
