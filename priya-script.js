(() => {
  const opening = document.getElementById('opening');
  const invitation = document.getElementById('invitation');
  const seal = document.getElementById('openSeal');
  const backgroundMusic = document.getElementById('backgroundMusic');
  const musicControl = document.getElementById('musicControl');
  let entered = false;
  let openingRequested = false;
  let musicIsPlaying = false;

  function syncMusicControl(){
    musicIsPlaying = !backgroundMusic.paused && !backgroundMusic.muted;
    musicControl.classList.toggle('is-playing', musicIsPlaying);
    musicControl.setAttribute('aria-pressed', String(musicIsPlaying));
    musicControl.setAttribute('aria-label', musicIsPlaying ? 'Turn background music off' : 'Turn background music on');
  }
  async function startBackgroundMusic(){
    try { backgroundMusic.volume = 0.78; await backgroundMusic.play(); }
    catch (e) { /* Some browsers may defer audio; the floating control lets guests start it. */ }
    syncMusicControl();
  }
  musicControl.addEventListener('click', async () => {
    if (backgroundMusic.paused || backgroundMusic.muted) {
      backgroundMusic.muted = false;
      await startBackgroundMusic();
    } else {
      backgroundMusic.pause();
      syncMusicControl();
    }
  });
  backgroundMusic.addEventListener('play', syncMusicControl);
  backgroundMusic.addEventListener('pause', syncMusicControl);
  backgroundMusic.addEventListener('ended', () => { backgroundMusic.currentTime = 0; backgroundMusic.play().catch(()=>{}); });

  function enterInvitation() {
    if (entered) return;
    entered = true;
    document.body.classList.remove('is-locked');
    invitation.setAttribute('aria-hidden', 'false');
    invitation.classList.add('ready');
    musicControl.hidden = false;
    syncMusicControl();
    document.getElementById('intro').scrollIntoView({behavior:'instant'});
    startCeremonyVideo();
    startButterflies();
    opening.classList.add('is-fading');
    window.setTimeout(() => { if (opening && opening.parentNode) opening.remove(); }, 600);
  }
  seal.addEventListener('click', () => {
    if (entered || openingRequested) return;
    openingRequested = true;
    startBackgroundMusic();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      enterInvitation();
      return;
    }
    opening.classList.add('is-opening');
    window.setTimeout(enterInvitation, 1400);
  });
  function startCeremonyVideo(){ const v=document.querySelector('.ceremony-video'); if(!v)return; v.muted=true; const p=v.play(); if(p&&p.catch)p.catch(()=>{}); }

  // Scratch-to-reveal canvas is clipped to the custom inner contour of the floral frame.
  const canvas = document.getElementById('scratchCanvas');
  const stage = document.getElementById('scratchStage');
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const openingMask = new Image();
  openingMask.src = 'priya-assets/scratch-opening-mask.webp';
  let isDrawing=false, revealed=false, lastPoint=null, dpr=1, maskPixels=null, maskWidth=0, maskHeight=0, lastProgressCheck=0;
  function setupScratch(){
    if(!openingMask.complete || !openingMask.naturalWidth) return;
    const rect=stage.getBoundingClientRect(); dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(rect.width*dpr); canvas.height=Math.round(rect.height*dpr);
    canvas.style.width=rect.width+'px'; canvas.style.height=rect.height+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const w=rect.width,h=rect.height;
    const g=ctx.createLinearGradient(0,h*.08,0,h*.94);
    g.addColorStop(0,'#fff0c9');g.addColorStop(.22,'#d8b56e');g.addColorStop(.5,'#f6e5bd');g.addColorStop(.78,'#c79a50');g.addColorStop(1,'#f5e2b6');
    ctx.clearRect(0,0,w,h);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    // Fine metallic texture, kept subtle so the frame remains the visual focus.
    for(let i=0;i<1500;i++){
      const x=Math.random()*w,y=Math.random()*h;
      ctx.fillStyle=Math.random()>.5?'rgba(255,255,255,.22)':'rgba(126,83,30,.10)';
      ctx.fillRect(x,y,Math.random()*1.5+.4,Math.random()*1.5+.4);
    }
    // Clip the gold coating to the custom inner parchment silhouette; the frame image sits above it to preserve every gold cut and flower detail.
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(openingMask,0,0,w,h);ctx.globalCompositeOperation='source-over';
    const maskCanvas=document.createElement('canvas');maskCanvas.width=canvas.width;maskCanvas.height=canvas.height;
    const mctx=maskCanvas.getContext('2d',{willReadFrequently:true});mctx.drawImage(openingMask,0,0,canvas.width,canvas.height);
    maskPixels=mctx.getImageData(0,0,canvas.width,canvas.height).data;maskWidth=canvas.width;maskHeight=canvas.height;
  }
  openingMask.onload=setupScratch;

  function pointFromEvent(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
  function scratchTo(p){
    ctx.save();ctx.globalCompositeOperation='destination-out';ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.arc(p.x,p.y,Math.max(19,stage.clientWidth*.048),0,Math.PI*2);ctx.fill();
    if(lastPoint){ctx.lineWidth=Math.max(38,stage.clientWidth*.095);ctx.beginPath();ctx.moveTo(lastPoint.x,lastPoint.y);ctx.lineTo(p.x,p.y);ctx.stroke()}
    ctx.restore();lastPoint=p;
  }
  function scratchPercent(){
    if(!maskPixels)return 0;
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;const step=12;let clear=0,total=0;
    for(let y=2;y<maskHeight;y+=step)for(let x=2;x<maskWidth;x+=step){
      const i=(y*maskWidth+x)*4;if(maskPixels[i+3]>100){total++;if(data[i+3]<100)clear++;}
    }
    return total?clear/total:0;
  }

  function reveal(){if(revealed)return;revealed=true;stage.classList.add('is-revealed');ctx.clearRect(0,0,canvas.width,canvas.height);canvas.style.opacity='0';canvas.style.pointerEvents='none';launchConfetti();}
  canvas.addEventListener('pointerdown',e=>{if(revealed)return;isDrawing=true;stage.classList.add('is-scratching');lastPoint=null;canvas.setPointerCapture(e.pointerId);scratchTo(pointFromEvent(e));});
  canvas.addEventListener('pointermove',e=>{if(!isDrawing||revealed)return;scratchTo(pointFromEvent(e));const now=performance.now();if(now-lastProgressCheck>350){lastProgressCheck=now;if(scratchPercent()>=.5)reveal();}});
  const stop=()=>{isDrawing=false;lastPoint=null;if(!revealed&&scratchPercent()>=.5)reveal()};canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
  window.addEventListener('resize',()=>{if(!revealed)setupScratch()});
  openingMask.onerror=()=>{};
  if(openingMask.complete && openingMask.naturalWidth)setupScratch();


  // Natural butterfly flights: varied 2-D paths, correct facing direction, and mixed colours/sizes.
  // The fixed overlay is decorative only and never intercepts touch, scroll, or invitation controls.
  const butterflyLayer = document.getElementById('butterflyLayer');
  let butterflyTimer = null;
  const activeButterflies = new Set();
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function startButterflies(){
    if(prefersReducedMotion || !butterflyLayer) return;
    butterflyLayer.classList.add('is-active');
    const schedule = () => {
      if(document.visibilityState === 'visible') spawnButterfly();
      const mobile = window.matchMedia('(max-width: 700px)').matches;
      butterflyTimer = window.setTimeout(schedule, (mobile ? 1800 : 1500) + Math.random() * (mobile ? 1100 : 1000));
    };
    spawnButterfly();
    butterflyTimer = window.setTimeout(schedule, 250 + Math.random()*350);
    startFlowerDrift();
  }
  function spawnButterfly(){
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    const maxActive = mobile ? 5 : 8;
    if(activeButterflies.size >= maxActive) return;

    // Keep both varieties clearly represented; gold appears slightly more often.
    const gold = Math.random() < .58;
    const fromLeft = Math.random() < .5;
    const el = document.createElement('div');
    el.className = 'flying-butterfly ' + (gold ? 'is-gold' : 'is-blue');
    const img = document.createElement('img');
    img.alt = ''; img.draggable = false;
    img.src = gold ? 'priya-assets/butterfly-gold.webp' : 'priya-assets/butterfly-blue.webp';
    // A butterfly entering from the right must face left, and vice versa.
    img.classList.add(fromLeft ? 'faces-right' : 'faces-left');
    el.appendChild(img);

    // More visible butterflies, with a fuller mix of medium and larger sprites.
    const size = mobile
      ? (Math.random() < .48 ? 22 + Math.random()*14 : 38 + Math.random()*14)
      : (Math.random() < .48 ? 30 + Math.random()*19 : 49 + Math.random()*20);
    el.style.setProperty('--butterfly-size', size.toFixed(0)+'px');

    const vw = window.innerWidth, vh = window.innerHeight;
    const startX = fromLeft ? -size-12 : vw+size+12;
    const endX = fromLeft ? vw+size+16 : -size-16;
    // Independently choose heights for each waypoint so flights wander over the whole viewport.
    const safeTop = Math.max(12, vh*.06), safeBottom = Math.max(safeTop+40, vh*.94-size);
    const randY = () => safeTop + Math.random()*(safeBottom-safeTop);
    const y0=randY(), y1=randY(), y2=randY(), y3=randY();
    const x1 = vw*(.18 + Math.random()*.18);
    const x2 = vw*(.55 + Math.random()*.2);
    const direction = fromLeft ? 1 : -1;
    const rot = () => (Math.random()-.5)*34;
    const duration = (mobile ? 10500 : 12500) + Math.random()*8500;
    el.style.opacity='0';
    butterflyLayer.appendChild(el); activeButterflies.add(el);

    const frames = [
      {transform:`translate3d(${startX}px,${y0}px,0) rotate(${direction*rot()}deg) scale(.82)`,opacity:0},
      {transform:`translate3d(${fromLeft?x1:vw-x1}px,${y1}px,0) rotate(${rot()}deg) scale(1)`,opacity:.9,offset:.27},
      {transform:`translate3d(${fromLeft?x2:vw-x2}px,${y2}px,0) rotate(${rot()}deg) scale(${.88+Math.random()*.28})`,opacity:.94,offset:.58},
      {transform:`translate3d(${fromLeft?vw*.84:vw*.16}px,${y3}px,0) rotate(${rot()}deg) scale(.94)`,opacity:.82,offset:.82},
      {transform:`translate3d(${endX}px,${randY()}px,0) rotate(${direction*rot()}deg) scale(.78)`,opacity:0}
    ];
    const animation = el.animate(frames,{duration,easing:'cubic-bezier(.42,0,.35,1)',fill:'forwards'});
    animation.onfinish = () => { activeButterflies.delete(el); el.remove(); };
  }



  // Rose petals are the main floral effect; tiny whole blossoms appear occasionally.
  const flowerLayer = document.getElementById('flowerLayer');
  let flowerTimer = null;
  const activeFlowers = new Set();
  function startFlowerDrift(){
    if(prefersReducedMotion || !flowerLayer) return;
    flowerLayer.classList.add('is-active');
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    const scheduleFlower = () => {
      if(document.visibilityState === 'visible') spawnFlower();
      flowerTimer = window.setTimeout(scheduleFlower, (mobile ? 1050 : 800) + Math.random()*(mobile ? 750 : 650));
    };
    for(let i=0;i<(mobile?2:3);i++) window.setTimeout(spawnFlower, i*240);
    flowerTimer = window.setTimeout(scheduleFlower, 260);
  }
  function spawnFlower(){
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    const cap = mobile ? 5 : 9;
    if(activeFlowers.size >= cap) return;
    const isBlossom = Math.random() < .20; // 80% petals, 20% tiny blossoms
    const el = document.createElement('span');
    el.className = 'floating-flower ' + (isBlossom ? 'is-blossom' : 'is-petal');
    const img = document.createElement('img'); img.alt=''; img.draggable=false;
    img.src = isBlossom ? 'priya-assets/mini-blossom.svg' : 'priya-assets/rose-petal.svg';
    el.appendChild(img);
    const size = isBlossom ? (mobile?10:13) + Math.random()*(mobile?8:10) : (mobile?7:9) + Math.random()*(mobile?9:12);
    el.style.setProperty('--flower-size', size.toFixed(1)+'px');
    const vw=window.innerWidth, vh=window.innerHeight;
    // Petals and blossoms always enter from above; only butterflies enter from the sides.
    const startX=Math.random()*Math.max(1,vw-size);
    const drift=(Math.random()-.5)*vw*.34;
    const x1=Math.max(-size,Math.min(vw, startX+drift*.35));
    const x2=Math.max(-size,Math.min(vw, startX-drift*.25));
    const endX=Math.max(-size,Math.min(vw, startX+drift));
    const duration=(mobile?8500:10500)+Math.random()*6500;
    const spin=()=>Math.random()*220-110;
    flowerLayer.appendChild(el); activeFlowers.add(el);
    const frames=[
      {transform:`translate3d(${startX}px,${-size-12}px,0) rotate(${spin()}deg)`,opacity:0},
      {transform:`translate3d(${x1}px,${vh*.30}px,0) rotate(${spin()}deg)`,opacity:.88,offset:.28},
      {transform:`translate3d(${x2}px,${vh*.66}px,0) rotate(${spin()}deg)`,opacity:.82,offset:.66},
      {transform:`translate3d(${endX}px,${vh+size+15}px,0) rotate(${spin()}deg)`,opacity:0}
    ];
    const anim=el.animate(frames,{duration,easing:'cubic-bezier(.35,.05,.55,.95)',fill:'forwards'});
    anim.onfinish=()=>{activeFlowers.delete(el);el.remove();};
  }

  function launchConfetti(){
    const layer=document.getElementById('confettiLayer');
    if(!layer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Keep the celebration vivid but lightweight on mobile: a compact two-wave burst.
    const rect=stage.getBoundingClientRect();
    const originX=rect.left+rect.width/2;
    const originY=rect.top+rect.height/2;
    const palette=['#b8863d','#e8c98e','#7b449c','#b68cd6','#f3e6ff','#d7a64e','#985ec2'];
    const fragmentCount=42;
    [0,170].forEach((delay)=>{
      for(let i=0;i<fragmentCount;i++){
        const el=document.createElement('i');
        const angle=(Math.PI*2*i/fragmentCount)+(Math.random()-.5)*.24;
        const speed=125+Math.random()*Math.min(window.innerWidth,window.innerHeight)*.38;
        const dx=Math.cos(angle)*speed;
        const dy=Math.sin(angle)*speed*.7;
        const drift=(Math.random()-.5)*90;
        const fall=window.innerHeight*(.35+Math.random()*.32);
        const spin=(Math.random()-.5)*1000;
        const w=4+Math.random()*5,h=6+Math.random()*9;
        el.style.cssText=`position:fixed;left:${originX}px;top:${originY}px;width:${w}px;height:${h}px;background:${palette[(Math.random()*palette.length)|0]};border-radius:${Math.random()>.55?'50%':'2px'};pointer-events:none;`;
        layer.appendChild(el);
        const animation=el.animate([
          {transform:'translate(-50%,-50%) scale(.5) rotate(0deg)',opacity:0},
          {transform:`translate(calc(-50% + ${dx*.42}px),calc(-50% + ${dy*.42}px)) scale(1) rotate(${spin*.4}deg)`,opacity:1,offset:.28},
          {transform:`translate(calc(-50% + ${dx+drift}px),calc(-50% + ${dy+fall}px)) rotate(${spin}deg)`,opacity:0}
        ],{duration:1900+Math.random()*650,delay,easing:'cubic-bezier(.16,.65,.3,1)',fill:'forwards'});
        animation.onfinish=()=>el.remove();
      }
    });
  }

  const target=new Date('2028-12-18T11:30:00+05:30').getTime();
  function updateCountdown(){let diff=Math.max(0,target-Date.now());const units=[86400000,3600000,60000,1000];const vals=units.map(u=>{const n=Math.floor(diff/u);diff-=n*u;return String(n).padStart(2,'0')});document.querySelectorAll('#countdown strong').forEach((el,i)=>el.textContent=vals[i]);if(target<=Date.now())document.querySelector('#countdown').innerHTML='<p class="section-subtitle">Today is our special day!</p>'}
  updateCountdown();setInterval(updateCountdown,1000);
})();
