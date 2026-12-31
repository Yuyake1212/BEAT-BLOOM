import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OBJLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/OBJLoader.js';

const $=id=>document.getElementById(id);
const hub=$('arcadeHub'), screen=$('townGameScreen'), viewport=$('townViewport');
let scene,camera,renderer,clock,raf=0,loaded=false,loading=false,playerY=0,verticalSpeed=0,onGround=false,yaw=0,pitch=-.12,flying=false;
let mapRoot=null,worldMeshes=[],groundMeshes=[],buildingMeshes=[],parkourMeshes=[],solidBoxes=[],collisionGrid=new Map(),lastGroundCheck=0,groundHeight=0;
let tagState='ready',tagTime=90,tagElapsed=0,tagCountdown=10,tagEnemies=[],tagCages=[];
const tagBgm=new Audio(new URL('../sky-arena-bgm.mp3',import.meta.url).href);tagBgm.loop=true;tagBgm.volume=.38;
const tagClock=()=>Math.max(0,Math.ceil(tagTime));
const keys=Object.create(null),touch=Object.create(null),raycaster=new THREE.Raycaster(),up=new THREE.Vector3(0,1,0);
const player={x:0,z:0,radius:.48,height:1.75,speed:6.2};
const mapUrl=new URL('../topoexport_3D_modeling.obj',import.meta.url).href;
function pauseStoryMusic(){for(const id of ['titleAudio','chapter2Audio']){const a=$(id);if(a)a.pause();}}
function resumeStoryMusic(){if(window.__beatBloomResumeMusic)window.__beatBloomResumeMusic();}
function showHub(){tagBgm.pause();tagBgm.currentTime=0;resumeStoryMusic();if(document.pointerLockElement)document.exitPointerLock();screen.hidden=true;hub.hidden=false;if(raf)cancelAnimationFrame(raf);raf=0;}
$('openTownExplore')?.addEventListener('click',()=>{pauseStoryMusic();hub.hidden=true;screen.hidden=false;start();});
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
   worldMeshes=[];groundMeshes=[];buildingMeshes=[];parkourMeshes=[];solidBoxes=[];collisionGrid.clear();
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
       buildingMeshes.push(node);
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
   createParkourRoutes();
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
function surfaceAt(x,z,fromY){
 const targets=[...groundMeshes,...buildingMeshes,...parkourMeshes];
 raycaster.set(new THREE.Vector3(x,fromY,z),new THREE.Vector3(0,-1,0));
 const hits=raycaster.intersectObjects(targets,false);
 for(const hit of hits){if(hit.face){const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);if(n.y>.72)return hit.point.y;}}
 return null;
}
function createParkourRoutes(){
 const candidates=solidBoxes.filter(b=>b.maxX-b.minX>8&&b.maxZ-b.minZ>8&&b.maxY-b.minY>7&&b.maxY-b.minY<75).sort((a,b)=>(b.maxY-b.minY)-(a.maxY-a.minY));
 const chosen=[];
 for(const b of candidates){
   const cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2;
   if(chosen.some(p=>Math.hypot(cx-p.x,cz-p.z)<18))continue;
   chosen.push({x:cx,z:cz});
   const height=b.maxY-b.minY,steps=Math.min(18,Math.floor((height-1.5)/2.35));
   for(let i=0;i<steps;i++){
     const y=b.minY+1.8+i*2.35;if(y+0.35>=b.maxY)break;
     const x=b.minX-2.05+(i%2)*.65,z=cz+(i%2?1.05:-1.05);
     const platform=new THREE.Mesh(new THREE.BoxGeometry(3.25,.42,3.25),new THREE.MeshStandardMaterial({color:0x8a9da4,roughness:.82,metalness:.12}));
     platform.position.set(x,y,z);platform.receiveShadow=false;platform.castShadow=false;scene.add(platform);parkourMeshes.push(platform);
   }
   if(chosen.length>=18)break;
 }
}
function blocked(x,z,y){
 const cell=35,near=collisionGrid.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[];
 for(const b of near){
   if(y>=b.maxY-.28)continue;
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
 tagEnemies=[];tagCages=[];
 const bodyMat=new THREE.MeshStandardMaterial({color:0xd84b45,roughness:.8}),headMat=new THREE.MeshStandardMaterial({color:0xffc9a8,roughness:.8}),markerMat=new THREE.MeshStandardMaterial({color:0xffe07a,emissive:0x5a2c00}),metal=new THREE.MeshStandardMaterial({color:0x59636d,metalness:.72,roughness:.35});
 const bounds=new THREE.Box3().setFromObject(mapRoot),minX=bounds.min.x+25,maxX=bounds.max.x-25,minZ=bounds.min.z+25,maxZ=bounds.max.z-25,picks=[];
 for(let i=0;i<10;i++){
   let p=null;
   for(let attempt=0;attempt<55;attempt++){
     const x=THREE.MathUtils.lerp(minX,maxX,Math.random()),z=THREE.MathUtils.lerp(minZ,maxZ,Math.random()),y=groundAt(x,z,bounds.max.y+25);
     if(y===null||blocked(x,z,y+.1)||Math.hypot(x-player.x,z-player.z)<32||picks.some(q=>Math.hypot(x-q.x,z-q.z)<22))continue;
     p={x,z,y};break;
   }
   if(!p){const angle=i*Math.PI*2/10,x=player.x+Math.cos(angle)*(42+i*3),z=player.z+Math.sin(angle)*(42+i*3);p={x,z,y:groundAt(x,z,bounds.max.y+25)??groundHeight};}
   picks.push(p);
   const group=new THREE.Group(),body=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.82,4,8),bodyMat),head=new THREE.Mesh(new THREE.SphereGeometry(.3,12,10),headMat),marker=new THREE.Mesh(new THREE.ConeGeometry(.22,.38,8),markerMat);
   body.position.y=1.05;head.position.y=1.78;marker.position.set(0,2.25,0);group.add(body,head,marker);group.position.set(p.x,p.y,p.z);group.visible=false;scene.add(group);
   const cage=new THREE.Group(),addBar=(x,y,z,sx,sy,sz)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),metal);m.position.set(x,y,z);cage.add(m);};
   const w=3.2,h=3.1,d=3.2;
   for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])addBar(x,h/2,z,.13,h,.13);
   for(let y=.25;y<h;y+=.55)for(let j=-2;j<=2;j++){const v=j*.58;addBar(v,y,-d/2,.07,.07,.07);addBar(v,y,d/2,.07,.07,.07);addBar(-w/2,y,v,.07,.07,.07);addBar(w/2,y,v,.07,.07,.07);}
   for(const y of [0,h])for(let j=-2;j<=2;j++){const v=j*.58;addBar(v,y,-d/2,.08,.08,.08);addBar(v,y,d/2,.08,.08,.08);addBar(-w/2,y,v,.08,.08,.08);addBar(w/2,y,v,.08,.08,.08);}
   cage.position.set(p.x,p.y,p.z);cage.visible=false;scene.add(cage);
   tagEnemies.push({x:p.x,z:p.z,y:p.y,vy:0,speed:6.15+Math.random()*.75,path:[],pathTimer:i*.07,surfaceTimer:0,group});tagCages.push(cage);
 }
}
function tagStart(){
 if(!loaded||!tagEnemies.length)return;
 pauseStoryMusic();tagBgm.pause();tagBgm.currentTime=0;tagBgm.play().catch(()=>{$('townHelp').textContent='BGMを再生できません。画面をクリックして再試行してください';});
 tagState='countdown';tagCountdown=10;tagTime=90;tagElapsed=0;flying=false;verticalSpeed=0;onGround=true;
 $('townFly').textContent='飛行：OFF';$('townTagStart').textContent='やり直す';$('townTagStatus').textContent='開始まで 10 秒';$('townTagMessage').hidden=true;
 tagEnemies.forEach((enemy,i)=>{enemy.path=[];enemy.pathTimer=i*.07;enemy.group.position.set(enemy.x,enemy.y,enemy.z);enemy.group.visible=true;tagCages[i].position.set(enemy.x,enemy.y,enemy.z);tagCages[i].visible=true;});
 $('townTagTime').textContent='10';$('townHelp').textContent='町の10体のCPUが檻から出るまで10秒！準備しよう';
}
function endTag(caught){
 if(tagState!=='playing')return;tagState=caught?'caught':'won';tagEnemies.forEach(enemy=>enemy.group.visible=false);tagBgm.pause();
 $('townTagStatus').textContent=caught?'捕まった':'逃げ切り！';$('townTagMessage').textContent=caught?'つかまった！ もう一度挑戦しよう':'逃げ切り成功！';$('townTagMessage').hidden=false;$('townTagStart').textContent='もう一度遊ぶ';$('townHelp').textContent='鬼ごっこ終了　もう一度遊ぶボタンで再挑戦';
}
function moveEnemy(dt){
 if(!tagEnemies.length)return;
 if(tagState==='countdown'){tagCountdown=Math.max(0,tagCountdown-dt);$('townTagTime').textContent=String(Math.ceil(tagCountdown));$('townTagStatus').textContent='開始まで '+Math.ceil(tagCountdown)+' 秒';if(tagCountdown<=0){tagState='playing';tagElapsed=0;tagTime=90;tagCages.forEach(cage=>cage.visible=false);$('townTagStatus').textContent='逃走中';$('townHelp').textContent='10体の鬼から逃げろ！ 屋上や段差も利用しよう';}else return;}
 if(tagState!=='playing')return;tagElapsed+=dt;tagTime=Math.max(0,90-tagElapsed);$('townTagTime').textContent=tagClock();
 for(const enemy of tagEnemies){
   if(Math.hypot(player.x-enemy.x,player.z-enemy.z)<1.38&&Math.abs(playerY-enemy.y)<2.15){endTag(true);return;}
   enemy.pathTimer-=dt;
   if(enemy.pathTimer<=0||!enemy.path.length){
     enemy.pathTimer=.82+Math.random()*.12;const cell=2,limit=12,dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],queue=[{x:0,z:0,parent:-1}],visited=new Map([['0,0',0]]);let goal=-1,best=0,bestDist=Math.hypot(player.x-enemy.x,player.z-enemy.z),head=0;
     while(head<queue.length&&queue.length<650){const node=queue[head],idx=head++,wx=enemy.x+node.x*cell,wz=enemy.z+node.z*cell,playerDist=Math.hypot(player.x-wx,player.z-wz);if(playerDist<bestDist){bestDist=playerDist;best=idx;}if(playerDist<3){goal=idx;break;}
       for(const [sx,sz] of dirs){const gx=node.x+sx,gz=node.z+sz,key=gx+','+gz;if(Math.abs(gx)>limit||Math.abs(gz)>limit||visited.has(key))continue;const nx=enemy.x+gx*cell,nz=enemy.z+gz*cell;if(blocked(nx,nz,enemy.y+.05))continue;if(sx&&sz&&(blocked(enemy.x+gx*cell,enemy.z+node.z*cell,enemy.y+.05)||blocked(enemy.x+node.x*cell,enemy.z+gz*cell,enemy.y+.05)))continue;visited.set(key,queue.length);queue.push({x:gx,z:gz,parent:idx});}
     }
     if(goal<0)goal=best;
     if(goal>0){const route=[];let at=goal;while(at>0){const n=queue[at];route.push({x:enemy.x+n.x*cell,z:enemy.z+n.z*cell});at=n.parent;}enemy.path=route.reverse();}else enemy.path=[];
   }
   let target=enemy.path[0];if(target&&Math.hypot(target.x-enemy.x,target.z-enemy.z)<.85){enemy.path.shift();target=enemy.path[0];}
   const horizontalGap=Math.hypot(player.x-enemy.x,player.z-enemy.z);
   // Jump automatically when the player escapes onto a higher surface.
   if(enemy.vy===0&&horizontalGap<25&&playerY-1.8>enemy.y+1.05)enemy.vy=10.8;
   const aim=target||{x:player.x,z:player.z},vx=aim.x-enemy.x,vz=aim.z-enemy.z,vlen=Math.hypot(vx,vz)||1,step=Math.min(enemy.speed*dt,vlen),nx=enemy.x+vx/vlen*step,nz=enemy.z+vz/vlen*step;
   const airborne=Math.abs(enemy.vy)>.1;
   if(!blocked(nx,nz,enemy.y+(airborne?1.05:0)+.05)){enemy.x=nx;enemy.z=nz;}else if(!airborne){enemy.path=[];enemy.pathTimer=0;if(horizontalGap<18)enemy.vy=10.8;}
   enemy.vy-=22*dt;const nextY=enemy.y+enemy.vy*dt;
   enemy.surfaceTimer-=dt;
   if(enemy.surfaceTimer<=0){enemy.surfaceTimer=.09;const floor=surfaceAt(enemy.x,enemy.z,Math.max(nextY,enemy.y)+4.5);if(floor!==null&&enemy.vy<=0&&nextY<=floor+.08){enemy.y=floor;enemy.vy=0;}else if(enemy.vy!==0){enemy.y=nextY;}}
   else if(enemy.vy!==0)enemy.y=nextY;
   enemy.group.position.set(enemy.x,enemy.y,enemy.z);enemy.group.rotation.y=-Math.atan2(player.z-enemy.z,player.x-enemy.x)+Math.PI/2;
 }
 if(tagTime<=0)endTag(false);
}
function resize(){if(!renderer||!camera)return;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
window.addEventListener('resize',resize);
function setFlying(value){
 flying=!!value;
 verticalSpeed=0;
 $('townFly').textContent=flying?'飛行中：ON':'飛行：OFF';
 $('townHelp').textContent=flying?'飛行中：WASD移動　SPACE上昇　CTRL下降　SHIFT高速':'WASD：移動　SPACE：ジャンプ　SHIFT：ダッシュ　F：飛行切替';
}
function tryMantle(x,z,feetY){
 const cell=35,near=collisionGrid.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[];let top=null;
 for(const b of near){if(x<b.minX-player.radius||x>b.maxX+player.radius||z<b.minZ-player.radius||z>b.maxZ+player.radius)continue;const rise=b.maxY-feetY;if(rise>.25&&rise<3.8&&(!top||b.maxY>top.maxY))top=b;}
 if(top){playerY=top.maxY+1.8;groundHeight=top.maxY;verticalSpeed=0;onGround=true;return true;}return false;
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
 else if(!flying&&(keys.Space||touch.jump))tryMantle(nx,player.z,feetY);
 if(!blocked(player.x,nz,feetY))player.z=nz;
 else if(!flying&&(keys.Space||touch.jump))tryMantle(player.x,nz,feetY);
 if(flying){
   const vertical=((keys.Space||touch.jump)?1:0)-((keys.ControlLeft||keys.ControlRight||touch.down)?1:0);
   playerY+=vertical*(keys.ShiftLeft||keys.ShiftRight?30:13)*dt;
   verticalSpeed=0;onGround=false;
 }else{
   if((keys.Space||touch.jump)&&onGround){verticalSpeed=12.5;onGround=false;}
   verticalSpeed-=22*dt;playerY+=verticalSpeed*dt;
   if(verticalSpeed<=0){
     lastGroundCheck-=dt;
     if(lastGroundCheck<=0){lastGroundCheck=.065;const floor=surfaceAt(player.x,player.z,playerY+3.5);if(floor!==null)groundHeight=floor;}
     if(playerY<=groundHeight+1.8&&playerY>=groundHeight-.15){playerY=groundHeight+1.8;verticalSpeed=0;onGround=true;}
   }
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
