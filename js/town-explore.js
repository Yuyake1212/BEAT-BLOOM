import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OBJLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/OBJLoader.js';

const $=id=>document.getElementById(id);
const hub=$('arcadeHub'), screen=$('townGameScreen'), viewport=$('townViewport');
let scene,camera,renderer,clock,raf=0,loaded=false,loading=false,playerY=0,verticalSpeed=0,onGround=false,yaw=0,pitch=-.12,flying=false;
let mapRoot=null,worldMeshes=[],groundMeshes=[],solidBoxes=[],collisionGrid=new Map(),lastGroundCheck=0,groundHeight=0;
let tagState='ready',tagTime=90,tagElapsed=0,tagCountdown=10,tagEnemy=null,tagEnemyGroup=null,tagCage=null,tagEnemyGround=0,tagEnemyCheck=0,tagMessageTimer=0;
const tagBgm=new Audio('../sky-arena-bgm.mp3');tagBgm.loop=true;tagBgm.volume=.38;
const tagClock=()=>Math.max(0,Math.ceil(tagTime));
const keys=Object.create(null),touch=Object.create(null),raycaster=new THREE.Raycaster(),up=new THREE.Vector3(0,1,0);
const player={x:0,z:0,radius:.48,height:1.75,speed:6.2};
const mapUrl=new URL('../topoexport_3D_modeling.obj',import.meta.url).href;
function showHub(){tagBgm.pause();tagBgm.currentTime=0;if(document.pointerLockElement)document.exitPointerLock();screen.hidden=true;hub.hidden=false;if(raf)cancelAnimationFrame(raf);raf=0;}
$('openTownExplore')?.addEventListener('click',()=>{hub.hidden=true;screen.hidden=false;start();});
$('townBack')?.addEventListener('click',showHub);
$('townFullscreen')?.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await screen.requestFullscreen();}catch{$('townHelp').textContent='全画面表示に対応していません';}});
document.addEventListener('fullscreenchange',()=>{$('townFullscreen').textContent=document.fullscreenElement===screen?'全画面を終了':'全画面';});
function start(){
 if(loaded){resize();if(!raf)loop();return;}
 if(loading)return;loading=true;
 scene=new THREE.Scene();scene.background=new THREE.Color(0xa9c4d1);scene.fog=new THREE.Fog(0xa9c4d1,450,1450);
 camera=new THREE.PerspectiveCamera(74,1,.1,1800);
 renderer=new THREE.WebGLRenderer({canvas:$('townCanvas'),antialias:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));renderer.outputColorSpace=THREE.SRGBColorSpace;
 scene.add(new THREE.HemisphereLight(0xe8f4ff,0x53645a,2.1));
 const sun=new THREE.DirectionalLight(0xffedcf,2.2);sun.position.set(-250,500,200);scene.add(sun);
 clock=new THREE.Clock();resize();
 $('townLoading').hidden=false;
 const loader=new OBJLoader();
 loader.load(mapUrl,obj=>{
   mapRoot=obj;
   // The exported map uses Z as its vertical axis; Three.js uses Y.
   obj.rotation.x=-Math.PI/2;
   obj.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(obj);
   const center=bounds.getCenter(new THREE.Vector3());
   obj.position.sub(center);obj.updateMatrixWorld(true);
   const box=new THREE.Box3().setFromObject(obj);
   const span=box.getSize(new THREE.Vector3());
   scene.add(obj);
   worldMeshes=[];groundMeshes=[];solidBoxes=[];collisionGrid.clear();
   const groundMaterial=new THREE.MeshStandardMaterial({color:0x87958a,roughness:1,side:THREE.DoubleSide});
   const buildingMaterial=new THREE.MeshStandardMaterial({color:0x9b9b96,roughness:.95,side:THREE.DoubleSide});
   const treeMaterial=new THREE.MeshStandardMaterial({color:0x587d5a,roughness:1,side:THREE.DoubleSide});
   const greenMaterial=new THREE.MeshStandardMaterial({color:0x718c68,roughness:1,side:THREE.DoubleSide});
   obj.traverse(node=>{
     if(!node.isMesh)return;
     const name=(node.name||'').toLowerCase();
     const parentName=(node.parent?.name||'').toLowerCase();
     const label=name+' '+parentName;
     if(label.includes('tree'))node.material=treeMaterial;
     else if(label.includes('green'))node.material=greenMaterial;
     else if(label.includes('building'))node.material=buildingMaterial;
     else node.material=groundMaterial;
     node.frustumCulled=true;node.geometry.computeBoundingBox();
     worldMeshes.push(node);
     if(label.includes('ground')||label.includes('greenareas')||label.includes('road'))groundMeshes.push(node);
     if(label.includes('buildings')){
       const b=new THREE.Box3().setFromObject(node);
       const size=b.getSize(new THREE.Vector3());
       if(size.x>1.2&&size.z>1.2&&size.y>1.5&&size.y<100){
         const entry={minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z};
         solidBoxes.push(entry);
         const cell=35,x0=Math.floor(entry.minX/cell),x1=Math.floor(entry.maxX/cell),z0=Math.floor(entry.minZ/cell),z1=Math.floor(entry.maxZ/cell);
         for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=x+','+z;if(!collisionGrid.has(k))collisionGrid.set(k,[]);collisionGrid.get(k).push(entry);}
       }
     }
   });
   findSpawn(box);
   createTagEnemy();
   loaded=true;loading=false;
   $('townLoading').classList.add('done');setTimeout(()=>$('townLoading').hidden=true,650);
   $('townHelp').textContent='WASD：移動　SPACE：ジャンプ　SHIFT：ダッシュ　クリック：視点操作';
   loop();
 },undefined,error=>{
   loading=false;$('townLoading').querySelector('b').textContent='OBJを読み込めませんでした';
   $('townLoading').querySelector('small').textContent='ファイルの公開設定と通信状態を確認してください';
   console.error(error);
 });
}
function groundAt(x,z,fromY){
 const targets=groundMeshes.length?groundMeshes:worldMeshes;
 raycaster.set(new THREE.Vector3(x,fromY,z),new THREE.Vector3(0,-1,0));
 const hits=raycaster.intersectObjects(targets,false);
 for(const hit of hits){
   if(hit.face){const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);if(n.y>.72)return hit.point.y;}
 }
 return null;
}
function blocked(x,z,y){
 const cell=35,near=collisionGrid.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[];
 for(const b of near){
   if(y+player.height<b.minY-.15||y>b.maxY+.25)continue;
   const cx=THREE.MathUtils.clamp(x,b.minX,b.maxX),cz=THREE.MathUtils.clamp(z,b.minZ,b.maxZ);
   if(Math.hypot(x-cx,z-cz)<player.radius)return true;
 }
 return false;
}
function findSpawn(bounds){
 const size=bounds.getSize(new THREE.Vector3());
 const candidates=[];
 // Search a small grid around the center for a flat, open outdoor surface.
 for(let ix=-5;ix<=5;ix++)for(let iz=-5;iz<=5;iz++){
   const x=ix*size.x*.045,z=iz*size.z*.045;
   const y=groundAt(x,z,bounds.max.y+20);
   if(y===null||blocked(x,z,y))continue;
   candidates.push({x,z,y,score:Math.abs(ix)+Math.abs(iz)});
 }
 candidates.sort((a,b)=>a.score-b.score);
 const p=candidates[0]||{x:0,z:0,y:bounds.min.y+2};
 player.x=p.x;player.z=p.z;playerY=p.y+1.8;groundHeight=p.y;onGround=true;verticalSpeed=0;
 camera.position.set(player.x,playerY,player.z);
 $('townPosition').textContent='探索地点を読み込みました';
}
function createTagEnemy(){
 if(tagEnemyGroup)scene.remove(tagEnemyGroup);
 const group=new THREE.Group();
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.82,4,8),new THREE.MeshStandardMaterial({color:0xd84b45,roughness:.8}));body.position.y=1.05;group.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.3,12,10),new THREE.MeshStandardMaterial({color:0xffc9a8,roughness:.8}));head.position.y=1.78;group.add(head);
 const marker=new THREE.Mesh(new THREE.ConeGeometry(.22,.38,8),new THREE.MeshStandardMaterial({color:0xffe07a,emissive:0x5a2c00}));marker.position.set(0,2.25,0);group.add(marker);
 tagEnemyGroup=group;scene.add(group);
 const dirs=[];for(let i=0;i<24;i++){const a=i*Math.PI/12;dirs.push({x:Math.cos(a),z:Math.sin(a)});}
 let best=null;
 for(const d of dirs){const x=player.x+d.x*14,z=player.z+d.z*14,y=groundAt(x,z,playerY+35);if(y===null||blocked(x,z,y+0.1))continue;const score=Math.abs(y-groundHeight)+Math.random()*.15;if(!best||score<best.score)best={x,z,y,score};}
 const p=best||{x:player.x+18,z:player.z+12,y:groundHeight};
 tagEnemy={x:p.x,z:p.z,y:p.y,radius:.48,speed:6.25,path:[],pathTimer:0};group.position.set(p.x,p.y,p.z);group.visible=false;
 const cage=new THREE.Group();
 const metal=new THREE.MeshStandardMaterial({color:0x59636d,metalness:.72,roughness:.35});
 const addBar=(x,y,z,sx,sy,sz)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),metal);m.position.set(x,y,z);cage.add(m);};
 const w=3.2,h=3.1,d=3.2;
 for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])addBar(x,h/2,z,.13,h,.13);
 for(let y=.25;y<h;y+=.55)for(let i=-2;i<=2;i++){const v=i*.58;addBar(v,y,-d/2,.07,.07,.07);addBar(v,y,d/2,.07,.07,.07);addBar(-w/2,y,v,.07,.07,.07);addBar(w/2,y,v,.07,.07,.07);}
 for(const y of [0,h])for(let i=-2;i<=2;i++){const v=i*.58;addBar(v,y,-d/2,.08,.08,.08);addBar(v,y,d/2,.08,.08,.08);addBar(-w/2,y,v,.08,.08,.08);addBar(w/2,y,v,.08,.08,.08);}
 cage.position.set(p.x,p.y,p.z);scene.add(cage);cage.visible=false;tagCage=cage;
}
function tagStart(){
 if(!loaded||!tagEnemy)return;
 tagBgm.currentTime=0;tagBgm.play().catch(()=>{$('townHelp').textContent='BGMを再生できません。画面をクリックして再試行してください';});
 tagState='countdown';tagCountdown=10;tagTime=90;tagElapsed=0;flying=false;verticalSpeed=0;onGround=true;
 $('townFly').textContent='飛行：OFF';$('townTagStart').textContent='やり直す';
 $('townTagStatus').textContent='開始まで 10 秒';$('townTagMessage').hidden=true;
 const dirs=[];for(let i=0;i<24;i++){const a=i*Math.PI/12;dirs.push({x:Math.cos(a),z:Math.sin(a)});}
 let p=null;for(const d of dirs){const x=player.x+d.x*14,z=player.z+d.z*14,y=groundAt(x,z,playerY+35);if(y!==null&&!blocked(x,z,y+0.1)){p={x,z,y};break;}}
 if(p){tagEnemy.x=p.x;tagEnemy.z=p.z;tagEnemy.y=p.y;tagEnemyGroup.position.set(p.x,p.y,p.z);tagCage.position.set(p.x,p.y,p.z);}
 tagEnemyGroup.visible=true;if(tagCage)tagCage.visible=true;
 $('townTagTime').textContent='10';$('townHelp').textContent='CPUが檻から出るまで10秒！準備しよう';
}
function endTag(caught){
 if(tagState!=='playing')return;
 tagState=caught?'caught':'won';tagEnemyGroup.visible=false;
 $('townTagStatus').textContent=caught?'捕まった':'逃げ切り！';
 $('townTagMessage').textContent=caught?'つかまった！ もう一度挑戦しよう':'逃げ切り成功！';$('townTagMessage').hidden=false;
 $('townTagStart').textContent='もう一度遊ぶ';
 $('townHelp').textContent='鬼ごっこ終了　もう一度遊ぶボタンで再挑戦';
}
function moveEnemy(dt){
 if(!tagEnemy)return;
 if(tagState==='countdown'){
   tagCountdown=Math.max(0,tagCountdown-dt);
   $('townTagTime').textContent=String(Math.ceil(tagCountdown));
   $('townTagStatus').textContent='開始まで '+Math.ceil(tagCountdown)+' 秒';
   if(tagCountdown<=0){tagState='playing';tagElapsed=0;tagTime=90;if(tagCage)tagCage.visible=false;$('townTagStatus').textContent='逃走中';$('townHelp').textContent='鬼から逃げろ！ WASD移動・SPACEジャンプ・SHIFTダッシュ';}
   else return;
 }
 if(tagState!=='playing')return;
 tagElapsed+=dt;tagTime=Math.max(0,90-tagElapsed);$('townTagTime').textContent=tagClock();
 const dx=player.x-tagEnemy.x,dz=player.z-tagEnemy.z,dist=Math.hypot(dx,dz);
 if(dist<1.38&&Math.abs(playerY-tagEnemy.y)<2.15){endTag(true);return;}
 if(tagTime<=0){endTag(false);return;}
 // Rebuild a short local route periodically. Grid search lets the CPU go around buildings
 // instead of repeatedly pushing into the wall between it and the player.
 tagEnemy.pathTimer-=dt;
 if(tagEnemy.pathTimer<=0||!tagEnemy.path.length){
   tagEnemy.pathTimer=.38;
   const cell=1.7,limit=18,dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
   const queue=[{x:0,z:0,parent:-1}],visited=new Map([['0,0',0]]);
   let goal=-1,head=0;
   while(head<queue.length&&queue.length<1500){
     const node=queue[head],idx=head++;
     const wx=tagEnemy.x+node.x*cell,wz=tagEnemy.z+node.z*cell;
     if(Math.hypot(player.x-wx,player.z-wz)<2.45){goal=idx;break;}
     for(const [sx,sz] of dirs){
       const gx=node.x+sx,gz=node.z+sz,key=gx+','+gz;
       if(Math.abs(gx)>limit||Math.abs(gz)>limit||visited.has(key))continue;
       const nx=tagEnemy.x+gx*cell,nz=tagEnemy.z+gz*cell;
       if(blocked(nx,nz,tagEnemy.y+.05))continue;
       // Diagonal movement must not cut through the corner of a building.
       if(sx&&sz&&(blocked(tagEnemy.x+gx*cell,tagEnemy.z+node.z*cell,tagEnemy.y+.05)||blocked(tagEnemy.x+node.x*cell,tagEnemy.z+gz*cell,tagEnemy.y+.05)))continue;
       visited.set(key,queue.length);queue.push({x:gx,z:gz,parent:idx});
     }
   }
   if(goal>=0){
     const route=[];let at=goal;
     while(at>0){const n=queue[at];route.push({x:tagEnemy.x+n.x*cell,z:tagEnemy.z+n.z*cell});at=n.parent;}
     tagEnemy.path=route.reverse();
   }else tagEnemy.path=[];
 }
 let target=tagEnemy.path[0];
 if(target&&Math.hypot(target.x-tagEnemy.x,target.z-tagEnemy.z)<.65){tagEnemy.path.shift();target=tagEnemy.path[0];}
 const aim=target||{x:player.x,z:player.z};
 const vx=aim.x-tagEnemy.x,vz=aim.z-tagEnemy.z,vlen=Math.hypot(vx,vz)||1;
 const step=Math.min(tagEnemy.speed*dt,vlen),nx=tagEnemy.x+vx/vlen*step,nz=tagEnemy.z+vz/vlen*step;
 if(!blocked(nx,nz,tagEnemy.y+.05)){tagEnemy.x=nx;tagEnemy.z=nz;}
 else {tagEnemy.path=[];tagEnemy.pathTimer=0;}
 tagEnemyCheck-=dt;
 if(tagEnemyCheck<=0){tagEnemyCheck=.22;const floor=groundAt(tagEnemy.x,tagEnemy.z,tagEnemy.y+5);if(floor!==null)tagEnemy.y=floor;}
 tagEnemyGroup.position.set(tagEnemy.x,tagEnemy.y,tagEnemy.z);
 tagEnemyGroup.rotation.y=-Math.atan2(player.z-tagEnemy.z,player.x-tagEnemy.x)+Math.PI/2;
}
function resize(){if(!renderer||!camera)return;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
window.addEventListener('resize',resize);
function setFlying(value){
 flying=!!value;
 verticalSpeed=0;
 $('townFly').textContent=flying?'飛行中：ON':'飛行：OFF';
 $('townHelp').textContent=flying?'飛行中：WASD移動　SPACE上昇　CTRL下降　SHIFT高速':'WASD：移動　SPACE：ジャンプ　SHIFT：ダッシュ　F：飛行切替';
}
function move(dt){
 const forward=(keys.KeyW||keys.ArrowUp||touch.forward?1:0)-(keys.KeyS||keys.ArrowDown||touch.back?1:0);
 const side=(keys.KeyD||keys.ArrowRight||touch.right?1:0)-(keys.KeyA||keys.ArrowLeft||touch.left?1:0);
 const speed=player.speed*((keys.ShiftLeft||keys.ShiftRight)?(flying?3.2:1.65):1);
 const dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side),dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side);
 const len=Math.hypot(dx,dz)||1,step=speed*dt;
 const nx=player.x+dx/len*step,nz=player.z+dz/len*step;
 const feetY=playerY-1.8;
 if(!blocked(nx,player.z,feetY))player.x=nx;
 if(!blocked(player.x,nz,feetY))player.z=nz;
 if(flying){
   const vertical=((keys.Space||touch.jump)?1:0)-((keys.ControlLeft||keys.ControlRight||touch.down)?1:0);
   playerY+=vertical*(keys.ShiftLeft||keys.ShiftRight?30:13)*dt;
   verticalSpeed=0;onGround=false;
 }else{
   if((keys.Space||touch.jump)&&onGround){verticalSpeed=8.5;onGround=false;}
   verticalSpeed-=22*dt;playerY+=verticalSpeed*dt;
   const floor=groundAt(player.x,player.z,playerY+2.2);
   if(floor!==null&&verticalSpeed<=0&&playerY<=floor+1.8){playerY=floor+1.8;verticalSpeed=0;onGround=true;groundHeight=floor;}
 }
 if(playerY<-80){const y=groundAt(0,0,250);player.x=0;player.z=0;playerY=(y??0)+2;verticalSpeed=0;}
}
function loop(){
 if(screen.hidden){raf=0;return;}
 raf=requestAnimationFrame(loop);
 const dt=Math.min(clock.getDelta(),.04);
 move(dt);
 moveEnemy(dt);
 camera.position.set(player.x,playerY+.05,player.z);
 const look=new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
 camera.lookAt(camera.position.clone().add(look));
 renderer.render(scene,camera);
 $('townPosition').textContent='X '+Math.round(player.x)+' m　Z '+Math.round(player.z)+' m';
}
const canvas=$('townCanvas');
canvas.addEventListener('click',()=>{if(loaded&&!screen.hidden&&document.pointerLockElement!==canvas)canvas.requestPointerLock?.();});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)return;});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas)return;yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0018,-1.35,1.35);});
document.addEventListener('keydown',e=>{if(e.code==='KeyF'&&!e.repeat&&!screen.hidden){if(tagState!=='playing')setFlying(!flying);return;}keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();});
document.addEventListener('keyup',e=>{keys[e.code]=false;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const k of Object.keys(keys))keys[k]=false;});
document.querySelectorAll('[data-town-move]').forEach(btn=>{
 const key=btn.dataset.townMove;
 const down=e=>{e.preventDefault();touch[key]=true;};const up=e=>{e.preventDefault();touch[key]=false;};
 btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('pointerleave',up);
});
$('townJump')?.addEventListener('pointerdown',e=>{e.preventDefault();touch.jump=true;setTimeout(()=>touch.jump=false,130);});
$('townFly')?.addEventListener('click',()=>{if(tagState!=='playing')setFlying(!flying);});
$('townTagStart')?.addEventListener('click',tagStart);
$('townDown')?.addEventListener('pointerdown',e=>{e.preventDefault();touch.down=true;});
$('townDown')?.addEventListener('pointerup',()=>touch.down=false);
$('townDown')?.addEventListener('pointercancel',()=>touch.down=false);
