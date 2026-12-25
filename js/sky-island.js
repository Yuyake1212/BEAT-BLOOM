import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const $ = (id) => document.getElementById(id);
const hub = $('arcadeHub');
const storyTopbar = $('storyTopbar');
const storyMain = $('storyMain');
const skyScreen = $('skyGameScreen');
let renderer, scene, camera, island, player, animationId, clock, raycaster;
let yaw = 0, pitch = -0.12, thirdPerson = false, pointerLocked = false, loaded = false;
let chapterTitleTimer = null;
const keys = Object.create(null);
const moveTouch = Object.create(null);
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const up = new THREE.Vector3(0,1,0);
let groundY = 0, hasGround = false, islandBounds = null, spawn = new THREE.Vector3();
const maxWalkableSlope = 52;
const MODEL_URL = 'https://yuyake1212.github.io/BEAT-BLOOM/assets/models/chapter-3-island.glb?v=1';

function showStory(){
  hub.hidden = true; skyScreen.hidden = true;
  storyTopbar.hidden = false; storyMain.hidden = false;
  document.body.classList.add('story-mode');
  if (window.__beatBloomResumeMusic) window.__beatBloomResumeMusic();
}
function showHub(){
  if (document.pointerLockElement) document.exitPointerLock();
  skyScreen.hidden = true; storyTopbar.hidden = true; storyMain.hidden = true;
  hub.hidden = false; document.body.classList.remove('story-mode');
  stopLoop();
}
$('openStoryGame')?.addEventListener('click', showStory);
$('gameHubBtn')?.addEventListener('click', showHub);
$('openSkyGame')?.addEventListener('click', () => {
  hub.hidden = true; storyTopbar.hidden = true; storyMain.hidden = true;
  skyScreen.hidden = false; startSky();
});
$('skyBack')?.addEventListener('click', showHub);
$('viewToggle')?.addEventListener('click', toggleView);

function toggleView(){
  thirdPerson = !thirdPerson;
  $('viewToggle').textContent = thirdPerson ? '一人称に切替' : '三人称に切替';
  $('viewLabel').textContent = thirdPerson ? 'THIRD PERSON' : 'FIRST PERSON';
  if (player) player.visible = thirdPerson;
  updateCamera(0);
}
function startSky(){
  if (loaded) { $('skyLoading').hidden=false; $('skyLoading').classList.remove('done'); $('skyError').hidden=true; loadIslandModel(); return; }
  loaded = true;
  const viewport = $('skyViewport');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ab5d8);
  scene.fog = new THREE.FogExp2(0x9ab5d8, 0.0019);
  camera = new THREE.PerspectiveCamera(76, viewport.clientWidth / viewport.clientHeight, 0.1, 1200);
  renderer = new THREE.WebGLRenderer({canvas:$('skyCanvas'),antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setSize(viewport.clientWidth, viewport.clientHeight, false);
  // The Chapter 3 island is a very dense 71 MB model. Disable realtime mesh shadows
  // to keep browser rendering responsive on school Chromebooks and low-power devices.
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  scene.add(new THREE.HemisphereLight(0xddeaff,0x42516a,2.0));
  const sun = new THREE.DirectionalLight(0xffe6d0,3.0);
  sun.position.set(-70,120,55); sun.castShadow = false;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left = -100; sun.shadow.camera.right = 100;
  sun.shadow.camera.top = 100; sun.shadow.camera.bottom = -100;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fcfff,1.0); fill.position.set(70,35,-80); scene.add(fill);
  addSkyDecor();
  raycaster = new THREE.Raycaster();
  clock = new THREE.Clock();
  loadIslandModel();
}
function getGroundInfo(x,z,fromY= islandBounds?.max.y + 30 || 300){
  if(!island || !raycaster) return null;
  raycaster.set(new THREE.Vector3(x,fromY,z),new THREE.Vector3(0,-1,0));
  const hits=raycaster.intersectObject(island,true);
  if(!hits.length) return null;
  const hit=hits[0];
  const normal=hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0,1,0);
  const slope=normal.y<=0 ? 180 : Math.acos(THREE.MathUtils.clamp(normal.y,-1,1))*180/Math.PI;
  return {y:hit.point.y,slope,point:hit.point.clone()};
}
function findSafeSpawn(){
  const minX=islandBounds.min.x+8, maxX=islandBounds.max.x-8;
  const minZ=islandBounds.min.z+8, maxZ=islandBounds.max.z-8;
  const nx=23, nz=23, stepX=(maxX-minX)/(nx-1), stepZ=(maxZ-minZ)/(nz-1);
  const candidates=[];
  for(let ix=1;ix<nx-1;ix++) for(let iz=1;iz<nz-1;iz++){
    const x=minX+ix*stepX, z=minZ+iz*stepZ;
    const center=getGroundInfo(x,z,islandBounds.max.y+35);
    if(!center || center.slope>27 || center.y>islandBounds.max.y-3.5) continue;
    const d=Math.min(stepX,stepZ)*0.48;
    const neighbors=[
      getGroundInfo(x-d,z,islandBounds.max.y+35),
      getGroundInfo(x+d,z,islandBounds.max.y+35),
      getGroundInfo(x,z-d,islandBounds.max.y+35),
      getGroundInfo(x,z+d,islandBounds.max.y+35)
    ];
    if(neighbors.some(n=>!n || n.slope>32 || Math.abs(n.y-center.y)>1.35)) continue;
    const flatness=neighbors.reduce((sum,n)=>sum+Math.abs(n.y-center.y),0);
    const centerDistance=Math.hypot(x,z);
    const score=flatness*4+centerDistance*0.018+Math.max(0,(islandBounds.max.y-12)-center.y)*0.002;
    candidates.push({x,z,y:center.y,score});
  }
  candidates.sort((a,b)=>a.score-b.score);
  if(candidates.length){
    const p=candidates[0];
    spawn.set(p.x,p.y+1.8,p.z);
    groundY=p.y;hasGround=true;
  }else{
    const x=0,z=0,hit=getGroundInfo(x,z,islandBounds.max.y+35);
    if(hit && hit.slope<=35){spawn.set(x,hit.y+1.8,z);groundY=hit.y;hasGround=true;}
    else {spawn.set(0,islandBounds.max.y+2,0);hasGround=false;}
  }
}
function showChapterTitle(){
  const title=$('skyChapterIntro');
  if(!title)return;
  if(chapterTitleTimer)clearTimeout(chapterTitleTimer);
  title.hidden=false;
  title.classList.remove('show');
  void title.offsetWidth;
  title.classList.add('show');
  chapterTitleTimer=setTimeout(()=>{
    title.classList.remove('show');
    setTimeout(()=>{title.hidden=true;},900);
  },4200);
}
function loadIslandModel(){
  const loader = new GLTFLoader();
  $('skyLoading').hidden=false; $('skyLoading').classList.remove('done'); $('skyError').hidden=true;
  loader.load(MODEL_URL, gltf => {
    if(island){scene.remove(island); island=null;}
    island = gltf.scene;
    island.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(island);
    const size = box.getSize(new THREE.Vector3());
    const maxXZ = Math.max(size.x,size.z) || 1;
    const scale = 150 / maxXZ;
    island.scale.setScalar(scale);
    island.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(island);
    island.position.x -= (box.min.x + box.max.x) / 2;
    island.position.z -= (box.min.z + box.max.z) / 2;
    island.position.y -= box.min.y;
    island.updateMatrixWorld(true);
    island.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = false; obj.receiveShadow = false;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(m => { if (m.map) m.map.colorSpace = THREE.SRGBColorSpace; });
        }
      }
    });
    scene.add(island);
    islandBounds = new THREE.Box3().setFromObject(island);
    findSafeSpawn();
    if(player) scene.remove(player);
    velocity.set(0,0,0);
    player = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({color:0x8e9dce,roughness:.5,metalness:.12});
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.38,1.0,5,10),bodyMat);
    body.position.y=.95; body.castShadow=true; player.add(body);
    const glow = new THREE.PointLight(0xb5c9ff,1.3,5); glow.position.y=1.5; player.add(glow);
    player.position.copy(spawn); player.visible = thirdPerson; scene.add(player);
    $('skyError').hidden=true;
    $('skyLoading').classList.add('done');
    setTimeout(()=>{ $('skyLoading').hidden=true; },750);
    startLoop();
    showChapterTitle();
  }, xhr => {
    if (xhr.total) $('skyLoading').querySelector('b').textContent = '浮島を読み込み中 ' + Math.round(xhr.loaded/xhr.total*100) + '%';
  }, err => {
    console.error('SKY ISLAND model load failed',err);
    $('skyLoading').hidden=true; $('skyError').hidden=false;
    const detail=$('skyErrorDetail'); if(detail) detail.textContent=(err && err.message ? err.message : '通信またはGLB形式のエラー')+' / URL: '+MODEL_URL;
  });
}
$('skyRetry')?.addEventListener('click',()=>{if(!renderer){loaded=false;startSky();}else loadIslandModel();});
function addSkyDecor(){
  const stars = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  const points = [];
  for(let i=0;i<500;i++){
    const r=250+Math.random()*400, a=Math.random()*Math.PI*2, y=50+Math.random()*260;
    points.push(Math.cos(a)*r,y,Math.sin(a)*r);
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const mat = new THREE.PointsMaterial({color:0xffffff,size:1.4,transparent:true,opacity:.8,sizeAttenuation:false});
  stars.add(new THREE.Points(geo,mat)); scene.add(stars);
  const cloudMat = new THREE.MeshBasicMaterial({color:0xe8f1ff,transparent:true,opacity:.22,depthWrite:false});
  for(let i=0;i<18;i++){
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(1,16,10),cloudMat);
    const s=8+Math.random()*18;
    cloud.scale.set(s*1.7,s*.35,s);
    const a=Math.random()*Math.PI*2,r=180+Math.random()*150;
    cloud.position.set(Math.cos(a)*r,-20+Math.random()*35,Math.sin(a)*r);
    scene.add(cloud);
  }
}
function raycastGround(x,z,fromY){
  const hit=getGroundInfo(x,z,fromY);
  if(hit){hasGround=true;groundY=hit.y;return hit;}
  hasGround=false;return null;
}
function blockedByWall(dx,dz){
  const length=Math.hypot(dx,dz);
  if(!length || !player)return false;
  const dir=new THREE.Vector3(dx/length,0,dz/length);
  for(const height of [0.55,1.25]){
    raycaster.set(player.position.clone().add(new THREE.Vector3(0,height,0)),dir);
    raycaster.far=0.72;
    if(raycaster.intersectObject(island,true).some(hit=>Math.abs(hit.face?.normal.y||0)<0.65)) {
      raycaster.far=Infinity;
      return true;
    }
  }
  raycaster.far=Infinity;
  return false;
}
function updateCamera(dt){
  if(!player)return;
  const eye=player.position.clone().add(new THREE.Vector3(0,1.55,0));
  if(!thirdPerson){
    camera.position.copy(eye);
    camera.rotation.order='YXZ';
    camera.rotation.set(pitch,yaw,0);
  } else {
    const dist=7.5;
    const offset=new THREE.Vector3(Math.sin(yaw)*dist*Math.cos(pitch),2.7+Math.sin(-pitch)*dist,Math.cos(yaw)*dist*Math.cos(pitch));
    camera.position.copy(eye).add(offset);
    camera.lookAt(eye);
  }
}
function startLoop(){if(animationId)return;clock.start();animate();}
function stopLoop(){if(animationId){cancelAnimationFrame(animationId);animationId=null;}}
function animate(){
  animationId=requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04);
  if(player && island){
    const forward=(keys.KeyW||keys.ArrowUp||moveTouch.forward?1:0)-(keys.KeyS||keys.ArrowDown||moveTouch.back?1:0);
    const side=(keys.KeyD||keys.ArrowRight||moveTouch.right?1:0)-(keys.KeyA||keys.ArrowLeft||moveTouch.left?1:0);
    direction.set(side,0,-forward);
    if(direction.lengthSq()>0)direction.normalize();
    const speed=(keys.ShiftLeft||keys.ShiftRight?10:6)*dt;
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const dx=(direction.x*cos+direction.z*sin)*speed;
    const dz=(-direction.x*sin+direction.z*cos)*speed;
    if(dx||dz){
      const nextX=player.position.x+dx, nextZ=player.position.z+dz;
      const nextGround=getGroundInfo(nextX,nextZ,player.position.y+5);
      const footY=player.position.y-1.72;
      const isRising=velocity.y>0.15;
      const maxStep=isRising ? 2.9 : 0.55;
      const wallBlocked=!isRising && blockedByWall(dx,dz);
      const canStandOnNext=nextGround && nextGround.slope<=maxWalkableSlope && nextGround.y<=footY+maxStep;
      if(!wallBlocked && (!nextGround || canStandOnNext)){
        player.position.x=nextX;player.position.z=nextZ;
      }
    }
    if((keys.Space||moveTouch.jump) && hasGround && Math.abs(velocity.y)<.01 && player.position.y<=groundY+1.9)velocity.y=9.5;
    velocity.y-=22*dt; player.position.y+=velocity.y*dt;
    const groundHit=raycastGround(player.position.x,player.position.z,player.position.y+4);
    if(groundHit && groundHit.slope<=maxWalkableSlope && velocity.y<=0 && player.position.y<=groundY+1.72){player.position.y=groundY+1.72;velocity.y=0;}
    if(!Number.isFinite(player.position.y)||player.position.y<islandBounds.min.y-30){
      player.position.copy(spawn);velocity.set(0,0,0);
    }
    player.rotation.y=yaw;
    if(thirdPerson)player.visible=true;
    updateCamera(dt);
  }
  renderer.render(scene,camera);
}
const canvas=$('skyCanvas');
canvas?.addEventListener('click',()=>{if(canvas.requestPointerLock)canvas.requestPointerLock();});
document.addEventListener('pointerlockchange',()=>{pointerLocked=document.pointerLockElement===canvas;$('skyHelp').textContent=pointerLocked?'視点操作中　ESCで解除':'画面をクリックして視点操作　ESCでマウス解除';});
document.addEventListener('mousemove',e=>{
  if(pointerLocked){yaw-=e.movementX*.0022;pitch-=e.movementY*.0018;pitch=Math.max(-1.25,Math.min(1.15,pitch));}
});
canvas?.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){canvas.dataset.touchX=e.clientX;canvas.dataset.touchY=e.clientY;}
});
canvas?.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch' && canvas.hasPointerCapture(e.pointerId)){
    const dx=e.clientX-Number(canvas.dataset.touchX||e.clientX),dy=e.clientY-Number(canvas.dataset.touchY||e.clientY);
    yaw-=dx*.006;pitch=Math.max(-1.2,Math.min(1.1,pitch-dy*.005));
    canvas.dataset.touchX=e.clientX;canvas.dataset.touchY=e.clientY;
  }
});
canvas?.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')canvas.setPointerCapture(e.pointerId);});
document.addEventListener('keydown',e=>{if(skyScreen.hidden)return;keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();});
document.addEventListener('keyup',e=>{keys[e.code]=false;});
document.querySelectorAll('[data-move]').forEach(btn=>{
  const key=btn.dataset.move;
  const start=e=>{e.preventDefault();moveTouch[key]=true;};
  const end=e=>{e.preventDefault();moveTouch[key]=false;};
  btn.addEventListener('pointerdown',start);btn.addEventListener('pointerup',end);btn.addEventListener('pointerleave',end);btn.addEventListener('pointercancel',end);
});
$('skyJump')?.addEventListener('pointerdown',e=>{e.preventDefault();moveTouch.jump=true;});
['pointerup','pointerleave','pointercancel'].forEach(type=>$('skyJump')?.addEventListener(type,()=>moveTouch.jump=false));
window.addEventListener('resize',()=>{
  if(!renderer||!camera||skyScreen.hidden)return;
  const v=$('skyViewport');camera.aspect=v.clientWidth/v.clientHeight;camera.updateProjectionMatrix();
  renderer.setSize(v.clientWidth,v.clientHeight,false);
});
