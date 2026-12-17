import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const vertexShader = `
attribute vec3 aStart;
attribute vec3 aColor;
attribute float aSize;
attribute float aPhase;
uniform float uTime;
uniform float uIntro;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float t = smoothstep(0.0, 1.0, uIntro);
  vec3 p = mix(aStart, position, t);
  float shimmer = sin(uTime * 1.4 + aPhase) * 0.035;
  p.x += shimmer;
  p.y += cos(uTime * 0.8 + aPhase) * 0.025;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * (260.0 / max(1.0, -mv.z)), 1.0, 13.0);
  vColor = aColor;
  vAlpha = 0.72 + 0.28 * sin(uTime * 2.0 + aPhase);
}`;
const fragmentShader = `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  if (d > 0.5) discard;
  float core = exp(-d * 18.0);
  float halo = exp(-d * 7.0) * 0.42;
  gl_FragColor = vec4(vColor * (core + halo + 0.2), (core + halo) * vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeStarShape(outer=0.72, inner=0.31) {
  const s = new THREE.Shape();
  for (let i=0;i<10;i++) {
    const a = Math.PI/2 + i*Math.PI/5;
    const r = i%2===0 ? outer : inner;
    const x = Math.cos(a)*r, y = Math.sin(a)*r;
    if (!i) s.moveTo(x,y); else s.lineTo(x,y);
  }
  s.closePath();
  return s;
}

export class IdealChristmasScene {
  constructor(canvas) {
    this.canvas=canvas;
    this.clock=new THREE.Clock();
    this.elapsed=0;
    this.intro=0;
    this.targetIntro=0;
    this.fireworks=[];
    this.rotation=0;
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
    this.renderer.setSize(innerWidth,innerHeight,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.25;
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(0x03050d);
    this.scene.fog=new THREE.FogExp2(0x050817,0.018);
    this.camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,100);
    this.camera.position.set(0,5.0,17.5);
    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.enableDamping=true;
    this.controls.dampingFactor=.045;
    this.controls.minDistance=9;
    this.controls.maxDistance=27;
    this.controls.minPolarAngle=.48;
    this.controls.maxPolarAngle=2.05;
    this.controls.target.set(0,4.05,0);
    this.controls.autoRotate=true;
    this.controls.autoRotateSpeed=.42;
    this.scene.add(new THREE.AmbientLight(0x9bb8ff,.55));
    const key=new THREE.PointLight(0xffc76d,115,35); key.position.set(-4,7,6); this.scene.add(key);
    const rim=new THREE.PointLight(0x55c9ff,90,32); rim.position.set(5,5,-5); this.scene.add(rim);
    this.tree=new THREE.Group(); this.scene.add(this.tree);
    this.makeParticles();
    this.makeRibbons();
    this.makeOrbitRings();
    this.makeTopStar();
    this.makeGround();
    this.makeSky();
    this.makeSnow();
    this.composer=new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene,this.camera));
    this.bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),1.35,.72,.12);
    this.composer.addPass(this.bloom);
    this.onResize=()=>this.resize();
    window.addEventListener('resize',this.onResize);
    this.animate();
  }
  makeParticles() {
    const count=28000, positions=new Float32Array(count*3), starts=new Float32Array(count*3), colors=new Float32Array(count*3), sizes=new Float32Array(count), phases=new Float32Array(count);
    const palette=[new THREE.Color('#ffd98a'),new THREE.Color('#fff2d0'),new THREE.Color('#e9a94d'),new THREE.Color('#8edfff'),new THREE.Color('#b9a7ff')];
    for(let i=0;i<count;i++){
      // 八层悬浮星环：以层叠的轨道光环构成树形雕塑，而非实心圆锥粒子树。
      const layer=Math.floor(Math.random()*8);
      const layerT=layer/7;
      const baseRadius=2.42*(1-layerT)+.16;
      const angle=Math.random()*Math.PI*2;
      const r=baseRadius+(Math.random()-.5)*.24;
      const wave=Math.sin(angle*3+layer*.82)*.10;
      positions[i*3]=Math.cos(angle)*(r+wave);
      positions[i*3+1]=.52+layer*.94+(Math.random()-.5)*.13;
      positions[i*3+2]=Math.sin(angle)*(r+wave)*.78;
      const u=Math.random()*Math.PI*2, v=Math.acos(2*Math.random()-1), sr=7+Math.random()*4;
      starts[i*3]=sr*Math.sin(v)*Math.cos(u);
      starts[i*3+1]=4+sr*Math.cos(v);
      starts[i*3+2]=sr*Math.sin(v)*Math.sin(u);
      const c=palette[Math.random()<.58?0:Math.random()<.45?1:Math.random()<.6?2:Math.random()<.55?3:4];
      const cc=c.clone().multiplyScalar(.72+Math.random()*.65);
      colors.set([cc.r,cc.g,cc.b],i*3);
      sizes[i]=1.0+Math.random()*3.2;
      phases[i]=Math.random()*Math.PI*2;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(positions,3));
    g.setAttribute('aStart',new THREE.BufferAttribute(starts,3));
    g.setAttribute('aColor',new THREE.BufferAttribute(colors,3));
    g.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
    g.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
    this.particleMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:{value:0},uIntro:{value:0}},vertexShader,fragmentShader});
    this.treeParticles=new THREE.Points(g,this.particleMaterial);
    this.tree.add(this.treeParticles);
  }
  makeRibbons() {
    const specs=[{r:2.18,y:.5,h:7.35,turns:3.5,color:0xffc76d,opacity:.9,tube:.045},{r:1.72,y:1.0,h:6.6,turns:3.1,color:0x83dfff,opacity:.72,tube:.025},{r:1.25,y:1.45,h:5.9,turns:2.7,color:0xffe6ad,opacity:.8,tube:.022}];
    for(const s of specs){
      const pts=[];
      for(let i=0;i<=360;i++){
        const t=i/360, a=t*Math.PI*2*s.turns;
        const r=s.r*(1-t)+.06;
        pts.push(new THREE.Vector3(Math.cos(a)*r,s.y+t*s.h,Math.sin(a)*r));
      }
      const curve=new THREE.CatmullRomCurve3(pts);
      const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,520,s.tube,8,false),new THREE.MeshBasicMaterial({color:s.color,transparent:true,opacity:s.opacity}));
      this.tree.add(mesh);
      const glow=new THREE.Mesh(new THREE.TubeGeometry(curve,520,s.tube*2.9,6,false),new THREE.MeshBasicMaterial({color:s.color,transparent:true,opacity:.10,blending:THREE.AdditiveBlending,depthWrite:false}));
      this.tree.add(glow);
    }
  }
  makeOrbitRings() {
    for(let i=0;i<5;i++){
      const y=.28+i*.12, radius=2.3+i*.22;
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.012+(i%2)*.008,8,180),new THREE.MeshBasicMaterial({color:i%2?0x72cfff:0xffcf77,transparent:true,opacity:.55-i*.055}));
      ring.rotation.x=Math.PI/2; ring.position.y=y; this.tree.add(ring);
    }
    const halo=new THREE.Mesh(new THREE.TorusGeometry(3.25,.018,8,220),new THREE.MeshBasicMaterial({color:0x4abfff,transparent:true,opacity:.65}));
    halo.rotation.x=Math.PI/2; halo.position.y=.18; this.tree.add(halo);
  }
  makeTopStar() {
    const group=new THREE.Group(); group.position.set(0,8.25,0);
    const geo=new THREE.ExtrudeGeometry(makeStarShape(),{depth:.18,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.06,bevelThickness:.05});
    geo.center();
    const star=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xffe3a0,emissive:0xffa72d,emissiveIntensity:2.2,metalness:.72,roughness:.2}));
    star.rotation.z=.12; group.add(star);
    const glow=new THREE.PointLight(0xffc96b,65,10); group.add(glow);
    const aura=new THREE.Mesh(new THREE.SphereGeometry(.42,24,24),new THREE.MeshBasicMaterial({color:0xffd78a,transparent:true,opacity:.18,blending:THREE.AdditiveBlending}));
    group.add(aura); this.tree.add(group); this.topStar=group;
  }
  makeGround() {
    const disc=new THREE.Mesh(new THREE.CircleGeometry(4.5,96),new THREE.MeshBasicMaterial({color:0x071326,transparent:true,opacity:.56}));
    disc.rotation.x=-Math.PI/2; disc.position.y=-.06; this.scene.add(disc);
    const grid=new THREE.GridHelper(28,48,0x17415d,0x0b1e34); grid.position.y=-.08; grid.material.transparent=true; grid.material.opacity=.22; this.scene.add(grid);
    for(let i=0;i<3;i++){
      const r=new THREE.Mesh(new THREE.TorusGeometry(2.7+i*.7,.012,6,180),new THREE.MeshBasicMaterial({color:i===1?0x3da9e6:0xc18a42,transparent:true,opacity:.38}));
      r.rotation.x=Math.PI/2; r.position.y=-.015+i*.012; this.scene.add(r);
    }
  }
  makeSky() {
    const n=2600,p=new Float32Array(n*3),c=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      const radius=18+Math.random()*35, a=Math.random()*Math.PI*2, y=(Math.random()-.2)*24;
      p.set([Math.cos(a)*radius,y,Math.sin(a)*radius],i*3);
      const tint=Math.random();
      const col=new THREE.Color(tint>.82?0x79cfff:tint>.58?0xffd58b:0x8f9dc9);
      c.set([col.r,col.g,col.b],i*3);
    }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(p,3)); g.setAttribute('color',new THREE.BufferAttribute(c,3));
    this.sky=new THREE.Points(g,new THREE.PointsMaterial({size:.075,vertexColors:true,transparent:true,opacity:.9,depthWrite:false})); this.scene.add(this.sky);
  }
  makeSnow() {
    const n=950,p=new Float32Array(n*3),v=new Float32Array(n);
    for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*22;p[i*3+1]=Math.random()*13;p[i*3+2]=(Math.random()-.5)*18;v[i]=.25+Math.random()*.75;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('speed',new THREE.BufferAttribute(v,1));
    this.snow=new THREE.Points(g,new THREE.PointsMaterial({color:0xc9eaff,size:.055,transparent:true,opacity:.62,depthWrite:false}));this.scene.add(this.snow);
  }
  burst(x=0,y=6.2,z=0) {
    const count=680, p=new Float32Array(count*3), v=new Float32Array(count*3), colors=new Float32Array(count*3), c=new THREE.Color([0xffd477,0x77d8ff,0xff8fd1,0xc5a4ff][Math.floor(Math.random()*4)]);
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2, u=Math.random()*2-1, speed=1.1+Math.random()*3.8, q=Math.sqrt(1-u*u);
      p.set([x,y,z],i*3);v.set([Math.cos(a)*q*speed,u*speed,Math.sin(a)*q*speed],i*3);
      const cc=c.clone().multiplyScalar(.72+Math.random()*.55);colors.set([cc.r,cc.g,cc.b],i*3);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    const m=new THREE.PointsMaterial({size:.105,vertexColors:true,transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false});
    const points=new THREE.Points(g,m);this.scene.add(points);this.fireworks.push({points,vel:v,age:0,life:2.4});
  }
  startFireworks() { for(let i=0;i<7;i++) setTimeout(()=>this.burst((Math.random()-.5)*5,4+Math.random()*5,(Math.random()-.5)*2),i*420); }
  resize() {
    const w=innerWidth,h=innerHeight;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    this.renderer.setSize(w,h,false);this.composer.setSize(w,h);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
  }
  animate() {
    this.raf=requestAnimationFrame(()=>this.animate());
    const dt=Math.min(this.clock.getDelta(),.04);this.elapsed+=dt;
    this.intro=Math.min(1,this.intro+dt*.22);
    this.particleMaterial.uniforms.uTime.value=this.elapsed;
    this.particleMaterial.uniforms.uIntro.value=this.intro;
    this.tree.rotation.y+=dt*.055;
    this.topStar.rotation.y= Math.sin(this.elapsed*.55)*.22;
    this.topStar.rotation.z=Math.sin(this.elapsed*.7)*.08;
    this.sky.rotation.y= this.elapsed*.003;
    const pos=this.snow.geometry.attributes.position, speed=this.snow.geometry.attributes.speed;
    for(let i=0;i<pos.count;i++){pos.array[i*3+1]-=speed.array[i]*dt;pos.array[i*3]+=(Math.sin(this.elapsed+i)*.0015);if(pos.array[i*3+1]<-.2){pos.array[i*3+1]=13;pos.array[i*3]=(Math.random()-.5)*22;}}
    pos.needsUpdate=true;
    for(let i=this.fireworks.length-1;i>=0;i--){
      const f=this.fireworks[i];f.age+=dt;const a=f.points.geometry.attributes.position;
      for(let j=0;j<a.count;j++){const k=j*3;f.vel[k+1]-=1.8*dt;a.array[k]+=f.vel[k]*dt;a.array[k+1]+=f.vel[k+1]*dt;a.array[k+2]+=f.vel[k+2]*dt;}
      a.needsUpdate=true;f.points.material.opacity=Math.max(0,1-f.age/f.life);
      if(f.age>f.life){this.scene.remove(f.points);f.points.geometry.dispose();f.points.material.dispose();this.fireworks.splice(i,1);}
    }
    this.controls.update();this.composer.render();
  }
  toggleRotate(){this.controls.autoRotate=!this.controls.autoRotate;return this.controls.autoRotate;}
  destroy(){cancelAnimationFrame(this.raf);window.removeEventListener('resize',this.onResize);this.controls.dispose();this.composer.dispose();this.renderer.dispose();}
}
