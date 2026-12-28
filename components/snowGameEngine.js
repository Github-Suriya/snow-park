import snowmanHit from '../snowmanHit.cjs';
export function createSnowGameEngine({ bgCanvas, fgCanvas, ledgeEl, onStateChange }) {
  const bgCtx = bgCanvas.getContext('2d');
  const fgCtx = fgCanvas.getContext('2d');

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function seededRandom(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Bounded simulation pools for steady smooth performance
  const MAX_FLAKES = 260;
  const MAX_PARTICLES = 180;
  const MAX_STEP = 1 / 120; // sub-stepping prevents tunneling
  const MAX_FRAME_DT = 0.033;

  // Wind simulation: 'calm' | 'breeze' | 'gusty'
  let windMode = 'calm';
  let currentWindX = 0; // smooth current wind speed (px/s)
  let windTargetX = 0;
  let gustPhase = 0;
  let gustBurst = 0;
  let nextGustAt = 1.8;

  // Ambient falling snowflakes
  let flakes = [];
  let flurryBoost = 0;

  function targetFlakeCount() {
    const area = vw * vh;
    const base = Math.round(Math.max(48, Math.min(145, area / 14000)));
    return Math.min(MAX_FLAKES, Math.round(base * (1 + flurryBoost * 0.9)));
  }

  function createFlake(randomY) {
    const depth = Math.random();
    return {
      x: Math.random() * vw,
      y: randomY ? Math.random() * vh : -10 - Math.random() * 24,
      r: 0.55 + depth * 1.25,
      vy: 14 + depth * 24 + Math.random() * 6,
      vxBase: (Math.random() - 0.5) * 9,
      windFactor: 0.55 + depth * 0.72,
      swayAmp: 6 + depth * 13,
      swayFreq: 0.34 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.2 + depth * 0.62,
      soft: depth > 0.58,
    };
  }

  function initFlakes() {
    const count = targetFlakeCount();
    flakes = [];
    for (let i = 0; i < count; i++) flakes.push(createFlake(true));
  }

  function resizeCanvases() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    bgCanvas.width = Math.round(vw * dpr);
    bgCanvas.height = Math.round(vh * dpr);
    bgCanvas.style.width = `${vw}px`;
    bgCanvas.style.height = `${vh}px`;
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fgCanvas.width = Math.round(vw * dpr);
    fgCanvas.height = Math.round(vh * dpr);
    fgCanvas.style.width = `${vw}px`;
    fgCanvas.style.height = `${vh}px`;
    fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initFlakes();
  }

  // Fine matte powdery grain texture shared by drifts & snowballs
  let snowPattern = null;
  function buildSnowTexture() {
    const size = 128;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const ctx = off.getContext('2d');
    const rand = seededRandom(9081);

    ctx.fillStyle = '#F7FBFE';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 65; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 10;
      ctx.fillStyle =
        rand() > 0.48
          ? `rgba(255,255,255,${(0.18 + rand() * 0.22).toFixed(3)})`
          : `rgba(176,204,226,${(0.08 + rand() * 0.1).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 1200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 0.9;
      const pick = rand();
      ctx.fillStyle =
        pick > 0.58
          ? `rgba(255,255,255,${(0.45 + rand() * 0.35).toFixed(3)})`
          : pick < 0.28
            ? `rgba(148,182,208,${(0.18 + rand() * 0.16).toFixed(3)})`
            : `rgba(218,234,246,${(0.24 + rand() * 0.18).toFixed(3)})`;
      ctx.fillRect(x, y, r, r);
    }

    snowPattern = fgCtx.createPattern(off, 'repeat');
  }

  // Snow surfaces: center ledge + bottom ground bank
  const LEDGE_COLS = 132;
  const ledgeTargetH = new Float32Array(LEDGE_COLS);
  const ledgeH = new Float32Array(LEDGE_COLS);
  const ledgeFloorH = new Float32Array(LEDGE_COLS);
  const ledgeDrape = new Float32Array(LEDGE_COLS);
  const ledgeTargetDrape = new Float32Array(LEDGE_COLS);

  const BANK_COLS = 180;
  const bankTargetH = new Float32Array(BANK_COLS);
  const bankH = new Float32Array(BANK_COLS);
  const bankFloorH = new Float32Array(BANK_COLS);

  function buildProfiles(initialScale) {
    const r1 = seededRandom(20261224);
    const p1 = r1() * Math.PI * 2;
    const p2 = r1() * Math.PI * 2;

    for (let i = 0; i < LEDGE_COLS; i++) {
      const t = i / (LEDGE_COLS - 1);
      const edgeL = Math.min(1, t / 0.055);
      const edgeR = Math.min(1, (1 - t) / 0.055);
      const endCurve = Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(edgeL, edgeR), 2)));

      const drift =
        16.5 +
        Math.exp(-Math.pow((t - 0.14) / 0.13, 2)) * 9.5 +
        Math.exp(-Math.pow((t - 0.44) / 0.15, 2)) * 6.0 +
        Math.exp(-Math.pow((t - 0.78) / 0.16, 2)) * 11.0 -
        Math.exp(-Math.pow((t - 0.30) / 0.09, 2)) * 4.5 +
        Math.sin(t * Math.PI * 5.2 + p1) * 1.9 +
        Math.sin(t * Math.PI * 11.5 + p2) * 0.85;

      ledgeTargetH[i] = Math.max(0, drift * endCurve);
      ledgeFloorH[i] = Math.min(
        ledgeTargetH[i],
        (0.95 + Math.abs(Math.sin(t * Math.PI * 10.5 + p1)) * 1.4 + r1() * 0.5) *
          Math.max(0.35, endCurve)
      );

      const localStart = initialScale * (0.68 + 0.52 * Math.abs(Math.sin(t * Math.PI * 3.1 + p1)));
      ledgeH[i] = Math.max(ledgeFloorH[i], Math.min(ledgeTargetH[i] * 0.9, ledgeTargetH[i] * localStart));

      ledgeTargetDrape[i] = Math.max(
        2,
        6.8 + Math.sin(t * Math.PI * 4.8 + 0.5) * 2.0 + Math.sin(t * Math.PI * 10.2) * 0.8
      );
      ledgeDrape[i] = ledgeTargetDrape[i] * Math.min(1, 0.25 + 0.75 * (ledgeH[i] / Math.max(1, ledgeTargetH[i])));
    }

    const r2 = seededRandom(55109);
    const bp1 = r2() * Math.PI * 2;
    const bp2 = r2() * Math.PI * 2;
    for (let i = 0; i < BANK_COLS; i++) {
      const t = i / (BANK_COLS - 1);
      const bankMound =
        22.0 +
        Math.exp(-Math.pow((t - 0.11) / 0.15, 2)) * 16.0 +
        Math.exp(-Math.pow((t - 0.44) / 0.18, 2)) * 12.0 +
        Math.exp(-Math.pow((t - 0.85) / 0.17, 2)) * 19.0 -
        Math.exp(-Math.pow((t - 0.63) / 0.11, 2)) * 5.0 +
        Math.sin(t * Math.PI * 5.4 + bp1) * 2.8 +
        Math.sin(t * Math.PI * 12.1 + bp2) * 1.2;

      bankTargetH[i] = Math.max(10, bankMound);
      bankFloorH[i] =
        1.0 + Math.abs(Math.sin(t * Math.PI * 11.5 + bp1)) * 1.5 + r2() * 0.55;

      const localStart = initialScale * (0.62 + 0.58 * Math.abs(Math.sin(t * Math.PI * 3.4 + bp1)));
      bankH[i] = Math.max(bankFloorH[i], Math.min(bankTargetH[i] * 0.9, bankTargetH[i] * localStart));
    }
  }

  function getLedgeBounds() {
    const rect = ledgeEl.getBoundingClientRect();
    const left = rect.left - 3;
    const right = rect.right + 3;
    return {
      left,
      right,
      width: Math.max(80, right - left),
      topY: rect.top + 6,
      bottomY: rect.bottom,
      rect,
    };
  }

  function getBankBounds() {
    return { left: 0, right: vw, width: vw, bottomY: vh };
  }

  // Entities
  let particles = [];
  let carrying = null; // hover-rolled new snowball
  let draggingBall = null; // existing placed ball being dragged/nudged
  let placedBalls = []; // physical 2D balls: { id, x, y, vx, vy, r, angle, omega, surface, grounded, seed, bounce }
  let snowmen = []; // { id, surface, xRatio, bottomR, headR, bounce, armTilt, scarfTailDir, seed }
  let nextId = 1;
  let icy=false; let enabled = true, outfit = {color:"#d84840",hat:2}, guests = [], strokes = [];
  function paint(ctx, lines) {
    ctx.save();
    ctx.lineWidth = 7;
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const {color,points} of lines) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for(const [x,y] of points) ctx.lineTo(x*vw,y*vh);
      ctx.stroke();
    }
    ctx.restore();
  }
  // { kind: 'ball' | 'snowman', id: number } | null
  let nearSnapTarget = null;

  let elapsedSec = 0;
  let celebrateUntil = 0;
  let celebrateKind = 2; // 2 or 3 for celebration hint
  let lastFlickTime = 0;
  let lastCrestTime = 0;
  let totalGrainsSpawned = 0;
  let totalClumpsSpawned = 0;
  let totalCollisions = 0;
  let lastSweepMeanVx = 0;
  let lastUiSnapshot = '';

  const pointer = { active: false, x: vw * 0.5, y: vh * 0.5, vx: 0, vy: 0, lastTime: 0 };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function getGroundYForSurface(surface) {
    return surface === 'ledge' ? getLedgeBounds().topY - 1.5 : vh - 3.5;
  }

  let moving=null;
  function view(){
    const {left,width,topY}=getLedgeBounds()
    return {left,width,top:topY,w:vw,h:vh}
  }
  function snowmanAt(x,y,pad=7){
    if(!snowmen.length)return
    const screen=view()
    return snowmen.findLast(sm=>snowmanHit(sm,screen,x,y,pad))
  }
  function grabMan(x,y){
    if(carrying||draggingBall)return false
    const sm=snowmanAt(x,y,11)
    if(!sm)return false
    const base=computeSnowmanBase(sm)
    moving={sm,base,dx:base.x-x,dy:base.y-y}
    loose=0
    fgCanvas.style.cursor='grabbing'
    return true
  }
  function releaseMan(){
    if(!moving)return
    const {sm,base}=moving
    const b=getLedgeBounds()
    const ledge=base.x>=b.left&&base.x<=b.right&&base.y<(b.topY+vh)/2
    sm.surface=ledge?'ledge':'bank'
    sm.xRatio=ledge?clamp((base.x-b.left)/b.width,.055,.945):clamp(base.x/vw,.04,.96)
    sm.bounce=.65
    moving=null
    pointer.active=false
    fgCanvas.style.cursor=''
    emitUiState(true)
  }
  function shatter(sm,own=true){
    if(!sm)return false
    const {base,headY}=getSnowmanLayout(sm)
    if(own){
      if(moving?.sm===sm)moving=null
      snowmen=snowmen.filter(m=>m!==sm)
      if(nearSnapTarget?.id===sm.id)nearSnapTarget=null
      celebrateUntil=0
      emitUiState(true)
    }
    for(let k=0;k<42;k++){
      spawnFlickParticle(base.x+(Math.random()-.5)*sm.bottomR,headY+Math.random()*(base.y-headY),
      (Math.random()-.5)*420,-80-Math.random()*190,k%2===0,base.y)
    }
    return true
  }
  function computeSnowmanBase(sm) {
    if(sm===moving?.sm)return moving.base;
    if (sm.surface === 'ledge') {
      const b = getLedgeBounds();
      return { x: b.left + sm.xRatio * b.width, y: b.topY - 1.5 };
    }
    return { x: sm.xRatio * vw, y: vh - 3.5 };
  }

  // Keep balls & snowmen safely grounded inside viewport bounds on resize
  let lastLedge = null;
  function handleResize() {
    const prevW = vw || 1;
    const prevLedge = lastLedge || getLedgeBounds();
    resizeCanvases();
    const nextLedge = getLedgeBounds();

    for (let i = 0; i < placedBalls.length; i++) {
      const b = placedBalls[i];
      if (b.surface === 'ledge' && prevLedge.width > 0) {
        const rel = clamp((b.x - prevLedge.left) / prevLedge.width, 0.04, 0.96);
        b.x = nextLedge.left + rel * nextLedge.width;
        b.y = nextLedge.topY - 1.5 - b.r * 0.88;
      } else {
        b.x = clamp((b.x / prevW) * vw, b.r + 4, vw - b.r - 4);
        if (b.grounded && b.surface === 'bank') {
          b.y = vh - 3.5 - b.r * 0.88;
        } else {
          b.y = clamp(b.y, b.r + 4, vh - 3.5 - b.r * 0.88);
        }
      }
    }

    lastLedge = nextLedge;
  }

  function getSnowmanLayout(sm) {
    const base = computeSnowmanBase(sm);
    if (sm.tier === 3) {
      const bR = sm.bottomR;
      const mR = sm.midR;
      const hR = sm.headR;
      const bottomY = base.y - bR * 0.86;
      const midY = bottomY - bR * 0.72 - mR * 0.68;
      const headY = midY - mR * 0.72 - hR * 0.68;
      return { base, bR, mR, hR, bottomY, midY, headY, topY: headY, topR: hR };
    }
    const bR = sm.bottomR;
    const hR = sm.headR;
    const bottomY = base.y - bR * 0.86;
    const headY = bottomY - bR * 0.72 - hR * 0.68;
    return { base, bR, mR: 0, hR, bottomY, midY: bottomY, headY, topY: headY, topR: hR };
  }

  function getPhase() {
    if (elapsedSec < celebrateUntil) {
      return celebrateKind === 3 ? 'snowman-three-made' : 'snowman-made';
    }
    if (draggingBall) {
      if (nearSnapTarget) {
        return nearSnapTarget.kind === 'snowman' ? 'snap-third-ready' : 'snap-ready';
      }
      return 'dragging-ball';
    }
    if (carrying && carrying.r >= 8) {
      if (nearSnapTarget) {
        return nearSnapTarget.kind === 'snowman' ? 'snap-third-ready' : 'snap-ready';
      }
      if (placedBalls.length > 0 || snowmen.some((s) => s.tier === 2)) {
        return 'carrying-second';
      }
      return 'carrying-first';
    }
    if (placedBalls.length > 0) return 'need-second';
    if (snowmen.some((s) => s.tier === 2)) return 'can-add-third';
    return 'start';
  }

  function emitUiState(force) {
    const phase = getPhase();
    const snapKey = nearSnapTarget ? `${nearSnapTarget.kind}:${nearSnapTarget.id}` : '';
    const snap = `${phase}|${placedBalls.length}|${snowmen.length}|${carrying ? Math.round(carrying.r) : 0}|${flurryBoost}|${windMode}|${snapKey}`;
    if (!force && snap === lastUiSnapshot) return;
    lastUiSnapshot = snap;
    if (onStateChange) {
      onStateChange({
        phase,
        placedBalls: placedBalls.length,
        snowmenCount: snowmen.length,
        carryingRadius: carrying ? +carrying.r.toFixed(1) : 0,
        flurryOn: flurryBoost > 0,
        windMode,
        windSpeed: Math.round(currentWindX),
      });
    }
  }

  function spawnFlickParticle(x, y, vx, vy, isClump, floorY) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    const r = isClump ? 3.0 + Math.random() * 1.55 : 1.1 + Math.random() * 1.25;
    particles.push({
      x,
      y,
      vx,
      vy,
      r,
      isClump: !!isClump,
      alpha: isClump ? 0.94 : 0.88 + Math.random() * 0.12,
      life: 0,
      maxLife: isClump ? 0.95 + Math.random() * 0.48 : 0.78 + Math.random() * 0.42,
      gravity: isClump ? 560 + Math.random() * 130 : 450 + Math.random() * 115,
      windFactor: isClump ? 0.45 : 0.9,
      drag: isClump ? 0.986 : 0.974,
      floorY: floorY !== undefined ? floorY : vh - 2,
      settled: false,
      settledAt: 0,
    });
    totalGrainsSpawned++;
    if (isClump) totalClumpsSpawned++;
  }

  function depositOnArray(arr, targetArr, normX, amount, spreadCols) {
    const len = arr.length;
    if (normX < 0 || normX > 1) return;
    const idx = Math.round(normX * (len - 1));
    for (let k = -spreadCols; k <= spreadCols; k++) {
      const j = idx + k;
      if (j < 0 || j >= len) continue;
      const w = Math.cos((k / (spreadCols + 1)) * (Math.PI / 2));
      const room = Math.max(0, targetArr[j] * 1.05 - arr[j]);
      if (room > 0) arr[j] += Math.min(room, amount * w);
    }
  }

  // Snow is measured in screen-space area, independent of sampling density.
  const packed = Math.PI * .78;
  const minArea = packed * 8 ** 2;
  let loose = 0, lastPickup = -1, lastSurface = '';
  function brushSurface({x0,y0,x1,y1,left,width,cols,arr,floorArr,surfaceName,brushRadiusPx}) {
    const dx=x1-x0, dy=y1-y0;
    const floor=getGroundYForSurface(surfaceName);
    if(Math.abs(dx)<.1 || y1>floor+3 || x1<left || x1>left+width) return;
    const stepWidth=width/(cols-1);
    const index=clamp(Math.round((x1-left)/stepWidth),0,cols-1);
    if(y1<floor-arr[index]-1) return;
    if(lastSurface!==surfaceName || elapsedSec-lastPickup>.35) loose=0;
    let area=carrying ? packed*carrying.r**2 : loose;
    const initial=area;
    const steps=Math.ceil(Math.abs(dx)/3);
    const stride=Math.abs(dx)/steps;
    for(let k=1;k<=steps;k++){
      const x=x0+dx*k/steps, y=y0+dy*k/steps;
      if(x<left || x>left+width || y>floor+3) continue;
      const center=(x-left)/stepWidth;
      const c=Math.round(center);
      if(y<floor-arr[c]-1 || arr[c]-floorArr[c]<1.5)continue;
      const span=brushRadiusPx/stepWidth;
      for(let i=Math.max(0,Math.ceil(center-span));i<=Math.min(cols-1,center+span);i++){
        const depth=arr[i]-floorArr[i];
        if(depth<1.5 || y<floor-arr[i]-1) continue;
        const weight=Math.cos((i-center)/span*Math.PI*.5)**2;
        const cut=Math.min(depth*(1-Math.exp(-stride*weight*.14)),Math.max(0,packed*27**2-area)/stepWidth);
        arr[i]-=cut;
        area+=cut*stepWidth;
      }
    }
    if(area<=initial) return;
    lastSurface=surfaceName;lastPickup=elapsedSec;
    if(!carrying && area<minArea){loose=area;return}
    loose=0;
    const r=Math.sqrt(area/packed);
    if(!carrying) carrying={x:x1,y:floor-r,angle:0,rollSeed:Math.floor(Math.random()*9999),
      createdAt:elapsedSec,travelDist:0,squash:.04,drawR:5};
    carrying.r=r;
    if(elapsedSec-lastFlickTime>.045 && area-initial>8){
      lastFlickTime=elapsedSec;
      const v=clamp(dx*14,-130,130);
      lastSweepMeanVx=v;
      for(let j=0;j<Math.min(4,Math.ceil((area-initial)/45));j++)
        spawnFlickParticle(x1,floor-arr[index],v*(.4+Math.random()*.6),-45-Math.random()*70,Math.random()<.13,floor);
    }
  }

  // Reserve the powder for a whole shot before making a dent in the bank.
  function scoop(x, radius, consume) {
    const w=vw/(BANK_COLS-1), need=packed*radius**2;
    const parts=Array.from(bankH,(h,i)=>{
      const d=(i*w-x)/Math.max(44,vw*.105);
      return Math.max(0,h-bankFloorH[i]-1.5)*Math.max(0,1-d*d);
    });
    const available=parts.reduce((a,b)=>a+b,0)*w;
    if(available<need)return false;
    if(consume)parts.forEach((h,i)=>bankH[i]-=h*need/available);
    return true;
  }

  function findPlacedBallAt(x, y, pad) {
    const extra = pad || 8;
    for (let i = placedBalls.length - 1; i >= 0; i--) {
      const b = placedBalls[i];
      if (Math.hypot(x - b.x, y - b.y) <= b.r + extra) return b;
    }
    return null;
  }

  function findSnapTarget(x, y, r, excludeBallId) {
    let best = null;
    let bestDist = Infinity;

    // 1) Check single placed balls (1 -> 2 ball snowman)
    for (let i = 0; i < placedBalls.length; i++) {
      const b = placedBalls[i];
      if (b.id === excludeBallId) continue;
      const dist = Math.hypot(x - b.x, y - b.y);
      if (dist <= b.r + r + 36 && dist < bestDist) {
        best = { kind: 'ball', id: b.id, item: b };
        bestDist = dist;
      }
    }

    // 2) Check existing 2-ball snowmen (optional 2 -> 3 ball upgrade!)
    for (let i = 0; i < snowmen.length; i++) {
      const sm = snowmen[i];
      if (sm.tier !== 2) continue;
      const layout = getSnowmanLayout(sm);
      const targetY = layout.headY - layout.hR * 0.35;
      const dist = Math.hypot(x - layout.base.x, y - targetY);
      if (dist <= layout.hR + r + 42 && dist < bestDist) {
        best = { kind: 'snowman', id: sm.id, item: sm };
        bestDist = dist;
      }
    }

    return best;
  }

  function snapIntoSnowman(baseBall, topR, releaseY, topBallToRemove) {
    placedBalls = placedBalls.filter(
      (b) => b.id !== baseBall.id && (!topBallToRemove || b.id !== topBallToRemove.id)
    );

    const ledge = getLedgeBounds();
    const surface = baseBall.surface === 'ledge' ? 'ledge' : 'bank';
    const xRatio =
      surface === 'ledge'
        ? clamp((baseBall.x - ledge.left) / ledge.width, 0.055, 0.945)
        : clamp(baseBall.x / vw, 0.04, 0.96);

    const bottomR = Math.max(20, Math.max(baseBall.r, topR * 0.95));
    const headR = Math.max(14, Math.min(bottomR * 0.78, Math.max(14, Math.min(baseBall.r, topR))));

    const base = {
      x: surface === 'ledge' ? ledge.left + xRatio * ledge.width : xRatio * vw,
      y: surface === 'ledge' ? ledge.topY - 1.5 : vh - 3.5,
    };
    const restHeadY = base.y - bottomR * 0.86 - bottomR * 0.72 - headR * 0.68;
    const initialDrop = clamp((releaseY !== undefined ? releaseY - restHeadY : -36), -78, -16);

    const sm = {
      id: nextId++,
      tier: 2,
      surface,
      xRatio,
      bottomR,
      midR: 0,
      headR,
      bounce: 0.75,
      dropTier: 2,
      dropOffsetY: initialDrop,
      dropVy: 0,
      armTilt: (Math.random() - 0.5) * 0.24,
      scarfTailDir: Math.random() > 0.5 ? 1 : -1,
      seed: Math.floor(Math.random() * 9999),
      midSeed: Math.floor(Math.random() * 9999),
      headSeed: Math.floor(Math.random() * 9999),
    };
    Object.assign(sm,outfit); snowmen.push(sm);

    const burstY = base.y - bottomR * 1.45 - headR * 0.5;
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 70 + Math.random() * 90;
      spawnFlickParticle(
        base.x + Math.cos(ang) * headR * 0.55,
        burstY + Math.sin(ang) * headR * 0.35,
        Math.cos(ang) * spd + currentWindX * 0.25,
        Math.sin(ang) * spd - 60,
        k % 3 === 0,
        base.y
      );
    }

    carrying = null;
    draggingBall = null;
    nearSnapTarget = null;
    celebrateKind = 2;
    celebrateUntil = elapsedSec + 3.2;
    emitUiState(true);
    return sm;
  }

  // Upgrade an existing 2-ball snowman in place to a 3-ball snowman (does NOT increment counter!)
  function upgradeToThreeBallSnowman(sm, thirdR, releaseY, ballToRemove) {
    if (ballToRemove) {
      placedBalls = placedBalls.filter((b) => b.id !== ballToRemove.id);
    }

    // Ensure 3 clearly distinct, progressively sized balls: bottomR > midR > headR
    const bottomR = Math.max(24, sm.bottomR);
    const midR = clamp(sm.headR, bottomR * 0.68, bottomR * 0.80);
    const headR = clamp(Math.min(thirdR, midR * 0.78), 11.5, midR * 0.78);

    sm.tier = 3;
    sm.bottomR = bottomR;
    sm.midR = midR;
    sm.headR = headR;
    sm.midSeed = sm.headSeed || Math.floor(Math.random() * 9999);
    sm.headSeed = Math.floor(Math.random() * 9999);

    const layout = getSnowmanLayout(sm);
    const initialDrop = clamp((releaseY !== undefined ? releaseY - layout.headY : -44), -90, -20);
    sm.dropTier = 3;
    sm.dropOffsetY = initialDrop;
    sm.dropVy = 0;
    sm.bounce = 0.6;

    // Gentle snow puff where the 3rd ball settles onto the neck
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 65 + Math.random() * 88;
      spawnFlickParticle(
        layout.base.x + Math.cos(ang) * headR * 0.65,
        layout.headY + Math.sin(ang) * headR * 0.3,
        Math.cos(ang) * spd + currentWindX * 0.25,
        Math.sin(ang) * spd - 65,
        k % 3 === 0,
        layout.base.y
      );
    }

    carrying = null;
    draggingBall = null;
    nearSnapTarget = null;
    celebrateKind = 3;
    celebrateUntil = elapsedSec + 3.4;
    emitUiState(true);
    return sm;
  }

  function applySnap(snap, topR, releaseY, ballToRemove) {
    if (snap.kind === 'snowman') {
      return upgradeToThreeBallSnowman(snap.item, topR, releaseY, ballToRemove);
    }
    return snapIntoSnowman(snap.item, topR, releaseY, ballToRemove);
  }

  function placeCarryingAt(x, y, launchVx) {
    if (!carrying || carrying.r < 7.5) return false;
    const snap = findSnapTarget(x, y, carrying.r, null);
    if (snap) {
      applySnap(snap, carrying.r, carrying.y, null);
      return true;
    }

    const ledge = getLedgeBounds();
    const onLedge =
      x >= ledge.left + 8 &&
      x <= ledge.right - 8 &&
      y <= ledge.bottomY + 120;

    const r = carrying.r;
    const clampedX = clamp(x, r + 6, vw - r - 6);
    const groundY = onLedge ? ledge.topY - 1.5 : vh - 3.5;
    const ball = {
      id: nextId++,
      x: clampedX,
      y: Math.min(groundY - r * 0.88, Math.max(r + 8, onLedge ? groundY - r * 0.88 : Math.min(y, groundY - r * 0.88))),
      vx: clamp(launchVx || 0, -260, 260),
      vy: 0,
      r,
      angle: carrying.angle,
      omega: (launchVx || 0) / Math.max(8, r),
      surface: onLedge ? 'ledge' : 'bank',
      grounded: onLedge || Math.abs(y - (groundY - r * 0.88)) < 24,
      seed: carrying.rollSeed,
      bounce: 1.0,
    };
    placedBalls.push(ball);

    const floorY = ball.surface === 'ledge' ? ledge.topY - 1 : vh - 2;
    for (let k = 0; k < 6; k++) {
      const dir = k % 2 === 0 ? -1 : 1;
      spawnFlickParticle(
        ball.x + dir * ball.r * 0.45,
        floorY - 2,
        dir * (40 + Math.random() * 50) + currentWindX * 0.25,
        -(55 + Math.random() * 58),
        k < 2,
        floorY
      );
    }

    carrying = null;
    nearSnapTarget = null;
    emitUiState(true);
    return true;
  }

  function updateMove(x0, y0, x1, y1, vx, vy) {
    if(moving){
      moving.base={x:clamp(x1+moving.dx,moving.sm.bottomR,vw-moving.sm.bottomR),y:clamp(y1+moving.dy,80,vh-3)}
      return
    }
    // If dragging an existing placed snowball, move it physically (never sweep-spawn another ball!)
    if (draggingBall) {
      draggingBall.x = clamp(x1, draggingBall.r + 4, vw - draggingBall.r - 4);
      draggingBall.y = clamp(y1, draggingBall.r + 4, vh - 3.5 - draggingBall.r * 0.88);
      draggingBall.vx = clamp(vx * 0.65, -520, 520);
      draggingBall.vy = clamp(vy * 0.45, -360, 360);
      draggingBall.omega = draggingBall.vx / Math.max(10, draggingBall.r);
      draggingBall.angle += (x1 - x0) / Math.max(10, draggingBall.r);
      draggingBall.grounded = false;
      nearSnapTarget = findSnapTarget(draggingBall.x, draggingBall.y, draggingBall.r, draggingBall.id);
      emitUiState(false);
      return;
    }

    const ledge = getLedgeBounds();
    const bank = getBankBounds();
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const hoveringPlaced = !carrying && (snowmanAt(x1,y1,12)||findPlacedBallAt(x1, y1, 10));

    // Don't start rolling an accidental new ball when the user moves straight onto a placed ball to grab it
    if(!hoveringPlaced){
      const path={x0,y0,x1,y1};
      brushSurface({...path,left:ledge.left,width:ledge.width,cols:LEDGE_COLS,arr:ledgeH,floorArr:ledgeFloorH,surfaceName:'ledge',brushRadiusPx:17});
      brushSurface({...path,left:0,width:bank.width,cols:BANK_COLS,arr:bankH,floorArr:bankFloorH,surfaceName:'bank',brushRadiusPx:20});
    }
    if (carrying) {
      const onLedge=x1>=ledge.left && x1<=ledge.right && Math.abs(y1-ledge.topY)<30;
      carrying.groundedOn=onLedge?'ledge':y1>vh-42?'bank':null;
      carrying.targetX=x1;
      carrying.targetY=carrying.groundedOn?getGroundYForSurface(carrying.groundedOn)-carrying.r*.9:y1;
      carrying.travelDist+=dist;
      nearSnapTarget = findSnapTarget(x1, y1, carrying.r, null);
    } else {
      nearSnapTarget = null;
    }

    fgCanvas.style.cursor = hoveringPlaced ? 'grab' : '';
    emitUiState(false);
  }

  // Never trigger sweeping, rolling, placing, or dragging when interacting with HUD controls
  const isUiTarget = (target) =>
    target && target.closest && target.closest('.workshop, header, button, a, .hud, .instructions-strip');

  const onPointerMove = (e) => {
    if (!enabled) return;
    if (e.pointerType === 'touch') return;
    if (isUiTarget(e.target)) {
      pointer.active = false;
      fgCanvas.style.cursor = '';
      return;
    }
    const now = performance.now();
    if (!pointer.active) {
      pointer.active = true;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.lastTime = now;
      return;
    }
    const dt = Math.max(8, now - pointer.lastTime) / 1000;
    const vx = (e.clientX - pointer.x) / dt;
    const vy = (e.clientY - pointer.y) / dt;
    pointer.vx = vx;
    pointer.vy = vy;
    updateMove(pointer.x, pointer.y, e.clientX, e.clientY, vx, vy);
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.lastTime = now;
  };

  const onPointerDown = (e) => {
    if (!enabled) return;
    if (e.pointerType === 'touch' || isUiTarget(e.target)) return;
    pointer.active = true;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.vx = 0;
    pointer.vy = 0;
    pointer.lastTime = performance.now();

    if(grabMan(e.clientX,e.clientY))return;
    const hitBall = findPlacedBallAt(e.clientX, e.clientY, 10);

    // If clicking directly on an existing 2-ball snowman while carrying a rolled ball -> upgrade to 3-ball!
    if (carrying && carrying.r >= 8) {
      const snapCheck = findSnapTarget(e.clientX, e.clientY, carrying.r, null);
      if (snapCheck && snapCheck.kind === 'snowman') {
        applySnap(snapCheck, carrying.r, carrying.y, null);
        return;
      }
    }

    // Grab-vs-stack conflict fix:
    // If clicking directly on a placed ball and the carried ball is missing, small, or only
    // just began rolling while approaching the ball (< 0.35s or < 55px), GRAB the placed ball!
    if (hitBall) {
      const intentionalCarry =
        carrying &&
        carrying.r >= 11 &&
        carrying.travelDist >= 55 &&
        elapsedSec - carrying.createdAt >= 0.35;
      if (!intentionalCarry) {
        carrying = null;
        nearSnapTarget = null;
        draggingBall = hitBall;
        draggingBall.grounded = false;
        fgCanvas.style.cursor = 'grabbing';
        emitUiState(true);
        return;
      }
    }

    if (carrying && carrying.r >= 7.5) {
      placeCarryingAt(e.clientX, e.clientY, 0);
      return;
    }


  };

  const onPointerUp = () => {
    if(moving)return releaseMan();
    if (!enabled) return;
    if (!draggingBall) return;
    const ball = draggingBall;
    const snap = findSnapTarget(ball.x, ball.y, ball.r, ball.id);
    draggingBall = null;
    fgCanvas.style.cursor = '';
    if (snap) {
      applySnap(snap, ball.r, ball.y, ball);
    } else {
      ball.vx = clamp(pointer.vx * 0.55, -480, 480);
      ball.vy = clamp(pointer.vy * 0.3, -240, 120);
      ball.omega = ball.vx / Math.max(10, ball.r);
      nearSnapTarget = null;
      emitUiState(true);
    }
  };

  const onPointerLeave = () => {
    if (!enabled) return;
    if (draggingBall||moving) onPointerUp();
    pointer.active = false;
  };

  let touchSwept = false;
  let touchStartPos = { x: 0, y: 0 };

  const onTouchStart = (e) => {
    if (!enabled) return;
    if (!e.touches?.length || isUiTarget(e.target)) return;
    const t = e.touches[0];
    pointer.active = true;
    pointer.x = t.clientX;
    pointer.y = t.clientY;
    pointer.vx = 0;
    pointer.vy = 0;
    pointer.lastTime = performance.now();
    touchStartPos = { x: t.clientX, y: t.clientY };
    touchSwept = false;

    if(grabMan(t.clientX,t.clientY))return;
    const hitBall = findPlacedBallAt(t.clientX, t.clientY, 14);
    if (hitBall && (!carrying || carrying.r < 11 || carrying.travelDist < 55)) {
      carrying = null;
      nearSnapTarget = null;
      draggingBall = hitBall;
      draggingBall.grounded = false;
      emitUiState(true);
    }
  };

  const onTouchMove = (e) => {
    if (!enabled) return;
    if (!e.touches?.length || isUiTarget(e.target)) return;
    const t = e.touches[0];
    if (Math.hypot(t.clientX - touchStartPos.x, t.clientY - touchStartPos.y) > 8) {
      touchSwept = true;
    }
    if (e.cancelable) e.preventDefault();
    const now = performance.now();
    const dt = Math.max(8, now - pointer.lastTime) / 1000;
    const vx = (t.clientX - pointer.x) / dt;
    const vy = (t.clientY - pointer.y) / dt;
    pointer.vx = vx;
    pointer.vy = vy;
    updateMove(pointer.x, pointer.y, t.clientX, t.clientY, vx, vy);
    pointer.x = t.clientX;
    pointer.y = t.clientY;
    pointer.lastTime = now;
  };

  const onTouchEnd = () => {
    if(moving)return releaseMan();
    if (!enabled) return;
    if (draggingBall) {
      onPointerUp();
    } else if (!touchSwept && carrying && carrying.r >= 7.5) {
      placeCarryingAt(pointer.x, pointer.y, 0);
    } else if (carrying && nearSnapTarget !== null) {
      placeCarryingAt(pointer.x, pointer.y, 0);
    }
    pointer.active = false;
  };

  // Sub-stepped ball physics (momentum, friction, gravity off edge, ground collision, ball-to-ball collision)
  function stepBalls(dt) {
    const ledge = getLedgeBounds();
    const ledgeTopY = ledge.topY - 1.5;
    const groundTopY = vh - 3.5;
    const GRAVITY = 680;

    for (let i = 0; i < placedBalls.length; i++) {
      const b = placedBalls[i];
      b.bounce = Math.max(0, b.bounce - dt * 3.0);
      if (draggingBall && draggingBall.id === b.id) continue;

      const prevBottom = b.y + b.r * 0.88;

      // Wind gently pushes loose unstacked balls (stronger during gusts!)
      const windAccel =
        Math.abs(currentWindX) > 25
          ? currentWindX * (b.grounded ? 0.32 : 0.45) * (20 / Math.max(12, b.r))
          : 0;
      b.vx += windAccel * dt;

      if (!b.grounded) {
        b.vy += GRAVITY * dt;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Rotation tracks surface rolling or airborne tumble
      if (b.grounded) {
        b.omega = b.vx / Math.max(8, b.r);
      }
      b.angle += b.omega * dt;

      // Soft viewport wall collisions (never lose balls off-screen!)
      if (b.x - b.r < 2) {
        b.x = b.r + 2;
        b.vx = Math.abs(b.vx) * 0.38;
        b.omega = b.vx / Math.max(8, b.r);
      } else if (b.x + b.r > vw - 2) {
        b.x = vw - b.r - 2;
        b.vx = -Math.abs(b.vx) * 0.38;
        b.omega = b.vx / Math.max(8, b.r);
      }

      // Check ledge edge support & landing (anti-tunneling swept check)
      const overLedge = b.x >= ledge.left + 4 && b.x <= ledge.right - 4;
      const newBottom = b.y + b.r * 0.88;

      if (b.grounded && b.surface === 'ledge' && !overLedge) {
        // Rolled off the left or right edge of the ledge -> fall under gravity!
        b.grounded = false;
        b.surface = 'air';
      }

      if (!b.grounded && b.vy >= 0 && overLedge && prevBottom <= ledgeTopY + 8 && newBottom >= ledgeTopY) {
        b.y = ledgeTopY - b.r * 0.88;
        if (b.vy > 110) {
          spawnFlickParticle(b.x - 6, ledgeTopY - 2, -45 + currentWindX * 0.2, -75, false, ledgeTopY);
          spawnFlickParticle(b.x + 6, ledgeTopY - 2, 45 + currentWindX * 0.2, -70, true, ledgeTopY);
          b.bounce = Math.min(0.85, b.vy / 380);
          b.vy = -b.vy * 0.22;
        } else {
          b.vy = 0;
          b.grounded = true;
          b.surface = 'ledge';
        }
      } else if (newBottom >= groundTopY) {
        b.y = groundTopY - b.r * 0.88;
        if (b.vy > 105) {
          spawnFlickParticle(b.x - 8, groundTopY - 2, -55 + currentWindX * 0.2, -85, true, groundTopY);
          spawnFlickParticle(b.x + 8, groundTopY - 2, 55 + currentWindX * 0.2, -80, false, groundTopY);
          b.bounce = Math.min(0.95, b.vy / 360);
          b.vy = -b.vy * 0.24;
          b.vx *= 0.78;
        } else {
          b.vy = 0;
          b.grounded = true;
          b.surface = 'bank';
        }
      }

      // Surface snow friction vs air drag
      if (b.grounded) {
        const fric = Math.pow(icy && b.surface === 'bank' ? 0.72 : 0.14, dt);
        b.vx *= fric;
        if (Math.abs(b.vx) < 2.2) b.vx = 0;
      } else {
        b.vx *= Math.pow(0.82, dt);
      }
    }

    // Ball-to-ball collision & soft momentum transfer (prevents overlapping)
    for (let i = 0; i < placedBalls.length; i++) {
      for (let j = i + 1; j < placedBalls.length; j++) {
        const a = placedBalls[i];
        const b = placedBalls[j];
        if (
          (draggingBall && (draggingBall.id === a.id || draggingBall.id === b.id))
        ) {
          continue;
        }
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          b.x += nx * overlap;
          if (!a.grounded) a.y -= ny * overlap;
          if (!b.grounded) b.y += ny * overlap;

          const relVx = b.vx - a.vx;
          const relVy = b.vy - a.vy;
          const sepVel = relVx * nx + relVy * ny;
          if (sepVel < 0) {
            const impulse = -(1 + 0.32) * sepVel * 0.5;
            a.vx -= impulse * nx;
            b.vx += impulse * nx;
            a.omega = a.vx / Math.max(8, a.r);
            b.omega = b.vx / Math.max(8, b.r);
            totalCollisions++;
          }
        }
      }
    }
  }

  function updateWind(dt) {
    gustPhase += dt;
    if (windMode === 'calm') {
      windTargetX = Math.sin(gustPhase * 0.45) * 6;
    } else if (windMode === 'breeze') {
      windTargetX = 68 + Math.sin(gustPhase * 0.9) * 18;
    } else {
      // Dynamic pulsing gusts sweeping sideways with natural lulls
      if (elapsedSec >= nextGustAt) {
        gustBurst = (Math.random() > 0.25 ? 1 : -0.7) * (150 + Math.random() * 115);
        nextGustAt = elapsedSec + 1.1 + Math.random() * 1.4;
      }
      gustBurst *= Math.pow(0.55, dt);
      windTargetX = 110 + Math.sin(gustPhase * 1.7) * 55 + gustBurst;
    }
    currentWindX += (windTargetX - currentWindX) * Math.min(1, dt * 3.2);

    // Occasional loose crest grains blown off snow mounds during breeze/gusts
    if (Math.abs(currentWindX) > 48 && elapsedSec - lastCrestTime > (windMode === 'gusty' ? 0.14 : 0.42)) {
      lastCrestTime = elapsedSec;
      const onLedge = Math.random() < 0.5;
      if (onLedge) {
        const l = getLedgeBounds();
        const col = Math.floor(Math.random() * LEDGE_COLS);
        if (ledgeH[col] > 6) {
          const x = l.left + (col / (LEDGE_COLS - 1)) * l.width;
          const y = l.topY - ledgeH[col] + 1;
          spawnFlickParticle(x, y, currentWindX * (0.75 + Math.random() * 0.4), -(22 + Math.random() * 38), false, l.topY - 1);
          ledgeH[col] = Math.max(ledgeFloorH[col], ledgeH[col] - 0.12);
        }
      } else {
        const col = Math.floor(Math.random() * BANK_COLS);
        if (bankH[col] > 7) {
          const x = (col / (BANK_COLS - 1)) * vw;
          const y = vh - bankH[col] + 1;
          spawnFlickParticle(x, y, currentWindX * (0.75 + Math.random() * 0.4), -(20 + Math.random() * 34), false, vh - 2);
          bankH[col] = Math.max(bankFloorH[col], bankH[col] - 0.1);
        }
      }
    }
  }

  function stepSimulation(dt) {
    elapsedSec += dt;
    updateWind(dt);

    const ledge = getLedgeBounds();
    const bank = getBankBounds();
    const desired = targetFlakeCount();
    if (flakes.length < desired && Math.random() < 0.35) flakes.push(createFlake(false));

    // Falling snow driven by wind & gravity
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const sway = Math.sin(elapsedSec * f.swayFreq + f.phase) * f.swayAmp;
      f.x += (f.vxBase + sway * 0.24 + currentWindX * f.windFactor) * dt;
      f.y += f.vy * (1 + flurryBoost * 0.58) * dt;

      // Wrap horizontally so wind never empties one side of the sky!
      if (f.x < -16) f.x += vw + 32;
      if (f.x > vw + 16) f.x -= vw + 32;

      if (
        f.x >= ledge.left &&
        f.x <= ledge.right &&
        Math.abs(f.y - (ledge.topY - 8)) < 5 &&
        Math.random() < 0.28
      ) {
        depositOnArray(ledgeH, ledgeTargetH, (f.x - ledge.left) / ledge.width, 0.22 + f.r * 0.14, 4);
        flakes[i] = createFlake(false);
        continue;
      }

      if (f.y >= bank.bottomY - 2) {
        depositOnArray(bankH, bankTargetH, f.x / bank.width, 0.22 + f.r * 0.14, 4);
        flakes[i] = createFlake(false);
      }
    }

    // Slow organic mound accumulation
    const rate = 0.012 + flurryBoost * 0.08;
    const dust = 0.14 * (1 + flurryBoost * 2.5);
    for (let i = 0; i < LEDGE_COLS; i++) {
      const def = ledgeTargetH[i] - ledgeH[i];
      if (def > 0) ledgeH[i] += Math.min(def, (def * rate + dust) * dt);
      const ratio = ledgeTargetH[i] > 0.1 ? Math.min(1.12, ledgeH[i] / ledgeTargetH[i]) : 0;
      const dTarget = ledgeTargetDrape[i] * (0.18 + 0.82 * Math.pow(Math.max(0, ratio), 0.78));
      ledgeDrape[i] += (dTarget - ledgeDrape[i]) * Math.min(1, dt * 8);
    }
    for (let i = 0; i < LEDGE_COLS - 1; i++) {
      const diff = ledgeH[i] - ledgeH[i + 1];
      if (Math.abs(diff) > 4.2) {
        const t = (diff - Math.sign(diff) * 4.2) * 0.06;
        ledgeH[i] -= t;
        ledgeH[i + 1] += t;
      }
    }

    for (let i = 0; i < BANK_COLS; i++) {
      const def = bankTargetH[i] - bankH[i];
      if (def > 0) bankH[i] += Math.min(def, (def * rate + dust * 1.05) * dt);
    }
    for (let i = 0; i < BANK_COLS - 1; i++) {
      const diff = bankH[i] - bankH[i + 1];
      if (Math.abs(diff) > 4.0) {
        const t = (diff - Math.sign(diff) * 4.0) * 0.06;
        bankH[i] -= t;
        bankH[i + 1] += t;
      }
    }

    // Smooth active carried ball follow
    if (carrying) {
      const follow = 1-Math.exp(-dt*29);
      carrying.drawR+=(carrying.r-carrying.drawR)*(1-Math.exp(-dt*18));
      if(carrying.groundedOn) carrying.angle+=(carrying.targetX-carrying.x)*follow/carrying.r;
      carrying.x += (carrying.targetX - carrying.x) * follow;
      carrying.y += (carrying.targetY - carrying.y) * follow;
      carrying.squash = Math.max(0, carrying.squash - dt * 1.6);
    }

    // Physical balls sub-stepped
    stepBalls(dt);

    // Animate snowmen settle drop & gentle body bounce
    for (let i = 0; i < snowmen.length; i++) {
      const sm = snowmen[i];
      if (sm.dropTier > 0) {
        sm.dropVy += 1180 * dt;
        sm.dropOffsetY += sm.dropVy * dt;
        if (sm.dropOffsetY >= 0) {
          sm.dropOffsetY = 0;
          if (Math.abs(sm.dropVy) > 120) {
            sm.dropVy = -sm.dropVy * 0.24;
            sm.bounce = Math.min(0.8, Math.abs(sm.dropVy) / 260);
          } else {
            sm.dropVy = 0;
            sm.dropTier = 0;
          }
        }
      }
      sm.bounce = Math.max(0, sm.bounce - dt * 2.6);
    }

    // Loose grains & clumps affected by wind + gravity + surface contact
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.settled) {
        p.settledAt += dt;
        if (p.settledAt > 0.36) particles.splice(i, 1);
        continue;
      }
      if (p.life >= p.maxLife || p.x < -36 || p.x > vw + 36) {
        particles.splice(i, 1);
        continue;
      }
      p.vx += (currentWindX * p.windFactor - p.vx * 0.35) * dt * 1.4;
      p.vy += p.gravity * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.vy > 0 && p.y >= p.floorY) {
        p.y = p.floorY;
        p.vx *= 0.22;
        p.vy = 0;
        p.settled = true;
      }
    }
  }

  function updatePhysics(totalDt) {
    let rem = Math.min(MAX_FRAME_DT, Math.max(0.001, totalDt));
    while (rem > 0) {
      const sub = Math.min(MAX_STEP, rem);
      stepSimulation(sub);
      rem -= sub;
    }
    emitUiState(false);
  }

  // Rendering helpers
  function traceMatteSnowballPath(ctx, r, seed) {
    const pts = 24;
    const p1 = (seed % 97) * 0.13;
    const p2 = ((seed * 7) % 89) * 0.17;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 3 + p1) * 0.022 + Math.sin(a * 5 + p2) * 0.015;
      const px = Math.cos(a) * r * wobble;
      const py = Math.sin(a) * r * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawMatteSnowball(ctx, cx, cy, r, angle, seed, squashAmount) {
    ctx.save();
    ctx.translate(cx, cy);
    const sq = squashAmount || 0;
    if (sq > 0.001) ctx.scale(1 + sq * 0.6, 1 - sq * 0.6);

    // Soft cool-blue contact shadow so white snowballs pop clearly on winter ground
    ctx.fillStyle = 'rgba(42, 86, 122, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.86, r * 0.82, Math.max(3, r * 0.2), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(angle || 0);
    traceMatteSnowballPath(ctx, r, seed || 17);
    ctx.fillStyle = '#F7FBFE';
    ctx.fill();

    ctx.save();
    ctx.clip();
    if (snowPattern) {
      ctx.fillStyle = snowPattern;
      ctx.fillRect(-r - 4, -r - 4, (r + 4) * 2, (r + 4) * 2);
    }
    ctx.fillStyle = 'rgba(138, 174, 202, 0.34)';
    ctx.beginPath();
    ctx.arc(r * 0.34, -r * 0.16, Math.max(1.5, r * 0.14), 0, Math.PI * 2);
    ctx.arc(-r * 0.30, r * 0.28, Math.max(1.3, r * 0.12), 0, Math.PI * 2);
    ctx.arc(r * 0.08, r * 0.44, Math.max(1.2, r * 0.1), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.34, Math.max(1.4, r * 0.13), 0, Math.PI * 2);
    ctx.arc(r * 0.22, r * 0.14, Math.max(1.2, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    ctx.save();
    traceMatteSnowballPath(ctx, r, seed || 17);
    ctx.clip();
    const shade = ctx.createLinearGradient(-r * 0.3, -r, r * 0.3, r);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    shade.addColorStop(0.55, 'rgba(235, 244, 252, 0)');
    shade.addColorStop(1, 'rgba(116, 152, 184, 0.34)');
    ctx.fillStyle = shade;
    ctx.fillRect(-r - 4, -r - 4, (r + 4) * 2, (r + 4) * 2);
    ctx.restore();

    // Crisp subtle storybook winter contour for legibility against pale hills
    traceMatteSnowballPath(ctx, r, seed || 17);
    ctx.strokeStyle = 'rgba(92, 134, 168, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.restore();
  }

  function drawSnowman(ctx, sm) {
    const layout = getSnowmanLayout(sm);
    const { base, bR, mR, hR, bottomY, midY, headY } = layout;
    const bounceWave = Math.sin(sm.bounce * Math.PI * 2.2) * sm.bounce * 0.09;

    const torsoY = sm.tier === 3 ? midY : bottomY;
    const torsoR = sm.tier === 3 ? mR : bR;
    const dropY = sm.dropTier === sm.tier ? sm.dropOffsetY : 0;
    const drawnHeadY = headY + dropY;

    ctx.save();
    ctx.translate(base.x, base.y);
    ctx.scale(1 - bounceWave, 1 + bounceWave);
    ctx.translate(-base.x, -base.y);

    // Twig arms sit on the torso ball (middle ball on 3-ball, bottom ball on 2-ball)
    ctx.strokeStyle = '#6E503B';
    ctx.lineWidth = Math.max(2, torsoR * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base.x - torsoR * 0.82, torsoY - torsoR * 0.12);
    ctx.lineTo(base.x - torsoR * 1.5, torsoY - torsoR * 0.6 + sm.armTilt * 10);
    ctx.moveTo(base.x - torsoR * 1.3, torsoY - torsoR * 0.44 + sm.armTilt * 7);
    ctx.lineTo(base.x - torsoR * 1.46, torsoY - torsoR * 0.72 + sm.armTilt * 10);
    ctx.moveTo(base.x + torsoR * 0.82, torsoY - torsoR * 0.12);
    ctx.lineTo(base.x + torsoR * 1.5, torsoY - torsoR * 0.6 - sm.armTilt * 10);
    ctx.moveTo(base.x + torsoR * 1.3, torsoY - torsoR * 0.44 - sm.armTilt * 7);
    ctx.lineTo(base.x + torsoR * 1.46, torsoY - torsoR * 0.72 - sm.armTilt * 10);
    ctx.stroke();

    // 1) Sturdy bottom ball
    drawMatteSnowball(ctx, base.x, bottomY, bR, 0.25, sm.seed, 0);

    // 2) For 3-ball snowmen: subtle coal buttons on bottom + distinct middle torso ball
    if (sm.tier === 3) {
      ctx.fillStyle = '#262626';
      ctx.beginPath();
      ctx.arc(base.x, bottomY - bR * 0.14, Math.max(1.6, bR * 0.085), 0, Math.PI * 2);
      ctx.arc(base.x, bottomY + bR * 0.22, Math.max(1.6, bR * 0.085), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(base.x, midY + mR * 0.78, mR * 0.72, mR * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      drawMatteSnowball(ctx, base.x, midY, mR, -0.1, sm.midSeed || sm.seed + 13, 0);
    }

    // 3 coal buttons on torso ball
    ctx.fillStyle = '#232323';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(base.x, torsoY - torsoR * 0.24 + i * torsoR * 0.28, Math.max(1.5, torsoR * 0.095), 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft matte contact shadow beneath head
    const headShadowScale = clamp(1 - Math.abs(dropY) / 90, 0.35, 1);
    ctx.fillStyle = `rgba(0,0,0,${(0.16 * headShadowScale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(base.x, headY + hR * 0.78, hR * 0.72 * headShadowScale, hR * 0.22 * headShadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wind-swaying rust-red scarf right beneath the head ball
    const scarfY = headY + hR * 0.74;
    const scarfW = hR * 1.84;
    const scarfH = Math.max(4.5, hR * 0.35);
    ctx.fillStyle = sm.color || '#B95744';
    ctx.beginPath();
    ctx.roundRect(base.x - scarfW * 0.5, scarfY - scarfH * 0.42, scarfW, scarfH, scarfH * 0.5);
    ctx.fill();

    ctx.save();
    const sway = clamp(currentWindX * 0.0024, -0.5, 0.5);
    const tailAnchorX = base.x + sm.scarfTailDir * hR * 0.36;
    ctx.translate(tailAnchorX, scarfY + scarfH * 0.1);
    ctx.rotate(-sway);
    ctx.fillStyle = sm.color || '#A64A38';
    ctx.beginPath();
    ctx.roundRect(-scarfH * 0.45, 0, scarfH * 0.9, hR * 0.9, 3);
    ctx.fill();
    ctx.restore();

    // Top head ball (animates smoothly settling down when newly added!)
    drawMatteSnowball(ctx, base.x, drawnHeadY, hR, -0.18, sm.headSeed || sm.seed + 31, 0);

    // Face on the TOP ball (coal eyes, carrot nose, pebble smile)
    const eyeY = drawnHeadY - hR * 0.18;
    const eyeOffX = hR * 0.33;
    if(sm.hat){
      ctx.save();
      ctx.translate(base.x, drawnHeadY);
      ctx.scale(hR,hR);
      ctx.fillStyle = sm.color;
      if(sm.hat===1){
        ctx.fillRect(-.65,-1.65,1.3,1);
        ctx.fillRect(-1,-.82,2,.2);
      } else {
        ctx.beginPath();ctx.arc(0,-.55,.88,Math.PI,2*Math.PI);ctx.fill();
        ctx.fillStyle='white';ctx.beginPath();ctx.arc(0,-1.5,.23,0,7);ctx.fill();
      }
      ctx.restore();
    }
    const eyeR = (elapsedSec + sm.seed) % 4 < .13 ? .35 : Math.max(1.6, hR * 0.13);
    ctx.fillStyle = '#202020';
    ctx.beginPath();
    ctx.arc(base.x - eyeOffX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(base.x + eyeOffX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#DC7B49';
    ctx.beginPath();
    ctx.moveTo(base.x, drawnHeadY - hR * 0.02);
    ctx.lineTo(base.x + hR * 0.68, drawnHeadY + hR * 0.12);
    ctx.lineTo(base.x, drawnHeadY + hR * 0.22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#262626';
    const smileR = Math.max(1.05, hR * 0.075);
    for (let i = -2; i <= 2; i++) {
      const sx = base.x + i * hR * 0.18;
      const sy = drawnHeadY + hR * 0.42 - Math.abs(i) * hR * 0.045;
      ctx.beginPath();
      ctx.arc(sx, sy, smileR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderSnowFill(ctx, left, width, topY, botY) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = snowPattern || '#F7FBFE';
    ctx.fillRect(left - 8, topY, width + 16, botY - topY);
    const g = ctx.createLinearGradient(0, topY, 0, botY);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.4, 'rgba(244,250,255,0.12)');
    g.addColorStop(0.82, 'rgba(164,196,220,0.28)');
    g.addColorStop(1, 'rgba(116,156,188,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(left - 8, topY, width + 16, botY - topY);
    ctx.restore();
  }

  function renderBg() {
    bgCtx.clearRect(0, 0, vw, vh);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (Math.abs(currentWindX) > 42) {
        const streakX = currentWindX * 0.025 * f.windFactor;
        bgCtx.strokeStyle = `rgba(255,255,255,${Math.min(0.95, f.alpha + 0.18).toFixed(3)})`;
        bgCtx.lineWidth = Math.max(1.2, f.r * 1.35);
        bgCtx.lineCap = 'round';
        bgCtx.beginPath();
        bgCtx.moveTo(f.x - streakX, f.y - 1.4);
        bgCtx.lineTo(f.x, f.y);
        bgCtx.stroke();
      } else if (f.soft && f.r > 1.0) {
        const g = bgCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.8);
        g.addColorStop(0, `rgba(255,255,255,${Math.min(0.98, f.alpha + 0.25).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        bgCtx.fillStyle = g;
        bgCtx.beginPath();
        bgCtx.arc(f.x, f.y, f.r * 1.8, 0, Math.PI * 2);
        bgCtx.fill();
      } else {
        bgCtx.fillStyle = `rgba(255,255,255,${Math.min(0.96, f.alpha + 0.22).toFixed(3)})`;
        bgCtx.beginPath();
        bgCtx.arc(f.x, f.y, f.r * 1.15, 0, Math.PI * 2);
        bgCtx.fill();
      }
    }
  }

  function renderLedgeSnow(ctx) {
    const ledge = getLedgeBounds();
    const colW = ledge.width / (LEDGE_COLS - 1);
    let maxH = 0;
    for (let i = 0; i < LEDGE_COLS; i++) if (ledgeH[i] > maxH) maxH = ledgeH[i];
    if (maxH < 0.35) return;

    const topPts = new Array(LEDGE_COLS);
    const botPts = new Array(LEDGE_COLS);
    for (let i = 0; i < LEDGE_COLS; i++) {
      const x = ledge.left + i * colW;
      topPts[i] = { x, y: ledge.topY - ledgeH[i] };
      botPts[i] = { x, y: ledge.topY + ledgeDrape[i] };
    }

    const meetY = ledge.topY + Math.min(6, 1 + Math.min(maxH, 20) * 0.25);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ledge.left, meetY);
    ctx.quadraticCurveTo(ledge.left - 1.5, (meetY + Math.min(meetY, topPts[2].y)) * 0.5, topPts[2].x, topPts[2].y);
    for (let i = 2; i < LEDGE_COLS - 3; i++) {
      ctx.quadraticCurveTo(topPts[i].x, topPts[i].y, (topPts[i].x + topPts[i + 1].x) * 0.5, (topPts[i].y + topPts[i + 1].y) * 0.5);
    }
    ctx.quadraticCurveTo(ledge.left + ledge.width + 1.5, (Math.min(meetY, topPts[LEDGE_COLS - 3].y) + meetY) * 0.5, ledge.left + ledge.width, meetY);
    for (let i = LEDGE_COLS - 3; i > 2; i--) {
      ctx.quadraticCurveTo(botPts[i].x, botPts[i].y, (botPts[i].x + botPts[i - 1].x) * 0.5, (botPts[i].y + botPts[i - 1].y) * 0.5);
    }
    ctx.quadraticCurveTo(ledge.left + colW, botPts[2].y, ledge.left, meetY);
    ctx.closePath();

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.34)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#E3E3E2';
    ctx.fill();
    ctx.restore();

    renderSnowFill(ctx, ledge.left, ledge.width, ledge.topY - maxH - 6, ledge.topY + 18);
    ctx.strokeStyle = 'rgba(98, 140, 174, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function renderBankSnow(ctx) {
    const bank = getBankBounds();
    const colW = bank.width / (BANK_COLS - 1);
    let maxH = 0;
    for (let i = 0; i < BANK_COLS; i++) if (bankH[i] > maxH) maxH = bankH[i];
    if (maxH < 0.35) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, bank.bottomY + 2);
    ctx.lineTo(0, bank.bottomY - bankH[0]);
    for (let i = 0; i < BANK_COLS - 1; i++) {
      const x0 = i * colW;
      const y0 = bank.bottomY - bankH[i];
      const x1 = (i + 1) * colW;
      const y1 = bank.bottomY - bankH[i + 1];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
    }
    ctx.lineTo(bank.right, bank.bottomY - bankH[BANK_COLS - 1]);
    ctx.lineTo(bank.right, bank.bottomY + 2);
    ctx.closePath();

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = -2;
    ctx.fillStyle = '#E3E3E2';
    ctx.fill();
    ctx.restore();

    renderSnowFill(ctx, 0, bank.width, bank.bottomY - maxH - 6, bank.bottomY + 4);
    ctx.strokeStyle = 'rgba(92, 134, 168, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function renderFg() {
    fgCtx.clearRect(0, 0, vw, vh);
    renderLedgeSnow(fgCtx);
    renderBankSnow(fgCtx);
    paint(fgCtx,strokes);
    for(const guest of guests){
      paint(fgCtx,guest.strokes);
      for(const sm of guest.snowmen) drawSnowman(fgCtx,sm);
      for(const b of guest.balls) drawMatteSnowball(fgCtx,b.x*vw,b.y*vh,b.r,0,b.seed,0);
    }

    if (moving) {
      const b = getLedgeBounds();
      const onLedge = moving.base.x >= b.left && moving.base.x <= b.right && moving.base.y < (b.topY + vh) / 2;
      const landX = onLedge
        ? b.left + clamp((moving.base.x - b.left) / b.width, 0.055, 0.945) * b.width
        : clamp(moving.base.x / vw, 0.04, 0.96) * vw;
      const landY = onLedge ? b.topY - 1.5 : vh - 3.5;
      fgCtx.save();
      fgCtx.strokeStyle = 'rgba(25, 77, 121, 0.55)';
      fgCtx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      fgCtx.lineWidth = 2;
      fgCtx.setLineDash([5, 4]);
      fgCtx.beginPath();
      fgCtx.ellipse(landX, landY, Math.max(16, moving.sm.bottomR * 0.95), 6, 0, 0, Math.PI * 2);
      fgCtx.fill();
      fgCtx.stroke();
      fgCtx.restore();
    }

    for (let i = 0; i < snowmen.length; i++) {
      const sm = snowmen[i];
      drawSnowman(fgCtx, sm);
      if ((carrying || draggingBall) && nearSnapTarget && nearSnapTarget.kind === 'snowman' && nearSnapTarget.id === sm.id) {
        const layout = getSnowmanLayout(sm);
        const pulse = 1 + Math.sin(elapsedSec * 7) * 0.08;
        fgCtx.save();
        fgCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        fgCtx.lineWidth = 5;
        fgCtx.beginPath();
        fgCtx.arc(layout.base.x, layout.headY - layout.hR * 0.6, (layout.hR * 0.8 + 12) * pulse, 0, Math.PI * 2);
        fgCtx.stroke();
        fgCtx.strokeStyle = '#EA6B2C';
        fgCtx.lineWidth = 2.8;
        fgCtx.setLineDash([6, 4]);
        fgCtx.beginPath();
        fgCtx.arc(layout.base.x, layout.headY - layout.hR * 0.6, (layout.hR * 0.8 + 12) * pulse, 0, Math.PI * 2);
        fgCtx.stroke();
        fgCtx.restore();
      }
    }

    for (let i = 0; i < placedBalls.length; i++) {
      const b = placedBalls[i];
      const bWave = Math.sin(b.bounce * Math.PI * 2.2) * b.bounce * 0.12;

      if ((carrying || draggingBall) && nearSnapTarget && nearSnapTarget.kind === 'ball' && nearSnapTarget.id === b.id) {
        const pulse = 1 + Math.sin(elapsedSec * 7) * 0.08;
        fgCtx.save();
        fgCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        fgCtx.lineWidth = 5;
        fgCtx.beginPath();
        fgCtx.arc(b.x, b.y - b.r * 0.55, (b.r + 12) * pulse, 0, Math.PI * 2);
        fgCtx.stroke();
        fgCtx.strokeStyle = '#EA6B2C';
        fgCtx.lineWidth = 2.8;
        fgCtx.setLineDash([6, 4]);
        fgCtx.beginPath();
        fgCtx.arc(b.x, b.y - b.r * 0.55, (b.r + 12) * pulse, 0, Math.PI * 2);
        fgCtx.stroke();
        fgCtx.restore();
      }

      fgCtx.save();
      fgCtx.translate(b.x, b.y + b.r * 0.85);
      fgCtx.scale(1 - bWave, 1 + bWave);
      fgCtx.translate(-b.x, -(b.y + b.r * 0.85));
      drawMatteSnowball(fgCtx, b.x, b.y, b.r, b.angle, b.seed, 0);
      fgCtx.restore();
    }

    if (carrying) {
      drawMatteSnowball(fgCtx, carrying.x, carrying.y, carrying.drawR, carrying.angle, carrying.rollSeed, carrying.squash);
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const fade = p.settled
        ? Math.max(0, 1 - p.settledAt / 0.36)
        : Math.pow(Math.max(0, 1 - p.life / p.maxLife), 0.75);
      const a = p.alpha * fade;
      if (a <= 0.03) continue;

      if (p.isClump) {
        const grad = fgCtx.createLinearGradient(p.x, p.y - p.r, p.x, p.y + p.r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${a.toFixed(3)})`);
        grad.addColorStop(1, `rgba(196, 220, 238, ${a.toFixed(3)})`);
        fgCtx.fillStyle = grad;
      } else {
        fgCtx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      }
      fgCtx.beginPath();
      fgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      fgCtx.fill();
      fgCtx.strokeStyle = `rgba(116, 156, 188, ${(a * 0.42).toFixed(3)})`;
      fgCtx.lineWidth = 0.75;
      fgCtx.stroke();
    }
  }

  let rafId = 0;
  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(MAX_FRAME_DT, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    updatePhysics(prefersReduced ? dt * 0.65 : dt);
    renderBg();
    renderFg();
    rafId = requestAnimationFrame(frame);
  }

  function reset() {
    moving=null;
    loose=0;pointer.active=false;
    strokes=[];
    carrying = null;
    draggingBall = null;
    placedBalls = [];
    snowmen = [];
    particles = [];
    nearSnapTarget = null;
    celebrateUntil = 0;
    celebrateKind = 2;
    totalGrainsSpawned = 0;
    totalClumpsSpawned = 0;
    totalCollisions = 0;
    buildProfiles(0.56);
    emitUiState(true);
  }

  function setWindMode(nextMode) {
    if (!['calm', 'breeze', 'gusty'].includes(nextMode)) return;
    windMode = nextMode;
    if (nextMode === 'gusty') {
      gustBurst = 195;
      nextGustAt = elapsedSec + 1.1;
    } else if (nextMode === 'calm') {
      gustBurst = 0;
    }
    emitUiState(true);
  }

  function toggleFlurry() {
    flurryBoost = flurryBoost > 0 ? 0 : 1;
    const desired = targetFlakeCount();
    while (flakes.length < desired) flakes.push(createFlake(false));
    if (flakes.length > desired) flakes.length = desired;
    emitUiState(true);
    return flurryBoost > 0;
  }

  resizeCanvases();
  lastLedge = getLedgeBounds();
  buildSnowTexture();
  buildProfiles(0.56);
  renderBg();
  renderFg();
  emitUiState(true);

  window.addEventListener('resize', handleResize);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchcancel',releaseMan);
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  rafId = requestAnimationFrame(frame);

  return {
    reset,
    setIce(active){icy=active;},
    scoop,
    view,
    smashAt(x,y){return shatter(snowmanAt(x,y,11))},
    smashId(id){return shatter(snowmen.find(m=>m.id===id))},
    burst(sm){if(sm)shatter(sm,false)},
    mode(active){
      if(!active)releaseMan();
      loose=0;
      enabled=active;
      if(!active) {pointer.active=false; carrying=draggingBall=nearSnapTarget=null; emitUiState(true);}
    },
    style(style,x,y){
      outfit=style;
      for(const sm of snowmen){
        const {base,headY,bR}=getSnowmanLayout(sm);
        if(Math.abs(x-base.x)<bR+14 && y>headY-bR && y<base.y+8){
          Object.assign(sm,style,{bounce:1});return true;
        }
      }
    },
    ink(stroke){strokes.push(stroke); if(strokes.length>80) strokes.shift();},
    undoInk(){strokes.pop();},
    drop(x,y){
      if(!scoop(x,16,true))return;
      placedBalls.push({id:nextId++,x,y,r:16,vx:-80,vy:0,angle:0,omega:-3,surface:'bank',grounded:false,seed:123,bounce:1});
      emitUiState(true);
    },
    visitors(list){guests=list;},
    snapshot(){
      return {snowmen, strokes, balls:placedBalls.map(b=>({...b,x:b.x/vw,y:b.y/vh}))};
    },
    restore(data){
      reset();
      strokes=data.strokes;
      snowmen=data.snowmen.map(sm=>({...sm,id:nextId++}));
      placedBalls=data.balls.map(b=>({...b,id:nextId++,x:b.x*vw,y:b.y*vh,grounded:false}));
      emitUiState(true);
    },
    setWindMode,
    toggleFlurry,
    fastForward(seconds) {
      const step = 0.025;
      const ticks = Math.max(1, Math.round(seconds / step));
      for (let i = 0; i < ticks; i++) updatePhysics(step);
      renderBg();
      renderFg();
    },
    getState() {
      let lSum = 0;
      for (let i = 0; i < LEDGE_COLS; i++) lSum += ledgeH[i];
      let bSum = 0;
      for (let i = 0; i < BANK_COLS; i++) bSum += bankH[i];
      let activeClumps = 0;
      for (let i = 0; i < particles.length; i++) if (particles[i].isClump) activeClumps++;
      return {
        visitorSnowmen:guests.reduce((n,g)=>n+g.snowmen.length,0),visitors: guests.length, phase: getPhase(),
        windMode,
        windSpeed: +currentWindX.toFixed(1),
        carryingRadius: carrying ? +carrying.r.toFixed(2) : 0,
        carryingAngle: carrying ? +carrying.angle.toFixed(2) : 0,
        dragging: !!draggingBall,
        placedBalls: placedBalls.length,
        snowmenCount: snowmen.length,
        nearSnapTarget,
        activeParticles: particles.length,
        activeClumps,
        totalGrainsSpawned,
        totalClumpsSpawned,
        totalCollisions,
        lastSweepMeanVx: +lastSweepMeanVx.toFixed(1),
        flakeCount: flakes.length,
        ledgeAvgH: +(lSum / LEDGE_COLS).toFixed(2),
        bankAvgH: +(bSum / BANK_COLS).toFixed(2),
        ledgeBounds: getLedgeBounds(),
        bankBounds: getBankBounds(),
        ballPositions: placedBalls.map((b) => ({
          id: b.id,
          surface: b.surface,
          grounded: b.grounded,
          r: +b.r.toFixed(1),
          x: +b.x.toFixed(1),
          y: +b.y.toFixed(1),
          vx: +b.vx.toFixed(1),
          vy: +b.vy.toFixed(1),
          angle: +b.angle.toFixed(2),
        })),
        snowmanPositions: snowmen.map((s) => {
          const layout = getSnowmanLayout(s);
          return {
            id: s.id,
            tier: s.tier,
            surface: s.surface,
            bottomR: +s.bottomR.toFixed(1),
            midR: s.tier === 3 ? +s.midR.toFixed(1) : 0,
            headR: +s.headR.toFixed(1),
            dropTier: s.dropTier,
            dropOffsetY: +s.dropOffsetY.toFixed(1),
            x: +layout.base.x.toFixed(1),
            y: +layout.base.y.toFixed(1),
            headY: +layout.headY.toFixed(1),
          };
        }),
      };
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchcancel',releaseMan);
      window.removeEventListener('touchend', onTouchEnd);
    },
  };
}


