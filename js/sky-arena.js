import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = id => document.getElementById(id);
const hub = $('arcadeHub');
const screen = $('arenaGameScreen');
const viewport = $('arenaViewport');
let renderer, scene, camera, player, clock, frame = 0, started = false, yaw = 0, pitch = -0.18, thirdPerson = false, pointerLocked = false;
const keys = Object.create(null), touch = Object.create(null);
const velocity = new THREE.Vector3();
const platforms = [];
const obstacles = [];
let hp = 100, spawnSettle = 0;
let playerSpawn = {x:0,z:0};
let cpus = [], playerAttackTime = 0, playerAttackCooldown = 0, hitFeedbackTime = 0, blocking = false;
const thrownBombs=[], combatEffects=[];
const arenaBgm = new Audio(new URL('../sky-arena-bgm.mp3',import.meta.url).href);
arenaBgm.loop = true;
arenaBgm.volume = 0.38;
function playArenaBgm(){ arenaBgm.play().catch(()=>{ $('arenaStatus').textContent='BGMを再生できません。もう一度画面をクリックしてください'; }); }
function stopArenaBgm(){ arenaBgm.pause(); arenaBgm.currentTime = 0; }
const inventory=Array(10).fill(null);
let selectedSlot=0, chests=[], eliminated=false, inventoryOpen=false;
let thirdPersonWeapon=null, firstPersonWeapon=null, rightArm=null, leftArm=null, leftLeg=null, rightLeg=null, characterRig=null, bodyMesh=null, headMesh=null;
const itemDefs={sword:{name:'剣',icon:'⚔️'},axe:{name:'斧',icon:'🪓'},spear:{name:'槍',icon:'🔱'},shield:{name:'盾',icon:'🛡️'},potion:{name:'回復薬',icon:'🧪'},bomb:{name:'爆弾',icon:'💣'},bow:{name:'弓',icon:'🏹'},ammo:{name:'弾薬',icon:'◉'}};

function showHub(){
  stopArenaBgm();
  if(document.pointerLockElement) document.exitPointerLock();
  screen.hidden = true; hub.hidden = false;
  if(frame) cancelAnimationFrame(frame);
  frame = 0;
}
$('openSkyArena')?.addEventListener('click',()=>{hub.hidden=true;screen.hidden=false;playArenaBgm();startArena();});
$('arenaBack')?.addEventListener('click',showHub);
$('arenaViewToggle')?.addEventListener('click',()=>{
  thirdPerson=!thirdPerson;
  $('arenaViewToggle').textContent=thirdPerson?'一人称に切替':'三人称に切替';
  player.visible=thirdPerson;
  if(thirdPersonWeapon)thirdPersonWeapon.visible=thirdPerson;
  if(firstPersonWeapon)firstPersonWeapon.visible=!thirdPerson;
});
$('arenaFullscreen')?.addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await screen.requestFullscreen();}
  catch{$('arenaHelp').textContent='全画面表示に対応していません';}
});
document.addEventListener('fullscreenchange',()=>{$('arenaFullscreen').textContent=document.fullscreenElement===screen?'全画面を終了':'全画面';});

function startArena(){
  if(started){if(!frame)loop();return;}
  started=true;
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x8db4d2);
  scene.fog=new THREE.Fog(0x8db4d2,130,330);
  camera=new THREE.PerspectiveCamera(76,1,.1,600);
  camera.position.set(0,0,0);
  scene.add(camera); // カメラに取り付けた一人称用モデルも描画する
  renderer=new THREE.WebGLRenderer({canvas:$('arenaCanvas'),antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  scene.add(new THREE.HemisphereLight(0xe5f3ff,0x35435c,2.1));
  const sun=new THREE.DirectionalLight(0xffe8c8,2.4);sun.position.set(-55,100,35);scene.add(sun);
  const fill=new THREE.DirectionalLight(0x9acbff,1.15);fill.position.set(70,35,-70);scene.add(fill);
  buildArena();
  setupInventory();
  clock=new THREE.Clock();
  resize();
  window.addEventListener('resize',resize);
  $('arenaLoading').classList.add('done');
  setTimeout(()=>$('arenaLoading').hidden=true,550);
  loop();
}
function makeIsland(x,z,r,topY,main=false){
  const group=new THREE.Group();group.position.set(x,topY,z);scene.add(group);
  const grass=new THREE.MeshStandardMaterial({color:main?0x78a979:0x83b47d,roughness:.95});
  const soil=new THREE.MeshStandardMaterial({color:0x675d58,roughness:1,flatShading:true});
  const top=new THREE.Mesh(new THREE.CylinderGeometry(r,r*.72,3.2,main?12:9),grass);
  top.position.y=-1.6;group.add(top);
  const underside=new THREE.Mesh(new THREE.ConeGeometry(r*.73,main?17:12,main?12:9),soil);
  underside.position.y=-11;underside.rotation.y=.18;group.add(underside);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(r*.91,.22,5,main?12:9),new THREE.MeshStandardMaterial({color:0xb6d39b,roughness:.9}));
  rim.rotation.x=Math.PI/2;rim.position.y=-.05;group.add(rim);
  platforms.push({type:'circle',x,z,r:r-.62,y:topY});
  if(main){
    addTree(group,-6,1.5,-4,7,0x397452);
    registerObstacle(x-6,z-4,1.05);
    addRock(group,-8,1.2,5,2.7);registerObstacle(x-8,z+5,2.7);
    addRock(group,8,1.2,-5,2.2);registerObstacle(x+8,z-5,2.2);
  }else{
    addTree(group,0,1.5,0,4.2,0x3d7954);
    registerObstacle(x,z,0.9);
    addRock(group,3,1.1,2,1.8);registerObstacle(x+3,z+2,1.8);
  }
  return group;
}
function registerObstacle(x,z,r){obstacles.push({x,z,r});}
function addTree(parent,x,y,z,h,color){
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.35,.55,h*.52,6),new THREE.MeshStandardMaterial({color:0x76533e,roughness:1}));
  trunk.position.set(x,y+h*.25,z);parent.add(trunk);
  const leaves=new THREE.Mesh(new THREE.ConeGeometry(h*.32,h*.7,7),new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:true}));
  leaves.position.set(x,y+h*.72,z);parent.add(leaves);
}
function addRock(parent,x,y,z,size){
  const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(size,0),new THREE.MeshStandardMaterial({color:0x89908c,roughness:1,flatShading:true}));
  rock.position.set(x,y+size*.35,z);rock.rotation.set(.2,.7,.1);parent.add(rock);
}
function addBridge(ax,az,bx,bz,ay,by){
  const dx=bx-ax,dz=bz-az,dy=by-ay,len=Math.hypot(dx,dy,dz);
  const direction=new THREE.Vector3(dx,dy,dz).normalize();
  const center=new THREE.Vector3((ax+bx)/2,(ay+by)/2,(az+bz)/2);
  const bridge=new THREE.Mesh(new THREE.BoxGeometry(len,.62,3.1),new THREE.MeshStandardMaterial({color:0x9a8064,roughness:.9}));
  bridge.position.copy(center);
  bridge.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),direction);
  scene.add(bridge);
  const railMat=new THREE.MeshStandardMaterial({color:0x5c4b42,roughness:1});
  for(const side of [-1,1]){
    const rail=new THREE.Mesh(new THREE.BoxGeometry(len,.42,.22),railMat);
    rail.position.copy(center).add(new THREE.Vector3(0,.48,0));
    rail.quaternion.copy(bridge.quaternion);
    rail.position.add(new THREE.Vector3(0,0,side*1.48).applyQuaternion(bridge.quaternion));
    scene.add(rail);
  }
  platforms.push({type:'bridge',ax,az,bx,bz,ay:ay+.31,by:by+.31,width:1.78});
}
function makeHeldWeapon(kind){
  const root=new THREE.Group();
  const metal=new THREE.MeshStandardMaterial({color:0xbfcbd4,metalness:.78,roughness:.28});
  const darkMetal=new THREE.MeshStandardMaterial({color:0x384451,metalness:.65,roughness:.35});
  const grip=new THREE.MeshStandardMaterial({color:0x65432f,roughness:.8});
  const gold=new THREE.MeshStandardMaterial({color:0xd9ad55,metalness:.65,roughness:.3});
  if(kind==='sword'){
    const handle=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.48,8),grip);handle.position.y=-.08;root.add(handle);
    const guard=new THREE.Mesh(new THREE.BoxGeometry(.58,.11,.16),gold);guard.position.y=.18;root.add(guard);
    const blade=new THREE.Mesh(new THREE.BoxGeometry(.19,1.12,.075),metal);blade.position.y=.79;root.add(blade);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(.135,.32,4),metal);tip.position.y=1.49;root.add(tip);
  }else if(kind==='bow'){
    const curve=new THREE.Mesh(new THREE.TorusGeometry(.55,.055,8,20,Math.PI*1.25),grip);
    curve.rotation.z=-Math.PI*.63;root.add(curve);
    const string=new THREE.Mesh(new THREE.BoxGeometry(.018,1.05,.018),metal);string.position.set(.02,.12,0);root.add(string);
    const gripPart=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.3,8),gold);gripPart.position.y=-.02;root.add(gripPart);
  }else if(kind==='bomb'){
    const orb=new THREE.Mesh(new THREE.SphereGeometry(.3,12,10),new THREE.MeshStandardMaterial({color:0x343b43,roughness:.55}));root.add(orb);
    const fuse=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.22,7),gold);fuse.position.y=.32;root.add(fuse);
  }else if(kind==='spear'){const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,1.55,8),grip);shaft.position.y=.48;root.add(shaft);const point=new THREE.Mesh(new THREE.ConeGeometry(.14,.48,6),metal);point.position.y=1.48;root.add(point);
  }else if(kind==='axe'){
    const handle=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,.95,8),grip);handle.position.y=.25;root.add(handle);
    const head=new THREE.Mesh(new THREE.BoxGeometry(.52,.4,.16),metal);head.position.set(.18,.7,0);root.add(head);
  }else{
    const placeholder=new THREE.Mesh(new THREE.BoxGeometry(.2,.5,.12),darkMetal);root.add(placeholder);
  }
  return root;
}
function updateHeldWeapon(){
  const entry=inventory[selectedSlot];
  const kind=entry?.id;
  if(thirdPersonWeapon){player.remove(thirdPersonWeapon);thirdPersonWeapon=null;}
  if(firstPersonWeapon){camera.remove(firstPersonWeapon);firstPersonWeapon=null;}
  if(!kind||!['sword','bow','bomb','axe','spear'].includes(kind))return;
  thirdPersonWeapon=makeHeldWeapon(kind);
  thirdPersonWeapon.position.set(.66,1.12,-.22);
  thirdPersonWeapon.rotation.set(.12,0,-.18);
  player.add(thirdPersonWeapon);
  firstPersonWeapon=new THREE.Group();
  const forearm=new THREE.Mesh(new THREE.CylinderGeometry(.105,.14,.58,8),new THREE.MeshStandardMaterial({color:0x6da8ed,roughness:.55}));
  forearm.rotation.z=-.48;forearm.position.set(-.02,-.22,.05);firstPersonWeapon.add(forearm);
  const hand=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),new THREE.MeshStandardMaterial({color:0xf0c8a6,roughness:.8}));
  hand.position.set(.12,.02,-.02);firstPersonWeapon.add(hand);
  const model=makeHeldWeapon(kind);model.position.set(.12,.12,-.04);model.scale.setScalar(.72);firstPersonWeapon.add(model);
  firstPersonWeapon.position.set(.42,-.38,-.72);
  firstPersonWeapon.rotation.set(-.22,.12,-.18);
  camera.add(firstPersonWeapon);
  firstPersonWeapon.visible=!thirdPerson;
  thirdPersonWeapon.visible=thirdPerson;
}
function buildArena(){
  makeIsland(0,0,19,10,true);
  const ring=42;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4-Math.PI/2,x=Math.cos(a)*ring,z=Math.sin(a)*ring;
    makeIsland(x,z,9,13,false);
    addBridge(x*.43,z*.43,x*.79,z*.79,9.69,12.69);
  }
  const cloudMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.42});
  for(let i=0;i<24;i++){
    const a=i*2.399,r=75+(i%5)*13;
    const cloud=new THREE.Mesh(new THREE.SphereGeometry(2.5+(i%4),8,6),cloudMat);
    cloud.position.set(Math.cos(a)*r,8+(i%6)*5,Math.sin(a)*r);cloud.scale.y=.35;scene.add(cloud);
  }
  player=new THREE.Group();
  characterRig=new THREE.Group();player.add(characterRig);
  bodyMesh=new THREE.Mesh(new THREE.CapsuleGeometry(.42,1,5,9),new THREE.MeshStandardMaterial({color:0x6da8ed,roughness:.48,metalness:.12}));
  bodyMesh.position.y=.9;characterRig.add(bodyMesh);
  headMesh=new THREE.Mesh(new THREE.SphereGeometry(.34,12,10),new THREE.MeshStandardMaterial({color:0xf0c8a6,roughness:.8}));
  headMesh.position.y=1.95;characterRig.add(headMesh);
  const armMat=new THREE.MeshStandardMaterial({color:0x6da8ed,roughness:.55});
  const legMat=new THREE.MeshStandardMaterial({color:0x354d70,roughness:.65});
  rightArm=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.72,8),armMat);rightArm.name='rightArm';rightArm.position.set(.55,1.25,-.08);rightArm.rotation.z=-.28;characterRig.add(rightArm);
  leftArm=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.72,8),armMat);leftArm.name='leftArm';leftArm.position.set(-.55,1.25,-.08);leftArm.rotation.z=.28;characterRig.add(leftArm);
  leftLeg=new THREE.Mesh(new THREE.CylinderGeometry(.17,.19,.68,8),legMat);leftLeg.name='leftLeg';leftLeg.position.set(-.22,.36,0);characterRig.add(leftLeg);
  rightLeg=new THREE.Mesh(new THREE.CylinderGeometry(.17,.19,.68,8),legMat);rightLeg.name='rightLeg';rightLeg.position.set(.22,.36,0);characterRig.add(rightLeg);
  const playerIslandAngle=-Math.PI/2;
  playerSpawn={x:Math.cos(playerIslandAngle)*42-Math.cos(playerIslandAngle)*4,z:Math.sin(playerIslandAngle)*42-Math.sin(playerIslandAngle)*4};
  spawnCpus();
  const spawnSurface=isOnPlatform(playerSpawn.x,playerSpawn.z);
  player.position.set(playerSpawn.x,(spawnSurface===null?13:spawnSurface)+.02,playerSpawn.z);
  spawnSettle=1.25;velocity.set(0,0,0);
  player.visible=thirdPerson;scene.add(player);
  $('arenaStatus').textContent=spawnSurface===null?'SPAWN ERROR · FLOOR NOT FOUND':'SPAWN CHECK · CENTRAL ISLAND '+spawnSurface.toFixed(2);
  updateHud();
  createChest(10,0,10.15);createChest(-10,1,10.15);
  for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2;createChest(Math.cos(a)*42,Math.sin(a)*42,13.15);}
}

function spawnCpus(){
  cpus=[];
  // プレイヤーとは別の4つの外島に1体ずつ配置
  const islandIndices=[1,3,5,7];
  islandIndices.forEach((islandIndex,i)=>{
    const angle=islandIndex*Math.PI/4-Math.PI/2;
    const cx=Math.cos(angle)*42,cz=Math.sin(angle)*42;
    const x=cx-Math.cos(angle)*4,z=cz-Math.sin(angle)*4;
    const surface=isOnPlatform(x,z);
    const group=new THREE.Group();
    const rig=characterRig.clone(true);
    rig.traverse(o=>{if(o.isMesh){o.material=o.material.clone();if(o.material.color&&o.material.color.getHex()===0x6da8ed)o.material.color.set([0xd66d72,0xd6a84d,0x8d79d8,0x4caaa0][i]);}});
    group.add(rig);group.position.set(x,(surface===null?13:surface)+.02,z);scene.add(group);
    const sword=makeHeldWeapon('sword');sword.position.set(.66,1.12,-.22);sword.rotation.set(.12,0,-.18);rig.add(sword);
    cpus.push({group,rig,rightArm:rig.getObjectByName('rightArm'),leftArm:rig.getObjectByName('leftArm'),leftLeg:rig.getObjectByName('leftLeg'),rightLeg:rig.getObjectByName('rightLeg'),sword,hp:100,cooldown:1+i*.25,attackTime:0,hitFlash:0,alive:true,id:i+1});
  });
  updateCpuStatus();
}
function updateCpuStatus(){
  const alive=cpus.filter(c=>c.alive).length;
  $('arenaStatus').textContent=alive?('CPU BATTLE · '+alive+' ENEMIES REMAINING'):'VICTORY · ALL CPU DEFEATED';
}
function showHitFeedback(label='HIT!'){
  hitFeedbackTime=.42;
  const mark=$('arenaHitFeedback');
  if(mark){mark.textContent=label;mark.classList.remove('show');void mark.offsetWidth;mark.classList.add('show');}
}
function damageCpu(cpu,damage,knockback=0.65){
  if(!cpu||!cpu.alive)return;
  cpu.hp=Math.max(0,cpu.hp-damage);cpu.hitFlash=.28;
  const dx=cpu.group.position.x-player.position.x,dz=cpu.group.position.z-player.position.z,d=Math.hypot(dx,dz)||1;
  cpu.group.position.x+=dx/d*knockback;cpu.group.position.z+=dz/d*knockback;
  showHitFeedback('✦ HIT  -'+damage);
  $('arenaStatus').textContent='CPU '+cpu.id+' に命中 · HP '+cpu.hp;
  if(cpu.hp<=0){cpu.alive=false;scene.remove(cpu.group);updateCpuStatus();}
}
function nearestCpuInAim(range,cone=.25){
  const fx=Math.sin(yaw),fz=Math.cos(yaw);let target=null,best=range;
  for(const cpu of cpus){
    if(!cpu.alive)continue;
    const dx=cpu.group.position.x-player.position.x,dz=cpu.group.position.z-player.position.z;
    const dist=Math.hypot(dx,dz),facing=(dx*fx+dz*fz)/(dist||1);
    if(dist<best&&facing>cone){best=dist;target=cpu;}
  }
  return target;
}
function throwBomb(){
  const bomb=makeHeldWeapon('bomb');
  const start=player.position.clone().add(new THREE.Vector3(Math.sin(yaw)*.8,1.35,Math.cos(yaw)*.8));
  bomb.position.copy(start);scene.add(bomb);
  thrownBombs.push({mesh:bomb,velocity:new THREE.Vector3(Math.sin(yaw)*13,5,Math.cos(yaw)*13),life:1.05});
}
function useSelectedItem(){
  if(eliminated||inventoryOpen||playerAttackCooldown>0)return;
  const entry=inventory[selectedSlot],kind=entry?.id;
  if(!kind){$('arenaStatus').textContent='アイテムを選択してください';return;}
  if(kind==='potion'){
    if(hp>=100){$('arenaStatus').textContent='HPは満タンです';return;}
    hp=Math.min(100,hp+38);entry.count--;if(entry.count<=0)inventory[selectedSlot]=null;
    updateHud();renderInventory();updateHeldWeapon();$('arenaStatus').textContent='回復薬を使用 · HP '+hp;showHitFeedback('+38 HP');playerAttackCooldown=.35;return;
  }
  if(kind==='shield'){$('arenaStatus').textContent='右クリック長押しで防御';return;}
  if(kind==='bomb'){
    throwBomb();entry.count--;if(entry.count<=0)inventory[selectedSlot]=null;
    renderInventory();updateHeldWeapon();playerAttackCooldown=.75;$('arenaStatus').textContent='爆弾を投げた！';return;
  }
  if(kind==='bow'){
    if(!inventory.some(e=>e?.id==='ammo'&&e.count>0)){$('arenaStatus').textContent='弾薬がありません';return;}
    const ammo=inventory.find(e=>e?.id==='ammo'&&e.count>0);ammo.count--;
    if(ammo.count<=0)inventory[inventory.indexOf(ammo)]=null;
    const target=nearestCpuInAim(34,.08);
    playerAttackCooldown=.85;playerAttackTime=.28;
    if(target)damageCpu(target,25,.25);else $('arenaStatus').textContent='矢を放った · MISS';
    renderInventory();updateHeldWeapon();return;
  }
  if(!['sword','axe','spear'].includes(kind)){$('arenaStatus').textContent='このアイテムは攻撃に使えません';return;}
  const damage=kind==='axe'?48:kind==='spear'?27:34,range=kind==='axe'?3.2:kind==='spear'?5.1:3.65;
  playerAttackCooldown=kind==='axe'?.88:kind==='spear'?.72:.58;playerAttackTime=.38;
  const target=nearestCpuInAim(range,.18);
  if(target)damageCpu(target,damage,kind==='axe'?.95:kind==='spear'?.35:.65);
  else{$('arenaStatus').textContent='攻撃 · MISS';}
}
function performPlayerAttack(){useSelectedItem();}
function updateCpus(dt){
  for(const cpu of cpus){
    if(!cpu.alive)continue;
    cpu.cooldown=Math.max(0,cpu.cooldown-dt);
    cpu.attackTime=Math.max(0,cpu.attackTime-dt);
    cpu.hitFlash=Math.max(0,cpu.hitFlash-dt);

    // まず中央島へ進み、中央島に集まった相手を全員敵として狙う
    const centerDistance=Math.hypot(cpu.group.position.x,cpu.group.position.z);
    let target=null;
    if(centerDistance<=18){
      let best=Infinity;
      const playerDistance=Math.hypot(player.position.x-cpu.group.position.x,player.position.z-cpu.group.position.z);
      if(!eliminated&&Math.hypot(player.position.x,player.position.z)<=21&&playerDistance<best){
        best=playerDistance;target={kind:'player',group:player};
      }
      for(const other of cpus){
        if(other===cpu||!other.alive||Math.hypot(other.group.position.x,other.group.position.z)>21)continue;
        const dist=Math.hypot(other.group.position.x-cpu.group.position.x,other.group.position.z-cpu.group.position.z);
        if(dist<best){best=dist;target={kind:'cpu',cpu:other,group:other.group};}
      }
    }
    const destination=target?target.group.position:new THREE.Vector3(0,cpu.group.position.y,0);
    const dx=destination.x-cpu.group.position.x,dz=destination.z-cpu.group.position.z;
    const dist=Math.hypot(dx,dz)||1,fx=dx/dist,fz=dz/dist;
    cpu.group.rotation.y=Math.atan2(fx,fz);
    if(dist>2.25){
      const speed=3.15,step=Math.min(speed*dt,dist-2.0);
      const steps=Math.max(1,Math.ceil(step/.16));
      for(let n=0;n<steps;n++){
        const amount=step/steps;
        let nx=cpu.group.position.x+fx*amount,nz=cpu.group.position.z+fz*amount;
        if(collidesWithObstacle(nx,nz)){
          let found=false;
          for(const sign of [1,-1]){
            const tx=cpu.group.position.x-fz*amount*sign;
            const tz=cpu.group.position.z+fx*amount*sign;
            if(!collidesWithObstacle(tx,tz)&&isOnPlatform(tx,tz)!==null){nx=tx;nz=tz;found=true;break;}
          }
          if(!found)break;
        }
        const support=isOnPlatform(nx,nz);
        // 足元に橋・島がある場合だけ進み、足元の高さも橋の傾斜に追従
        if(support===null||Math.abs(support-(cpu.group.position.y-.02))>1.2)break;
        cpu.group.position.x=nx;cpu.group.position.z=nz;cpu.group.position.y=support+.02;
      }
    }else if(target&&cpu.cooldown<=0){
      cpu.cooldown=1.35;cpu.attackTime=.42;
      if(target.kind==='player'){
        const incoming=blocking&&inventory[selectedSlot]?.id==='shield'?3:11;
        hp=Math.max(0,hp-incoming);updateHud();
        if(incoming<11)showHitFeedback('BLOCK!');
        player.position.x+=fx*.32;player.position.z+=fz*.32;
        $('arenaStatus').textContent='CPU '+cpu.id+' がプレイヤーを攻撃 · HP '+hp;
        if(hp<=0)eliminate('CPUに倒されました');
      }else{
        const victim=target.cpu;
        victim.hp=Math.max(0,victim.hp-22);victim.hitFlash=.22;
        victim.group.position.x+=fx*.24;victim.group.position.z+=fz*.24;
        $('arenaStatus').textContent='CPU '+cpu.id+' と CPU '+victim.id+' が交戦 · 相手HP '+victim.hp;
        if(victim.hp<=0){victim.alive=false;scene.remove(victim.group);updateCpuStatus();}
      }
    }
    const t=clock.elapsedTime*8;
    const moving=dist>2.3;
    cpu.leftLeg.rotation.x=moving?Math.sin(t+cpu.id)*.48:0;
    cpu.rightLeg.rotation.x=moving?-Math.sin(t+cpu.id)*.48:0;
    cpu.leftArm.rotation.x=moving?-Math.sin(t+cpu.id)*.28:0;
    cpu.rightArm.rotation.x=cpu.attackTime>0?-.9+Math.sin((.42-cpu.attackTime)/.42*Math.PI)*-.8:(moving?Math.sin(t+cpu.id)*.2:0);
    cpu.sword.rotation.z=cpu.attackTime>0?-.9:Math.sin(t)*.04;
    cpu.rig.traverse(o=>{if(o.isMesh&&o.material?.emissive){o.material.emissive.setHex(cpu.hitFlash>0?0x661111:0x000000);}});
  }
}
function createChest(x,z,y){
 const group=new THREE.Group();group.position.set(x,y,z);
 const wood=new THREE.MeshStandardMaterial({color:0x87552f,roughness:.85});
 const gold=new THREE.MeshStandardMaterial({color:0xe2b64f,metalness:.55,roughness:.35});
 const base=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.05,1.25),wood);base.position.y=.52;group.add(base);
 const lid=new THREE.Mesh(new THREE.BoxGeometry(1.86,.42,1.3),wood);lid.position.y=1.23;group.add(lid);
 const band=new THREE.Mesh(new THREE.BoxGeometry(.2,1.12,1.32),gold);band.position.y=.61;group.add(band);
 scene.add(group);chests.push({group,lid,x,z,y,opened:false,openProgress:0});
}
function setupInventory(){inventory[0]={id:'sword',count:1};inventory[1]={id:'potion',count:1};inventory[2]={id:'bow',count:1};inventory[3]={id:'ammo',count:8};inventory[4]={id:'shield',count:1};renderInventory();updateHeldWeapon();}
function renderInventory(){
 const slot=(entry,i)=>{const d=entry?itemDefs[entry.id]:null;return '<button class="arena-slot '+(i===selectedSlot?'active':'')+'" data-slot="'+i+'"><span class="slot-key">'+(i<9?i+1:0)+'</span><span class="slot-icon">'+(d?d.icon:'')+'</span><span class="slot-name">'+(d?d.name:'空')+(entry&&entry.count>1?' ×'+entry.count:'')+'</span></button>';};
 $('arenaHotbar').innerHTML=inventory.slice(0,9).map(slot).join('');
 $('arenaInventoryGrid').innerHTML=inventory.map(slot).join('');
 document.querySelectorAll('#arenaHotbar [data-slot],#arenaInventoryGrid [data-slot]').forEach(b=>b.addEventListener('click',()=>selectSlot(Number(b.dataset.slot))));
}
function selectSlot(i){selectedSlot=i;renderInventory();updateHeldWeapon();}
function addItem(id,count=1){
 const stack=inventory.findIndex(e=>e&&e.id===id&&!['sword','shield','bow','axe','spear'].includes(id));
 if(stack>=0)inventory[stack].count+=count;
 else{const empty=inventory.findIndex(e=>!e);if(empty<0){$('arenaStatus').textContent='インベントリがいっぱいです';return;}inventory[empty]={id,count};}
 renderInventory();if(selectedSlot===inventory.findIndex(e=>e&&e.id===id))updateHeldWeapon();$('arenaStatus').textContent=itemDefs[id].name+' を入手';
}
function toggleInventory(force){inventoryOpen=typeof force==='boolean'?force:!inventoryOpen;$('arenaInventory').hidden=!inventoryOpen;if(inventoryOpen&&document.pointerLockElement)document.exitPointerLock();}
function updateHud(){$('arenaHpText').textContent=Math.ceil(hp)+' / 100';$('arenaHpBar').style.width=Math.max(0,hp)+'%';}
function eliminate(reason){if(eliminated)return;eliminated=true;hp=0;updateHud();velocity.set(0,0,0);if(document.pointerLockElement)document.exitPointerLock();$('arenaDeathReason').textContent=reason;$('arenaDeath').hidden=false;$('arenaStatus').textContent='ELIMINATED';}
function resetRound(){eliminated=false;blocking=false;thrownBombs.forEach(b=>scene.remove(b.mesh));thrownBombs.length=0;combatEffects.forEach(fx=>{scene.remove(fx.mesh);fx.mesh.geometry.dispose();fx.mesh.material.dispose();});combatEffects.length=0;hp=100;playerAttackTime=0;playerAttackCooldown=0;cpus.forEach(c=>scene.remove(c.group));spawnCpus();const spawnSurface=isOnPlatform(playerSpawn.x,playerSpawn.z);player.position.set(playerSpawn.x,(spawnSurface===null?13:spawnSurface)+.02,playerSpawn.z);velocity.set(0,0,0);spawnSettle=1.25;chests.forEach(c=>{c.opened=false;c.openProgress=0;c.lid.rotation.x=0;c.group.visible=true;});inventory.fill(null);inventory[0]={id:'sword',count:1};inventory[1]={id:'potion',count:1};inventory[2]={id:'bow',count:1};inventory[3]={id:'ammo',count:8};inventory[4]={id:'shield',count:1};updateHeldWeapon();$('arenaDeath').hidden=true;updateHud();renderInventory();$('arenaStatus').textContent='FOUNDATION BUILD · READY';}
function interactChest(){if(eliminated||inventoryOpen)return;let nearest=null,best=5;for(const c of chests){if(c.opened)continue;const d=Math.hypot(player.position.x-c.x,player.position.z-c.z);if(d<best){best=d;nearest=c;}}if(!nearest)return;nearest.opened=true;const pool=['axe','shield','potion','bomb','bow','ammo','spear'];const id=pool[Math.floor(Math.random()*pool.length)];addItem(id,id==='ammo'?5:1);}

function resize(){
  if(!renderer||!viewport)return;
  const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
function onPointerMove(e){
  if(!pointerLocked)return;
  yaw-=e.movementX*.0022;
  pitch-=e.movementY*.0018;
  pitch=THREE.MathUtils.clamp(pitch,-1.25,1.15);
}
$('arenaCanvas').addEventListener('click',()=>{if(!pointerLocked&&$('arenaCanvas').requestPointerLock)$('arenaCanvas').requestPointerLock();});
document.addEventListener('pointerlockchange',()=>{pointerLocked=document.pointerLockElement===$('arenaCanvas');$('arenaHelp').textContent=pointerLocked?'WASDで移動 · SPACEでジャンプ · ESCで解除':'画面をクリックして視点操作 · ESCで解除';});
document.addEventListener('mousemove',onPointerMove);
document.addEventListener('mousedown',e=>{if(screen.hidden)return;if(e.button===0&&pointerLocked)performPlayerAttack();if(e.button===2){blocking=true;}});
document.addEventListener('mouseup',e=>{if(e.button===2){blocking=false;if(inventory[selectedSlot]?.id==='shield')$('arenaStatus').textContent='シールド解除';}});
document.addEventListener('contextmenu',e=>{if(!screen.hidden)e.preventDefault();});
$('arenaAttack')?.addEventListener('pointerdown',e=>{e.preventDefault();performPlayerAttack();});
document.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&!screen.hidden)e.preventDefault();});
document.addEventListener('keyup',e=>{keys[e.code]=false;});
document.addEventListener('keydown',e=>{if(screen.hidden||eliminated)return;if(e.code==='Tab'){e.preventDefault();toggleInventory();}if(e.code==='Escape'&&inventoryOpen)toggleInventory(false);if(e.code==='KeyE')interactChest();if(/^Digit[1-9]$/.test(e.code))selectSlot(Number(e.code.slice(5))-1);if(e.code==='Digit0')selectSlot(9);});
$('arenaInventoryClose').addEventListener('click',()=>toggleInventory(false));$('arenaRespawn').addEventListener('click',resetRound);
document.querySelectorAll('[data-arena-move]').forEach(btn=>{
  const key=btn.dataset.arenaMove;
  btn.addEventListener('pointerdown',e=>{e.preventDefault();touch[key]=true;btn.setPointerCapture(e.pointerId);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>btn.addEventListener(type,()=>touch[key]=false));
});
$('arenaJump').addEventListener('pointerdown',e=>{e.preventDefault();keys.Space=true;});
$('arenaJump').addEventListener('pointerup',()=>keys.Space=false);
function isOnPlatform(x,z){
  let best=null;
  for(const p of platforms){
    if(p.type==='circle'&&Math.hypot(x-p.x,z-p.z)<=p.r){
      if(best===null||p.y>best)best=p.y;
    }else if(p.type==='bridge'){
      const dx=p.bx-p.ax,dz=p.bz-p.az,l2=dx*dx+dz*dz;
      const t=THREE.MathUtils.clamp(((x-p.ax)*dx+(z-p.az)*dz)/l2,0,1);
      const px=p.ax+t*dx,pz=p.az+t*dz;
      if(Math.hypot(x-px,z-pz)<=p.width){
        const y=THREE.MathUtils.lerp(p.ay,p.by,t);
        if(best===null||y>best)best=y;
      }
    }
  }
  return best;
}
function collidesWithObstacle(x,z){
  const playerRadius=.62;
  return obstacles.some(o=>{
    const dx=x-o.x,dz=z-o.z,min=o.r+playerRadius;
    return dx*dx+dz*dz<min*min;
  });
}
function update(dt){
  if(eliminated||inventoryOpen)return;
  hitFeedbackTime=Math.max(0,hitFeedbackTime-dt);
  if(hitFeedbackTime===0)$('arenaHitFeedback')?.classList.remove('show');
  for(let i=combatEffects.length-1;i>=0;i--){
    const fx=combatEffects[i];fx.life-=dt;const progress=1-fx.life/fx.maxLife;
    fx.mesh.scale.setScalar(.25+progress*1.9);
    fx.mesh.material.opacity=Math.max(0,1-progress);
    if(fx.life<=0){scene.remove(fx.mesh);fx.mesh.geometry.dispose();fx.mesh.material.dispose();combatEffects.splice(i,1);}
  }
  for(let i=thrownBombs.length-1;i>=0;i--){
    const b=thrownBombs[i];b.life-=dt;b.velocity.y-=12*dt;b.mesh.position.addScaledVector(b.velocity,dt);
    if(b.life<=0){
      const pos=b.mesh.position.clone();
      const ring=new THREE.Mesh(new THREE.TorusGeometry(2.8,.09,6,24),new THREE.MeshBasicMaterial({color:0xffc46b,transparent:true,opacity:.9}));
      ring.position.copy(pos);ring.rotation.x=Math.PI/2;ring.scale.setScalar(.25);scene.add(ring);
      combatEffects.push({mesh:ring,life:.38,maxLife:.38});
      cpus.forEach(cpu=>{if(cpu.alive&&cpu.group.position.distanceTo(pos)<4.5){cpu.hp=Math.max(0,cpu.hp-42);cpu.hitFlash=.3;if(cpu.hp<=0){cpu.alive=false;scene.remove(cpu.group);updateCpuStatus();}}});
      scene.remove(b.mesh);thrownBombs.splice(i,1);showHitFeedback('BOOM!');
    }
  }
  const spawning=spawnSettle>0;
  if(spawning){
    const spawnSurface=isOnPlatform(playerSpawn.x,playerSpawn.z);
    player.position.x=playerSpawn.x;player.position.z=playerSpawn.z;
    if(spawnSurface!==null)player.position.y=spawnSurface+.02;
    velocity.set(0,0,0);
    spawnSettle=Math.max(0,spawnSettle-dt);
    if(spawnSettle===0)updateCpuStatus();
  }
  const forward=spawning?0:(keys.KeyS||keys.ArrowDown||touch.back?1:0)-(keys.KeyW||keys.ArrowUp||touch.forward?1:0);
  const side=spawning?0:(keys.KeyD||keys.ArrowRight||touch.right?1:0)-(keys.KeyA||keys.ArrowLeft||touch.left?1:0);
  const speed=(keys.ShiftLeft||keys.ShiftRight?15:9);
  const move=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const wish=move.multiplyScalar(forward).add(right.multiplyScalar(side));
  if(wish.lengthSq()>0)wish.normalize().multiplyScalar(speed);
  velocity.x=THREE.MathUtils.damp(velocity.x,wish.x,10,dt);
  velocity.z=THREE.MathUtils.damp(velocity.z,wish.z,10,dt);
  const previousFeet=player.position.y-.02;
  const wasStandingSurface=isOnPlatform(player.position.x,player.position.z);
  const wasGrounded=spawning||(wasStandingSurface!==null&&Math.abs(previousFeet-wasStandingSurface)<.14&&velocity.y<=.1);
  if(wasGrounded){
    velocity.y=0;
    if(keys.Space&&!spawning){velocity.y=9.5;keys.Space=false;}
  }else{
    velocity.y-=24*dt;
  }
  const horizontalDistance=Math.hypot(velocity.x*dt,velocity.z*dt);
  const moveSteps=Math.max(1,Math.ceil(horizontalDistance/.2));
  const stepX=velocity.x*dt/moveSteps,stepZ=velocity.z*dt/moveSteps;
  for(let i=0;i<moveSteps;i++){
    const nx=player.position.x+stepX,nz=player.position.z+stepZ;
    const support=isOnPlatform(nx,nz);
    const safeGround=!wasGrounded||(support!==null&&Math.abs(support-(player.position.y-.02))<1.05);
    if(safeGround&&!collidesWithObstacle(nx,player.position.z))player.position.x=nx;else velocity.x=0;
    const nz2=player.position.z+stepZ;
    const support2=isOnPlatform(player.position.x,nz2);
    const safeGround2=!wasGrounded||(support2!==null&&Math.abs(support2-(player.position.y-.02))<1.05);
    if(safeGround2&&!collidesWithObstacle(player.position.x,nz2))player.position.z=nz2;else velocity.z=0;
  }
  const nextY=player.position.y+velocity.y*dt;
  const landingSurface=isOnPlatform(player.position.x,player.position.z);
  const nextFeet=nextY-.02;
  const crossedSurface=landingSurface!==null&&velocity.y<=0&&previousFeet>=landingSurface-.14&&nextFeet<=landingSurface+.08;
  if(crossedSurface){
    player.position.y=landingSurface+.02;
    velocity.y=0;
  }else{
    player.position.y=nextY;
  }
  if(player.position.y < -18)eliminate('島から落下しました');
  playerAttackCooldown=Math.max(0,playerAttackCooldown-dt);playerAttackTime=Math.max(0,playerAttackTime-dt);
  updateCpus(dt);
  const animTime=clock.elapsedTime;
  const horizontalSpeed=Math.hypot(velocity.x,velocity.z);
  const stride=Math.sin(animTime*10)*Math.min(1,horizontalSpeed/3.5);
  const airborne=Math.abs(velocity.y)>.55;
  if(characterRig){
    characterRig.position.y=Math.sin(animTime*2.4)*.018+(horizontalSpeed>.5?Math.abs(Math.sin(animTime*10))*.035:0);
    characterRig.rotation.z=THREE.MathUtils.damp(characterRig.rotation.z,-Math.sign(velocity.x*Math.cos(yaw)-velocity.z*Math.sin(yaw))*.035*Math.min(1,horizontalSpeed/5),8,dt);
    leftLeg.rotation.x=airborne?-.42:stride*.62;rightLeg.rotation.x=airborne?.58:-stride*.62;
    leftArm.rotation.x=airborne?-.65:-stride*.42;rightArm.rotation.x=airborne?-.85:stride*.42;
    rightArm.rotation.z=-.28+(airborne?-.12:0)+(playerAttackTime>0?-.9*Math.sin((.38-playerAttackTime)/.38*Math.PI):0);
    if(playerAttackTime>0)rightArm.rotation.x=-1.5*Math.sin((.38-playerAttackTime)/.38*Math.PI);
    headMesh.rotation.x=airborne?-.06:Math.sin(animTime*1.4)*.012;
  }
  if(thirdPersonWeapon)thirdPersonWeapon.rotation.z=playerAttackTime>0?-.18-1.15*Math.sin((.38-playerAttackTime)/.38*Math.PI):-.18+Math.sin(animTime*10)*Math.min(.08,horizontalSpeed*.008);
  if(firstPersonWeapon)firstPersonWeapon.rotation.z=playerAttackTime>0?-.18-1.15*Math.sin((.38-playerAttackTime)/.38*Math.PI):-.18+Math.sin(animTime*10)*Math.min(.035,horizontalSpeed*.004);
  for(const chest of chests){
    if(chest.opened)chest.openProgress=Math.min(1,chest.openProgress+dt*3.2);
    chest.lid.rotation.x=-chest.openProgress*1.45;
  }
  let near=false;for(const c of chests){if(!c.opened&&Math.hypot(player.position.x-c.x,player.position.z-c.z)<5)near=true;}$('arenaInteract').style.display=near?'block':'none';
  player.rotation.y=yaw;
  const eye=player.position.clone().add(new THREE.Vector3(0,thirdPerson?2.15:1.55,0));
  if(thirdPerson){
    const behind=new THREE.Vector3(-Math.sin(yaw)*7,3.2,-Math.cos(yaw)*7);
    camera.position.copy(eye).add(behind);
    camera.lookAt(eye.clone().add(new THREE.Vector3(Math.sin(yaw)*2,pitch*3,Math.cos(yaw)*2)));
  }else{
    camera.position.copy(eye);
    camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;
  }
}
function loop(){
  if(screen.hidden){frame=0;return;}
  frame=requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),.035);
  update(dt);
  renderer.render(scene,camera);
}
