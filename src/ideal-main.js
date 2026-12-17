import './ideal-style.css';
import { IdealChristmasScene } from './scene/IdealChristmasScene.js';

const canvas=document.querySelector('#scene');
const scene=new IdealChristmasScene(canvas);
const $=id=>document.getElementById(id);
let audio=null, musicOn=false, musicTimer=null, noteIndex=0;
// Jingle Bells — 公有领域圣诞旋律；浏览器需首次触控后才能启动声音。
const melody=[
  [659.25,1],[659.25,1],[659.25,2],[659.25,1],[659.25,1],[659.25,2],
  [659.25,1],[783.99,1],[523.25,1.5],[587.33,.5],[659.25,3],
  [698.46,1],[698.46,1],[698.46,1],[698.46,1],[698.46,1],[659.25,1],[659.25,1],
  [659.25,.5],[659.25,.5],[587.33,1],[587.33,1],[659.25,1],[587.33,2],[783.99,2]
];
function startMusic(){
  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
  if(!audio)audio=new Ctx();audio.resume();musicOn=true;$('music').textContent='♫ 圣诞音乐已开启';
  const play=()=>{
    if(!musicOn)return;
    const [freq,beats]=melody[noteIndex++%melody.length];
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='triangle';osc.frequency.value=freq;
    const duration=.285*beats,now=audio.currentTime;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(.075,now+.025);
    gain.gain.setValueAtTime(.055,now+Math.max(.04,duration-.055));
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+duration+.02);
    musicTimer=setTimeout(play,duration*1000+24);
  };play();
}
function stopMusic(){musicOn=false;clearTimeout(musicTimer);$('music').textContent='♫ 开启圣诞音乐';}
$('music').addEventListener('click',()=>musicOn?stopMusic():startMusic());
// 自动尝试在访客第一次触摸/按键时开启，符合浏览器音频播放策略。
const unlockMusic=(event)=>{if(event&&event.target&&event.target.closest&&event.target.closest('#music'))return;if(!musicOn)startMusic();window.removeEventListener('pointerdown',unlockMusic);window.removeEventListener('keydown',unlockMusic);};
window.addEventListener('pointerdown',unlockMusic,{once:true});
window.addEventListener('keydown',unlockMusic,{once:true});
$('fireworks').addEventListener('click',()=>scene.startFireworks());
$('rotate').addEventListener('click',()=>{$('rotate').textContent=scene.toggleRotate()?'❚❚ 自动旋转':'▶ 继续旋转';});
$('fullscreen').addEventListener('click',async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch(e){}});
$('replay').addEventListener('click',()=>{scene.intro=0;scene.controls.reset();});
canvas.addEventListener('dblclick',()=>scene.startFireworks());
let lastTap=0;canvas.addEventListener('pointerup',e=>{const now=Date.now();if(now-lastTap<360)scene.burst((Math.random()-.5)*4,4+Math.random()*4,0);lastTap=now;});
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='f')$('fullscreen').click();if(e.key===' '){e.preventDefault();$('rotate').click();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();});
