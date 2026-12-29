import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = id => document.getElementById(id);
const hub = $('arcadeHub');
const screen = $('arenaGameScreen');
const viewport = $('arenaViewport');
let renderer, scene, camera, player, clock, frame = 0, started = false, yaw = 0, pitch = -0.18, thirdPerson = false, pointerLocked = false;
const keys = Object.create(null), touch = Object.create(null);
const velocity = new THREE.Vector3();
const platforms = [];
const WORLD_UP = new THREE.Vector3(0,1,0);
let hp = 100;

function showHub(){
  if(document.pointerLockElement) document.exitPointerLock();
  screen.hidden = true; hub.hidden = false;
  if(frame) cancelAnimationFrame(frame);
  frame = 0;
}
$('openSkyArena')?.addEventListener('click',()=>{hub.hidden=true;screen.hidden=false;startArena();});
$('arenaBack')?.addEventListener('click',showHub);
$('arenaViewToggle')?.addEventListener('click',()=>{
  thirdPerson=!thirdPerson;
  $('arenaViewToggle').textContent=thirdPerson?'一人称に切替':'三人称に切替';
  player.visible=thirdPerson;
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
  renderer=new THREE.WebGLRenderer({canvas:$('arenaCanvas'),antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  scene.add(new THREE.HemisphereLight(0xe5f3ff,0x35435c,2.1));
  const sun=new THREE.DirectionalLight(0xffe8c8,2.4);sun.position.set(-55,100,35);scene.add(sun);
  const fill=new THREE.DirectionalLight(0x9acbff,1.15);fill.position.set(70,35,-70);scene.add(fill);
  buildArena();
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
  platforms.push({type:'circle',x,z,r:r*.91,y:topY+0.05});
  if(main){
    addTree(group,0,1.5,0,7,0x397452);
    addRock(group,-8,1.2,5,2.7);addRock(group,8,1.2,-5,2.2);
  }else{
    addTree(group,0,1.5,0,4.2,0x3d7954);
    addRock(group,3,1.1,2,1.8);
  }
  return group;
}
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
function addBridge(ax,az,bx,bz,y){
  const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),angle=Math.atan2(dz,dx);
  const bridge=new THREE.Mesh(new THREE.BoxGeometry(len,0.65,3.1),new THREE.MeshStandardMaterial({color:0x9a8064,roughness:.9}));
  bridge.position.set((ax+bx)/2,y,(az+bz)/2);bridge.rotation.y=-angle;scene.add(bridge);
  const railMat=new THREE.MeshStandardMaterial({color:0x5c4b42,roughness:1});
  for(const side of [-1,1]){
    const rail=new THREE.Mesh(new THREE.BoxGeometry(len,.42,.22),railMat);
    rail.position.set((ax+bx)/2,y+.48,(az+bz)/2);
    rail.rotation.y=-angle;
    const offsetX=Math.sin(angle)*side*1.45,offsetZ=-Math.cos(angle)*side*1.45;
    rail.position.x+=offsetX;rail.position.z+=offsetZ;scene.add(rail);
  }
  platforms.push({type:'bridge',ax,az,bx,bz,y:y+.33,width:1.9});
}
function buildArena(){
  makeIsland(0,0,19,10,true);
  const ring=42;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4-Math.PI/2,x=Math.cos(a)*ring,z=Math.sin(a)*ring;
    makeIsland(x,z,9,13,false);
    addBridge(0,0,x*.79,z*.79,11.6);
  }
  const cloudMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.42});
  for(let i=0;i<24;i++){
    const a=i*2.399,r=75+(i%5)*13;
    const cloud=new THREE.Mesh(new THREE.SphereGeometry(2.5+(i%4),8,6),cloudMat);
    cloud.position.set(Math.cos(a)*r,8+(i%6)*5,Math.sin(a)*r);cloud.scale.y=.35;scene.add(cloud);
  }
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.42,1,5,9),new THREE.MeshStandardMaterial({color:0x6da8ed,roughness:.48,metalness:.12}));
  body.position.y=.9;
  player=new THREE.Group();player.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.34,12,10),new THREE.MeshStandardMaterial({color:0xf0c8a6,roughness:.8}));
  head.position.y=1.95;player.add(head);
  player.position.set(0,11.75,0);player.visible=thirdPerson;scene.add(player);
  platforms.push({type:'circle',x:0,z:0,r:17.2,y:10.05});
  $('arenaStatus').textContent='FOUNDATION BUILD · 8 ISLANDS + CENTRAL ISLAND';
}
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
document.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&!screen.hidden)e.preventDefault();});
document.addEventListener('keyup',e=>{keys[e.code]=false;});
document.querySelectorAll('[data-arena-move]').forEach(btn=>{
  const key=btn.dataset.arenaMove;
  btn.addEventListener('pointerdown',e=>{e.preventDefault();touch[key]=true;btn.setPointerCapture(e.pointerId);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>btn.addEventListener(type,()=>touch[key]=false));
});
$('arenaJump').addEventListener('pointerdown',e=>{e.preventDefault();keys.Space=true;});
$('arenaJump').addEventListener('pointerup',()=>keys.Space=false);
function isOnPlatform(x,z){
  for(const p of platforms){
    if(p.type==='circle'&&Math.hypot(x-p.x,z-p.z)<=p.r)return p.y;
    if(p.type==='bridge'){
      const dx=p.bx-p.ax,dz=p.bz-p.az,l2=dx*dx+dz*dz;
      const t=THREE.MathUtils.clamp(((x-p.ax)*dx+(z-p.az)*dz)/l2,0,1);
      const px=p.ax+t*dx,pz=p.az+t*dz;
      if(Math.hypot(x-px,z-pz)<=p.width)return p.y;
    }
  }
  return null;
}
function update(dt){
  const forward=(keys.KeyW||keys.ArrowUp||touch.forward?1:0)-(keys.KeyS||keys.ArrowDown||touch.back?1:0);
  const side=(keys.KeyD||keys.ArrowRight||touch.right?1:0)-(keys.KeyA||keys.ArrowLeft||touch.left?1:0);
  const speed=(keys.ShiftLeft||keys.ShiftRight?15:9);
  const move=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const wish=move.multiplyScalar(forward).add(right.multiplyScalar(side));
  if(wish.lengthSq()>0)wish.normalize().multiplyScalar(speed);
  velocity.x=THREE.MathUtils.damp(velocity.x,wish.x,10,dt);
  velocity.z=THREE.MathUtils.damp(velocity.z,wish.z,10,dt);
  const platformY=isOnPlatform(player.position.x,player.position.z);
  const grounded=platformY!==null&&player.position.y<=platformY+1.76;
  if(grounded){player.position.y=platformY+1.76;if(velocity.y<0)velocity.y=0;if(keys.Space){velocity.y=9.5;keys.Space=false;}}
  else velocity.y-=24*dt;
  player.position.x+=velocity.x*dt;player.position.z+=velocity.z*dt;player.position.y+=velocity.y*dt;
  if(player.position.y < -65){
    // Stage-one safety reset: combat/final elimination rules arrive in a later update.
    player.position.set(0,12,0);velocity.set(0,0,0);
    $('arenaStatus').textContent='落下テスト · スタート地点に戻りました';
  }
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
