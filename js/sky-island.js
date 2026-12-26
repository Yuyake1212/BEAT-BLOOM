import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const $ = (id) => document.getElementById(id);
const hub = $('arcadeHub');
const storyTopbar = $('storyTopbar');
const storyMain = $('storyMain');
const skyScreen = $('skyGameScreen');
let renderer, scene, camera, island, player, animationId, clock, raycaster;
let treeModel = null, treeLoading = false;
let yaw = 0, pitch = -0.12, thirdPerson = false, pointerLocked = false, loaded = false;
let chapterTitleTimer = null;
const keys = Object.create(null);
const moveTouch = Object.create(null);
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const up = new THREE.Vector3(0,1,0);
let groundY = 0, hasGround = false, islandBounds = null, spawn = new THREE.Vector3();
const maxWalkableSlope = 52;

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
$('skyFullscreen')?.addEventListener('click', toggleSkyFullscreen);
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === skyScreen;
  const button = $('skyFullscreen');
  if (button) button.textContent = active ? '全画面を終了' : '全画面';
});
async function toggleSkyFullscreen(){
  try{
    if(document.fullscreenElement){
      await document.exitFullscreen();
    }else if(skyScreen.requestFullscreen){
      await skyScreen.requestFullscreen();
    }else{
      $('skyHelp').textContent = 'このブラウザでは全画面表示に対応していません';
    }
  }catch(error){
    $('skyHelp').textContent = '全画面表示にできませんでした。ブラウザの設定をご確認ください';
  }
}

function toggleView(){
  thirdPerson = !thirdPerson;
  $('viewToggle').textContent = thirdPerson ? '一人称に切替' : '三人称に切替';
  $('viewLabel').textContent = thirdPerson ? 'THIRD PERSON' : 'FIRST PERSON';
  if (player) player.visible = thirdPerson;
  updateCamera(0);
}
function startSky(){
  if(loaded){$('skyLoading').hidden=true;$('skyError').hidden=true;if(!animationId)startLoop();return;}
  loaded=true;
  const viewport=$('skyViewport');
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9ab5d8);
  scene.fog=new THREE.FogExp2(0x9ab5d8,0.0019);
  camera=new THREE.PerspectiveCamera(76,viewport.clientWidth/viewport.clientHeight,0.1,1200);
  renderer=new THREE.WebGLRenderer({canvas:$('skyCanvas'),antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);
  renderer.shadowMap.enabled=false;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  scene.add(new THREE.HemisphereLight(0xddeaff,0x42516a,2));
  const sun=new THREE.DirectionalLight(0xffe6d0,2.6);sun.position.set(-70,120,55);scene.add(sun);
  const fill=new THREE.DirectionalLight(0x9fcfff,1);fill.position.set(70,35,-80);scene.add(fill);
  addSkyDecor();raycaster=new THREE.Raycaster();clock=new THREE.Clock();buildIsland();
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
function buildIsland(){
  $('skyLoading').hidden=false;$('skyLoading').classList.remove('done');$('skyError').hidden=true;
  $('skyLoading').querySelector('b').textContent='浮島の世界を準備しています';
  if(island)scene.remove(island);
  island=new THREE.Group();
  // Lightweight procedural grass surface: no external model or texture files.
  const segments=84,span=156,positions=[],colors=[],indices=[],color=new THREE.Color();
  for(let iz=0;iz<=segments;iz++){
    const z=-span/2+span*iz/segments;
    for(let ix=0;ix<=segments;ix++){
      const x=-span/2+span*ix/segments,nx=x/74,nz=z/74,r=Math.sqrt(nx*nx+nz*nz);
      const edge=THREE.MathUtils.clamp((r-.72)/.28,0,1);
      const roll=Math.sin(x*.075)*1.7+Math.cos(z*.068)*1.5+Math.sin((x+z)*.035)*1.3;
      positions.push(x,27+roll-edge*edge*5.5,z);
      const shade=THREE.MathUtils.clamp(.82+roll*.018-edge*.18,.55,1);
      color.setRGB(.20*shade,.48*shade,.28*shade);colors.push(color.r,color.g,color.b);
    }
  }
  for(let iz=0;iz<segments;iz++)for(let ix=0;ix<segments;ix++){
    const x=-span/2+span*(ix+.5)/segments,z=-span/2+span*(iz+.5)/segments;
    if((x/74)**2+(z/74)**2>1)continue;
    const a=iz*(segments+1)+ix,d=a+segments+1;indices.push(a,d,a+1,a+1,d,d+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const ground=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94}));
  ground.name='Procedural Grass Terrain';island.add(ground);
  // Floating rocky underside and layered cliff fragments.
  const rockMat=new THREE.MeshStandardMaterial({color:0x59677d,roughness:1,flatShading:true});
  const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(1,4),rockMat);
  rock.scale.set(73,31,73);rock.position.y=-13;island.add(rock);
  const strata=new THREE.MeshStandardMaterial({color:0x39485f,roughness:1,flatShading:true});
  for(let i=0;i<9;i++){
    const angle=i/9*Math.PI*2,shard=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),strata);
    const radius=48+(i%3)*7;shard.scale.set(13+(i%2)*5,18+(i%3)*4,12+(i%2)*4);
    shard.position.set(Math.cos(angle)*radius,-25+(i%3)*3,Math.sin(angle)*radius);shard.rotation.y=angle;island.add(shard);
  }
  // Distant satellite islands are decorative and separate from the walkable main island.
  const isleRock=new THREE.MeshStandardMaterial({color:0x64748a,roughness:1,flatShading:true});
  const isleGrass=new THREE.MeshStandardMaterial({color:0x477d55,roughness:1});
  for(const p of [{x:112,y:7,z:-62,s:.24},{x:-118,y:-2,z:42,s:.19},{x:35,y:-10,z:132,s:.16}]){
    const isle=new THREE.Group(),cap=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),isleGrass);
    cap.scale.set(42*p.s,7*p.s,35*p.s);isle.add(cap);
    const base=new THREE.Mesh(new THREE.ConeGeometry(29*p.s,48*p.s,9),isleRock);
    base.position.y=-23*p.s;base.rotation.y=.25;isle.add(base);isle.position.set(p.x,p.y,p.z);scene.add(isle);
  }
  scene.add(island);island.updateMatrixWorld(true);islandBounds=new THREE.Box3().setFromObject(island);findSafeSpawn();
  loadTreeModel();
  loadEnvironmentPacks();
  loadEnvironmentModels();
  if(player)scene.remove(player);velocity.set(0,0,0);player=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.38,1,5,10),new THREE.MeshStandardMaterial({color:0x8e9dce,roughness:.5,metalness:.12}));
  body.position.y=.95;player.add(body);
  const glow=new THREE.PointLight(0xb5c9ff,1.3,5);glow.position.y=1.5;player.add(glow);
  player.position.copy(spawn);player.visible=thirdPerson;scene.add(player);
  $('skyError').hidden=true;$('skyLoading').classList.add('done');setTimeout(()=>$('skyLoading').hidden=true,500);
  startLoop();showChapterTitle();
}
function loadTreeModel(){
  if(treeModel || treeLoading || !scene || !island) return;
  treeLoading = true;
  const loader = new GLTFLoader();
  const modelUrl = new URL('../assets/models/tree-test.glb', import.meta.url).href;
  loader.load(modelUrl, (gltf) => {
    treeModel = gltf.scene;
    treeModel.name = 'Sky Island Tree';
    // Many lightweight tree assets use flat, single-sided leaf planes.
    // Make both faces visible so foliage does not disappear when viewed
    // from the opposite side, and disable unreliable bounds culling.
    treeModel.traverse((object) => {
      if (!object.isMesh) return;
      object.frustumCulled = false;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (material) material.side = THREE.DoubleSide;
      });
    });
    treeModel.updateMatrixWorld(true);
    const initialBounds = new THREE.Box3().setFromObject(treeModel);
    const initialSize = initialBounds.getSize(new THREE.Vector3());
    if(initialSize.y > 0){
      const targetHeight = 16;
      const scale = THREE.MathUtils.clamp(targetHeight / initialSize.y, 0.01, 30);
      treeModel.scale.setScalar(scale);
    }
    treeModel.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(treeModel);
    const center = bounds.getCenter(new THREE.Vector3());
    const treeX = 24, treeZ = -18;
    const ground = getGroundInfo(treeX, treeZ, islandBounds.max.y + 35);
    treeModel.position.x -= center.x;
    treeModel.position.z -= center.z;
    treeModel.position.y += (ground ? ground.y : 27) - bounds.min.y;
    scene.add(treeModel);
    treeModel.updateMatrixWorld(true);
    $('skyHelp').textContent = '木のモデルを配置しました　WASDで探索';
    treeLoading = false;
  }, undefined, (error) => {
    console.error('Tree model load failed:', error);
    treeLoading = false;
    $('skyHelp').textContent = '木の読み込みに失敗しました。ファイル形式を確認してください';
  });
}

let environmentLoading = false;
function loadEnvironmentModels(){
  if(environmentLoading || !scene || !island) return;
  environmentLoading = true;
  const loader = new GLTFLoader();
  const specs = [
    {file:'Trees by Quaternius - etFGNvsiFv.glb', type:'tree', count:4, size:9},
    {file:'Flowers by Quaternius - NBUxHir6FJ.glb', type:'flower', count:18, size:2.1},
    {file:'Grass by Quaternius - UGTOzcO3P2.glb', type:'grass', count:26, size:1.7},
    {file:'Rocks by Quaternius - gYhoEOKItJ.glb', type:'rock', count:12, size:3.2},
    {file:'Rock Path Round Small by Quaternius - QnRnpe7dd0.glb', type:'path', count:14, size:2.2}
  ];
  const random=(min,max)=>min+Math.random()*(max-min);
  const findSpot=(minRadius,maxRadius)=>{
    for(let attempt=0;attempt<35;attempt++){
      const a=random(0,Math.PI*2),r=random(minRadius,maxRadius);
      const x=Math.cos(a)*r,z=Math.sin(a)*r;
      const ground=getGroundInfo(x,z,islandBounds.max.y+35);
      if(ground && ground.slope<25 && Math.hypot(x-24,z+18)>9) return {x,z,y:ground.y};
    }
    return null;
  };
  const placeClone=(source,size,x,z,y)=>{
    const item=source.clone(true);
    item.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
    item.updateMatrixWorld(true);
    const before=new THREE.Box3().setFromObject(item);
    const dims=before.getSize(new THREE.Vector3());
    const maxDim=Math.max(dims.x,dims.y,dims.z)||1;
    item.scale.multiplyScalar(size/maxDim);
    item.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(item);
    const center=bounds.getCenter(new THREE.Vector3());
    item.position.x-=center.x;
    item.position.z-=center.z;
    item.position.y+=y-bounds.min.y;
    item.position.x+=x;
    item.position.z+=z;
    scene.add(item);
  };
  const tasks=specs.map(async spec=>{
    try{
      const url=new URL('../assets/models/'+encodeURIComponent(spec.file),import.meta.url).href;
      const gltf=await loader.loadAsync(url);
      const source=gltf.scene;
      source.traverse(o=>{
        if(!o.isMesh)return;
        o.frustumCulled=false;
        const mats=Array.isArray(o.material)?o.material:[o.material];
        mats.forEach(m=>{if(m)m.side=THREE.DoubleSide;});
      });
      if(spec.type==='path'){
        const start=spawn.clone(),finish=new THREE.Vector3(24,0,-18);
        for(let i=0;i<spec.count;i++){
          const t=(i+1)/(spec.count+1);
          const x=THREE.MathUtils.lerp(start.x,finish.x,t)+Math.sin(t*Math.PI)*3;
          const z=THREE.MathUtils.lerp(start.z,finish.z,t)+Math.sin(t*Math.PI*2)*2;
          const g=getGroundInfo(x,z,islandBounds.max.y+35);
          if(g && g.slope<30)placeClone(source,spec.size,x,z,g.y+.025);
        }
      }else{
        for(let i=0;i<spec.count;i++){
          const spot=spec.type==='tree'?findSpot(34,62):
            spec.type==='rock'?findSpot(22,64):
            findSpot(spec.type==='grass'?8:12,spec.type==='grass'?60:48);
          if(!spot)continue;
          const scale=spec.type==='tree'?random(.78,1.18):
            spec.type==='flower'?random(.75,1.3):
            spec.type==='grass'?random(.8,1.25):random(.7,1.35);
          placeClone(source,spec.size*scale,spot.x,spot.z,spot.y);
        }
      }
    }catch(error){
      console.warn('Environment model skipped:',spec.file,error);
    }
  });
  Promise.all(tasks).then(()=>{
    environmentLoading=false;
    if($('skyHelp'))$('skyHelp').textContent='島の自然が芽吹きました　WASDで探索';
  });
}


const environmentPacks = [
  {
    name: 'Trees',
    file: 'Trees%20by%20Quaternius%20-%20etFGNvsiFv.glb',
    size: 22,
    places: [[-34,-22],[43,-31],[2,42]]
  },
  {
    name: 'Flowers',
    file: 'Flowers%20by%20Quaternius%20-%20NBUxHir6FJ.glb',
    size: 13,
    places: [[-24,-12],[-12,-34],[8,-39],[39,-7],[31,28],[-35,24],[4,16]]
  },
  {
    name: 'Grass',
    file: 'Grass%20by%20Quaternius%20-%20UGTOzcO3P2.glb',
    size: 17,
    places: [[-43,-2],[-20,38],[22,39],[48,8],[2,-49]]
  },
  {
    name: 'Rocks',
    file: 'Rocks%20by%20Quaternius%20-%20gYhoEOKItJ.glb',
    size: 12,
    places: [[-48,-27],[-43,31],[48,30],[51,-19]]
  },
  {
    name: 'Stone Path',
    file: 'Rock%20Path%20Round%20Small%20by%20Quaternius%20-%20QnRnpe7dd0.glb',
    size: 4.2,
    places: [[7,-7],[10,-9],[13,-11],[16,-13],[19,-15],[22,-17]]
  }
];
const loadedEnvironmentPacks = new Set();

function loadEnvironmentPacks(){
  const loader = new GLTFLoader();
  for(const pack of environmentPacks){
    if(loadedEnvironmentPacks.has(pack.name)) continue;
    loadedEnvironmentPacks.add(pack.name);
    const url = new URL('../assets/models/' + pack.file, import.meta.url).href;
    loader.load(url, (gltf) => {
      const source = gltf.scene;
      source.updateMatrixWorld(true);
      const sourceBounds = new THREE.Box3().setFromObject(source);
      const sourceSize = sourceBounds.getSize(new THREE.Vector3());
      const horizontalSize = Math.max(sourceSize.x, sourceSize.z, sourceSize.y * 0.65);
      if(!Number.isFinite(horizontalSize) || horizontalSize < 0.001) return;
      const scale = pack.size / horizontalSize;
      for(let i=0;i<pack.places.length;i++){
        const [x,z] = pack.places[i];
        const ground = getGroundInfo(x,z,islandBounds.max.y+40);
        if(!ground) continue;
        const instance = source.clone(true);
        instance.name = 'Sky Island ' + pack.name + ' ' + (i+1);
        instance.scale.multiplyScalar(scale);
        instance.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(instance);
        const center = bounds.getCenter(new THREE.Vector3());
        instance.position.x += x-center.x;
        instance.position.z += z-center.z;
        instance.position.y += ground.y-bounds.min.y;
        instance.traverse((object)=>{
          if(!object.isMesh) return;
          object.frustumCulled = false;
          if(object.material){
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material)=>{
              if(material && material.transparent) material.depthWrite = false;
            });
          }
        });
        scene.add(instance);
      }
      console.info(pack.name + ' environment pack placed');
    }, undefined, (error)=>{
      loadedEnvironmentPacks.delete(pack.name);
      console.error(pack.name + ' model load failed:',error);
      $('skyHelp').textContent = pack.name + 'モデルの読み込みに失敗しました';
    });
  }
}

$('skyRetry')?.addEventListener('click',()=>{if(!renderer){loaded=false;startSky();}else buildIsland();});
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
