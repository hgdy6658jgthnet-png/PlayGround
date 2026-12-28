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
const player={x:1300,y:1750,r:18,a:0,vx:0,vy:0,faceX:0,faceY:-1,attack:0,dash:0,dashCooldown:0,dashX:0,dashY:-1,health:5,inv:0};
const keys={};
const stones=[{x:720,y:430,got:false},{x:1840,y:560,got:false},{x:2050,y:1550,got:false}];
const enemies=[
  {x:900,y:1250,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0},
  {x:1650,y:1180,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0},
  {x:1780,y:1450,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0},
  {x:1200,y:820,hp:3,maxHp:3,r:22,alive:true,hit:0,flash:0}
];
const particles=[];
const dust=[];
const grass=[];
for(let i=0;i<260;i++)grass.push({x:(i*347+73)%world.w,y:(i*593+31)%world.h,s:3+(i%4),phase:i*.7});
const trees=[];for(let i=0;i<90;i++){let x=(i*437)%world.w,y=(i*683)%world.h;if(Math.hypot(x-world.w/2,y-world.h/2)<260||y>1950)continue;trees.push({x,y,s:46+(i%5)*8,phase:i*.23});}
const rocks=[];for(let i=0;i<45;i++)rocks.push({x:(i*311+90)%world.w,y:(i*521+140)%world.h,s:10+(i%4)*5,rot:i*.61});
const renderQueue=[];
trees.forEach(obj=>renderQueue.push({obj,type:'tree'}));
rocks.forEach(obj=>renderQueue.push({obj,type:'rock'}));
stones.forEach(obj=>renderQueue.push({obj,type:'stone'}));
enemies.forEach(obj=>renderQueue.push({obj,type:'enemy'}));
renderQueue.push({obj:player,type:'player'});
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
function dash(){if(!started||won||player.dash>0||player.dashCooldown>0)return;initAudio();player.dash=.18;player.dashCooldown=.72;player.dashX=player.faceX;player.dashY=player.faceY}
addEventListener('keydown',e=>{const key=e.key.toLowerCase();keys[key]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(key))e.preventDefault();if(key==='shift'&&!e.repeat)dash();if(e.key===' '||key==='z')attack()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function attack(){if(!started||won||player.attack>0)return;initAudio();player.attack=.32;swordSound();showMessage('Sword','Cut through shadow and thorn!',.45)}
function showMessage(title,text,dur=1.8){const m=document.getElementById('message');document.getElementById('messageTitle').textContent=title;document.getElementById('messageText').textContent=text;m.classList.add('show');clearTimeout(showMessage.t);showMessage.t=setTimeout(()=>m.classList.remove('show'),dur*1000)}
function worldToScreen(x,y){return{x:x-cam.x,y:y-cam.y}}
function drawGround(){
  const sun=ctx.createRadialGradient(W*.58,H*.38,20,W*.58,H*.38,Math.max(W,H)*.75);
  sun.addColorStop(0,'#9fd06e');sun.addColorStop(.5,'#75ad55');sun.addColorStop(1,'#3d7042');
  ctx.fillStyle=sun;ctx.fillRect(0,0,W,H);
  // fine grass texture
  ctx.fillStyle='rgba(31,91,43,.16)';
  for(let i=0;i<170;i++){let wx=(i*193+cam.x*.3)%world.w,wy=(i*337+cam.y*.25)%world.h;let p=worldToScreen(wx,wy);if(p.x>-5&&p.x<W+5&&p.y>-5&&p.y<H+5){ctx.fillRect(p.x,p.y,1+(i%3),2+(i%2))}}
  grass.forEach(g=>{let p=worldToScreen(g.x,g.y);if(p.x<-10||p.x>W+10||p.y<-10||p.y>H+10)return;ctx.strokeStyle=Math.floor(g.phase)%3?'rgba(50,116,51,.38)':'rgba(116,150,70,.45)';ctx.lineWidth=1;ctx.beginPath();let sway=Math.sin(performance.now()*.001+g.phase)*1.5;ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo(p.x-2,p.y-g.s,p.x-4+sway,p.y-g.s*2);ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo(p.x+2,p.y-g.s,p.x+4+sway,p.y-g.s*1.7);ctx.stroke()});
  // river with depth and moving highlights
  let river=ctx.createLinearGradient(worldToScreen(180,0).x,0,worldToScreen(430,0).x,0);river.addColorStop(0,'#3e8b8e');river.addColorStop(.55,'#74b3aa');river.addColorStop(1,'#3b7777');
  ctx.fillStyle=river;ctx.beginPath();ctx.moveTo(worldToScreen(180,0).x,-100);
  for(let y=-100;y<H+200;y+=100){let a=worldToScreen(260+Math.sin(y*.02)*20,y).x,b=worldToScreen(350+Math.sin(y*.02)*20,y).x,c=worldToScreen(330+Math.sin(y*.015)*35,y).x;ctx.bezierCurveTo(a,y,b,y,c,y)}
  ctx.lineTo(worldToScreen(430,world.h).x,H+100);ctx.lineTo(worldToScreen(180,world.h).x,H+100);ctx.closePath();ctx.fill();
  ctx.globalAlpha=.55;ctx.strokeStyle='#d2e6c9';ctx.lineWidth=2;
  for(let y=-80;y<H+100;y+=58){let w=worldToScreen(250+Math.sin((y+cam.y+performance.now()*.025)*.02)*25,y+cam.y).x;ctx.beginPath();ctx.moveTo(w,y);ctx.quadraticCurveTo(w+45,y+8,w+90,y);ctx.stroke()}
  ctx.globalAlpha=1;
  // worn path with soft edges
  ctx.strokeStyle='rgba(62,73,38,.24)';ctx.lineWidth=128;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(worldToScreen(1300,2200).x,worldToScreen(1300,2200).y);ctx.bezierCurveTo(worldToScreen(1200,1650).x,worldToScreen(1200,1650).y,worldToScreen(1320,1150).x,worldToScreen(1320,1150).y,worldToScreen(1450,600).x,worldToScreen(1450,600).y);ctx.bezierCurveTo(worldToScreen(1520,400).x,worldToScreen(1520,400).y,worldToScreen(2000,650).x,worldToScreen(2000,650).y,worldToScreen(2100,1000).x,worldToScreen(2100,1000).y);ctx.stroke();
  ctx.strokeStyle='#bba96c';ctx.lineWidth=104;ctx.stroke();
  ctx.strokeStyle='rgba(236,220,150,.28)';ctx.lineWidth=3;ctx.stroke();
}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function drawTree(t){
  let p=worldToScreen(t.x,t.y);if(p.x<-120||p.x>W+120||p.y<-120||p.y>H+120)return;
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.sin(performance.now()*.00035+t.phase)*.008);
  ellipse(18,24,t.s*.82,t.s*.24,'rgba(20,45,27,.28)');
  let trunk=ctx.createLinearGradient(-8,-t.s*.7,10,10);trunk.addColorStop(0,'#8a633b');trunk.addColorStop(.5,'#5d402a');trunk.addColorStop(1,'#39291e');ctx.fillStyle=trunk;
  ctx.beginPath();ctx.moveTo(-9,-t.s*.7);ctx.lineTo(-5,16);ctx.lineTo(8,16);ctx.lineTo(6,-t.s*.72);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(48,31,21,.55)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-2,-t.s*.55);ctx.quadraticCurveTo(5,-20,0,12);ctx.stroke();
  ellipse(-t.s*.35,-t.s*.62,t.s*.5,t.s*.48,'#376d3d');ellipse(t.s*.32,-t.s*.59,t.s*.52,t.s*.5,'#477f45');ellipse(-t.s*.05,-t.s*.92,t.s*.58,t.s*.52,'#5f9650');ellipse(-t.s*.2,-t.s*.38,t.s*.48,t.s*.42,'#65964d');ellipse(t.s*.28,-t.s*.35,t.s*.42,t.s*.38,'#4d8342');
  ctx.restore();
}
function drawRuins(){let cx=1450,cy=650,p=worldToScreen(cx,cy);if(p.x<-300||p.x>W+300)return;ellipse(p.x,p.y+95,220,55,'rgba(30,65,38,.25)');ctx.fillStyle='#a79b75';ctx.fillRect(p.x-170,p.y-10,340,65);ctx.fillStyle='#c2b789';ctx.fillRect(p.x-155,p.y-28,310,30);ctx.fillStyle='#827b61';for(let i=-2;i<=2;i++){ctx.fillRect(p.x+i*58-16,p.y+55,32,95);ctx.fillStyle='#b6aa82';ctx.fillRect(p.x+i*58-22,p.y+45,44,18);ctx.fillStyle='#827b61'}ctx.fillStyle='#5c6b45';ctx.fillRect(p.x-145,p.y+48,290,18);ctx.fillStyle='#d9c56f';ellipse(p.x,p.y-75,14+Math.sin(performance.now()*.003)*3,18,'#f7df86');ellipse(p.x,p.y-75,24,24,'rgba(255,220,100,.12)')}
function drawStone(s){if(s.got)return;let p=worldToScreen(s.x,s.y);if(p.x<-50||p.x>W+50||p.y<-50||p.y>H+50)return;let bob=Math.sin(performance.now()*.004+s.x)*5;ellipse(p.x,p.y+12,20,7,'rgba(20,60,35,.25)');const glow=ctx.createRadialGradient(p.x,p.y-8+bob,2,p.x,p.y-8+bob,42);glow.addColorStop(0,'rgba(154,255,221,.34)');glow.addColorStop(1,'rgba(120,230,200,0)');ctx.fillStyle=glow;ctx.fillRect(p.x-42,p.y-50+bob,84,84);ctx.save();ctx.shadowColor='#9fffe0';ctx.shadowBlur=12;ctx.fillStyle='#79dcc4';ctx.beginPath();ctx.moveTo(p.x,p.y-28+bob);ctx.lineTo(p.x+12,p.y-10+bob);ctx.lineTo(p.x+5,p.y+13+bob);ctx.lineTo(p.x-8,p.y+10+bob);ctx.lineTo(p.x-13,p.y-12+bob);ctx.closePath();ctx.fill();ctx.strokeStyle='#d2fff5';ctx.lineWidth=2;ctx.stroke();ctx.restore()}
function drawPlayer(){
  let p=worldToScreen(player.x,player.y),step=Math.sin(performance.now()*.012)*(player.vx||player.vy?3:0);
  ellipse(p.x,p.y+20,30,10,'rgba(10,28,19,.48)');
  if(player.dash>0){ellipse(p.x-player.vx*.08,p.y-player.vy*.08+18,24,7,'rgba(220,210,155,.18)')}
  ctx.save();ctx.translate(p.x,p.y+step*.15);ctx.rotate(player.a);
  if(player.inv>0&&Math.floor(player.inv*12)%2===0)ctx.globalAlpha=.55;
  // hakama with fabric folds
  let cloth=ctx.createLinearGradient(-18,0,18,20);cloth.addColorStop(0,'#343941');cloth.addColorStop(.5,'#171c20');cloth.addColorStop(1,'#0e1114');ctx.fillStyle=cloth;
  ctx.beginPath();ctx.moveTo(-17,-2);ctx.lineTo(-14,17+step);ctx.lineTo(-4,22);ctx.lineTo(0,12);ctx.lineTo(4,22);ctx.lineTo(14,17-step);ctx.lineTo(17,-2);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(170,174,174,.22)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-10,1);ctx.lineTo(-8,18);ctx.moveTo(10,1);ctx.lineTo(8,18);ctx.moveTo(0,3);ctx.lineTo(0,15);ctx.stroke();
  // lacquered armor with highlights
  let armor=ctx.createLinearGradient(-20,-34,20,10);armor.addColorStop(0,'#a52d38');armor.addColorStop(.45,'#731722');armor.addColorStop(1,'#3b0e14');ctx.fillStyle=armor;
  ctx.beginPath();ctx.moveTo(-20,-8);ctx.quadraticCurveTo(-16,-31,0,-34);ctx.quadraticCurveTo(16,-31,20,-8);ctx.lineTo(13,10);ctx.lineTo(-13,10);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(238,145,128,.32)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-14,-27);ctx.quadraticCurveTo(-6,-31,-1,-32);ctx.stroke();
  ctx.fillStyle='#15191c';ctx.fillRect(-17,-5,34,7);ctx.fillStyle='#c6ad78';ctx.fillRect(-17,2,34,4);
  ctx.fillStyle='#24272b';ctx.beginPath();ctx.ellipse(-20,-7,10,6,.12,0,Math.PI*2);ctx.ellipse(20,-7,10,6,-.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#a52d38';ctx.fillRect(-27,-11,14,5);ctx.fillRect(13,-11,14,5);
  ctx.fillStyle='#751a23';ctx.fillRect(-24,1,8,16);ctx.fillRect(16,1,8,16);
  ctx.fillStyle='#c9a46f';ctx.fillRect(-24,14,8,7);ctx.fillRect(16,14,8,7);
  // helmet and face guard
  ctx.fillStyle='#b4a98a';ctx.beginPath();ctx.arc(0,-27,10,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#15191c';ctx.beginPath();ctx.moveTo(-14,-30);ctx.quadraticCurveTo(-10,-43,0,-45);ctx.quadraticCurveTo(10,-43,14,-30);ctx.quadraticCurveTo(0,-36,-14,-30);ctx.fill();
  ctx.fillStyle='#9d2830';ctx.beginPath();ctx.moveTo(-13,-29);ctx.quadraticCurveTo(0,-38,13,-29);ctx.lineTo(10,-22);ctx.lineTo(-10,-22);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d2bd77';ctx.fillRect(-2,-48,4,12);ctx.beginPath();ctx.moveTo(-3,-38);ctx.quadraticCurveTo(-18,-45,-22,-36);ctx.quadraticCurveTo(-17,-35,-6,-31);ctx.fill();ctx.beginPath();ctx.moveTo(3,-38);ctx.quadraticCurveTo(18,-45,22,-36);ctx.quadraticCurveTo(17,-35,6,-31);ctx.fill();
  ctx.fillStyle='#202326';ctx.fillRect(-8,-27,16,9);ctx.fillStyle='#b9aa7b';ctx.fillRect(-7,-24,14,2);
  // katana and attack arc
  ctx.fillStyle='#6f5030';ctx.fillRect(-31,-13,5,29);ctx.fillStyle='#d8d7c5';ctx.fillRect(-29,-20,3,18);
  if(player.attack>0){ctx.rotate(player.attack*.9-.45);ctx.strokeStyle='rgba(255,248,205,.72)';ctx.lineWidth=4;ctx.beginPath();ctx.arc(18,0,54,-.75,.75);ctx.stroke();ctx.fillStyle='#e2e5df';ctx.beginPath();ctx.moveTo(18,-4);ctx.lineTo(66,-4);ctx.lineTo(72,0);ctx.lineTo(66,4);ctx.lineTo(18,4);ctx.closePath();ctx.fill();ctx.fillStyle='#e4b94f';ctx.fillRect(14,-8,12,16);ctx.fillStyle='#4b1b20';ctx.fillRect(10,-3,8,6)}
  ctx.restore();ctx.globalAlpha=1;
}
function drawEnemy(e){
  if(!e.alive)return;
  let p=worldToScreen(e.x,e.y);
  if(p.x<-60||p.x>W+60)return;
  ellipse(p.x,p.y+20,26,9,'rgba(24,31,20,.42)');
  ctx.save();ctx.translate(p.x,p.y);
  if(e.flash>0)ctx.rotate(Math.sin(performance.now()*.06)*.06);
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
function update(dt){if(!started)return;let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0),len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;if(dx||dy){player.faceX=dx;player.faceY=dy;player.a=Math.atan2(dy,dx)+Math.PI/2}player.dashCooldown=Math.max(0,player.dashCooldown-dt);let speed=170;if(player.dash>0){speed=430;player.dash=Math.max(0,player.dash-dt);dx=player.dashX;dy=player.dashY}player.vx=dx*speed;player.vy=dy*speed;let nx=player.x+player.vx*dt,ny=player.y+player.vy*dt;if(nx>260&&nx<world.w-260)player.x=nx;if(ny>250&&ny<world.h-180)player.y=ny;if((dx||dy)&&performance.now()>audio.stepAt){stepSound();audio.stepAt=performance.now()+(player.dash>0?150:300)}player.attack=Math.max(0,player.attack-dt);player.inv=Math.max(0,player.inv-dt);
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
  stones.forEach(s=>{if(!s.got&&Math.hypot(player.x-s.x,player.y-s.y)<55){s.got=true;collectSound();const found=stones.filter(stone=>stone.got).length;document.getElementById('questText').textContent=`Find the Sunstones · ${found}/${stones.length}`;showMessage('Sunstone recovered',`${found} of ${stones.length} ancient lights recovered!`,2)}});
  if(stones.every(s=>s.got)&&!won){won=true;victorySound();showMessage('WHISPERWOOD IS SAVED','The old grove shines once more.',5);document.getElementById('questText').textContent='Grove restored'}
  for(let i=0;i<5;i++){let h=document.querySelectorAll('.heart')[i];h&&h.classList.toggle('empty',i>=player.health)}
}
function render(){
  drawGround();drawRuins();
  renderQueue.sort((a,b)=>a.obj.y-b.obj.y);
  renderQueue.forEach(item=>{
    const o=item.obj;
    if(item.type==='tree')drawTree(o);
    else if(item.type==='stone')drawStone(o);
    else if(item.type==='enemy')drawEnemy(o);
    else if(item.type==='player')drawPlayer();
    else{const p=worldToScreen(o.x,o.y);if(p.x>-30&&p.x<W+30){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(o.rot);ellipse(0,0,o.s,o.s*.7,'#7f866b');ctx.restore()}}
  });
  particles.forEach(p=>{let s=worldToScreen(p.x,p.y);ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(s.x,s.y,3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1});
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
dashBtn.addEventListener('pointerdown',e=>{e.preventDefault();dash()},{passive:false});
document.getElementById('startBtn').addEventListener('pointerdown',e=>e.stopPropagation());
