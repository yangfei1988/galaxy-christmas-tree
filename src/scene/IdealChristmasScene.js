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
    this.renderer.toneMappingExposure=0.88;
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
    this.scene.add(new THREE.AmbientLight(0x9bb8ff,.38));
    const key=new THREE.PointLight(0xffc76d,72,35); key.position.set(-4,7,6); this.scene.add(key);
    const rim=new THREE.PointLight(0x55c9ff,42,32); rim.position.set(5,5,-5); this.scene.add(rim);
    this.tree=new THREE.Group(); this.scene.add(this.tree);
    this.makeParticles();
    this.makeRibbons();
    this.makeOrbitRings();
    this.makeTopStar();
    this.makeGround();
    this.makeSky();
    this.makeSnow();
    this.makeSantaSleigh();
    this.makeDreamEffects();
    this.composer=new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene,this.camera));
    this.bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.42,.48,.42);
    this.composer.addPass(this.bloom);
    this.onResize=()=>this.resize();
    window.addEventListener('resize',this.onResize);
    this.animate();
  }
  makeParticles() {
    const count=28000, positions=new Float32Array(count*3), starts=new Float32Array(count*3), colors=new Float32Array(count*3), sizes=new Float32Array(count), phases=new Float32Array(count);
    const palette=[new THREE.Color('#d6ad68'),new THREE.Color('#f4dfb5'),new THREE.Color('#a96b3c'),new THREE.Color('#8eaa86'),new THREE.Color('#a94d4d')];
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
      const cc=c.clone().multiplyScalar(.42+Math.random()*.34);
      colors.set([cc.r,cc.g,cc.b],i*3);
      sizes[i]=.55+Math.random()*1.65;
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
    const specs=[{r:2.18,y:.5,h:7.35,turns:3.5,color:0xd8ad69,opacity:.48,tube:.026},{r:1.72,y:1.0,h:6.6,turns:3.1,color:0x9b6b46,opacity:.28,tube:.016},{r:1.25,y:1.45,h:5.9,turns:2.7,color:0xe7d1a5,opacity:.36,tube:.014}];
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
      const glow=new THREE.Mesh(new THREE.TubeGeometry(curve,520,s.tube*2.9,6,false),new THREE.MeshBasicMaterial({color:s.color,transparent:true,opacity:.045,blending:THREE.AdditiveBlending,depthWrite:false}));
      this.tree.add(glow);
    }
  }
  makeOrbitRings() {
    for(let i=0;i<5;i++){
      const y=.28+i*.12, radius=2.3+i*.22;
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.012+(i%2)*.008,8,180),new THREE.MeshBasicMaterial({color:i%2?0x72cfff:0xffcf77,transparent:true,opacity:.30-i*.035}));
      ring.rotation.x=Math.PI/2; ring.position.y=y; this.tree.add(ring);
    }
    const halo=new THREE.Mesh(new THREE.TorusGeometry(3.25,.018,8,220),new THREE.MeshBasicMaterial({color:0x9c7948,transparent:true,opacity:.30}));
    halo.rotation.x=Math.PI/2; halo.position.y=.18; this.tree.add(halo);
  }
  makeTopStar() {
    const group=new THREE.Group(); group.position.set(0,8.25,0);
    const geo=new THREE.ExtrudeGeometry(makeStarShape(),{depth:.18,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.06,bevelThickness:.05});
    geo.center();
    const star=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xd9b879,emissive:0x9b6b2e,emissiveIntensity:.65,metalness:.72,roughness:.32}));
    star.rotation.z=.12; group.add(star);
    const glow=new THREE.PointLight(0xffc96b,24,10); group.add(glow);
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
    const n=1700,p=new Float32Array(n*3),v=new Float32Array(n);
    for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*22;p[i*3+1]=Math.random()*13;p[i*3+2]=(Math.random()-.5)*18;v[i]=.25+Math.random()*.75;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('speed',new THREE.BufferAttribute(v,1));
    this.snow=new THREE.Points(g,new THREE.PointsMaterial({color:0xf3f4f0,size:.105,transparent:true,opacity:.82,depthWrite:false,sizeAttenuation:true}));this.scene.add(this.snow);
  }

  makeSantaSleigh() {
    const group=new THREE.Group();
    const red=new THREE.MeshStandardMaterial({color:0x9d2528,roughness:.62,metalness:.12});
    const darkRed=new THREE.MeshStandardMaterial({color:0x641b22,roughness:.7});
    const cream=new THREE.MeshStandardMaterial({color:0xf0dfc5,roughness:.82});
    const brown=new THREE.MeshStandardMaterial({color:0x79502f,roughness:.78});
    const gold=new THREE.MeshStandardMaterial({color:0xc69a50,metalness:.55,roughness:.4});
    const black=new THREE.MeshStandardMaterial({color:0x211b1a,roughness:.45});
    const noseMat=new THREE.MeshBasicMaterial({color:0xc92c28});
    const sphere=new THREE.SphereGeometry(1,14,12);
    const cylinder=(a,b,h,mat)=>new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,8),mat);
    // Two small reindeer silhouettes with branching antlers.
    for(let d=0;d<2;d++){
      const deer=new THREE.Group();deer.position.set(-2.15+d*1.25,0,d===0?-.12:.12);
      const body=new THREE.Mesh(sphere,brown);body.scale.set(.68,.34,.3);body.position.y=.05;deer.add(body);
      const neck=cylinder(.16,.24,.62,brown);neck.position.set(.42,.38,0);neck.rotation.z=-.42;deer.add(neck);
      const head=new THREE.Mesh(sphere,brown);head.scale.set(.28,.25,.24);head.position.set(.67,.72,0);deer.add(head);
      const muzzle=new THREE.Mesh(sphere,cream);muzzle.scale.set(.16,.11,.16);muzzle.position.set(.87,.65,0);deer.add(muzzle);
      if(d===0){const nose=new THREE.Mesh(sphere,noseMat);nose.scale.set(.075,.075,.075);nose.position.set(.99,.68,0);deer.add(nose);}
      for(let leg=0;leg<4;leg++){const l=cylinder(.045,.065,.48,brown);l.position.set((leg<2?.38:-.38),-.30,leg%2?.17:-.17);l.rotation.z=(leg<2?-.12:.12);deer.add(l);}
      for(let side of [-1,1]){
        const antler=new THREE.Group();antler.position.set(.58,.91,side*.12);
        const stem=cylinder(.035,.05,.48,gold);stem.position.y=.22;stem.rotation.z=-.18;antler.add(stem);
        const tine1=cylinder(.022,.032,.25,gold);tine1.position.set(-.09,.38,0);tine1.rotation.z=.65;antler.add(tine1);
        const tine2=cylinder(.02,.03,.22,gold);tine2.position.set(.06,.48,0);tine2.rotation.z=-.45;antler.add(tine2);
        deer.add(antler);
      }
      group.add(deer);
    }
    // Harness lines.
    for(let z of [-.08,.08]){const rope=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,1.2,6),gold);rope.position.set(-.65,.1,z);rope.rotation.z=Math.PI/2;group.add(rope);}
    // Sleigh runners and body.
    const runner1=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,8,32,Math.PI),gold);runner1.rotation.z=Math.PI;runner1.position.set(1.55,-.34,.16);runner1.scale.set(1.65,.7,1);group.add(runner1);
    const runner2=runner1.clone();runner2.position.z=-.16;group.add(runner2);
    const base=new THREE.Mesh(new THREE.BoxGeometry(1.35,.16,.62),darkRed);base.position.set(1.55,-.05,0);group.add(base);
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.9,.42,.55),red);seat.position.set(1.48,.22,0);group.add(seat);
    const back=new THREE.Mesh(new THREE.BoxGeometry(.16,.78,.58),red);back.position.set(1.02,.43,0);group.add(back);
    // Santa: red coat, white beard and hat.
    const coat=new THREE.Mesh(sphere,red);coat.scale.set(.34,.48,.32);coat.position.set(1.55,.72,0);group.add(coat);
    const belt=new THREE.Mesh(new THREE.BoxGeometry(.55,.09,.08),gold);belt.position.set(1.55,.56,.29);group.add(belt);
    const face=new THREE.Mesh(sphere,cream);face.scale.set(.25,.27,.24);face.position.set(1.55,1.25,0);group.add(face);
    const beard=new THREE.Mesh(sphere,cream);beard.scale.set(.22,.19,.2);beard.position.set(1.55,1.06,.12);group.add(beard);
    const hat=new THREE.Mesh(new THREE.ConeGeometry(.22,.48,12),red);hat.position.set(1.55,1.58,0);hat.rotation.z=-.22;group.add(hat);
    const pom=new THREE.Mesh(sphere,cream);pom.scale.set(.09,.09,.09);pom.position.set(1.48,1.83,0);group.add(pom);
    group.scale.setScalar(.72);group.position.set(-17,9,0);
    this.scene.add(group);this.sleigh=group;
  }


  makeDreamEffects() {
    // Soft aurora curtains: rose, lilac and champagne, deliberately translucent.
    const auroraGeo=new THREE.PlaneGeometry(34,13,1,1);
    const auroraMat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,
      uniforms:{uTime:{value:0}},
      vertexShader:`varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`uniform float uTime; varying vec2 vUv;
        void main(){
          float wave=sin(vUv.x*9.0+uTime*.22)*.10+sin(vUv.x*17.0-uTime*.16)*.045;
          float band=smoothstep(.05,.55,vUv.y+wave)*(1.0-smoothstep(.62,.98,vUv.y+wave));
          vec3 rose=vec3(.62,.28,.48), lilac=vec3(.34,.30,.62), champagne=vec3(.82,.62,.48);
          vec3 col=mix(rose,lilac,smoothstep(.15,.85,vUv.x));
          col=mix(col,champagne,smoothstep(.65,1.0,vUv.x)*.38);
          float alpha=band*(.12+.055*sin(vUv.x*22.0+uTime*.3));
          gl_FragColor=vec4(col,alpha);
        }`
    });
    const aurora=new THREE.Mesh(auroraGeo,auroraMat);
    aurora.position.set(0,9.2,-10);this.scene.add(aurora);this.auroraMaterial=auroraMat;
    // Floating rose-gold heart charms around the tree.
    const heartShape=new THREE.Shape();
    heartShape.moveTo(0,-.22);
    heartShape.bezierCurveTo(-.48,.08,-.34,.48,0,.28);
    heartShape.bezierCurveTo(.34,.48,.48,.08,0,-.22);
    const heartGeo=new THREE.ExtrudeGeometry(heartShape,{depth:.035,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.018,bevelThickness:.018});
    heartGeo.center();
    this.hearts=[];
    const heartMats=[
      new THREE.MeshStandardMaterial({color:0xe8a4b8,emissive:0x7b304d,emissiveIntensity:.32,metalness:.38,roughness:.3,transparent:true,opacity:.78}),
      new THREE.MeshStandardMaterial({color:0xd9b77e,emissive:0x805b35,emissiveIntensity:.22,metalness:.58,roughness:.28,transparent:true,opacity:.82}),
      new THREE.MeshStandardMaterial({color:0xb9a9df,emissive:0x51416e,emissiveIntensity:.25,metalness:.35,roughness:.3,transparent:true,opacity:.75})
    ];
    for(let i=0;i<22;i++){
      const heart=new THREE.Mesh(heartGeo,heartMats[i%heartMats.length]);
      const angle=i/22*Math.PI*2, radius=3.2+Math.random()*2.1;
      heart.position.set(Math.cos(angle)*radius,1.2+Math.random()*7.2,Math.sin(angle)*radius*.62);
      heart.scale.setScalar(.22+Math.random()*.25);
      heart.rotation.set(Math.random()*.5,angle,Math.random()*.3);
      this.scene.add(heart);
      this.hearts.push({mesh:heart,baseY:heart.position.y,phase:Math.random()*Math.PI*2,angle:angle,radius:radius});
    }
    // Fine fairy-light dust, more visible than the old tiny tree glare.
    const n=420,positions=new Float32Array(n*3),sizes=new Float32Array(n),phases=new Float32Array(n);
    for(let i=0;i<n;i++){
      const a=Math.random()*Math.PI*2,r=2.5+Math.random()*5.5;
      positions.set([Math.cos(a)*r,Math.random()*10,Math.sin(a)*r*.7],i*3);
      sizes[i]=.7+Math.random()*1.8;phases[i]=Math.random()*Math.PI*2;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(positions,3));
    g.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
    this.fairyDust=new THREE.Points(g,new THREE.PointsMaterial({color:0xffd9e8,size:.075,transparent:true,opacity:.68,depthWrite:false}));
    this.scene.add(this.fairyDust);this.fairyPhases=phases;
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
    this.tree.rotation.y+=dt*.035;
    if(this.auroraMaterial)this.auroraMaterial.uniforms.uTime.value=this.elapsed;
    if(this.hearts)this.hearts.forEach((h,i)=>{h.mesh.position.y=h.baseY+Math.sin(this.elapsed*.75+h.phase)*.22;h.mesh.position.x=Math.cos(h.angle+this.elapsed*.045)*h.radius;h.mesh.rotation.z=Math.sin(this.elapsed*.55+h.phase)*.13;});
    if(this.fairyDust)this.fairyDust.rotation.y=this.elapsed*.018;
    if(this.sleigh){this.sleigh.position.x=((this.elapsed*.82+17)%34)-17;this.sleigh.position.y=9.0+Math.sin(this.elapsed*1.25)*.22;this.sleigh.rotation.z=Math.sin(this.elapsed*.8)*.025;}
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
