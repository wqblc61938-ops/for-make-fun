'use strict';
/* Physics Sandbox — original cellular-automata + rigid-body toy.
   No network, no dependencies. Grid particles + rigid boxes/balls. */

// ---------- Grid materials ----------
const EMPTY=0, WALL=1, SAND=2, WATER=3, WOOD=4, STONE=5, FIRE=6, SMOKE=7, OIL=8;
const NAMES={sand:SAND,water:WATER,oil:OIL,fire:FIRE,wood:WOOD,stone:STONE,wall:WALL,smoke:SMOKE};
const COLORS={
  [SAND]:['#e8c766','#dcb84a','#f2d67c'], [WATER]:['#2f7fe0','#2a6fc4','#3f8df0'],
  [OIL]:['#5b4326','#4c371f','#6d532f'], [WOOD]:['#8a5a2b','#7a4e24','#9c6a35'],
  [STONE]:['#8d939e','#7c828d','#a0a6b1'], [WALL]:['#b0492f','#9c3f27','#c2573a'],
  [FIRE]:['#ff7a1a','#ffb01a','#ff4d00'], [SMOKE]:['#6b7280','#5b6270','#7d8494'],
};
const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const CELL=4, GW=canvas.width/CELL, GH=canvas.height/CELL; // 240 x 150
let grid=new Uint8Array(GW*GH);
let life=new Uint8Array(GW*GH); // lifetime for fire/smoke
const idx=(x,y)=>y*GW+x;
const inB=(x,y)=>x>=0&&x<GW&&y>=0&&y<GH;
const get=(x,y)=>inB(x,y)?grid[idx(x,y)]:WALL;
const set=(x,y,v)=>{ if(inB(x,y)){ grid[idx(x,y)]=v; } };
function swap(x1,y1,x2,y2){ const a=idx(x1,y1),b=idx(x2,y2); [grid[a],grid[b]]=[grid[b],grid[a]]; [life[a],life[b]]=[life[b],life[a]]; }
const rnd=(n)=>Math.floor(Math.random()*n);

// ---------- Rigid bodies ----------
const bodies=[]; // {kind:'box'|'ball',x,y,vx,vy,w,h,r,angle,va,color}
const PALETTE=['#ef476f','#ffd166','#06d6a0','#118ab2','#9b5de5','#f15bb5'];
function spawnBody(kind,x,y){
  const color=PALETTE[rnd(PALETTE.length)];
  if(kind==='ball') bodies.push({kind,x,y,vx:(Math.random()-0.5)*2,vy:0,r:14+Math.random()*10,angle:0,va:0,color});
  else bodies.push({kind,x,y,vx:(Math.random()-0.5)*2,vy:0,w:30+Math.random()*22,h:24+Math.random()*18,angle:0,va:0,color});
}
function stepBodies(g){
  for(const b of bodies){
    if(grabbed===b) continue;
    b.vy+=g*0.35; b.vx*=0.999; b.vy*=0.999;
    b.x+=b.vx; b.y+=b.vy; b.angle+=b.va; b.va*=0.98;
    const rx=b.kind==='ball'?b.r:b.w/2, ry=b.kind==='ball'?b.r:b.h/2;
    // walls / floor with bounce + friction
    if(b.y+ry>canvas.height){ b.y=canvas.height-ry; b.vy*=-0.45; b.vx*=0.82; b.va=b.vx*0.01; if(Math.abs(b.vy)<0.4)b.vy=0; }
    if(b.y-ry<0){ b.y=ry; b.vy*=-0.45; }
    if(b.x-rx<0){ b.x=rx; b.vx*=-0.55; }
    if(b.x+rx>canvas.width){ b.x=canvas.width-rx; b.vx*=-0.55; }
    // collide with solid particles (wall/wood/stone): sample below
    const gx=Math.floor(b.x/CELL), gy=Math.floor((b.y+ry+2)/CELL);
    const below=get(gx,gy);
    if(below===WALL||below===WOOD||below===STONE){ b.vy=Math.min(b.vy,0)*-0.3; b.vx*=0.9; b.y-=1; }
    // splash particles aside
    if(below===WATER||below===OIL||below===SAND){ b.vy*=0.94; b.vx*=0.97; }
  }
  // pairwise (circle approximation) — restitution + friction
  for(let i=0;i<bodies.length;i++) for(let j=i+1;j<bodies.length;j++){
    const a=bodies[i],c=bodies[j];
    const ra=a.kind==='ball'?a.r:a.w/2, rc=c.kind==='ball'?c.r:c.w/2;
    const dx=c.x-a.x, dy=c.y-a.y, d=Math.hypot(dx,dy), min=ra+rc;
    if(d>0&&d<min){ const nx=dx/d,ny=dy/d,ov=(min-d)/2; a.x-=nx*ov; a.y-=ny*ov; c.x+=nx*ov; c.y+=ny*ov;
      const rvx=c.vx-a.vx, rvy=c.vy-a.vy, vn=rvx*nx+rvy*ny;
      if(vn<0){ const imp=-(1+0.5)*vn/2; a.vx-=imp*nx; a.vy-=imp*ny; c.vx+=imp*nx; c.vy+=imp*ny; } }
  }
}

// ---------- Particle simulation ----------
function stepParticles(){
  // bottom-up for falling materials, random horizontal order to avoid bias
  for(let y=GH-1;y>=0;y--){
    const dir=Math.random()<0.5?1:-1;
    for(let xi=0;xi<GW;xi++){
      const x=dir===1?xi:GW-1-xi;
      const v=get(x,y); if(v===EMPTY||v===WALL||v===WOOD) continue;
      if(v===SAND||v===STONE){
        const maxFall=v===STONE?1:1;
        if(get(x,y+1)===EMPTY||get(x,y+1)===WATER||get(x,y+1)===OIL||get(x,y+1)===FIRE){ swap(x,y,x,y+1); }
        else { const d=Math.random()<0.5?-1:1;
          if((get(x+d,y+1)===EMPTY||get(x+d,y+1)===WATER)&&get(x+d,y)===EMPTY) swap(x,y,x+d,y+1); }
        void maxFall;
      } else if(v===WATER||v===OIL){
        if(get(x,y+1)===EMPTY||(v===OIL&&get(x,y+1)===WATER)){ swap(x,y,x,y+1); }
        else { const d=Math.random()<0.5?-1:1;
          if(get(x+d,y+1)===EMPTY&&get(x+d,y)===EMPTY) swap(x,y,x+d,y+1);
          else { // flow sideways up to 3 cells
            for(let s=1;s<=3;s++){ if(get(x+d*s,y)!==EMPTY) break; if(s===3||get(x+d*(s+1),y)!==EMPTY){ if(get(x+d,y)===EMPTY) swap(x,y,x+d,y); } }
          } }
      } else if(v===FIRE){
        const i=idx(x,y); life[i]--;
        if(life[i]<=0){ set(x,y,Math.random()<0.25?SMOKE:EMPTY); if(get(x,y)===SMOKE) life[idx(x,y)]=40+rnd(60); continue; }
        // ignite neighbours
        for(const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1]]){ const n=get(x+dx,y+dy);
          if((n===WOOD&&Math.random()<0.06)||(n===OIL&&Math.random()<0.25)){ set(x+dx,y+dy,FIRE); life[idx(x+dx,y+dy)]=30+rnd(50); } }
        if(get(x,y-1)===EMPTY&&Math.random()<0.6) swap(x,y,x,y-1);
      } else if(v===SMOKE){
        const i=idx(x,y); life[i]--;
        if(life[i]<=0){ set(x,y,EMPTY); continue; }
        if(get(x,y-1)===EMPTY) swap(x,y,x,y-1);
        else { const d=Math.random()<0.5?-1:1; if(get(x+d,y-1)===EMPTY) swap(x,y,x+d,y-1); }
      }
    }
  }
}

// ---------- Rendering ----------
const off=document.createElement('canvas'); off.width=GW; off.height=GH;
const offCtx=off.getContext('2d'); const img=offCtx.createImageData(GW,GH);
function render(){
  const d=img.data;
  for(let i=0;i<grid.length;i++){ const v=grid[i]; const o=i*4;
    if(v===EMPTY){ d[o]=10; d[o+1]=13; d[o+2]=19; d[o+3]=255; continue; }
    const c=COLORS[v][ (i*2654435761>>>8)%3 ]; // stable pseudo-variation per cell
    d[o]=parseInt(c.slice(1,3),16); d[o+1]=parseInt(c.slice(3,5),16); d[o+2]=parseInt(c.slice(5,7),16); d[o+3]=255; }
  offCtx.putImageData(img,0,0);
  ctx.imageSmoothingEnabled=false; ctx.drawImage(off,0,0,canvas.width,canvas.height);
  for(const b of bodies){ ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(b.angle); ctx.fillStyle=b.color; ctx.strokeStyle='rgba(0,0,0,.4)';
    if(b.kind==='ball'){ ctx.beginPath(); ctx.arc(0,0,b.r,0,Math.PI*2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(b.r,0); ctx.stroke(); }
    else { ctx.fillRect(-b.w/2,-b.h/2,b.w,b.h); ctx.strokeRect(-b.w/2,-b.h/2,b.w,b.h); }
    ctx.restore(); }
}

// ---------- Input / tools ----------
let tool='sand', brush=6, gravityScale=1, paused=false, mouseDown=false, grabbed=null, lastMouse=null;
function canvasPos(e){ const r=canvas.getBoundingClientRect(); return { x:(e.clientX-r.left)*canvas.width/r.width, y:(e.clientY-r.top)*canvas.height/r.height }; }
function paint(x,y){
  const gx=Math.floor(x/CELL), gy=Math.floor(y/CELL);
  if(tool==='box'||tool==='ball'){ spawnBody(tool,x,y); return; }
  for(let dy=-brush;dy<=brush;dy++) for(let dx=-brush;dx<=brush;dx++){
    if(dx*dx+dy*dy>brush*brush) continue; const px=gx+dx, py=gy+dy; if(!inB(px,py)) continue;
    if(tool==='erase'){ set(px,py,EMPTY); continue; }
    const v=NAMES[tool]; if(v===undefined) continue;
    if(tool==='wall'||tool==='wood'||Math.random()<0.5){ if(get(px,py)===EMPTY||tool==='fire'){ set(px,py,v); if(v===FIRE) life[idx(px,py)]=30+rnd(60); if(v===SMOKE) life[idx(px,py)]=50+rnd(80); } }
  }
}
canvas.addEventListener('pointerdown',e=>{ const p=canvasPos(e); lastMouse=p;
  if(tool==='grab'){ grabbed=bodies.slice().reverse().find(b=>Math.hypot(b.x-p.x,b.y-p.y)<(b.kind==='ball'?b.r:b.w/2)+6)||null; }
  else { mouseDown=true; paint(p.x,p.y); }
  canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove',e=>{ const p=canvasPos(e);
  if(grabbed){ grabbed.vx=(p.x-lastMouse.x)*0.9; grabbed.vy=(p.y-lastMouse.y)*0.9; grabbed.x=p.x; grabbed.y=p.y; grabbed.va=grabbed.vx*0.005; }
  else if(mouseDown) paint(p.x,p.y);
  lastMouse=p; });
const release=()=>{ mouseDown=false; grabbed=null; };
canvas.addEventListener('pointerup',release); canvas.addEventListener('pointercancel',release);

document.querySelectorAll('[data-tool]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); tool=btn.dataset.tool; }));
const brushEl=document.getElementById('brush-size');
brushEl.addEventListener('input',()=>{ brush=+brushEl.value; document.getElementById('brush-size-val').textContent=brush; });
const gravEl=document.getElementById('gravity');
gravEl.addEventListener('input',()=>{ gravityScale=+gravEl.value/10; document.getElementById('gravity-val').textContent=gravityScale.toFixed(1)+'g'; });

function clearAll(){ grid=new Uint8Array(GW*GH); life=new Uint8Array(GW*GH); bodies.length=0; }
// border walls helper for presets
function frame(){ for(let x=0;x<GW;x++){ set(x,GH-1,WALL); set(x,GH-2,WALL);} for(let y=0;y<GH;y++){ set(0,y,WALL); set(GW-1,y,WALL);} }
function fillRect(gx,gy,w,h,v){ for(let y=gy;y<gy+h;y++) for(let x=gx;x<gx+w;x++) set(x,y,v); }
function disc(gx,gy,r,v){ for(let y=-r;y<=r;y++) for(let x=-r;x<=r;x++) if(x*x+y*y<=r*r) set(gx+x,gy+y,v); }

const presets={
  aquarium(){ clearAll(); frame(); fillRect(2,GH-45,GW-4,42,WATER); fillRect(2,GH-8,GW-4,5,SAND); disc(40,GH-14,6,STONE); disc(190,GH-12,8,STONE); fillRect(110,GH-30,3,26,WOOD); spawnBody('ball',300,120); spawnBody('box',650,100); },
  volcano(){ clearAll(); frame(); for(let i=0;i<70;i++){ fillRect(85+i,GH-3-i,70-i,1,STONE);} fillRect(118,GH-78,24,10,EMPTY); for(let i=0;i<300;i++) set(120+rnd(20),GH-80+rnd(8),FIRE), life[idx(120+rnd(20),GH-80)]=60;
    for(let i=0;i<400;i++) set(20+rnd(60),10+rnd(10),SAND); spawnBody('box',820,80); spawnBody('ball',860,60); },
  playground(){ clearAll(); frame(); for(let i=0;i<60;i++) set(20+i,40+i,WALL); for(let i=0;i<60;i++) set(170+i,100-i,WALL); fillRect(90,90,50,4,WOOD); fillRect(90,60,4,34,WOOD); fillRect(136,60,4,34,WOOD);
    for(let i=0;i<5;i++) spawnBody('ball',80+i*40,30); spawnBody('box',700,60); spawnBody('box',760,60); spawnBody('box',730,20); },
  rain(){ clearAll(); frame(); fillRect(30,GH-22,60,20,WOOD); fillRect(160,GH-16,50,14,WOOD); for(let i=0;i<700;i++) set(rnd(GW),rnd(20),WATER); for(let i=0;i<120;i++){ const x=35+rnd(50),y=GH-24-rnd(4); set(x,y,FIRE); life[idx(x,y)]=50+rnd(50);} },
};
document.getElementById('preset-aquarium').addEventListener('click',presets.aquarium);
document.getElementById('preset-volcano').addEventListener('click',presets.volcano);
document.getElementById('preset-playground').addEventListener('click',presets.playground);
document.getElementById('preset-rain').addEventListener('click',presets.rain);

const pauseBtn=document.getElementById('btn-pause');
function setPaused(p){ paused=p; pauseBtn.textContent=paused?'▶ Resume':'⏸ Pause'; document.getElementById('stat-state').textContent=paused?'Paused':'Running'; }
pauseBtn.addEventListener('click',()=>setPaused(!paused));
document.getElementById('btn-step').addEventListener('click',()=>{ stepParticles(); stepBodies(gravityScale); render(); });
document.getElementById('btn-clear').addEventListener('click',clearAll);
document.addEventListener('keydown',e=>{
  if(e.code==='Space'){ e.preventDefault(); setPaused(!paused); }
  else if(e.key==='c'||e.key==='C') clearAll();
  else if(e.key==='b'||e.key==='B') tool='box'; else if(e.key==='g'||e.key==='G') tool='grab';
  const mats=['sand','water','oil','fire','wood','stone','wall','smoke','erase']; const n=parseInt(e.key,10);
  if(n>=1&&n<=9) tool=mats[n-1];
});

// ---------- Main loop ----------
let frames=0,lastFpsT=performance.now();
function loop(now){
  if(!paused){ stepParticles(); stepParticles(); stepBodies(gravityScale); }
  render();
  frames++; if(now-lastFpsT>=500){ const fps=Math.round(frames*1000/(now-lastFpsT)); frames=0; lastFpsT=now;
    let count=0; for(let i=0;i<grid.length;i++) if(grid[i]!==EMPTY) count++;
    document.getElementById('stat-fps').textContent='FPS: '+fps;
    document.getElementById('stat-particles').textContent='Particles: '+count;
    document.getElementById('stat-bodies').textContent='Bodies: '+bodies.length; }
  requestAnimationFrame(loop);
}
presets.playground();
requestAnimationFrame(loop);
