(() => {
  const canvas = document.getElementById('arena');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  const prompt = $('prompt');
  const player = { x: -.43, z: -.08, vx: 0, vz: 0, angle: 0, spin: 1, color: '#50e7ef', accent: '#e6dc8a', name: 'NOVA PHOENIX', power: 78, attack: 72, defense: 64, stamina: 81, burst: 69, dash: 0, hit: 0 };
  const cpu = { x: .43, z: .08, vx: 0, vz: 0, angle: 0, spin: 1, color: '#ff536c', accent: '#ffd16c', name: 'IRON WYRM', power: 83, attack: 82, defense: 72, stamina: 78, burst: 75, dash: 0, hit: 0 };
  let W = 800, H = 420, dpr = 1, state = 'ready', elapsed = 0, lastFrame = 0, countdown = 0, toastTimer = 0;
  let wins = 3, losses = 1, buildNumber = 1, burstCooldown = 0, pointerTarget = null, soundOn = false, audioCtx = null;

  const progressionKey = 'spinshift-progress-v1';
  try {
    const saved = JSON.parse(localStorage.getItem(progressionKey));
    if (saved && Number.isInteger(saved.wins) && Number.isInteger(saved.losses)) {
      wins = saved.wins; losses = saved.losses; buildNumber = Number.isInteger(saved.buildNumber) ? saved.buildNumber : 1;
    }
  } catch (_) {}

  function rankFor(w, l) {
    const played = w + l;
    if (played >= 30 || w >= 25) return ['LEGEND', '✦', '#f6c768'];
    if (played >= 15 || w >= 12) return ['CONTENDER', '◆', '#ae79ff'];
    if (played >= 8 || w >= 6) return ['SPINNER', '✹', '#53e5ee'];
    return ['ROOKIE', '✦', '#d5b866'];
  }
  function updateProgression() {
    const [name, icon, color] = rankFor(wins, losses);
    const rank = document.querySelector('.rank');
    if (rank) { rank.innerHTML = `<span class="rank-icon">${icon}</span> ${name}`; rank.style.color = color; rank.title = `${wins} wins · ${losses} losses`; }
    $('wins').textContent = String(wins).padStart(2, '0');
    $('losses').textContent = String(losses).padStart(2, '0');
    $('buildId').textContent = '#' + String(buildNumber).padStart(4, '0');
    try { localStorage.setItem(progressionKey, JSON.stringify({ wins, losses, buildNumber })); } catch (_) {}
  }
  updateProgression();
  const keys = new Set(), particles = [];
  const rand = (min,max) => min + Math.random() * (max-min);
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize); resize();

  function arenaMetrics() { return { cx:W/2, cy:H*.55, rx:Math.min(W*.41,390), ry:Math.min(H*.37,150) }; }
  function screen(x,z,y=0) { const a=arenaMetrics(); return {x:a.cx+x*a.rx*.84, y:a.cy+z*a.ry*.84-y}; }
  function setToast(text, duration=0) { $('toast').textContent=text; $('toast').style.opacity='1'; toastTimer=duration; }
  function sound(freq=180, duration=.08, type='sine') {
    if (!soundOn) return;
    try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.type=type; o.frequency.value=freq; g.gain.value=.045; g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration); o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration); } catch (_) {}
  }
  $('soundToggle').addEventListener('click', e => { soundOn=!soundOn; e.currentTarget.style.color=soundOn?'#53e5ee':''; if(soundOn)sound(520,.1); });

  function drawArena() {
    const a=arenaMetrics(), {cx,cy,rx,ry}=a;
    ctx.clearRect(0,0,W,H);
    const glow=ctx.createRadialGradient(cx,cy,5,cx,cy,rx*1.15); glow.addColorStop(0,'#21354a');glow.addColorStop(.65,'#16283a');glow.addColorStop(1,'#0d1724');
    ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
    // Soft stadium lighting
    for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(cx,cy-ry*.77,rx*(.44+i*.115),ry*(.12+i*.025),0,0,Math.PI*2);ctx.strokeStyle=`rgba(97,190,213,${.035-i*.005})`;ctx.lineWidth=1;ctx.stroke();}
    // The outer steel bowl and bright machined lip
    ctx.beginPath();ctx.ellipse(cx,cy+9,rx*1.055,ry*1.08,0,0,Math.PI*2);ctx.fillStyle='#090f19';ctx.fill();
    ctx.beginPath();ctx.ellipse(cx,cy,rx*1.055,ry*1.08,0,0,Math.PI*2);ctx.fillStyle='#253849';ctx.fill();
    ctx.beginPath();ctx.ellipse(cx,cy-2,rx*1.015,ry*1.025,0,0,Math.PI*2);ctx.fillStyle='#101b29';ctx.fill();
    ctx.beginPath();ctx.ellipse(cx,cy-3,rx*.98,ry*.98,0,0,Math.PI*2);ctx.fillStyle='#1d3041';ctx.fill();
    const floor=ctx.createRadialGradient(cx,cy-ry*.25,2,cx,cy,rx);floor.addColorStop(0,'#162a3d');floor.addColorStop(.68,'#112236');floor.addColorStop(1,'#172a39');
    ctx.beginPath();ctx.ellipse(cx,cy-4,rx*.955,ry*.95,0,0,Math.PI*2);ctx.fillStyle=floor;ctx.fill();
    ctx.save();ctx.beginPath();ctx.ellipse(cx,cy-4,rx*.95,ry*.945,0,0,Math.PI*2);ctx.clip();
    // Arena floor radial lines and concentric machining
    for(let i=0;i<48;i++){const t=i*Math.PI*2/48;ctx.beginPath();ctx.moveTo(cx,cy-4);ctx.lineTo(cx+Math.cos(t)*rx*.91,cy-4+Math.sin(t)*ry*.91);ctx.strokeStyle=i%4===0?'rgba(111,175,196,.12)':'rgba(100,164,188,.045)';ctx.lineWidth=i%4===0?1:.7;ctx.stroke();}
    for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(cx,cy-4,rx*(.18+i*.15),ry*(.18+i*.15),0,0,Math.PI*2);ctx.strokeStyle=i===2?'rgba(84,212,220,.17)':'rgba(122,174,198,.09)';ctx.lineWidth=1;ctx.stroke();}
    ctx.beginPath();ctx.moveTo(cx-rx,cy-4);ctx.lineTo(cx+rx,cy-4);ctx.moveTo(cx,cy-ry);ctx.lineTo(cx,cy+ry);ctx.strokeStyle='rgba(106,185,205,.08)';ctx.stroke();
    // Center emblem
    ctx.beginPath();ctx.arc(cx,cy-4,rx*.105,0,Math.PI*2);ctx.fillStyle='#102235';ctx.fill();ctx.strokeStyle='rgba(82,218,225,.27)';ctx.lineWidth=1;ctx.stroke();
    ctx.save();ctx.translate(cx,cy-4);ctx.rotate(Math.PI/4);ctx.strokeStyle='rgba(94,225,229,.19)';ctx.strokeRect(-rx*.055,-rx*.055,rx*.11,rx*.11);ctx.restore();
    ctx.restore();
    // Polished outer rims
    ctx.beginPath();ctx.ellipse(cx,cy-2,rx*1.01,ry*1.016,0,Math.PI*1.02,Math.PI*1.98);ctx.strokeStyle='rgba(128,205,224,.54)';ctx.lineWidth=2;ctx.stroke();
    ctx.beginPath();ctx.ellipse(cx,cy-4,rx*.96,ry*.96,0,0,Math.PI*2);ctx.strokeStyle='rgba(110,186,207,.25)';ctx.lineWidth=1;ctx.stroke();
    // Insets around the arena rim
    for(let i=0;i<32;i++){const t=i*Math.PI*2/32;const x=cx+Math.cos(t)*rx*1.033,y=cy+Math.sin(t)*ry*1.055;ctx.beginPath();ctx.arc(x,y,1.4,0,Math.PI*2);ctx.fillStyle=i%4===0?'#5baebd':'#324b5c';ctx.fill();}
    // Arena wall banners at the back
    for(let s of [-1,1]){ctx.save();ctx.translate(cx+s*rx*.66,cy-ry*.62);ctx.rotate(s*-.14);ctx.fillStyle='#0d1723';ctx.fillRect(-28,-11,56,16);ctx.strokeStyle=s<0?'#4fe3ec':'#ff586f';ctx.globalAlpha=.65;ctx.strokeRect(-28,-11,56,16);ctx.fillStyle=s<0?'#6deaf0':'#ff7a89';ctx.font='8px DM Mono';ctx.textAlign='center';ctx.fillText(s<0?'S//S':'IRON',0,0);ctx.restore();}
  }
  function drawTop(b, isPlayer) {
    const p=screen(b.x,b.z,0), scale=Math.min(W/800,H/420), r=Math.max(17,Math.min(34,Math.min(W,H)*.073));
    const spinSpeed=state==='battle'?1.5+b.spin*2.5:2.2;
    // Contact shadow
    ctx.save();ctx.translate(p.x,p.y+9);ctx.scale(1,.55);const sh=ctx.createRadialGradient(0,0,2,0,0,r*1.65);sh.addColorStop(0,'#03060a99');sh.addColorStop(1,'#03060a00');ctx.fillStyle=sh;ctx.beginPath();ctx.arc(0,0,r*1.65,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(b.angle);
    const hitFlash=b.hit>0;
    // Outer body sidewall
    ctx.beginPath();ctx.arc(0,5,r*1.02,0,Math.PI*2);ctx.fillStyle=shade(b.color,-60);ctx.fill();
    // Layered jagged energy blades
    ctx.beginPath();
    for(let i=0;i<32;i++){
      const a=i*Math.PI*2/32;const sector=i%4;let rr=r*(sector===0?1.02:sector===1?.88:sector===2?.98:.78);
      if(sector===1)rr*=.91;
      const xx=Math.cos(a)*rr, yy=Math.sin(a)*rr*.82;
      if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);
    }
    ctx.closePath();
    const metal=ctx.createLinearGradient(-r,-r,r,r);metal.addColorStop(0,hitFlash?'#fff':shade(b.color,45));metal.addColorStop(.46,b.color);metal.addColorStop(1,shade(b.color,-55));ctx.fillStyle=metal;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=shade(b.color,70);ctx.stroke();
    // segmented color panels
    for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(r*.47,-r*.08);ctx.lineTo(r*.93,-r*.11);ctx.lineTo(r*.72,r*.08);ctx.lineTo(r*.48,r*.16);ctx.closePath();ctx.fillStyle=i%2===0?b.accent:shade(b.color,-32);ctx.globalAlpha=.82;ctx.fill();ctx.restore();}
    ctx.beginPath();ctx.arc(0,0,r*.66,0,Math.PI*2);ctx.fillStyle='#09131e';ctx.fill();ctx.strokeStyle='#c8f4edaa';ctx.lineWidth=1.2;ctx.stroke();
    const inner=ctx.createRadialGradient(-r*.15,-r*.2,1,0,0,r*.6);inner.addColorStop(0,shade(b.color,75));inner.addColorStop(.42,b.color);inner.addColorStop(1,shade(b.color,-40));ctx.beginPath();ctx.arc(0,0,r*.55,0,Math.PI*2);ctx.fillStyle=inner;ctx.fill();
    // Core insignia
    ctx.save();ctx.rotate(-b.angle*1.6);ctx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,rr=i%2===0?r*.33:r*.16;const xx=Math.cos(a)*rr,yy=Math.sin(a)*rr;if(!i)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.closePath();ctx.fillStyle=b.accent;ctx.shadowColor=b.accent;ctx.shadowBlur=7;ctx.fill();ctx.restore();
    ctx.beginPath();ctx.arc(0,0,r*.12,0,Math.PI*2);ctx.fillStyle='#f9f2d2';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();
    // Speed marks
    ctx.globalAlpha=.6;ctx.strokeStyle='#d9fbff';ctx.lineWidth=1;for(let i=0;i<3;i++){const a=i*2.094;ctx.beginPath();ctx.arc(0,0,r*(.75+i*.045),a,a+.28);ctx.stroke();}ctx.restore();
    if(state==='battle' && (Math.abs(b.vx)+Math.abs(b.vz)>.12)){ctx.save();ctx.globalAlpha=.25;ctx.strokeStyle=b.color;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y+4,r*1.28,r*.92,b.angle, b.angle+Math.PI*1.25,b.angle+Math.PI*1.75);ctx.stroke();ctx.restore();}
  }
  function shade(hex,amount){let c=hex.replace('#','');if(c.length===3)c=c.split('').map(x=>x+x).join('');const n=parseInt(c,16);let r=clamp((n>>16)+amount,0,255),g=clamp(((n>>8)&255)+amount,0,255),b=clamp((n&255)+amount,0,255);return `rgb(${r},${g},${b})`;}
  function burstParticles(x,z,color,count=12){const p=screen(x,z);for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),v=rand(35,130);particles.push({x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rand(.25,.65),max:.65,color,size:rand(1.5,3.4)});}}
  function drawParticles(dt){for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;if(p.life<=0){particles.splice(i,1);continue;}ctx.globalAlpha=p.life/p.max;ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=8;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;ctx.shadowBlur=0;}}

  function update(dt) {
    player.angle += dt*(state==='battle'?4+player.spin*17:2.8);cpu.angle-=dt*(state==='battle'?4+cpu.spin*17:2.4);
    if(state!=='battle')return;
    elapsed+=dt;burstCooldown=Math.max(0,burstCooldown-dt);
    const moveX=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
    const moveZ=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
    if(pointerTarget){const dx=pointerTarget.x-player.x,dz=pointerTarget.z-player.z;player.vx+=clamp(dx*2,-1,1)*dt*1.5;player.vz+=clamp(dz*2,-1,1)*dt*1.5;}
    player.vx+=moveX*dt*2.2;player.vz+=moveZ*dt*2.2;
    const pl=Math.hypot(player.vx,player.vz);if(pl>1.1){player.vx/=pl/1.1;player.vz/=pl/1.1;}
    // Rival circles, then commits to a charge
    const dx=player.x-cpu.x,dz=player.z-cpu.z,dist=Math.hypot(dx,dz)||1;const chase=elapsed%5<3.4?1:.35;
    cpu.vx+=((dx/dist)*.77*chase+Math.cos(elapsed*1.7)*.28)*dt;
    cpu.vz+=((dz/dist)*.77*chase+Math.sin(elapsed*1.4)*.3)*dt;
    const cl=Math.hypot(cpu.vx,cpu.vz);if(cl>.92){cpu.vx/=cl/.92;cpu.vz/=cl/.92;}
    // Dash kick and momentum
    for(const b of [player,cpu]){b.x+=b.vx*dt;b.z+=b.vz*dt;b.vx*=Math.pow(.90,dt*60);b.vz*=Math.pow(.90,dt*60);b.spin=Math.max(0,b.spin-dt*(.009+Math.hypot(b.vx,b.vz)*.004));b.dash=Math.max(0,b.dash-dt);b.hit=Math.max(0,b.hit-dt);}
    // Bowl bounds hold the tops at the rim; high-speed impacts can throw them out
    for(const b of [player,cpu]){const r=Math.hypot(b.x/.9,b.z/.91);if(r>1){const nx=b.x/(r*.9),nz=b.z/(r*.91);b.x=nx*.9;b.z=nz*.91;b.vx-=nx*.85;b.vz-=nz*.85;if(Math.hypot(b.vx,b.vz)>1.07&&b.dash>0){finish(b===player?'cpu':'player');return;}}}
    // Collide and recoil
    const gap=Math.hypot(player.x-cpu.x,player.z-cpu.z);
    if(gap<.29){const nx=(cpu.x-player.x)/(gap||1),nz=(cpu.z-player.z)/(gap||1);const impact=(player.dash>0?1.35:.55)+(cpu.dash>0?1.2:0);player.vx-=nx*impact*.7;player.vz-=nz*impact*.7;cpu.vx+=nx*impact*.7;cpu.vz+=nz*impact*.7;player.spin=Math.max(0,player.spin-.006*(cpu.dash?3:1));cpu.spin=Math.max(0,cpu.spin-.007*(player.dash?3:1));if(player.hit<=0){player.hit=cpu.hit=.22;burstParticles((player.x+cpu.x)/2,(player.z+cpu.z)/2,'#b8fbff',9);sound(130,.12,'triangle');}}
    if(Math.random()<dt*2.5)burstParticles(player.x,player.z,player.color,1);
    if(elapsed>60){if(player.spin>=cpu.spin)finish('player');else finish('cpu');return;}
    if(player.spin<=.025)finish('cpu');else if(cpu.spin<=.025)finish('player');
    updateMeters();$('clock').textContent=`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(Math.floor(elapsed%60)).padStart(2,'0')}`;
  }
  function updateMeters(){const p=Math.ceil(player.spin*100),c=Math.ceil(cpu.spin*100);$('playerMeter').style.width=p+'%';$('cpuMeter').style.width=c+'%';$('playerSpinText').textContent=p+'%';$('cpuSpinText').textContent=c+'%';}
  function render(t){const dt=Math.min(.035,(t-lastFrame)/1000||0);lastFrame=t;update(dt);drawArena();
    const ordered=[player,cpu].sort((a,b)=>a.z-b.z);for(const b of ordered)drawTop(b,b===player);drawParticles(dt);
    if(state==='countdown'){countdown-=dt;if(countdown<=0){state='battle';setToast('LET IT RIP!',.85);sound(440,.18,'sawtooth');$('launchButton').disabled=false;$('launchButton').innerHTML='<span class="launch-play">ϟ</span><span>BURST DASH</span><b>↗</b>'; $('launchButton').classList.add('is-burst');}else{const n=Math.ceil(countdown);setToast(n===1?'LET IT RIP!':String(n),0);}}
    if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0&&state==='battle')$('toast').style.opacity='0';}
    requestAnimationFrame(render);
  }
  function startBattle(){if(state==='battle'){burst();return;}if(state==='countdown')return;state='countdown';elapsed=0;countdown=2.8;burstCooldown=0;player.x=-.53;player.z=rand(-.2,.2);cpu.x=.53;cpu.z=rand(-.2,.2);player.vx=.28;player.vz=0;cpu.vx=-.3;cpu.vz=0;player.spin=cpu.spin=1;player.dash=cpu.dash=0;particles.length=0;updateMeters();$('clock').textContent='00:00';$('launchButton').disabled=true;setToast('3',0);}
  function burst(){if(state!=='battle'||burstCooldown>0)return;burstCooldown=3.3;player.dash=.65;const targetX=cpu.x-player.x,targetZ=cpu.z-player.z,d=Math.hypot(targetX,targetZ)||1;player.vx+=targetX/d*1.8;player.vz+=targetZ/d*1.8;player.spin=Math.max(0,player.spin-.035);burstParticles(player.x,player.z,player.accent,18);sound(330,.12,'sawtooth');setToast('BURST DASH!',.5);$('launchButton').disabled=true;setTimeout(()=>{if(state==='battle')$('launchButton').disabled=false;},850);}
  function finish(winner){if(state==='over')return;state='over';player.vx=player.vz=cpu.vx=cpu.vz=0;const won=winner==='player';if(won){wins++;setToast('K.O. — YOU WIN!',0);sound(620,.32,'triangle');$('launchButton').innerHTML='<span class="launch-play">↻</span><span>RUN IT BACK</span><b>↗</b>';}else{losses++;setToast('SPIN OUT — CPU WINS',0);sound(100,.45,'sawtooth');$('launchButton').innerHTML='<span class="launch-play">↻</span><span>RUN IT BACK</span><b>↗</b>';}updateProgression();$('launchButton').disabled=false;}
  $('launchButton').addEventListener('click',()=>{if(state==='over'){state='ready';player.spin=cpu.spin=1;player.x=-.43;cpu.x=.43;player.z=cpu.z=0;player.vx=player.vz=cpu.vx=cpu.vz=0;updateMeters();$('launchButton').innerHTML='<span class="launch-play">▶</span><span>LAUNCH BATTLE</span><b>↗</b>';setToast('READY WHEN YOU ARE',0);$('clock').textContent='00:00';return;}startBattle();});
  $('touchBurst').addEventListener('pointerdown',e=>{e.preventDefault();burst();});
  $('touchPad').addEventListener('pointerdown',e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);movePointer(e);});
  $('touchPad').addEventListener('pointermove',e=>{if(e.buttons)movePointer(e);});
  $('touchPad').addEventListener('pointerup',()=>{pointerTarget=null;});
  function movePointer(e){const r=$('touchPad').getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width*.4),dz=(e.clientY-r.top-r.height/2)/(r.height*.4);player.vx=clamp(dx,-1,1)*.8;player.vz=clamp(dz,-1,1)*.8;}
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys.add(k);if(k===' '&&!e.repeat)burst();});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){const rect=canvas.getBoundingClientRect(),a=arenaMetrics();const x=(e.clientX-rect.left-a.cx)/(a.rx*.84),z=(e.clientY-rect.top-a.cy)/(a.ry*.84);pointerTarget={x:clamp(x,-.9,.9),z:clamp(z,-.9,.9)};}});
  canvas.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&e.buttons){const rect=canvas.getBoundingClientRect(),a=arenaMetrics();pointerTarget={x:clamp((e.clientX-rect.left-a.cx)/(a.rx*.84),-.9,.9),z:clamp((e.clientY-rect.top-a.cy)/(a.ry*.84),-.9,.9)};}});
  canvas.addEventListener('pointerup',()=>pointerTarget=null);

  function hashText(text){let h=2166136261;for(const ch of text){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
  const themes=[['#57e6ed','#f5de8e'],['#ff704e','#ffdf7d'],['#ae79ff','#e2c3ff'],['#6ee89d','#e8ef91'],['#ff5788','#ffcf79'],['#61a8ff','#d7f0ff'],['#ff9857','#f4e680']];
  const typeWords={ATTACK:['flame','fire','dragon','tiger','claw','rage','storm','thunder','venom','warrior','shark'],DEFENSE:['iron','shield','turtle','fortress','stone','guardian','armor','bastion','bear'],STAMINA:['cosmic','star','galaxy','phoenix','wind','sky','wolf','ice','frost','moon','raven']};
  function generate(){const text=prompt.value.trim();if(!text){prompt.focus();prompt.classList.add('shake');setTimeout(()=>prompt.classList.remove('shake'),300);return;}const btn=$('forgeButton');btn.classList.add('loading');btn.innerHTML='<span class="forge-btn-icon">✦</span> FORGING YOUR BEY...';setTimeout(()=>{
      const hash=hashText(text.toLowerCase()), words=text.toLowerCase().match(/[a-z]+/g)||['nova'];let type='BALANCE';for(const [t,list] of Object.entries(typeWords)){if(words.some(w=>list.includes(w))){type=t;break;}}
      const theme=themes[hash%themes.length];player.color=theme[0];player.accent=theme[1];document.querySelector('.mini-bey').style.setProperty('--bey-color',player.color);document.querySelector('.mini-bey').style.setProperty('--bey-highlight',player.accent);player.name=buildName(words,hash);player.attack=clamp(53+((hash>>>3)%42)+(type==='ATTACK'?7:0),45,97);player.defense=clamp(51+((hash>>>9)%39)+(type==='DEFENSE'?8:0),45,97);player.stamina=clamp(54+((hash>>>14)%40)+(type==='STAMINA'?8:0),45,97);player.burst=clamp(52+((hash>>>20)%42),45,97);player.power=Math.round((player.attack+player.defense+player.stamina+player.burst)/4);buildNumber++;$('buildId').textContent='#'+String(buildNumber).padStart(4,'0');$('buildName').textContent=player.name;$('playerTagName').textContent=player.name;$('buildType').innerHTML=`${type} TYPE <i>·</i> CUSTOM BUILD`;$('powerValue').textContent=player.power;for(const [n,v] of [['attack',player.attack],['defense',player.defense],['stamina',player.stamina],['burst',player.burst]]){$(n+'Stat').textContent=v;$(n+'Bar').style.width=v+'%';}player.spin=1;setToast('NEW BEY FORGED',1.2);burstParticles(player.x,player.z,player.color,22);sound(520,.2,'triangle');btn.classList.remove('loading');btn.innerHTML='<span class="forge-btn-icon">✦</span> GENERATE MY BEY <span class="button-arrow">↗</span>';},650);}
  function buildName(words,hash){const animals=['PHOENIX','WYRM','TITAN','NOVA','VORTEX','SPECTER','PANTHER','COMET'];const chosen=words.find(w=>['phoenix','dragon','tiger','wolf','raven','shark','turtle','bear'].includes(w))||words.find(w=>['star','cosmic','ice','frost'].includes(w));const animal=chosen?({dragon:'WYRM',tiger:'TIGER',wolf:'WOLF',raven:'RAVEN',shark:'SHARK',turtle:'TORTOISE',bear:'TITAN',star:'NOVA',cosmic:'COSMOS',ice:'FROST',frost:'FROST',phoenix:'PHOENIX'}[chosen]||'PHOENIX'):animals[(hash>>>5)%animals.length];let lead=words.find(w=>w.length>=4&&!['with','that','made','from','into','core','blades','wings'].includes(w));if(lead&&['phoenix','dragon','tiger','wolf','raven','shark'].includes(lead))lead='';lead=lead?lead.toUpperCase().slice(0,10):['NOVA','ASTRA','VOLT','SOLAR','NEXUS'][(hash>>>11)%5];return `${lead} ${animal}`;}
  $('forgeButton').addEventListener('click',generate);
  prompt.addEventListener('input',()=>{$('charCount').textContent=prompt.value.length;});
  document.querySelectorAll('.prompt-chip').forEach(chip=>chip.addEventListener('click',()=>{prompt.value=chip.dataset.prompt;$('charCount').textContent=prompt.value.length;generate();}));
  $('charCount').textContent=prompt.value.length;
  // Forge the starting concept so the preview and stats are in sync with the prompt.
  function initBuild(){const h=hashText(prompt.value.toLowerCase()), theme=themes[h%themes.length];player.color=theme[0];player.accent=theme[1];document.querySelector('.mini-bey').style.setProperty('--bey-color',player.color);document.querySelector('.mini-bey').style.setProperty('--bey-highlight',player.accent);player.name='NOVA PHOENIX';player.attack=72;player.defense=64;player.stamina=81;player.burst=69;player.power=78;}
  initBuild();requestAnimationFrame(render);
})();
