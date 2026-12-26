const $=id=>document.getElementById(id),v=$('v'),c=$('c'),g=c.getContext('2d');
const show=id=>document.querySelectorAll('.s').forEach(e=>e.classList.toggle('on',e.id==id));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,x)=>{try{localStorage.setItem(k,JSON.stringify(x))}catch{}};
let mode='',hp=500,score=0,ammo=12,zoom=1,editing=false,drones=[],peer,conn,net,pose,foe='Raqib',busy=false,reloading=false,yaw=0,pitch=0,last=0,spawn=0;

$('nick').value=load('nick','');$('nick').oninput=e=>save('nick',e.target.value);
const av=load('av','');if(av)$('av').src=av;
$('pic').onchange=e=>{const f=e.target.files[0];if(!f)return;const i=new Image();i.onload=()=>{const k=document.createElement('canvas'),m=Math.min(i.width,i.height);k.width=k.height=128;k.getContext('2d').drawImage(i,(i.width-m)/2,(i.height-m)/2,m,m,0,0,128,128);$('av').src=k.toDataURL();save('av',k.toDataURL())};i.src=URL.createObjectURL(f)};
$('play').onclick=()=>show('modes');
document.querySelector('[data-go]').onclick=()=>show('home');
$('friend').onclick=()=>show('room');
$('back').onclick=()=>location.reload();
$('exit').onclick=()=>location.reload();

// tugmalar joylashuvi (ekran foizida)
const pos=load('pos',{fire:[74,72],aim:[76,52],rel:[52,80]});
for(const id in pos){const b=$(id),put=()=>{b.style.left=pos[id][0]+'%';b.style.top=pos[id][1]+'%'};put();
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(!editing)act[id]()};
 b.onpointermove=e=>{if(editing&&b.hasPointerCapture(e.pointerId)){pos[id]=[Math.max(0,Math.min(80,(e.clientX-38)/innerWidth*100)),Math.max(0,Math.min(88,(e.clientY-38)/innerHeight*100))];put()}};}
$('edit').onclick=()=>{editing=true;show('game');$('exit').hidden=true;$('done').hidden=false;$('msg').textContent='Tugmalarni suring'};
$('done').onclick=()=>{save('pos',pos);location.reload()};

function orient(e){if(e.alpha==null)return;const r=Math.PI/180,a=e.alpha*r,b=e.beta*r,q=e.gamma*r;
 const x=-(Math.cos(a)*Math.sin(q)+Math.cos(q)*Math.sin(a)*Math.sin(b)),y=-(Math.sin(a)*Math.sin(q)-Math.cos(a)*Math.cos(q)*Math.sin(b)),z=-(Math.cos(b)*Math.cos(q));
 yaw=Math.atan2(x,y);pitch=Math.asin(Math.max(-1,Math.min(1,z)))}
async function camera(){
 if(window.DeviceOrientationEvent?.requestPermission)await DeviceOrientationEvent.requestPermission().catch(()=>{});
 addEventListener('deviceorientation',orient);
 if(!v.srcObject)v.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:640},audio:false});
 await v.play();v.width=v.videoWidth;v.height=v.videoHeight;
}
const camError=()=>alert("Kamera ochilmadi. O'yinni https havola orqali oching va kameraga ruxsat bering.");
function start(m){mode=m;show('game');$('done').hidden=true;hud();last=performance.now();requestAnimationFrame(loop)}
$('solo').onclick=async()=>{try{await camera()}catch{return camError()}start('solo');say('Atrofga qarang, dronlar kelyapti!')};

const name=()=>$('nick').value||"O'yinchi";
function wire(x){conn=x;
 x.on('open',async()=>{x.send({t:'hi',n:name()});start('duel');say("Raqibni nishonga oling");
  try{net=net||await posenet.load()}catch{say('Odamni aniqlash yuklanmadi');return}detect()});
 x.on('data',d=>{if(d.t=='hi')foe=d.n;
  if(d.t=='hit'&&hp>0){hp=Math.max(0,hp-d.d);x.send({t:'hp',h:hp,d:d.d});say(foe+' sizga tegdi: -'+d.d);navigator.vibrate?.(150);if(!hp)end("Yutqazdingiz")}
  if(d.t=='hp'){score+=d.d;say('+'+d.d+' ball. '+foe+' joni: '+d.h);if(!d.h)end("G'alaba!")}
  hud()});
 x.on('close',()=>{if(mode)say('Aloqa uzildi')});
}
$('make').onclick=async()=>{try{await camera()}catch{return camError()}
 const k=''+(1000+Math.random()*9000|0);peer?.destroy();peer=new Peer('nishonar-'+k);
 peer.on('open',()=>{$('code').textContent=k;$('st').textContent="Kodni do'stingizga ayting va kuting"});
 peer.on('connection',x=>{if(conn){x.close();return}wire(x)});
 peer.on('error',()=>$('st').textContent="Xona ochilmadi, qayta bosing")};
$('enter').onclick=async()=>{const k=$('join').value.trim();if(k.length!=4)return $('st').textContent='4 ta raqam yozing';
 try{await camera()}catch{return camError()}
 $('st').textContent='Ulanmoqda...';peer?.destroy();peer=new Peer();
 peer.on('open',()=>wire(peer.connect('nishonar-'+k,{reliable:true})));
 peer.on('error',()=>$('st').textContent="Xona topilmadi. Kodni tekshiring")};

async function detect(){if(!mode)return;
 try{pose=await net.estimateSinglePose(v,{flipHorizontal:false})}catch{}
 setTimeout(detect,120)}
// video nuqtasini ekran nuqtasiga o'tkazish
function map(p){const s=Math.max(innerWidth/v.videoWidth,innerHeight/v.videoHeight);
 return{x:innerWidth/2+(p.x-v.videoWidth/2)*s*zoom,y:innerHeight/2+(p.y-v.videoHeight/2)*s*zoom}}
function target(){if(!pose)return;const k={};for(const p of pose.keypoints)if(p.score>.5)k[p.part]=map(p.position);
 const L=k.leftShoulder,R=k.rightShoulder;if(!L||!R)return;
 const w=Math.abs(L.x-R.x),x=(L.x+R.x)/2,y=(L.y+R.y)/2;
 const bottom=k.leftHip&&k.rightHip?(k.leftHip.y+k.rightHip.y)/2:y+w*1.5;
 return{head:k.nose&&{...k.nose,r:w*.33},body:{x:x-w/2,y,w,h:bottom-y}}}

let flash=0,sayT;
function say(t){$('msg').textContent=t;clearTimeout(sayT);sayT=setTimeout(()=>$('msg').textContent='',2500)}
function hud(){$('hp').textContent='Jon '+hp+' / 500   O\'q '+ammo+' / 12';$('sc').textContent='Ball '+score}
function screen(d){let a=Math.atan2(Math.sin(d.yaw-yaw),Math.cos(d.yaw-yaw));const f=innerHeight*.9*zoom;
 if(Math.abs(a)>1.2)return{side:Math.sign(a)};
 return{x:innerWidth/2+Math.tan(a)*f,y:innerHeight/2-Math.tan(d.pitch-pitch)*f,r:f*.11/d.dist}}
const act={
 aim(){zoom=zoom==1?1.6:1;v.style.transform='scale('+zoom+')'},
 rel(){if(reloading||ammo==12)return;reloading=true;say("O'qlanmoqda...");setTimeout(()=>{ammo=12;reloading=false;hud()},1500)},
 fire(){if(!mode||reloading)return;if(!ammo)return say("O'q tugadi, qayta o'qlang");ammo--;flash=performance.now()+90;navigator.vibrate?.(30);
  const x=innerWidth/2,y=innerHeight/2;
  if(mode=='solo'){const i=drones.findIndex(d=>{const p=screen(d);return!p.side&&Math.hypot(p.x-x,p.y-y)<Math.max(p.r,18)});if(i>=0){drones.splice(i,1);score+=50;say('+50 ball')}}
  else{const t=target();let d=0;if(t){const h=t.head,b=t.body;
    if(h&&Math.hypot(h.x-x,h.y-y)<h.r)d=70;else if(x>b.x&&x<b.x+b.w&&y>b.y&&y<b.y+b.h)d=25}
   if(d)conn.send({t:'hit',d});else say('Tegmadi')}
  hud()}};
function end(t){mode='';alert(t+' Ballingiz: '+score);location.reload()}

function loop(now){if(!mode)return;const dt=Math.min(.05,(now-last)/1000);last=now;
 const W=c.width=innerWidth,H=c.height=innerHeight,x=W/2,y=H/2;
 if(mode=='solo'){spawn-=dt;if(spawn<=0&&drones.length<4){spawn=2.5;drones.push({yaw:yaw+Math.random()*2-1,pitch:pitch+Math.random()*.5-.15,dist:2.5,shot:3})}
  for(const d of drones){d.dist=Math.max(1,d.dist-dt*.2);d.yaw+=Math.sin(now/900+d.shot)*dt*.15;d.shot-=dt;
   if(d.shot<=0){d.shot=3.5;hp=Math.max(0,hp-20);navigator.vibrate?.(100);say('Dron otdi: -20');hud();if(!hp)return end("O'yin tugadi.")}
   const p=screen(d);g.font='bold 30px system-ui';
   if(p.side){g.fillStyle='#ff5d5d';g.fillText(p.side>0?'◀':'▶',p.side>0?8:W-34,y);continue}
   const r=p.r;g.strokeStyle='#ffc53d';g.fillStyle='#17212b';g.lineWidth=4;g.beginPath();g.moveTo(p.x-r,p.y-r/2);g.lineTo(p.x+r,p.y-r/2);g.stroke();
   for(const s of[-1,1]){g.beginPath();g.ellipse(p.x+s*r,p.y-r/2-5,r*(.2+.5*Math.abs(Math.sin(now/40))),4,0,0,7);g.stroke()}
   g.beginPath();g.arc(p.x,p.y,r*.55,0,7);g.fill();g.stroke();g.fillStyle=d.shot<.7?'#f33':'#7df';g.beginPath();g.arc(p.x,p.y,r*.18,0,7);g.fill()}}
 g.strokeStyle=now<flash?'#ff4444':'#fff';g.lineWidth=now<flash?5:2;g.beginPath();g.arc(x,y,now<flash?22:14,0,7);g.moveTo(x-24,y);g.lineTo(x-6,y);g.moveTo(x+6,y);g.lineTo(x+24,y);g.moveTo(x,y-24);g.lineTo(x,y-6);g.moveTo(x,y+6);g.lineTo(x,y+24);g.stroke();
 requestAnimationFrame(loop)}

// animatsiyalar
const hand=$('hand');hand.append($('gun').cloneNode(true));
const kick=(el,k,ms)=>el.animate(k,{duration:ms,easing:'ease-out'});
function boom(x,y){for(let i=0;i<18;i++){const b=document.createElement('div');b.className='bit';b.style.left=x+'px';b.style.top=y+'px';$('game').append(b);const a=Math.random()*7,d=40+Math.random()*80;
 kick(b,[{},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px) rotate(400deg) scale(0)`,background:'#e5484d'}],600).onfinish=()=>b.remove()}}
const fire0=act.fire,aim0=act.aim,rel0=act.rel,hud0=hud;
act.fire=()=>{const a=ammo,before=[...drones];fire0();if(ammo==a)return;
 kick(hand,[{},{transform:'translate(34px,6px) rotate(46deg)',offset:.25},{}],220);
 const f=document.createElement('div');f.className='flash';hand.append(f);setTimeout(()=>f.remove(),80);
 if(before.some(d=>!drones.includes(d)))boom(innerWidth/2,innerHeight/2)};
act.aim=()=>{aim0();hand.classList.toggle('aim',zoom>1)};
act.rel=()=>{const was=reloading;rel0();if(reloading&&!was)kick(hand,[{},{transform:'translateY(90px) rotate(-25deg)',offset:.3},{transform:'translateY(70px) rotate(5deg)',offset:.7},{}],1500)};
let oldHp=hp;hud=()=>{hud0();if(hp<oldHp)kick($('hurt'),[{opacity:.9},{opacity:0}],500);oldHp=hp};