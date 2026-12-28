const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');

// Lightweight procedural audio: all sounds are synthesized locally.
const audio={ctx:null,master:null,ambience:null,muted:false,unlocked:false,stepAt:0};
function initAudio(){
  if(audio.unlocked)return;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  audio.ctx=new AC();audio.master=audio.ctx.createGain();audio.master.gain.value=.28;audio.master.connect(audio.ctx.destination);
  audio.unlocked=true;startAmbience();
}
function tone(freq,duration=.12,type='sine',volume=.12,delay=0,endFreq=null){
  if(!audio.ctx||audio.muted)return;const t=audio.ctx.currentTime+delay;
  const osc=audio.ctx.createOscillator(),gain=audio.ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,t);if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,t+duration);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(gain);gain.connect(audio.master);osc.start(t);osc.stop(t+duration+.02);
}
function startAmbience(){
  if(!audio.ctx||audio.ambience)return;const ctx=audio.ctx,filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  filter.type='lowpass';filter.frequency.value=520;gain.gain.value=.018;
  const osc1=ctx.createOscillator(),osc2=ctx.createOscillator();osc1.type='sine';osc2.type='triangle';osc1.frequency.value=110;osc2.frequency.value=164.8;
  osc1.connect(filter);osc2.connect(filter);filter.connect(gain);gain.connect(audio.master);osc1.start();osc2.start();audio.ambience={osc1,osc2,gain};
}
function setMuted(muted){audio.muted=muted;const btn=document.getElementById('soundBtn');btn.classList.toggle('muted',muted);btn.textContent=muted?'♪':'♫';btn.setAttribute('aria-label',muted?'Unmute sound':'Mute sound');if(audio.master)audio.master.gain.setTargetAtValueAtTime(muted?0:.28,audio.ctx.currentTime,.03)}
function swordSound(){tone(220,.09,'triangle',.16,0,680);tone(540,.08,'sine',.06,.04,220)}
function collectSound(){tone(440,.18,'triangle',.14,0,660);tone(660,.22,'sine',.12,.12,880);tone(880,.28,'triangle',.09,.24,1320)}
function hurtSound(){tone(150,.22,'sawtooth',.13,0,70);tone(95,.16,'square',.05,.06,55)}
function enemySound(){tone(180,.12,'triangle',.08,0,75)}
function enemyHitSound(){tone(210,.12,'square',.09,0,130);tone(520,.08,'triangle',.05,.03,280)}
function victorySound(){[392,494,587,784].forEach((f,i)=>tone(f,.55,'triangle',.12,i*.16,i*.16+440))}
function stepSound(){if(!audio.ctx||audio.muted)return;tone(72,.055,'sine',.035,0,48)}

document.getElementById('soundBtn').addEventListener('click',()=>{initAudio();setMuted(!audio.muted)});

let W,H,DPR=1,last=0,started=false,won=false;
const world={w:2600,h:2200};
const cam={x:0,y:0};
const player={x:1300,y:1750,r:18,a:0,vx:0,vy:0,attack:0,dash:0,health:5,inv:0};
const keys={};
const stones=[{x:720,y:430,got:false},{x:1840,y:560,got:false},{x:2050,y:1550,got:false}];
const enemies=[
  {x:900,y:1250,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0},
  {x:1650,y:1180,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0},
  {x:1780,y:1450,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0},
  {x:1200,y:820,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0}
];
const particles=[];
const trees=[];for(let i=0;i<90;i++){let x=(i*437)%world.w,y=(i*683)%world.h;if(Math.hypot(x-world.w/2,y-world.h/2)<260||y>1950)continue;trees.push({x,y,s:46+(i%5)*8});}
const rocks=[];for(let i=0;i<45;i++)rocks.push({x:(i*311+90)%world.w,y:(i*521+140)%world.h,s:10+(i%4)*5});
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLower))e.prevent();if(e.key===' '||e.key.toLowerCase==='z')attack()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function attack(){if(!started||won||player.attack>0)return;initAudio();player.attack=.32;swordSound();showMessage('Sword','Cut through shadow and thorn!',.45)}
function showMessage(title,text,dur=1.8){const m=document.getElementById('message');document.getElementById('messageTitle').textContent=title;document.getElementById('messageText').textContent=text;m.classList.add('show');clearTimeout(showMessage.t);showMessage.t=setTimeout(()=>m.classList.remove('show'),dur*1000)}
function worldToScreen(x,y){return{x:x-cam.x,y:y-cam.y}}
function drawGround(){ctx.fillStyle='#74a950';ctx.fillRect(0,0,W,H);const gx=-(cam.x%64),gy=-(cam.y%64);ctx.fillStyle='rgba(52,115,55,.12)';for(let y=gy-64;y<H+64;y+=64)for(let x=gx-64;x<W+64;x+=64){if(((Math.floor((x+cam.x)/64)+Math.floor((y+cam.y)/64))&1)==0)ctx.fillRect(x,y,64,64)}
  // river
  ctx.fillStyle='#6daeb1';ctx.beginPath();ctx.moveTo(worldToScreen(180,0).x,-100);for(let y=-100;y<H+200;y+=100)ctx.bezierCurveTo(worldToScreen(260+Math.sin(y*.02)*20, y).x,y,worldToScreen(350+Math.sin(y*.02)*20,y).x,y,worldToScreen(330+Math.sin(y*.015)*35,y).x,y);ctx.lineTo(worldToScreen(430,world.h).x,H+100);ctx.lineTo(worldToScreen(180,world.h).x,H+100);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(220,240,190,.35)';ctx.lineWidth=3;for(let y=-80;y<H+100;y+=65){let w=worldToScreen(250+Math.sin((y+cam.y)*.02)*25,y+cam.y).x;ctx.beginPath();ctx.moveTo(w,y);ctx.quadraticCurveTo(w+45,y+10,w+90,y);ctx.stroke()}
  // paths
  ctx.fillStyle='#c1b06d';ctx.beginPath();ctx.moveTo(worldToScreen(1300,2200).x,worldToScreen(1300,2200).y);ctx.bezierCurveTo(worldToScreen(1200,1650).x,worldToScreen(1200,1650).y,worldToScreen(1320,1150).x,worldToScreen(1320,1150).y,worldToScreen(1450,600).x,worldToScreen(1450,600).y);ctx.bezierCurveTo(worldToScreen(1520,400).x,worldToScreen(1520,400).y,worldToScreen(2000,650).x,worldToScreen(2000,650).y,worldToScreen(2100,1000).x,worldToScreen(2100,1000).y);ctx.strokeStyle='#c1b06d';ctx.lineWidth=105;ctx.lineCap='round';ctx.stroke();
  ctx.strokeStyle='rgba(112,92,45,.22)';ctx.lineWidth=3;ctx.stroke();
}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function drawTree(t){let p=worldToScreen(t.x,t.y);if(p.x<-100||p.x>W+100||p.y<-100||p.y>H+100)return;ellipse(p.x,p.y+18,t.s*.75,t.s*.28,'rgba(25,55,31,.28)');ctx.fillStyle='#69452d';ctx.fillRect(p.x-7,p.y-t.s*.65,14,t.s*.82);ctx.fillStyle='#3f7d42';ellipse(p.x,p.y-t.s*.75,t.s*.72,t.s*.58,'#4a8648');ellipse(p.x-t.s*.28,p.y-t.s*.55,t.s*.5,t.s*.48,'#5b9650');ellipse(p.x+t.s*.28,p.y-t.s*.55,t.s*.5,t.s*.48,'#3f7742');ellipse(p.x,p.y-t.s*.95,t.s*.48,t.s*.45,'#73a95b')}
function drawRuins(){let cx=1450,cy=650,p=worldToScreen(cx,cy);if(p.x<-300||p.x>W+300)return;ellipse(p.x,p.y+95,220,55,'rgba(30,65,38,.25)');ctx.fillStyle='#a79b75';ctx.fillRect(p.x-170,p.y-10,340,65);ctx.fillStyle='#c2b789';ctx.fillRect(p.x-155,p.y-28,310,30);ctx.fillStyle='#827b61';for(let i=-2;i<=2;i++){ctx.fillRect(p.x+i*58-16,p.y+55,32,95);ctx.fillStyle='#b6aa82';ctx.fillRect(p.x+i*58-22,p.y+45,44,18);ctx.fillStyle='#827b61'}ctx.fillStyle='#5c6b45';ctx.fillRect(p.x-145,p.y+48,290,18);ctx.fillStyle='#d9c56f';ellipse(p.x,p.y-75,14+Math.sin(performance.now*.003)*3,18,'#f7df86');ellipse(p.x,p.y-75,24,24,'rgba(255,220,100,.12)')}
function drawStone(s){if(s.got)return;let p=worldToScreen(s.x,s.y);if(p.x<-50||p.x>W+50)return;let bob=Math.sin(performance.now*.004+s.x)*5;ellipse(p.x,p.y+12,20,7,'rgba(20,60,35,.25)');ctx.fillStyle='#79dcc4';ctx.beginPath();ctx.moveTo(p.x,p.y-28+bob);ctx.lineTo(p.x+12,p.y-10+bob);ctx.lineTo(p.x+5,p.y+13+bob);ctx.lineTo(p.x-8,p.y+10+bob);ctx.lineTo(p.x-13,p.y-12+bob);ctx.closePath();ctx.fill();ctx.strokeStyle='#b8fff0';ctx.lineWidth=2;ctx.stroke()}
function drawPlayer(){
  let p=worldToScreen(player.x,player.y);
  ellipse(p.x,p.y+18,26,9,'rgba(18,38,28,.38)');
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(player.a);
  // flowing hakama trousers
  ctx.fillStyle='#20252a';ctx.beginPath();ctx.moveTo(-17,-2);ctx.lineTo(-14,17);ctx.lineTo(-4,22);ctx.lineTo(0,12);ctx.lineTo(4,22);ctx.lineTo(14,17);ctx.lineTo(17,-2);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#697079';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-10,1);ctx.lineTo(-8,18);ctx.moveTo(10,1);ctx.lineTo(8,18);ctx.stroke();
  // red lacquered samurai armor
  ctx.fillStyle='#6e1620';ctx.beginPath();ctx.moveTo(-20,-8);ctx.quadraticCurveTo(-16,-31,0,-34);ctx.quadraticCurveTo(16,-31,20,-8);ctx.lineTo(13,10);ctx.lineTo(-13,10);ctx.closePath();ctx.fill();
  ctx.fillStyle='#1b2023';ctx.fillRect(-17,-5,34,7);ctx.fillStyle='#a99c78';ctx.fillRect(-17,2,34,4);
  // shoulder guards
  ctx.fillStyle='#24272b';ctx.beginPath();ctx.ellipse(-20,-7,10,6,.12,0,Math.PI*2);ctx.ellipse(20,-7,10,6,-.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#9d2830';ctx.fillRect(-27,-11,14,5);ctx.fillRect(13,-11,14,5);
  // arms and armored hands
  ctx.fillStyle='#751a23';ctx.fillRect(-24,1,8,16);ctx.fillRect(16,1,8,16);
  ctx.fillStyle='#c9a46f';ctx.fillRect(-24,14,8,7);ctx.fillRect(16,14,8,7);
  // helmeted head
  ctx.fillStyle='#b4a98a';ctx.beginPath();ctx.arc(0,-27,10,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#15191c';ctx.beginPath();ctx.moveTo(-14,-30);ctx.quadraticCurveTo(-10,-43,0,-45);ctx.quadraticCurveTo(10,-43,14,-30);ctx.quadraticCurveTo(0,-36,-14,-30);ctx.fill();
  ctx.fillStyle='#9d2830';ctx.beginPath();ctx.moveTo(-13,-29);ctx.quadraticCurveTo(0,-38,13,-29);ctx.lineTo(10,-22);ctx.lineTo(-10,-22);ctx.closePath();ctx.fill();
  // helmet crest and horns
  ctx.fillStyle='#d2bd77';ctx.fillRect(-2,-48,4,12);ctx.beginPath();ctx.moveTo(-3,-38);ctx.quadraticCurveTo(-18,-45,-22,-36);ctx.quadraticCurveTo(-17,-35,-6,-31);ctx.fill();ctx.beginPath();ctx.moveTo(3,-38);ctx.quadraticCurveTo(18,-45,22,-36);ctx.quadraticCurveTo(17,-35,6,-31);ctx.fill();
  // dark face guard
  ctx.fillStyle='#202326';ctx.fillRect(-8,-27,16,9);ctx.fillStyle='#b9aa7b';ctx.fillRect(-7,-24,14,2);
  // sword
  ctx.fillStyle='#8a6d3d';ctx.fillRect(-31,-13,5,29);ctx.fillStyle='#d8d7c5';ctx.fillRect(-29,-20,3,18);
  if(player.attack>0){ctx.rotate(player.attack*.9-.45);ctx.fillStyle='#dfe2dc';ctx.beginPath();ctx.moveTo(18,-4);ctx.lineTo(66,-4);ctx.lineTo(72,0);ctx.lineTo(66,4);ctx.lineTo(18,4);ctx.closePath();ctx.fill();ctx.fillStyle='#e4b94f';ctx.fillRect(14,-8,12,16);ctx.fillStyle='#4b1b20';ctx.fillRect(10,-3,8,6)}
  ctx.restore();
}
function drawEnemy(e){
  if(!e.alive)return;
  let p=worldToScreen(e.x,e.y);
  if(p.x<-60||p.x>W+60)return;
  ellipse(p.x,p.y+20,26,9,'rgba(30,35,20,.32)');
  ctx.save();ctx.translate(p.x,p.y);
  if(e.flash>0)ctx.rotate(Math.sin(performance.now*.06)*.06);
  ctx.fillStyle=e.flash>0?'#d9c7c9':'#6b3d68';
  ctx.beginPath();ctx.moveTo(-20,12);ctx.quadraticCurveTo(-23,-25,0,-38);ctx.quadraticCurveTo(23,-25,20,12);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e6d96e';ctx.beginPath();ctx.arc(-7,-18,3,0,7);ctx.arc(7,-18,3,0,7);ctx.fill();
  ctx.fillStyle='#3a2c42';ctx.fillRect(-13,-3,26,5);
  if(e.maxHp-e.hp>0){ctx.strokeStyle='#b63e50';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-10,-26);ctx.lineTo(-3,-18);ctx.lineTo(-7,-10);ctx.stroke();}
  ctx.restore();
  if(e.hp<e.maxHp){
    ctx.fillStyle='rgba(20,25,20,.65)';ctx.fillRect(p.x-24,p.y-50,48,5);
    ctx.fillStyle='#d95b63';ctx.fillRect(p.x-24,p.y-50,48*(e.hp/e.maxHp),5);
  }
}
function update(dt){if(!started)return;let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0),len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;let speed=keys.shift?260:170;if(player.dash>0){speed=430;player.dash-=dt}player.vx=dx*speed;player.vy=dy*speed;let nx=player.x+player.vx*dt,ny=player.y+player.vy*dt;if(nx>260&&nx<world.w-260)player.x=nx;if(ny>250&&ny<world.h-180)player.y=ny;if(dx||dy){player.a=Math.atan2(dy,dx)+Math.PI/2;if(performance.now()>audio.stepAt){stepSound();audio.stepAt=performance.now()+ (keys.shift?210:300)}}player.attack=Math.max(0,player.attack-dt);player.inv=Math.max(0,player.inv-dt);
  cam.x+=(player.x-W*.5-cam.x)*.08;cam.y+=(player.y-H*.58-cam.y)*.08;cam.x=Math.max(0,Math.min(world.w-W,cam.x));cam.y=Math.max(0,Math.min(world.h-H,cam.y));
  enemies.forEach(e=>{
    if(!e.alive)return;
    e.hit=Math.max(0,e.hit-dt);e.flash=Math.max(0,e.flash-dt);
    let ex=player.x-e.x,ey=player.y-e.y,l=Math.hypot(ex,ey);
    if(l<230&&l>35){e.x+=ex/l*55*dt;e.y+=ey/l*55*dt}
    if(player.attack>0&&l<58&&e.hit<=0){
      e.hit=.28;e.flash=.18;e.hp--;
      e.x-=ex/l*26;e.y-=ey/l*26;
      enemyHitSound();
      for(let i=0;i<7;i++){particles.push({x:e.x+(Math.random()-.5)*18,y:e.y-12+(Math.random()-.5)*18,vx:(Math.random()-.5)*130,vy:-30-Math.random()*100,life:.45,max:.45,color:i%2?'#d95b63':'#e9d6aa'})}
      if(e.hp<=0){e.alive=false;enemySound();showMessage('Shadow dispersed','The enemy is defeated!',.7)}
    }
    if(l<38&&player.inv<=0){player.health--;player.inv=1.2;hurtSound();player.x-=ex/l*70;player.y-=ey/l*70;if(player.health<=0){player.health=5;player.x=1300;player.y=1750;showMessage('The grove remembers','A second chance rises...')}else showMessage('Ouch!','Your spirit falters.',.7)}
  });
  for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.life-=dt;if(p.life<=0){particles.splice(i,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=180*dt}
  stones.forEach(s=>{if(!s.got&&Math.hypot(player.x-s.x,player.y-s.y)<55){s.got=true;collectSound();showMessage('Sunstone recovered','One of three ancient lights!',2)}});
  if(stones.every(s=>s.got)&&!won){won=true;victorySound();showMessage('WHISPERWOOD IS SAVED','The old grove shines once more.',5);document.getElementById('questText').textContent='Grove restored'}
  for(let i=0;i<5;i++){let h=document.querySelectorAll('.heart')[i];h&&h.classList.toggle('empty',i>=player.health)}
}
function render(){
  drawGround();drawRuins();
  rocks.forEach(r=>{let p=worldToScreen(r.x,r.y);if(p.x>-30&&p.x<W+30)ellipse(p.x,p.y,r.s,r.s*.7,'#7f866b')});
  trees.sort((a,b)=>a.y-b.y).forEach(drawTree);
  stones.forEach(drawStone);enemies.forEach(drawEnemy);
  particles.forEach(p=>{let s=worldToScreen(p.x,p.y);ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(s.x,s.y,3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1});
  drawPlayer();
}
function loop(t){let dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);render();requestAnimationFrame(loop)}requestAnimationFrame(loop);
document.getElementById('startBtn').onclick=()=>{initAudio();tone(330,.35,'triangle',.11,0,495);started=true;document.getElementById('start').classList.add('hide');showMessage('The forgotten path','Reach the three glowing Sunstones',3)};
// Android / touch controls
let stickId=null,sx=0,sy=0;
const stick=document.getElementById('stick'),knob=document.getElementById('stickKnob');
function clearTouchMove(){keys.d=false;keys.a=false;keys.w=false;keys.s=false}
function touchStick(e){
  if(stickId!==e.pointerId)return;
  const r=stick.getBoundingClientRect();
  const cx=r.left+r.width/2,cy=r.top+r.height/2;
  const dx=e.clientX-cx,dy=e.clientY-cy;
  const limit=r.width*.32,l=Math.hypot(dx,dy),scale=Math.min(l,limit)/(l||1);
  sx=dx*scale/limit;sy=dy*scale/limit;
  knob.style.transform=`translate(${sx*limit}px,${sy*limit}px)`;
  keys.d=sx>.25;keys.a=sx<-.25;keys.w=sy<-.25;keys.s=sy>.25;
}
stick.addEventListener('pointerdown',e=>{e.preventDefault();stickId=e.pointerId;stick.setPointerCapture(e.pointerId);touchStick(e)},{passive:false});
stick.addEventListener('pointermove',e=>{e.preventDefault();touchStick(e)},{passive:false});
function releaseStick(e){if(e&&e.pointerId!==stickId)return;stickId=null;sx=sy=0;knob.style.transform='translate(0,0)';clearTouchMove()}
stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);

const attackBtn=document.getElementById('attackBtn'),dashBtn=document.getElementById('dashBtn');
attackBtn.addEventListener('pointerdown',e=>{e.preventDefault();attack()},{passive:false});
dashBtn.addEventListener('pointerdown',e=>{e.preventDefault();if(started&&!won)player.dash=.18},{passive:false});
document.getElementById('startBtn').addEventListener('pointerdown',e=>e.stopPropagation());
