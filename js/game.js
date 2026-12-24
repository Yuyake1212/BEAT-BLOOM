(() => {
const $ = s => document.querySelector(s);
const screens = ['homeScreen','selectScreen','gameScreen','resultScreen'];
const songs = [
 {id:'aurora',title:'Aurora Drive',artist:'BEAT BLOOM STUDIO',desc:'夜明けを駆け抜ける、きらめくシンセサウンド。',bpm:120,level:'NORMAL ★★',color:['#f49bd1','#8b83e8'],wave:[392,440,523,659],bass:98},
 {id:'blue',title:'Deep Blue',artist:'BEAT BLOOM STUDIO',desc:'深い海を漂うような、透明感のあるエレクトロ。',bpm:108,level:'EASY ★',color:['#65dce9','#4659b4'],wave:[330,392,494,587],bass:82},
 {id:'sunset',title:'Candy Sunset',artist:'BEAT BLOOM STUDIO',desc:'弾けるビートと甘いメロディ。夕焼け色のダンス。',bpm:140,level:'HARD ★★★',color:['#ffbd70','#e46b9b'],wave:[440,554,659,784],bass:110},
 {id:'bloom',title:'Bloom Theme',artist:'YOUR ORIGINAL MUSIC',desc:'音楽とともに世界が目覚める、幻想的なメインテーマ。',bpm:120,level:'NORMAL ★★',color:['#b7a6ff','#72e6df'],wave:[392,440,523,659],bass:98,duration:30,audio:'bloom-theme.mp3'}
];
let selected=3, audioCtx=null, master=null, muted=false, running=false, startAt=0, raf=0, notes=[], score=0, combo=0, maxCombo=0, counts={perfect:0,great:0,good:0,miss:0}, total=0, lastJudgement='';
const keys=['d','f','j','k'];
function show(id){screens.forEach(s=>$('#'+s).classList.toggle('active',s===id));}
function renderSongs(){
 $('#songList').innerHTML=songs.map((s,i)=>`<button class="song-card ${i===selected?'selected':''}" data-song="${i}"><span class="song-thumb">${['✧','〰','✳'][i]}</span><span class="song-main"><b>${s.title}</b><small>${s.artist}</small></span><span class="song-bpm">${s.bpm} BPM　›</span></button>`).join('');
 document.querySelectorAll('.song-card').forEach(b=>b.addEventListener('click',()=>selectSong(+b.dataset.song)));
}
function selectSong(i){selected=i;const s=songs[i];renderSongs();$('#detailTitle').textContent=s.title;$('#detailDesc').textContent=s.desc;$('#detailLevel').textContent=s.level;$('#detailBpm').textContent=s.bpm+' BPM';$('#detailLength').textContent='~ '+(s.duration?('0:'+String(s.duration).padStart(2,'0')):'1:00');$('#detailArt').style.background=`radial-gradient(circle at 50% 50%, ${s.color[0]}, ${s.color[1]} 42%, #25284f 78%)`;}
$('#startBtn').onclick=()=>{show('selectScreen');selectSong(selected)};
$('#backHome').onclick=()=>show('homeScreen');
$('#playSong').onclick=()=>startGame();
$('#quitGame').onclick=()=>{stopGame();startTitleMusic();show('selectScreen')};
$('#retryBtn').onclick=()=>startGame();
$('#songsBtn').onclick=()=>show('selectScreen');
$('#soundToggle').onclick=()=>{muted=!muted;if(master)master.gain.setTargetAtTime(muted?0:.55,audioCtx.currentTime,.03);const player=$('#songAudio');if(player)player.volume=muted?0:.85;if(titleAudio)titleAudio.volume=muted?0:.72;$('#soundToggle').style.opacity=muted?'.4':'1'};
function setupAudio(){if(!audioCtx){audioCtx=new (window.AudioContext||window.webkitAudioContext)();master=audioCtx.createGain();master.gain.value=muted?0:.55;master.connect(audioCtx.destination)}if(audioCtx.state==='suspended')audioCtx.resume();}
function tone(freq,time,duration,type='sine',volume=.12){if(!audioCtx||muted)return;const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,time);g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(volume,time+.012);g.gain.exponentialRampToValueAtTime(.0001,time+duration);o.connect(g);g.connect(master);o.start(time);o.stop(time+duration+.03)}
function playBeat(s,t,index){const beat=60/s.bpm;const step=index%4;const root=s.wave[(Math.floor(index/2)+Math.floor(index/8))%s.wave.length];if(step===0){tone(s.bass,t,.28,'sine',.28);tone(root/2,t,.18,'triangle',.08)}if(step===2)tone(s.bass*1.5,t,.12,'sine',.12);tone(root*(step===0?1:step===2?1.25:2),t,.11,'triangle',step===0?.10:.055);if(index%2===1)tone(1100,t,.035,'square',.018)}
function makeChart(s){const beat=60/s.bpm;const arr=[];for(let i=0;i<Math.floor((s.duration||60)*s.bpm/30);i++){const lane=(i*7+Math.floor(i/3)+selected)%4;arr.push({time:1.2+i*beat*.5,lane,hit:false})}return arr}
function startGame(){stopTitleMusic();setupAudio();stopGame();const s=songs[selected];const duration=s.duration||60;notes=makeChart(s);score=0;combo=0;maxCombo=0;counts={perfect:0,great:0,good:0,miss:0};total=notes.length;$('#score').textContent='0000000';$('#playingSong').textContent=s.title.toUpperCase();$('#judgement').textContent='';$('#combo').textContent='';$('#countdown').textContent='3';$('#countdown').style.display='grid';$('#progressFill').style.width='0%';show('gameScreen');running=true;startAt=audioCtx.currentTime+3;let count=3;const timer=setInterval(()=>{if(!running){clearInterval(timer);return}count--;$('#countdown').textContent=count>0?count:'GO!';if(count<=0){clearInterval(timer);setTimeout(()=>$('#countdown').style.display='none',350)}},1000);scheduleAudio(s);loop()}
let audioTimer=null;
const titleAudio=$('#titleAudio');
function startTitleMusic(){if(!titleAudio)return;titleAudio.loop=true;titleAudio.volume=muted?0:.72;const play=titleAudio.play();if(play&&play.catch)play.catch(()=>{});}
function stopTitleMusic(){if(titleAudio)titleAudio.pause();}
function leaveIntro(skip=false){
 const intro=$('#introScreen');if(!intro)return;
 startTitleMusic();
 if(skip){intro.classList.add('leaving');setTimeout(()=>intro.remove(),1250);return;}
 intro.classList.add('playing');
 setTimeout(()=>{if(!intro.isConnected)return;intro.classList.add('leaving');setTimeout(()=>intro.remove(),1300)},7600);
}
$('#enterWorld').onclick=()=>leaveIntro(false);
$('#skipIntro').onclick=()=>leaveIntro(true);
function scheduleAudio(s){if(s.audio){const player=$('#songAudio');player.pause();player.src=s.audio;player.currentTime=0;player.volume=muted?0:0.85;const delay=Math.max(0,(startAt-audioCtx.currentTime)*1000);setTimeout(()=>{if(running){player.play().catch(()=>{$('#judgement').textContent='TAP TO START AUDIO'});}},delay);return;}const beat=60/s.bpm;let index=0;const base=audioCtx.currentTime+4.2;const duration=60;audioTimer=setInterval(()=>{if(!running){clearInterval(audioTimer);return}const now=audioCtx.currentTime;while(base+index*beat*.5<now+0.12){const t=base+index*beat*.5;if(t<base+duration)playBeat(s,t,index);index++;if(index>Math.ceil(duration/(beat*.5))){clearInterval(audioTimer);}}},25)}
function stopGame(){running=false;cancelAnimationFrame(raf);if(audioTimer)clearInterval(audioTimer);const player=$('#songAudio');if(player){player.pause();player.currentTime=0;}}
function hit(lane){if(!running||audioCtx.currentTime<startAt)return;const now=audioCtx.currentTime-startAt;let target=null,delta=999;for(const n of notes){if(n.hit||n.lane!==lane)continue;const d=Math.abs(n.time-now);if(d<delta){delta=d;target=n}}if(!target||delta>.22){flashLane(lane);return}target.hit=true;let type,points;if(delta<=.075){type='PERFECT';points=1000;counts.perfect++}else if(delta<=.13){type='GREAT';points=700;counts.great++}else{type='GOOD';points=400;counts.good++}score+=points+Math.min(combo,100)*10;combo++;maxCombo=Math.max(maxCombo,combo);judge(type);flashLane(lane);$('#score').textContent=String(score).padStart(7,'0');$('#combo').textContent=combo>1?combo+' COMBO':'';$('#bloomBurst').classList.remove('active');void $('#bloomBurst').offsetWidth;$('#bloomBurst').classList.add('active')}
function flashLane(i){const l=document.querySelector(`.lane[data-lane="${i}"]`);l.classList.add('hit');setTimeout(()=>l.classList.remove('hit'),100)}
function judge(type){const el=$('#judgement');el.textContent=type;el.className='judgement '+type.toLowerCase();clearTimeout(lastJudgement);lastJudgement=setTimeout(()=>el.textContent='',300)}
function miss(n){n.hit=true;counts.miss++;combo=0;$('#combo').textContent='';judge('MISS')}
function loop(){if(!running)return;const now=audioCtx.currentTime-startAt;const s=songs[selected];const travel=1.65;document.querySelectorAll('.note').forEach(e=>e.remove());for(const n of notes){if(n.hit)continue;const until=n.time-now;if(until<-.22){miss(n);continue}if(until>travel)continue;const el=document.createElement('div');el.className='note';el.style.bottom=(18+Math.max(0,until)/travel*78)+'%';el.style.background=`linear-gradient(90deg,${s.color[0]},${s.color[1]},#75e7f5)`;document.querySelector(`.lane[data-lane="${n.lane}"]`).appendChild(el)}const duration=songs[selected].duration||60;const progress=Math.max(0,Math.min(100,now/duration*100));$('#progressFill').style.width=progress+'%';$('#progressText').textContent=Math.max(0,Math.floor(now))+' / '+duration+' SEC';if(now>duration+2){finish();return}raf=requestAnimationFrame(loop)}
function finish(){stopGame();startTitleMusic();const judged=counts.perfect+counts.great+counts.good+counts.miss;const accuracy=judged?((counts.perfect+counts.great*.7+counts.good*.4)/judged*100):0;const grade=accuracy>=95?'S':accuracy>=85?'A':accuracy>=70?'B':accuracy>=50?'C':'D';$('#resultSong').textContent=songs[selected].title.toUpperCase();$('#resultGrade').textContent=grade;$('#resultScore').textContent=String(score).padStart(7,'0');$('#resAccuracy').textContent=accuracy.toFixed(1)+'%';$('#resCombo').textContent=maxCombo;$('#resPerfect').textContent=counts.perfect;$('#resMiss').textContent=counts.miss;show('resultScreen')}
window.addEventListener('keydown',e=>{if(e.repeat)return;const i=keys.indexOf(e.key.toLowerCase());if(i>=0){e.preventDefault();hit(i)}if(e.key==='Escape'&&running){stopGame();startTitleMusic();show('selectScreen')}});
document.querySelectorAll('.lane').forEach(l=>{const i=+l.dataset.lane;l.addEventListener('pointerdown',e=>{e.preventDefault();hit(i)})});
renderSongs();selectSong(0);show('homeScreen');

// Subtle ambient particle field.
const canvas=$('#ambient'),ctx=canvas.getContext('2d');let particles=[];function resize(){canvas.width=innerWidth*devicePixelRatio;canvas.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);particles=Array.from({length:Math.min(65,Math.floor(innerWidth/18))},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.7+.3,v:Math.random()*.22+.04,a:Math.random()*.5+.12}))}function draw(){ctx.clearRect(0,0,innerWidth,innerHeight);for(const p of particles){p.y-=p.v;if(p.y<0){p.y=innerHeight;p.x=Math.random()*innerWidth}ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(190,174,255,${p.a})`;ctx.fill()}requestAnimationFrame(draw)}addEventListener('resize',resize);resize();draw();
})();