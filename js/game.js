(() => {
const $ = s => document.querySelector(s);
const titleAudio = $('#titleAudio');
let muted = false;
let state = { node:'wake', memories:[], trust:0, courage:0, choices:[], ending:null };
const memoryData = {
 flower:{title:'色のない花びら',text:'触れた瞬間、誰かの「また会おう」という声が聞こえた。花びらの奥には、あたたかな光が残っている。'},
 feather:{title:'風の案内人',text:'小さな羽根。風に乗って、遠くの誰かのもとへ帰ろうとしているようだ。'},
 song:{title:'遠い日の旋律',text:'聞き覚えのないはずの旋律なのに、なぜか懐かしい。音の先に、忘れられた約束がある。'},
 star:{title:'星図のかけら',text:'星を結ぶと、庭の奥にある古い塔の場所が浮かび上がった。'}
};
const scenes = {
 wake:{speaker:'語り',caption:'THE MEMORY GARDEN',location:'記憶の庭 ・ はじまりの場所',style:'meadow',text:'目を開けると、そこは見知らぬ庭だった。\n空には大きな月。風に揺れる草花は、どれも色を失っている。\n\n遠くから、誰かが奏でるような音楽が聞こえた。',choices:[{label:'足元に咲く、小さな花に触れてみる',next:'flower',memory:'flower',effect:{courage:1}},{label:'音楽が聞こえる方へ歩き出す',next:'voice',effect:{trust:1}}]},
 flower:{speaker:'語り',caption:'A FLOWER WITHOUT COLOR',location:'記憶の庭 ・ 白い花のそば',style:'meadow',text:'花びらに触れると、景色が一瞬だけまぶしく光った。\n知らない誰かの笑い声と、「約束を忘れないで」という言葉。\n\n手のひらには、小さな光が残っていた。',choices:[{label:'光を大切にしまっておく',next:'voice',effect:{courage:1}},{label:'花に「ありがとう」と伝える',next:'voice',effect:{trust:1}}]},
 voice:{speaker:'？？？',caption:'A VOICE IN THE WIND',location:'記憶の庭 ・ 風の通り道',style:'meadow',text:'「やっと目を覚ましたんだね」\n\n振り返ると、淡い光をまとった旅人が立っていた。名前はルナ。ここが『記憶の庭』であること、そして世界から色が消え始めていることを教えてくれた。\n\n「この庭を元に戻すには、失われた記憶を見つけなければならないの」',choices:[{label:'ルナを信じて、一緒に行く',next:'crossroad',effect:{trust:2}},{label:'まずは、この世界について詳しく聞く',next:'ask',effect:{courage:1}}]},
 ask:{speaker:'ルナ',caption:'A WORLD OF MEMORIES',location:'記憶の庭 ・ 風の通り道',style:'meadow',text:'「この世界は、誰かが大切にしていた記憶でできているの。忘れられた記憶が増えると、花も空も色を失ってしまう」\n\nルナは少しだけ寂しそうに笑った。\n「私も、どうしてここにいるのか思い出せないんだ」',choices:[{label:'「一緒に思い出そう」と手を差し出す',next:'crossroad',effect:{trust:2}},{label:'庭を元に戻す方法を探そう',next:'crossroad',effect:{courage:1}}]},
 crossroad:{speaker:'ルナ',caption:'THE PATHS DIVIDE',location:'記憶の庭 ・ 三つの小道',style:'blue',text:'庭の先に、三つの小道が現れた。\nひとつは水音のする青い小道。もうひとつは、風車の回る丘へ続く道。そして最後は、古い塔へ向かう石畳。\n\nそのとき、茂みの奥から小さな鳴き声がした。',choices:[{label:'茂みの中の小さな生き物を助ける',next:'creature',memory:'feather',effect:{trust:1}},{label:'先に青い小道の音の正体を確かめる',next:'river',memory:'song',effect:{courage:1}}]},
 creature:{speaker:'小さな鳥',caption:'A LITTLE GUIDE',location:'記憶の庭 ・ 木陰',style:'meadow',text:'羽根を傷めた小鳥が、茂みの中で動けなくなっていた。そっと手を添えると、小鳥は淡い光をまとって空へ舞い上がる。\n\n一枚の羽根が、あなたの手元に落ちた。小鳥は塔の方角へ飛び、何度も振り返っている。',choices:[{label:'小鳥のあとを追いかける',next:'tower',effect:{trust:1}},{label:'ルナと一緒に、青い小道へ向かう',next:'river',effect:{courage:1}}]},
 river:{speaker:'語り',caption:'THE BLUE STREAM',location:'記憶の庭 ・ 青い小道',style:'blue',text:'小道の先には、空を映す透明な川が流れていた。水面に耳を近づけると、さっきの音楽がはっきり聞こえる。\n\nルナは目を閉じた。「この曲……知っている気がする。でも、思い出せない」',choices:[{label:'水面に映る星を数えてみる',next:'ruins',memory:'star',effect:{courage:1}},{label:'ルナに、覚えていることを尋ねる',next:'ruins',effect:{trust:2}}]},
 tower:{speaker:'語り',caption:'THE OLD TOWER',location:'記憶の庭 ・ 古い塔の入口',style:'ruins',text:'小鳥が導いた先には、蔦に覆われた古い塔があった。入口には、花と星を組み合わせた不思議な紋章が刻まれている。\n\n紋章に触れると、塔の奥からかすかな光が返ってきた。',choices:[{label:'紋章をよく観察する',next:'ruins',memory:'star',effect:{courage:1}},{label:'ルナと一緒に扉を押してみる',next:'ruins',effect:{trust:1}}]},
 ruins:{speaker:'ルナ',caption:'THE MEMORY ARCHIVE',location:'記憶の庭 ・ 忘れられた塔',style:'ruins',text:'塔の中には、無数の小さな光が浮かんでいた。壁には、花・羽根・星の絵が描かれている。\n\n中央の台座に手をかざすと、ひとつの記憶がよみがえった。誰かが大切な人と、この庭に花を植えている光景だ。\n\n「この記憶の持ち主を探せば、庭を救う手がかりになるかもしれない」',choices:[{label:'記憶の光を受け取る',next:'finale',memory:'star',effect:{trust:1}},{label:'壁の絵をもう少し調べる',next:'finale',effect:{courage:2}}]},
 finale:{speaker:'語り',caption:'THE FIRST MEMORY',location:'記憶の庭 ・ 忘れられた塔',style:'bloom',text:'光が広がり、塔の窓から庭を照らした。ほんの少しだけ、花に色が戻っている。\n\nルナはあなたを見つめた。\n「ありがとう。まだ、思い出さなければならないことがたくさんある。でも……あなたとなら、きっと」\n\n遠くで、新しい旋律が生まれた。旅は、ここから始まる。',ending:true}
};
const nodeOrder = Object.keys(scenes);
function addMemory(id){if(id&&!state.memories.includes(id))state.memories.push(id);updateMemoryCount();}
function updateMemoryCount(){$('#memoryCount').textContent=state.memories.length;}
function makePetals(){const root=$('#worldPetals');root.innerHTML='';for(let i=0;i<22;i++){const p=document.createElement('i');p.className='petal';p.style.left=(Math.random()*100)+'%';p.style.setProperty('--fall',(9+Math.random()*9)+'s');p.style.setProperty('--delay',(-Math.random()*17)+'s');p.style.setProperty('--drift',((Math.random()-.5)*230)+'px');p.style.opacity=(.25+Math.random()*.5).toString();root.appendChild(p);}}
function progress(){const index=nodeOrder.indexOf(state.node);$('#storyProgress').style.width=(Math.max(0,index)/(nodeOrder.length-1)*100)+'%';}
function render(){
 const scene=scenes[state.node]||scenes.wake;const stage=$('#worldStage');
 stage.classList.remove('scene-blue','scene-ruins','world-bloom','world-awake','river-awake','sky-awake','wind-awake');
 if(state.memories.includes('flower'))stage.classList.add('world-awake');
 if(state.memories.includes('song'))stage.classList.add('river-awake');
 if(state.memories.includes('star'))stage.classList.add('sky-awake');
 if(state.memories.includes('feather'))stage.classList.add('wind-awake');
 if(scene.style==='blue')stage.classList.add('scene-blue');
 if(scene.style==='ruins')stage.classList.add('scene-ruins');
 if(scene.style==='bloom')stage.classList.add('world-bloom');
 $('#speakerName').textContent=scene.speaker;$('#sceneCaption').textContent=scene.caption;$('#chapterLocation').textContent=scene.location;
 const worldNotes=[];if(state.memories.includes('flower'))worldNotes.push('花に色が戻った');if(state.memories.includes('song'))worldNotes.push('川が光を取り戻した');if(state.memories.includes('star'))worldNotes.push('星が空に戻った');
 if(worldNotes.length)$('#chapterLocation').textContent+=' ・ '+worldNotes.join(' / ');
 $('#storyText').textContent=scene.text;$('#storyChoices').innerHTML='';
 $('#continueBtn').classList.remove('visible');
 if(scene.ending){
   $('#storyText').textContent=scene.text+'\n\n【第1章・完】';
   const summary=state.memories.length>=3?'あなたは多くの記憶を見つけた。庭には、確かな希望が芽生えている。':(state.trust>=3?'ルナとの絆が深まった。彼女の過去に近づく道が開かれそうだ。':'小さな手がかりを胸に、あなたは次の旅へ進む。');
   $('#storyText').textContent += '\n'+summary;
   const b=document.createElement('button');b.className='choice-button';b.textContent='最初から別の選択で旅をする';b.onclick=restart;b.style.gridColumn='1 / -1';$('#storyChoices').appendChild(b);
   const c=document.createElement('button');c.className='choice-button';c.textContent='この旅の記録を保存する';c.onclick=save;b.after(c);
 } else {
   (scene.choices||[]).forEach(choice=>{const b=document.createElement('button');b.className='choice-button';b.textContent=choice.label;b.onclick=()=>choose(choice);$('#storyChoices').appendChild(b);});
 }
 progress();updateMemoryCount();
}
function choose(choice){if(choice.memory)addMemory(choice.memory);if(choice.effect){state.trust+=choice.effect.trust||0;state.courage+=choice.effect.courage||0;}state.choices.push({from:state.node,to:choice.next,label:choice.label});state.node=choice.next;render();}
function restart(){state={node:'wake',memories:[],trust:0,courage:0,choices:[],ending:null};render();closeModal($('#journalModal'));}
function save(){try{localStorage.setItem('beatBloomStorySave',JSON.stringify(state));$('#saveModal').classList.add('open');$('#saveModal').setAttribute('aria-hidden','false');}catch(e){alert('このブラウザでは保存できませんでした。');}}
function load(){try{const raw=localStorage.getItem('beatBloomStorySave');if(!raw)return false;const parsed=JSON.parse(raw);if(!parsed||!scenes[parsed.node]||!Array.isArray(parsed.memories))return false;state=parsed;return true;}catch(e){return false;}}
function openJournal(){const list=$('#memoryList');list.innerHTML='';if(!state.memories.length){const empty=document.createElement('div');empty.className='memory-empty';empty.textContent='まだ記憶は見つかっていない。世界を探索してみよう。';list.appendChild(empty);}else{state.memories.forEach(id=>{const m=memoryData[id];if(!m)return;const item=document.createElement('article');item.className='memory-entry';const title=document.createElement('b');title.textContent='✧ '+m.title;const desc=document.createElement('p');desc.textContent=m.text;item.append(title,desc);list.appendChild(item);});}$('#journalHint').textContent='見つけた記憶：'+state.memories.length+' / '+Object.keys(memoryData).length;$('#journalModal').classList.add('open');$('#journalModal').setAttribute('aria-hidden','false');}
function closeModal(el){el.classList.remove('open');el.setAttribute('aria-hidden','true');}
$('#journalBtn').onclick=openJournal;$('#closeJournal').onclick=()=>closeModal($('#journalModal'));$('#journalContinue').onclick=()=>closeModal($('#journalModal'));
$('#saveBtn').onclick=save;$('#closeSave').onclick=()=>closeModal($('#saveModal'));
$('#journalModal').addEventListener('click',e=>{if(e.target===$('#journalModal'))closeModal($('#journalModal'));});
$('#saveModal').addEventListener('click',e=>{if(e.target===$('#saveModal'))closeModal($('#saveModal'));});
$('#soundToggle').onclick=()=>{muted=!muted;titleAudio.volume=muted?0:.72;$('#soundToggle').style.opacity=muted?'.4':'1';};
function startMusic(){titleAudio.loop=true;titleAudio.volume=muted?0:.72;const p=titleAudio.play();if(p&&p.catch)p.catch(()=>{});}
function leaveIntro(skip){const intro=$('#introScreen');if(!intro)return;startMusic();if(skip){intro.classList.add('leaving');setTimeout(()=>intro.remove(),1250);return;}intro.classList.add('playing');setTimeout(()=>{if(!intro.isConnected)return;intro.classList.add('leaving');setTimeout(()=>intro.remove(),1300);},7600);}
// Use delegated click handling so the opening controls remain responsive
// even if another script or a browser cache changes direct element binding.
document.addEventListener('click',e=>{
 const enter=e.target.closest('#enterWorld');
 const skip=e.target.closest('#skipIntro');
 if(enter){e.preventDefault();leaveIntro(false);}
 else if(skip){e.preventDefault();leaveIntro(true);}
});
if(!load())state={node:'wake',memories:[],trust:0,courage:0,choices:[],ending:null};
makePetals();render();
const canvas=$('#ambient'),ctx=canvas.getContext('2d');let particles=[];
function resize(){canvas.width=innerWidth*devicePixelRatio;canvas.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);particles=Array.from({length:Math.min(65,Math.floor(innerWidth/18))},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.7+.3,v:Math.random()*.22+.04,a:Math.random()*.5+.12}));}
function draw(){ctx.clearRect(0,0,innerWidth,innerHeight);for(const p of particles){p.y-=p.v;if(p.y<0){p.y=innerHeight;p.x=Math.random()*innerWidth;}ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle='rgba(190,174,255,'+p.a+')';ctx.fill();}requestAnimationFrame(draw);}
addEventListener('resize',resize);resize();draw();
})();