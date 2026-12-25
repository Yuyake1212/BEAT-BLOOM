(() => {
const $ = s => document.querySelector(s);
const titleAudio = $('#titleAudio');
let muted = false;
let state = { node:'wake', memories:[], trust:0, courage:0, choices:[], explored:[], ending:null };
const memoryData = {
 flower:{title:'色のない花びら',text:'触れた瞬間、誰かの「また会おう」という声が聞こえた。花びらの奥には、あたたかな光が残っている。'},
 feather:{title:'風の案内人',text:'小さな羽根。風に乗って、遠くの誰かのもとへ帰ろうとしているようだ。'},
 song:{title:'遠い日の旋律',text:'聞き覚えのないはずの旋律なのに、なぜか懐かしい。音の先に、忘れられた約束がある。'},
 star:{title:'星図のかけら',text:'星を結ぶと、庭の奥にある古い塔の場所が浮かび上がった。'},
 lantern:{title:'帰る場所の灯り',text:'小さなランタンに残っていた、帰る場所を忘れないための記憶。'},
 echo:{title:'水鏡に響く声',text:'湖の奥から聞こえた、ルナに向けられた懐かしい約束の声。'},
 constellation:{title:'星の並びの記録',text:'水鏡に浮かんだ星々を結んだ記録。湖上の祠へ続く道を示している。'},
 promise:{title:'星の下の約束',text:'ルナがかつて誰かと交わした、大切な約束の記憶。'}, cottage:{title:'湖畔の忘れられた小屋',text:'小屋の壁に残された小さな星の印。誰かが毎晩、ここから湖を眺めていたようだ。'}, waterseal:{title:'水面に眠る紋章',text:'湖底に沈んだ紋章のかけら。ランタンの光を受けると、祠へ続く隠し道が一瞬だけ浮かび上がった。'}, oldnote:{title:'古い観測記録',text:'星の並びを記した古い紙片。三つの星の謎を解くための手がかりが描かれている。'}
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
 finale:{speaker:'語り',caption:'THE FIRST MEMORY',location:'記憶の庭 ・ 忘れられた塔',style:'bloom',text:'光が広がり、塔の窓から庭を照らした。ほんの少しだけ、花に色が戻っている。\n\nルナはあなたを見つめた。\n「ありがとう。まだ、思い出さなければならないことがたくさんある。でも……あなたとなら、きっと」\n\n遠くで、新しい旋律が生まれた。旅は、ここから始まる。',ending:true},
 c2_arrival:{speaker:'語り',caption:'CHAPTER 02 · THE STAR MIRROR',location:'星降る水鏡 ・ 湖畔',style:'starlake',chapter:2,text:'庭を照らした光の先に、新しい道が現れた。\nルナと歩き続けると、森の向こうに静かな湖が広がっていた。\n\n水面には、空にあるはずのない星まで映っている。',choices:[{label:'湖のほとりにある小さな灯りを調べる',next:'c2_lantern',effect:{courage:1}},{label:'ルナに、この場所を知っているか尋ねる',next:'c2_luna',effect:{trust:1}}]},
 c2_lantern:{speaker:'語り',caption:'A LIGHT ON THE SHORE',location:'星降る水鏡 ・ 灯りのほとり',style:'starlake',chapter:2,text:'草むらに、手のひらほどの小さなランタンが置かれていた。\n火は入っていないのに、近づくと淡い光がともる。\n\nランタンの底には「帰る場所を忘れないで」と刻まれていた。',choices:[{label:'ランタンを持って湖へ向かう',next:'c2_mirror',memory:'lantern',effect:{trust:1}},{label:'刻まれた言葉をルナに見せる',next:'c2_luna',effect:{courage:1}}]},
 c2_luna:{speaker:'ルナ',caption:'A FAMILIAR SILENCE',location:'星降る水鏡 ・ 湖畔',style:'starlake',chapter:2,text:'「初めて来たはずなのに……胸がきゅっとする」\nルナは水面を見つめた。\n\n「ここで誰かと約束をした気がする。でも、その人の顔も声も思い出せないの」',choices:[{label:'焦らなくていい、と伝える',next:'c2_mirror',effect:{trust:2}},{label:'湖に映る景色を一緒に調べる',next:'c2_mirror',effect:{courage:1}}]},
 c2_mirror:{speaker:'語り',caption:'THE MIRROR OF STARS',location:'星降る水鏡 ・ 水鏡の岸',style:'starlake',chapter:2,text:'湖面に映る星々が、ひとつずつ線で結ばれていく。\nそこに浮かんだのは、見覚えのある花の紋章。第1章で見つけた記憶と同じ形だ。\n\n水面の奥から、かすかな歌声が聞こえた。',choices:[{label:'歌声に耳を澄ませる',next:'c2_echo',memory:'echo',effect:{courage:1}},{label:'水鏡に浮かぶ星の謎を解く',next:'c2_riddle1',effect:{courage:1}},{label:'今は先へ進む',next:'c2_bridge',effect:{trust:1}}]},
 c2_echo:{speaker:'？？？',caption:'AN ECHO FROM THE PAST',location:'星降る水鏡 ・ 水鏡の岸',style:'starlake',chapter:2,text:'「ルナ、約束だよ。いつか、またこの場所で」\n\n幼い声が聞こえた。ルナは驚いたように顔を上げる。\n「今の声……私を呼んでいた？」\n声はもう一度だけ響き、湖の中央を指し示した。',choices:[{label:'湖に浮かぶ光の道を進む',next:'c2_bridge',effect:{trust:1}},{label:'聞こえた言葉をルナと確かめる',next:'c2_memory',effect:{courage:1}}]},
 c2_bridge:{speaker:'語り',caption:'THE GLASS PATH',location:'星降る水鏡 ・ 星の架け橋',style:'starlake',chapter:2,text:'星の光が集まり、水面の上に細い道をつくった。\n道の先には、湖に浮かぶ小さな祠が見える。\n\n足元の光は、あなたが見つけた記憶に反応して色を変えている。',choices:[{label:'光の強い道を選んで進む',next:'c2_shrine',effect:{courage:2}},{label:'ルナと歩幅を合わせて進む',next:'c2_shrine',effect:{trust:2}}]},
 c2_shrine:{speaker:'語り',caption:'THE QUIET SHRINE',location:'星降る水鏡 ・ 湖上の祠',style:'shrine',chapter:2,text:'祠の中央には、二つのくぼみがある。片方には花の形、もう片方には星の形が刻まれていた。\n\n花の記憶と星の記憶が、静かに呼び合っている。',choices:[{label:'花の記憶をそっと重ねる',next:'c2_memory',memory:'promise',effect:{trust:1}},{label:'星の記憶をそっと重ねる',next:'c2_memory',memory:'promise',effect:{courage:1}}]},
 c2_memory:{speaker:'ルナ',caption:'THE LOST PROMISE',location:'星降る水鏡 ・ 湖上の祠',style:'shrine',chapter:2,text:'祠が開き、光の中にひとつの場面が浮かんだ。\n\n幼いルナが、誰かと一緒に湖畔へランタンを置いている。「ここを忘れても、星を見ればきっと思い出せるよ」\n\nルナの目に、懐かしさが戻っていく。',choices:[{label:'記憶の続きを見届ける',next:'c2_finale',effect:{trust:1}},{label:'ルナの手を取り、そばにいる',next:'c2_finale',effect:{trust:2}}]},
 c2_riddle1:{speaker:'語り',caption:'THE CONSTELLATION TRIAL · 01',location:'星降る水鏡 ・ 星の試練',style:'starlake',chapter:2,text:'水面に三つの星が浮かび上がった。\nルナが小さくつぶやく。「最初の道しるべは、夜空でいちばん高い場所にある星……」\n\nどの星を最初に選ぶ？',choices:[{label:'空の高い場所で輝く星',next:'c2_riddle2',effect:{courage:1}},{label:'月のすぐそばで揺れる星',next:'c2_riddle1_wrong'}]},
 c2_riddle1_wrong:{speaker:'ルナ',caption:'A GENTLE HINT',location:'星降る水鏡 ・ 星の試練',style:'starlake',chapter:2,text:'選んだ星は静かに水面へ沈んだ。\n「大丈夫。最初の光は、いちばん高いところにあったよ」\n星々がもう一度、元の位置に戻っていく。',choices:[{label:'もう一度、星を選ぶ',next:'c2_riddle1'}]},
 c2_riddle2:{speaker:'語り',caption:'THE CONSTELLATION TRIAL · 02',location:'星降る水鏡 ・ 星の試練',style:'starlake',chapter:2,text:'最初の星が光ると、その下に二つの光が現れた。\nルナは水面を指さす。「次は、青く輝く光をたどってみよう」\n\nどちらの光を選ぶ？',choices:[{label:'青く澄んだ光',next:'c2_riddle3',effect:{courage:1}},{label:'淡い金色の光',next:'c2_riddle2_wrong'}]},
 c2_riddle2_wrong:{speaker:'ルナ',caption:'A GENTLE HINT',location:'星降る水鏡 ・ 星の試練',style:'starlake',chapter:2,text:'光は一度ほどけてしまった。\n「二つ目は、湖の色と同じ青い光みたい」\n最初の星はまだ輝いている。',choices:[{label:'二つ目の星を選び直す',next:'c2_riddle2'}]},
 c2_riddle3:{speaker:'語り',caption:'THE CONSTELLATION TRIAL · 03',location:'星降る水鏡 ・ 星の試練',style:'starlake',chapter:2,text:'最後の星が現れた。三つの光を結べば、祠への道が開くはずだ。\n\nルナは微笑む。「最後は、いちばん強く輝く星を選んで」',choices:[{label:'まばゆく輝く星',next:'c2_bridge',memory:'constellation',effect:{trust:1,courage:1}},{label:'静かにまたたく星',next:'c2_riddle3_wrong'}]},
 c2_riddle3_wrong:{speaker:'ルナ',caption:'A GENTLE HINT',location:'星降る水鏡 ・ 星の試練',style:'starlake',chapter:2,text:'最後の光はまだ決まらない。\n「最後は、いちばん強く輝く星だと思う」\n三つの星が、あなたの答えを待っている。',choices:[{label:'最後の星を選び直す',next:'c2_riddle3'}]},
 c2_finale:{speaker:'語り',caption:'CHAPTER 02 · A PROMISE REMEMBERED',location:'星降る水鏡 ・ 湖上の祠',style:'shrine',chapter:2,ending:true,text:'湖の星々が一斉に輝き、夜空と水面がひとつにつながった。\n\n「思い出した。私はここで、大切な人と約束をしたんだ」\nルナはランタンを胸に抱いた。\n\nけれど、約束を交わした相手の姿だけは、まだ霧の向こうに隠れている。\n\n湖の向こうに、次の旅路を示す光がともった。'}
};
const chapterOneNodes = ['wake','flower','voice','ask','crossroad','creature','river','tower','ruins','finale'];
const chapterTwoNodes = ['c2_arrival','c2_lantern','c2_luna','c2_mirror','c2_echo','c2_riddle1','c2_riddle1_wrong','c2_riddle2','c2_riddle2_wrong','c2_riddle3','c2_riddle3_wrong','c2_bridge','c2_shrine','c2_memory','c2_finale'];
const nodeOrder = [...chapterOneNodes,...chapterTwoNodes];
function addMemory(id){if(id&&!state.memories.includes(id))state.memories.push(id);updateMemoryCount();}
const explorationSpots={
 c2_arrival:[
  {id:'cottage',label:'湖畔の小屋を調べる',detail:'扉は開かない。窓辺に、星の形をした古い観測記録が挟まっていた。',memory:'cottage'},
  {id:'waterseal',label:'水面に浮かぶ光を調べる',detail:'水面の奥に紋章が見えた。ランタンの光に反応して、湖底に道があることを告げている。',memory:'waterseal'},
  {id:'oldnote',label:'苔むした石碑を読む',detail:'石碑には「高き星、青き星、最後に強き星」と刻まれている。星の試練のヒントになりそうだ。',memory:'oldnote'}
 ],
 c2_mirror:[{id:'mirrortrace',label:'水鏡の縁を調べる',detail:'水面の縁に、ルナと誰かの手形が並んで残っていた。',memory:'echo'}]
};
function exploreSpot(spot){
 state.explored=state.explored||[];
 if(state.explored.includes(spot.id))return;
 state.explored.push(spot.id);addMemory(spot.memory);
 renderExploration();
 const note=$('#explorationNotice');if(note)note.textContent=spot.detail;
}
function renderExploration(){
 const root=$('#explorationPanel');if(!root)return;
 root.innerHTML='';
 const spots=explorationSpots[state.node];
 if(!spots){root.hidden=true;return;}
 root.hidden=false;
 const title=document.createElement('div');title.className='exploration-title';title.textContent='✧ 周囲を自由に調べる';root.appendChild(title);
 const list=document.createElement('div');list.className='exploration-spots';
 spots.forEach(spot=>{
  const done=(state.explored||[]).includes(spot.id);
  const b=document.createElement('button');b.type='button';b.className='exploration-spot'+(done?' is-found':'');b.textContent=(done?'✓ ':'✧ ')+spot.label;b.disabled=done;b.addEventListener('click',()=>exploreSpot(spot));list.appendChild(b);
 });
 root.appendChild(list);
 const notice=document.createElement('p');notice.id='explorationNotice';notice.className='exploration-notice';notice.textContent='気になる場所を選んで調べてみよう。';root.appendChild(notice);
}

function updateMemoryCount(){$('#memoryCount').textContent=state.memories.length;}
function makePetals(){const root=$('#worldPetals');root.innerHTML='';for(let i=0;i<22;i++){const p=document.createElement('i');p.className='petal';p.style.left=(Math.random()*100)+'%';p.style.setProperty('--fall',(9+Math.random()*9)+'s');p.style.setProperty('--delay',(-Math.random()*17)+'s');p.style.setProperty('--drift',((Math.random()-.5)*230)+'px');p.style.opacity=(.25+Math.random()*.5).toString();root.appendChild(p);}}
function progress(){const isTwo=state.node.startsWith('c2_');const list=isTwo?chapterTwoNodes:chapterOneNodes;const index=Math.max(0,list.indexOf(state.node));$('#storyProgress').style.width=(index/(list.length-1)*100)+'%';const kicker=$('#chapterKicker');if(kicker)kicker.innerHTML=isTwo?'STORY <span>・</span> CHAPTER 02':'PROLOGUE <span>・</span> CHAPTER 01';$('#chapterName').textContent=isTwo?'星降る水鏡':'色を失くした庭';}
function render(){
 const scene=scenes[state.node]||scenes.wake;const stage=$('#worldStage');
 stage.classList.remove('scene-blue','scene-ruins','scene-starlake','scene-shrine','world-bloom','world-awake','river-awake','sky-awake','wind-awake');
 if(state.memories.includes('flower'))stage.classList.add('world-awake');
 if(state.memories.includes('song'))stage.classList.add('river-awake');
 if(state.memories.includes('star'))stage.classList.add('sky-awake');
 if(state.memories.includes('feather'))stage.classList.add('wind-awake');
 if(scene.style==='blue')stage.classList.add('scene-blue');
 if(scene.style==='ruins')stage.classList.add('scene-ruins');
 if(scene.style==='bloom')stage.classList.add('world-bloom');
 if(scene.style==='starlake')stage.classList.add('scene-starlake');
 if(scene.style==='shrine')stage.classList.add('scene-shrine');
 syncChapterMusic();
 $('#speakerName').textContent=scene.speaker;$('#sceneCaption').textContent=scene.caption;$('#chapterLocation').textContent=scene.location;
 const worldNotes=[];if(state.memories.includes('flower'))worldNotes.push('花に色が戻った');if(state.memories.includes('song'))worldNotes.push('川が光を取り戻した');if(state.memories.includes('star'))worldNotes.push('星が空に戻った');
 if(worldNotes.length)$('#chapterLocation').textContent+=' ・ '+worldNotes.join(' / ');
 $('#storyText').textContent=scene.text;$('#storyChoices').innerHTML='';renderExploration();
 const luna=$('#lunaCompanion');
 const lunaLine=$('#lunaLine');
 const inChapterTwo=state.node.startsWith('c2_');
 const lunaLines={
  c2_arrival:state.memories.includes('lantern')?'この灯り……懐かしい。誰かと一緒に持っていた気がする。':'ここが星降る水鏡。静かな場所だけど、何かを思い出せそう。',
  c2_lantern:'このランタン、私のことを待っていたみたい。',
  c2_luna:'ごめんね。思い出そうとすると、胸の奥が少しだけ痛むの。',
  c2_mirror:state.memories.includes('echo')?'あの声……もう一度聞こえたら、きっと何かがわかる。':'星が水面に映っている。まるで空と湖がつながっているみたい。',
  c2_echo:'今の声、私を知っている人の声だった。',
  c2_riddle1:'いちばん高い星を探して。きっと道しるべになるよ。',
  c2_riddle2:'青い光をたどってみよう。湖の色と同じ光だよ。',
  c2_riddle3:'最後の星を見つけたら、きっと道が開く。',
  c2_bridge:'大丈夫。ゆっくりでいいから、一緒に進もう。',
  c2_shrine:'この紋章……忘れていた大切な約束につながっている気がする。',
  c2_memory:'少しずつ思い出してきた。あなたがそばにいてくれてよかった。',
  c2_finale:'星を見上げると、あの日の約束が心に浮かぶの。'
 };
 if(luna&&lunaLine){
   luna.hidden=!inChapterTwo;
   if(inChapterTwo){
     lunaLine.textContent=lunaLines[state.node]||(state.memories.length>=5?'あなたが見つけた記憶が、この湖を少しずつ目覚めさせているね。':'この場所には、まだ見つけていない記憶がありそう。');
     luna.classList.remove('luna-enter');void luna.offsetWidth;luna.classList.add('luna-enter');
   }
 }

 $('#continueBtn').classList.remove('visible');
 if(scene.ending){
   const isTwo=state.node==='c2_finale';
   $('#storyText').textContent=scene.text+'\n\n【第'+(isTwo?'2':'1')+'章・完】';
   if(!isTwo){
     const summary=state.memories.length>=3?'あなたは多くの記憶を見つけた。庭には、確かな希望が芽生えている。':(state.trust>=3?'ルナとの絆が深まった。彼女の過去に近づく道が開かれそうだ。':'小さな手がかりを胸に、あなたは次の旅へ進む。');
     $('#storyText').textContent += '\n'+summary;
     const next=document.createElement('button');next.className='choice-button';next.textContent='第2章「星降る水鏡」へ進む';next.onclick=()=>{state.node='c2_arrival';state.choices.push({from:'finale',to:'c2_arrival',label:'第2章へ進む'});render();};next.style.gridColumn='1 / -1';$('#storyChoices').appendChild(next);
   } else {
     const locked=document.createElement('p');locked.className='chapter-next-note';locked.textContent='第3章は、次のアップデートで物語に加わります。';$('#storyChoices').appendChild(locked);
   }
   const b=document.createElement('button');b.className='choice-button';b.textContent='最初から別の選択で旅をする';b.onclick=restart;b.style.gridColumn='1 / -1';$('#storyChoices').appendChild(b);
   const c=document.createElement('button');c.className='choice-button';c.textContent='この旅の記録を保存する';c.onclick=save;$('#storyChoices').appendChild(c);
 } else {
   (scene.choices||[]).forEach(choice=>{const b=document.createElement('button');b.className='choice-button';b.textContent=choice.label;b.onclick=()=>choose(choice);$('#storyChoices').appendChild(b);});
 }
 progress();updateMemoryCount();
}
function choose(choice){if(choice.memory)addMemory(choice.memory);if(choice.effect){state.trust+=choice.effect.trust||0;state.courage+=choice.effect.courage||0;}state.choices.push({from:state.node,to:choice.next,label:choice.label});state.node=choice.next;render();}
function restart(){state={node:'wake',memories:[],trust:0,courage:0,choices:[],explored:[],ending:null};switchMusic('chapter1');render();closeModal($('#journalModal'));}
function save(){try{localStorage.setItem('beatBloomStorySave',JSON.stringify(state));$('#saveModal').classList.add('open');$('#saveModal').setAttribute('aria-hidden','false');}catch(e){alert('このブラウザでは保存できませんでした。');}}
function load(){try{const raw=localStorage.getItem('beatBloomStorySave');if(!raw)return false;const parsed=JSON.parse(raw);if(!parsed||!scenes[parsed.node]||!Array.isArray(parsed.memories))return false;state=parsed;state.explored=Array.isArray(state.explored)?state.explored:[];return true;}catch(e){return false;}}
function openJournal(){const list=$('#memoryList');list.innerHTML='';if(!state.memories.length){const empty=document.createElement('div');empty.className='memory-empty';empty.textContent='まだ記憶は見つかっていない。世界を探索してみよう。';list.appendChild(empty);}else{state.memories.forEach(id=>{const m=memoryData[id];if(!m)return;const item=document.createElement('article');item.className='memory-entry';const title=document.createElement('b');title.textContent='✧ '+m.title;const desc=document.createElement('p');desc.textContent=m.text;item.append(title,desc);list.appendChild(item);});}$('#journalHint').textContent='見つけた記憶：'+state.memories.length+' / '+Object.keys(memoryData).length;$('#journalModal').classList.add('open');$('#journalModal').setAttribute('aria-hidden','false');}
function closeModal(el){el.classList.remove('open');el.setAttribute('aria-hidden','true');}
$('#journalBtn').onclick=openJournal;$('#closeJournal').onclick=()=>closeModal($('#journalModal'));$('#journalContinue').onclick=()=>closeModal($('#journalModal'));
$('#saveBtn').onclick=save;$('#closeSave').onclick=()=>closeModal($('#saveModal'));
$('#journalModal').addEventListener('click',e=>{if(e.target===$('#journalModal'))closeModal($('#journalModal'));});
$('#saveModal').addEventListener('click',e=>{if(e.target===$('#saveModal'))closeModal($('#saveModal'));});
$('#soundToggle').onclick=()=>{muted=!muted;[titleAudio,chapter2Audio].forEach(a=>{if(a)a.volume=muted?0:.72;});$('#soundToggle').style.opacity=muted?'.4':'1';};
const chapter2Audio=$('#chapter2Audio');
let activeTrack=null;
let musicStarted=false;
function switchMusic(track){const target=track==='chapter2'?'chapter2':'chapter1';if(!musicStarted)return;if(activeTrack===target)return;activeTrack=target;const chosen=target==='chapter2'?chapter2Audio:titleAudio;const other=target==='chapter2'?titleAudio:chapter2Audio;if(other){other.pause();other.currentTime=0;}if(!chosen)return;chosen.loop=true;chosen.volume=muted?0:.72;const p=chosen.play();if(p&&p.catch)p.catch(()=>{if(target==='chapter2'){activeTrack='chapter1';titleAudio.loop=true;titleAudio.volume=muted?0:.72;const fallback=titleAudio.play();if(fallback&&fallback.catch)fallback.catch(()=>{});}});}
function syncChapterMusic(){switchMusic(state.node.startsWith('c2_')?'chapter2':'chapter1');}
function startMusic(){musicStarted=true;switchMusic('chapter1');}\nwindow.__beatBloomResumeMusic=()=>{if(musicStarted)syncChapterMusic();};
function revealArcade(){const hub=$('#arcadeHub');if(hub)hub.hidden=false;}
function leaveIntro(skip){const intro=$('#introScreen');if(!intro){revealArcade();return;}startMusic();if(skip){intro.classList.add('leaving');setTimeout(()=>{intro.remove();revealArcade();},1250);return;}intro.classList.add('playing');setTimeout(()=>{if(!intro.isConnected)return;intro.classList.add('leaving');setTimeout(()=>{intro.remove();revealArcade();},1300);},7600);}
// Use delegated click handling so the opening controls remain responsive
// even if another script or a browser cache changes direct element binding.
document.addEventListener('click',e=>{
 const enter=e.target.closest('#enterWorld');
 const skip=e.target.closest('#skipIntro');
 if(enter){e.preventDefault();leaveIntro(false);}
 else if(skip){e.preventDefault();leaveIntro(true);}
});
// Escape key also skips the cinematic opening for keyboard users.
document.addEventListener('keydown',e=>{
 if(e.key==='Escape' && $('#introScreen')){e.preventDefault();leaveIntro(true);}
});
if(!load())state={node:'wake',memories:[],trust:0,courage:0,choices:[],explored:[],ending:null};
makePetals();render();
const canvas=$('#ambient'),ctx=canvas.getContext('2d');let particles=[];
function resize(){canvas.width=innerWidth*devicePixelRatio;canvas.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);particles=Array.from({length:Math.min(65,Math.floor(innerWidth/18))},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.7+.3,v:Math.random()*.22+.04,a:Math.random()*.5+.12}));}
function draw(){ctx.clearRect(0,0,innerWidth,innerHeight);for(const p of particles){p.y-=p.v;if(p.y<0){p.y=innerHeight;p.x=Math.random()*innerWidth;}ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle='rgba(190,174,255,'+p.a+')';ctx.fill();}requestAnimationFrame(draw);}
addEventListener('resize',resize);resize();draw();
})();