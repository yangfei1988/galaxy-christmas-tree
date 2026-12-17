import './ideal-style.css';
import { IdealChristmasScene } from './scene/IdealChristmasScene.js';

const canvas=document.querySelector('#scene');
const scene=new IdealChristmasScene(canvas);
const $=id=>document.getElementById(id);
let audio=null, musicOn=false, musicTimer=null, noteIndex=0;
const notes=[523.25,659.25,783.99,1046.5,783.99,659.25,587.33,698.46];
function startMusic(){
  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
  if(!audio)audio=new Ctx();audio.resume();musicOn=true;$('music').textContent='♫ 音乐已开启';
  const play=()=>{
    if(!musicOn)return;
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.value=notes[noteIndex++%notes.length];
    gain.gain.setValueAtTime(.0001,audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.045,audio.currentTime+.04);
    gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.7);
    osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.72);
    musicTimer=setTimeout(play,480);
  };play();
}
function stopMusic(){musicOn=false;clearTimeout(musicTimer);$('music').textContent='♫ 开启音乐';}
$('music').addEventListener('click',()=>musicOn?stopMusic():startMusic());
$('fireworks').addEventListener('click',()=>scene.startFireworks());
$('rotate').addEventListener('click',()=>{$('rotate').textContent=scene.toggleRotate()?'❚❚ 自动旋转':'▶ 继续旋转';});
$('fullscreen').addEventListener('click',async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch(e){}});
$('replay').addEventListener('click',()=>{scene.intro=0;scene.controls.reset();});
canvas.addEventListener('dblclick',()=>scene.startFireworks());
let lastTap=0;canvas.addEventListener('pointerup',e=>{const now=Date.now();if(now-lastTap<360)scene.burst((Math.random()-.5)*4,4+Math.random()*4,0);lastTap=now;});
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='f')$('fullscreen').click();if(e.key===' '){e.preventDefault();$('rotate').click();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();});
