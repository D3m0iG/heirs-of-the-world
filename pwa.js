/* Update only on player confirmation. Never wipe localStorage. */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      const banner = document.getElementById('hoa-update');
      let applying = false;
      function offer(){if(reg.waiting && navigator.serviceWorker.controller) banner.hidden=false;}
      document.getElementById('hoa-apply').onclick=()=>{if(reg.waiting){applying=true;reg.waiting.postMessage({type:'ACTIVATE_UPDATE'});}};
      document.getElementById('hoa-later').onclick=()=>{banner.hidden=true;};
      navigator.serviceWorker.addEventListener('controllerchange',()=>{if(applying) location.reload();});
      reg.addEventListener('updatefound',()=>{const worker=reg.installing;if(worker) worker.addEventListener('statechange',()=>{if(worker.state==='installed') offer();});});
      offer();
      document.addEventListener('visibilitychange',()=>{if(!document.hidden){reg.update().catch(()=>{});offer();}});
      reg.update().catch(()=>{});
    } catch (e) { console.warn('Offline mode could not be installed:',e); }
  });
}
