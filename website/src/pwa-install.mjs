// Optional native install prompt. No telemetry, tracking, or automatic prompt.
const panel=document.querySelector('[data-ss-pwa-install]');
if(panel){
 const button=panel.querySelector('button[data-pwa-install]'),status=panel.querySelector('[data-pwa-status]');
 let deferred=null;
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 function installed(){deferred=null;button.hidden=true;panel.querySelector('details').hidden=true;status.textContent='Spark Sprint is open as an installed app.'}
 if(standalone())installed();
 addEventListener('beforeinstallprompt',event=>{if(standalone())return;event.preventDefault();deferred=event;button.hidden=false;status.textContent='Install Spark Sprint on this device when ready.'});
 button.addEventListener('click',async()=>{
  if(!deferred)return;const prompt=deferred;deferred=null;button.hidden=true;
  try{await prompt.prompt();const choice=await prompt.userChoice;status.textContent=choice?.outcome==='accepted'?'Install requested. Your browser will finish installation.':'Installation dismissed. You can still use the website.'}catch{status.textContent='Use your browser’s Add to Home screen or Install app menu.'}
 });
 addEventListener('appinstalled',installed);
 if('serviceWorker' in navigator&&(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname))){
  // Same-origin service worker; static assets only. No background sync or push.
  navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{if(!standalone())status.textContent='Use your browser menu to check installation availability.'});
 }
}
