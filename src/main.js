import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#303b39');
scene.fog = new THREE.FogExp2('#303b39', 0.021);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .1, 180);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor('#303b39');

const clock = new THREE.Clock();
const mats = {};
const mat = (name, color, roughness=.8, metalness=0, extra={}) => mats[name] ||= new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  steel: mat('steel','#343c3c',.34,.78), edge:mat('edge','#9c9b8c',.24,.82), dark:mat('dark','#171d1d',.56,.42), gold:mat('gold','#9b7941',.3,.74), leather:mat('leather','#3e3025',.86,.05), cloth:mat('cloth','#252e2b',.96), red:mat('red','#632d29',.82), bone:mat('bone','#b4a78b',.75), eye:mat('eye','#d48b48',.3,.15,{emissive:'#6c2810',emissiveIntensity:1.2}), bark:mat('bark','#302c25',.98), moss:mat('moss','#414c3a',1), leaf1:mat('leaf1','#283c36',1), leaf2:mat('leaf2','#34463a',1), leaf3:mat('leaf3','#45533d',1), stone:mat('stone','#54544c',.93), stoneDark:mat('stoneDark','#323731',.9), rune:mat('rune','#d08447',.4,.15,{emissive:'#a83b14',emissiveIntensity:1.2}), flame:mat('flame','#ffb749',.3,0,{emissive:'#fa6a1e',emissiveIntensity:2}), ground:mat('ground','#34382e',1), water:mat('water','#263b3b',.22,.55), shadow:mat('shadow','#0a0c0b',1)
};
function mesh(geo, material, parent=scene, pos=[0,0,0], cast=true, receive=true){const o=new THREE.Mesh(geo,material);o.position.set(...pos);o.castShadow=cast;o.receiveShadow=receive;parent.add(o);return o;}
function group(parent=scene,pos=[0,0,0]){const g=new THREE.Group();g.position.set(...pos);parent.add(g);return g;}
function box(parent, pos, size, material, rot=[0,0,0]){const o=mesh(new THREE.BoxGeometry(...size),material,parent,pos);o.rotation.set(...rot);return o;}
function cyl(parent,pos,rTop,rBot,h,material,seg=10){return mesh(new THREE.CylinderGeometry(rTop,rBot,h,seg),material,parent,pos);}
function sphere(parent,pos,scale,material,seg=12){const o=mesh(new THREE.SphereGeometry(1,seg,Math.max(8,seg-2)),material,parent,pos);o.scale.set(...scale);return o;}
function capsule(parent,pos,r,h,material){return mesh(new THREE.CapsuleGeometry(r,h,4,8),material,parent,pos);}
function seeded(seed){let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const rand=seeded(9128);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const groundY=(x,z)=> .18*Math.sin(x*.17)*Math.cos(z*.13)+.1*Math.sin(z*.34+x*.21);
function noiseTexture(base, colors, size=256){const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,size,size);for(let i=0;i<18000;i++){ctx.globalAlpha=.04+Math.random()*.18;ctx.fillStyle=colors[i%colors.length];let r=1+Math.random()*5;ctx.fillRect(Math.random()*size,Math.random()*size,r,r);}ctx.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function setNoise(material,base,colors,repeat=5){material.map=noiseTexture(base,colors);material.map.repeat.set(repeat,repeat);material.needsUpdate=true;}
setNoise(M.ground,'#35392e',['#78805b','#171e1c','#63543e','#9b8961'],8);
setNoise(M.bark,'#332b22',['#68543b','#131a17','#8b704b'],2);
setNoise(M.stone,'#59564c',['#87806e','#323a35','#b1a184'],3);

// Sky, light and long dusk shadows.
const hemi=new THREE.HemisphereLight('#a5b7b2','#1b211a',1.25);scene.add(hemi);
const sun=new THREE.DirectionalLight('#f0d7a8',3.1);sun.position.set(-23,34,13);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-48;sun.shadow.camera.right=48;sun.shadow.camera.top=48;sun.shadow.camera.bottom=-48;sun.shadow.bias=-.0002;sun.shadow.normalBias=.035;scene.add(sun);
const fill=new THREE.DirectionalLight('#8ba9a5',.55);fill.position.set(25,18,-28);scene.add(fill);
const ambientDust=new THREE.Group();scene.add(ambientDust);
const dustGeo=new THREE.BufferGeometry(), dustPos=[];for(let i=0;i<350;i++)dustPos.push((rand()-.5)*68,rand()*12-1,(rand()-.5)*70);
dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dustPos,3));const dust=mesh(dustGeo,new THREE.PointsMaterial({color:'#dbc995',size:.045,transparent:true,opacity:.38,depthWrite:false}),ambientDust,[0,0,0],false,false);dust.userData.particles=true;

// Textured, subtly rolling forest floor.
const floorGeo=new THREE.PlaneGeometry(110,110,110,110);floorGeo.rotateX(-Math.PI/2);const p=floorGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,groundY(x,z)-.06);}floorGeo.computeVertexNormals();mesh(floorGeo,M.ground,scene,[0,-.08,0],false,true);

// Field stones, fern fronds, dead branches and the tall black fir canopy.
const treeColliders=[];
function makeFir(x,z,scale=1){const y=groundY(x,z);const g=group(scene,[x,y,z]);g.scale.setScalar(scale);treeColliders.push({x,z,r:.38*scale});const trunk=cyl(g,[0,2.4,0],.18,.39,4.8,M.bark,9);trunk.rotation.z=(rand()-.5)*.09;
 for(let k=0;k<4;k++){const h=1.05+k*.72;const b=cyl(g,[0,h+.5,0],.035,.13,.95,M.bark,7);b.rotation.z=(rand()-.5)*.35;b.rotation.x=(rand()-.5)*.3;}
 for(let j=0;j<5;j++){const h=1.45+j*.62, radius=(2.05-j*.27);for(let a=0;a<5;a++){const angle=a*1.257+j*.42;const cone=mesh(new THREE.ConeGeometry(radius*(.55+rand()*.16),1.75+rand()*.45,7),[M.leaf1,M.leaf2,M.leaf3][(j+a)%3],g,[Math.cos(angle)*radius*.18,h,Math.sin(angle)*radius*.18]);cone.rotation.x=(rand()-.5)*.08;}}
 for(let i=0;i<4;i++){const root=cyl(g,[Math.cos(i*1.57)*.32,.18,Math.sin(i*1.57)*.32],.04,.24,1.15,M.bark,7);root.rotation.z=Math.cos(i*1.57)*.9;root.rotation.x=Math.sin(i*1.57)*.9;}
 return g;}
function makeRock(x,z,s=1){const rock=mesh(new THREE.DodecahedronGeometry(1,1),M.stone,scene,[x,groundY(x,z)+s*.35,z]);rock.scale.set(s*(.75+rand()*.5),s*(.55+rand()*.5),s*(.7+rand()*.5));rock.rotation.set(rand(),rand()*3,rand());return rock;}
// Deliberate route corridor; dense silhouettes and boulders define a broad, explorable forest.
for(let i=0;i<44;i++){let x,z;for(let tries=0;tries<15;tries++){x=(rand()-.5)*74;z=(rand()-.5)*75;if(Math.abs(x)>7.2||z>20||z<-28)break;}if(Math.abs(x)<6.8&&z>-28&&z<20){x=Math.sign(x||1)*(8+rand()*7);}makeFir(x,z,1.05+rand()*1.1);}
for(let i=0;i<68;i++){let x=(rand()-.5)*70,z=(rand()-.5)*72;if(Math.abs(x)<6.5&&z<20&&z>-29)continue;makeRock(x,z,.35+rand()*1.1);}
function makeFern(x,z,s=1){const g=group(scene,[x,groundY(x,z),z]);for(let i=0;i<7;i++){const a=i*.897, len=(.45+rand()*.55)*s;const stem=cyl(g,[Math.cos(a)*len*.42,len*.28,Math.sin(a)*len*.42],.012,.025,len*.8,M.moss,5);stem.rotation.z=Math.cos(a)*.95;stem.rotation.x=-Math.sin(a)*.95;for(let k=1;k<4;k++){const d=len*k/4;const leaf=sphere(g,[Math.cos(a)*d,.05+Math.sin(k*1.3)*.06,Math.sin(a)*d],[.12*s,.055*s,.28*s],k%2?M.leaf2:M.leaf3,7);leaf.rotation.y=a;leaf.rotation.z=-Math.cos(a)*.4;}}}
for(let i=0;i<145;i++){const x=(rand()-.5)*60,z=(rand()-.5)*62;if(Math.abs(x)<6&&z<18&&z>-29)continue;makeFern(x,z,.55+rand()*.8);}

// A fallen watchtower, old road markers, and the Warden's ash-choked court.
function ruinedWall(x,z,length,height=3,rot=0){const g=group(scene,[x,groundY(x,z),z]);g.rotation.y=rot;for(let i=0;i<Math.ceil(length/1.35);i++){const xx=-length/2+i*1.35;box(g,[xx,height*.5,0],[1.3,height*(.8+rand()*.35),.72],i%3?M.stone:M.stoneDark,[0,0,(rand()-.5)*.045]);if(i%2===0)box(g,[xx,height+.35,0],[.45,.75,.9],M.stoneDark,[0,0,(rand()-.5)*.1]);}return g;}
ruinedWall(-15,-21,14,4,-.14);ruinedWall(16,-23,18,5,.08);ruinedWall(-24,4,11,3,.3);ruinedWall(23,8,14,4,-.4);
function archway(x,z){const g=group(scene,[x,groundY(x,z),z]);for(const side of [-1,1]){box(g,[side*2,2,0],[.72,4,.9],M.stoneDark);for(let y=.4;y<4;y+=.8)box(g,[side*2,y,.48],[.9,.12,.08],M.stone);}const arch=mesh(new THREE.TorusGeometry(2, .28, 8, 24, Math.PI),M.stone,g,[0,3.8,0]);arch.rotation.z=Math.PI;box(g,[0,.2,0],[4.5,.4,1.3],M.stone);return g;}
archway(0,-29); // forest gate toward the ash road
// Fragmented paving leads through the forest to the shrine and arena.
for(let z=20;z>-33;z-=1.4){for(let j=-1;j<=1;j++){if(rand()<.18)continue;const x=j*1.25+(rand()-.5)*.45;const tile=box(scene,[x,groundY(x,z)+.04,z],[1.08,.16,1.22],rand()<.25?M.stoneDark:M.stone,[0,(rand()-.5)*.12,(rand()-.5)*.06]);}}
// A cold stream cuts the southern edge of the wood, crossed by a broken stone bridge.
const water=mesh(new THREE.PlaneGeometry(42,4),M.water,scene,[0,-.08,22],false,false);water.rotation.x=-Math.PI/2;water.position.y=-.12;
for(let i=0;i<18;i++){const x=(i-9)*1.25;box(scene,[x,groundY(x,19.5)+.22,19.5],[1.1,.38,1.35],M.stoneDark,[0,(rand()-.5)*.1,(rand()-.5)*.08]);}
// Shrine of the last ember checkpoint.
const shrine=group(scene,[0,groundY(0,3),3]);for(let i=0;i<5;i++){const r=1.35-i*.18;const step=cyl(shrine,[0,.12+i*.22,0],r,r+.12,.24,i%2?M.stoneDark:M.stone,12);step.rotation.y=i*.16;}
const shrineStone=box(shrine,[0,1.25,0],[.38,1.7,.42],M.stoneDark,[0,0,-.08]);box(shrine,[0,2.1,0],[.78,.13,.48],M.stone);
const ember=cyl(shrine,[0,2.42,0],.07,.05,.65,M.flame,8);const emberLight=new THREE.PointLight('#ff8c43',2.4,8);emberLight.position.set(0,2.9,0);shrine.add(emberLight);
for(let i=0;i<6;i++){const a=i*Math.PI/3;const spike=cyl(shrine,[Math.cos(a)*.58,.48,Math.sin(a)*.58],.035,.13,.8,M.edge,6);spike.rotation.z=Math.cos(a)*.35;spike.rotation.x=-Math.sin(a)*.35;}
// Crumbled amphitheatre and towering, narrow gothic silhouette beyond the arena.
for(let i=0;i<18;i++){const a=i*Math.PI*2/18,x=Math.cos(a)*15,z=-34+Math.sin(a)*15;const h=2+rand()*2.2;box(scene,[x,groundY(x,z)+h/2,z],[1.1,h,.9],M.stoneDark,[0,-a,0]);}
function distantKeep(){const x=1,z=-50;for(let i=0;i<4;i++){const xx=x+(i%2?1.8:-1.8),zz=z+(i<2?0:3);const h=13+(i===0?7:rand()*5);box(scene,[xx,h/2,zz],[2.5,h,2.5],M.stoneDark);const roof=mesh(new THREE.ConeGeometry(1.9,4,5),M.dark,scene,[xx,h+1,zz]);}box(scene,[x,7,z+1],[8,14,2],M.stoneDark);}
distantKeep();

// Detailed, articulated knight/enemy assembly. Procedural plates, rivets and layered cloth.
function makeHumanoid(kind='knight',scale=1){const root=group(scene);root.scale.setScalar(scale);const model=group(root);const hostile=kind!=='player';const armor=kind==='skeleton'?M.bone:kind==='corrupt'?M.dark:M.steel;const cloth=kind==='boss'?M.red:kind==='skeleton'?M.shadow:M.cloth;
 const torso=group(model,[0,1.25,0]);capsule(torso,[0,.02,0],.38,.42,armor).scale.set(1,.9,.72);box(torso,[0,.28,-.015],[.64,.22,.46],kind==='player'?M.dark:armor,[0,0,0]);
 for(let k=0;k<3;k++){const plate=box(torso,[0,.14-k*.17,.01],[.73-k*.06,.12,.51-k*.04],k%2?M.dark:armor,[0,0,(k-1)*.025]);for(let s of [-1,1]){const riv=sphere(torso,[s*(.25-k*.02),.14-k*.17,.275-k*.02],[.025,.025,.02],M.gold,7);}}
 // Neck and closed great helm with a narrow glowing visor.
 cyl(model,[0,1.7,0],.16,.19,.3,M.dark,10);
 const helm=group(model,[0,2.02,0]);sphere(helm,[0,.06,0],[.28,.32,.26],armor,14);const crown=cyl(helm,[0,.31,0],.21,.28,.22,M.dark,8);crown.rotation.y=.2;
 const brow=box(helm,[0,.04,-.225],[.38,.09,.08],M.edge);for(let i=-2;i<=2;i++){box(helm,[i*.055,-.035,-.269],[.018,.12,.015],kind==='player'?M.shadow:kind==='boss'?M.rune:M.dark);}
 for(let side of [-1,1]){const cheek=box(helm,[side*.19,-.1,-.12],[.1,.26,.17],armor,[0,0,side*.18]);const wing=mesh(new THREE.ConeGeometry(.12,.48,5),M.dark,helm,[side*.18,.36,.02]);wing.rotation.z=side*-.3;}
 // Mantle, backplate, and wind-swept split cape.
 box(model,[0,1.48,.29],[.66,.68,.12],M.dark);const cape=mesh(new THREE.PlaneGeometry(.92,1.35,5,7),cloth,model,[0,.92,.35]);cape.rotation.x=-.06;cape.material.side=THREE.DoubleSide;cape.geometry.attributes.position.array.forEach((v,i)=>{});cape.userData.cape=true;
 const shoulders=[];const elbows=[];const legs=[];
 for(const side of [-1,1]){
  const shoulder=group(model,[side*.48,1.53,0]);shoulders.push(shoulder);sphere(shoulder,[0,0,0],[.23,.25,.25],armor,10);for(let i=0;i<3;i++){const l=box(shoulder,[side*.08,.1-i*.1,-.02],[.28,.12,.28],i===1?M.edge:armor,[0,0,side*.17]);}
  capsule(shoulder,[side*.06,-.31,0],.14,.42,armor);const elbow=group(shoulder,[side*.06,-.5,0]);elbows.push(elbow);sphere(elbow,[0,0,0],[.16,.15,.17],M.dark);capsule(elbow,[0,-.24,0],.115,.28,armor);
  const glove=sphere(elbow,[0,-.45,-.04],[.14,.12,.16],M.dark,9);
  if(side===-1&&kind!=='skeleton'){const guard=box(elbow,[-.3,-.24,0],[.08,.52,.45],M.edge,[0,0,-.12]);}
  const thigh=group(model,[side*.22,.92,0]);legs.push(thigh);capsule(thigh,[0,-.24,0],.18,.34,armor);const knee=sphere(thigh,[0,-.45,-.03],[.18,.15,.19],M.edge);capsule(thigh,[0,-.7,0],.14,.34,armor);box(thigh,[0,-.96,-.08],[.3,.14,.42],M.dark);
 }
 // Distinct weapon, attached to the right gauntlet with a real blade silhouette.
 const weapon=group(elbows[1],[0,-.43,-.11]);weapon.rotation.x=.12;
 const grip=cyl(weapon,[0,-.12,0],.045,.055,.34,M.leather,8);const guard=box(weapon,[0,.05,0],[.43,.07,.09],M.gold,[0,0,.03]);cyl(weapon,[0,.24,0],.085,.06,.22,M.edge,8);
 const blade=mesh(new THREE.BoxGeometry(.105,.95,.032),kind==='player'?M.edge:kind==='boss'?M.rune:M.steel,weapon,[0,.8,-.01]);blade.rotation.z=.025;
 for(let yy=.45;yy<1.17;yy+=.18)box(weapon,[0,yy,-.03],[.11,.018,.012],M.dark);
 const tip=mesh(new THREE.ConeGeometry(.073,.22,4),M.edge,weapon,[0,1.37,-.01]);tip.rotation.z=Math.PI;
 if(kind==='skeleton'){for(let i=0;i<4;i++){const rib=mesh(new THREE.TorusGeometry(.23-i*.02,.035,5,12,Math.PI),M.bone,torso,[0,.08-i*.1,-.23]);rib.rotation.x=Math.PI/2;}}
 if(kind==='corrupt'){for(let i=0;i<5;i++){const spike=mesh(new THREE.ConeGeometry(.09,.5,5),M.dark,torso,[(i-2)*.15,.42,0]);spike.rotation.z=(i-2)*-.2;}}
 if(kind==='boss'){for(let s of [-1,1]){const horn=mesh(new THREE.ConeGeometry(.16,1.15,7),M.dark,helm,[s*.22,.65,.02]);horn.rotation.z=s*-.55;const emberEye=sphere(helm,[s*.12,.07,-.24],[.055,.035,.025],M.rune,8);}}
 return {root,model,torso,helm,shoulders,elbows,legs,weapon,cape,kind,phase:rand()*6};
}
function makeWolf(){const root=group(scene);const body=sphere(root,[0,.72,0],[.73,.42,.34],M.dark,14);body.rotation.z=-.08;const neck=sphere(root,[0,.93,-.35],[.3,.28,.32],M.steel,12);neck.rotation.x=-.3;const head=sphere(root,[0,1.05,-.56],[.28,.25,.31],M.dark,12);const snout=sphere(root,[0,.97,-.82],[.16,.13,.26],M.steel,10);for(const s of [-1,1]){const ear=mesh(new THREE.ConeGeometry(.12,.38,5),M.dark,root,[s*.18,1.35,-.52]);ear.rotation.z=s*.28;sphere(root,[s*.14,1.11,-.79],[.045,.04,.025],M.eye,8);}const legs=[];for(const x of [-.43,.43])for(const z of [-.2,.26]){const l=group(root,[x,.66,z]);capsule(l,[0,-.24,0],.09,.34,M.dark);sphere(l,[0,-.43,-.04],[.13,.09,.18],M.dark,8);legs.push(l);}const spikes=[];for(let i=0;i<5;i++){const sp=mesh(new THREE.ConeGeometry(.1,.45,5),M.steel,root,[-.35+i*.17,1.07,.05]);sp.rotation.z=Math.PI;spikes.push(sp);}return {root,model:root,kind:'wolf',legs,phase:rand()*6};}
const player=makeHumanoid('player');player.root.position.set(0,groundY(0,13),13);player.root.rotation.y=0;
const enemies=[];
function spawnEnemy(kind,x,z){const actor=kind==='wolf'?makeWolf():makeHumanoid(kind,kind==='boss'?1.72:1);actor.root.position.set(x,groundY(x,z),z);actor.kind=kind;actor.hp=kind==='boss'?1950:kind==='corrupt'?230:kind==='skeleton'?135:165;actor.maxHp=actor.hp;actor.alive=true;actor.state='idle';actor.attackCd=1.2+rand();actor.hitFlash=0;actor.wander=rand()*6;actor.reward=kind==='boss'?1200:kind==='corrupt'?85:kind==='skeleton'?45:60;actor.root.userData.actor=actor;enemies.push(actor);return actor;}
spawnEnemy('skeleton',-4,2);spawnEnemy('skeleton',6,-5);spawnEnemy('corrupt',-8,-10);spawnEnemy('wolf',8,-15);spawnEnemy('wolf',-11,-17);spawnEnemy('corrupt',10,-23);const boss=spawnEnemy('boss',0,-37);boss.awake=false;boss.hp=boss.maxHp=1950;

// Wind-twisted saplings, fallen trunks, weathered gravestones and little amber growths.
for(let i=0;i<25;i++){let x=(rand()-.5)*36,z=(rand()-.5)*42;if(Math.abs(x)<6&&z<17&&z>-29)continue;const log=cyl(scene,[x,groundY(x,z)+.3,z],.17,.23,2.4,M.bark,8);log.rotation.z=Math.PI/2;log.rotation.y=rand()*3;for(let j=0;j<3;j++){const twig=cyl(scene,[x+(rand()-.5),groundY(x,z)+.55,z+(rand()-.5)],.035,.07,.8,M.bark,6);twig.rotation.z=(rand()-.5)*1.8;}}
for(let i=0;i<9;i++){const x=(rand()-.5)*42,z=-3-rand()*34;const stone=box(scene,[x,groundY(x,z)+.65,z],[.62,1.25,.25],M.stoneDark,[0,rand()*3,(rand()-.5)*.12]);box(scene,[x,groundY(x,z)+1.2,z],[.8,.12,.34],M.stone);}
// Firefly motes and ground haze are subtle atmospheric accents rather than clutter.
const fogPlanes=[];for(let i=0;i<9;i++){const g=mesh(new THREE.PlaneGeometry(10,4),new THREE.MeshBasicMaterial({color:'#718079',transparent:true,opacity:.025,depthWrite:false,side:THREE.DoubleSide}),scene,[((i%3)-1)*13,1.2,-28+i*7],false,false);g.rotation.y=(i%2)*.7;fogPlanes.push(g);}

const state={started:false,paused:false,dead:false,won:false,health:420,maxHealth:420,stamina:100,maxStamina:100,mana:100,maxMana:100,flasks:3,souls:0,level:1,xp:0,weapon:'Ashen Longsword',weaponPower:1,lock:null,attackCd:0,attackTime:0,attackType:'',dodge:0,jump:0,invuln:0,interact:null,checkpoint:{x:0,z:13},sigils:0,inventory:['Ashen Longsword','Pilgrim’s Mail','Ember Flask × 3','Ashen Mark × 0'],tab:'inventory',camYaw:0,camPitch:.23,camDistance:6.4,keys:{},time:0,toastTimer:0,blocking:false};
const ui={health:document.querySelector('#health-fill'),healthText:document.querySelector('#health-text'),stamina:document.querySelector('#stamina-fill'),focus:document.querySelector('#focus-fill'),souls:document.querySelector('#souls-count'),flasks:document.querySelector('#flask-count'),prompt:document.querySelector('#prompt'),bossHud:document.querySelector('#boss-hud'),bossFill:document.querySelector('#boss-fill'),toast:document.querySelector('#toast'),lock:document.querySelector('#lock-marker')};
function toast(text){ui.toast.textContent=text;ui.toast.classList.add('show');state.toastTimer=2.5;}
function updateHud(){ui.health.style.width=`${100*state.health/state.maxHealth}%`;ui.healthText.textContent=Math.ceil(state.health);ui.stamina.style.width=`${state.stamina}%`;ui.focus.style.width=`${state.mana}%`;ui.souls.textContent=state.souls;ui.flasks.textContent=state.flasks;ui.bossFill.style.width=`${100*boss.hp/boss.maxHp}%`;}
function save(){try{localStorage.setItem('forsaken-save',JSON.stringify({health:state.maxHealth,stamina:state.maxStamina,mana:state.maxMana,flasks:state.flasks,souls:state.souls,level:state.level,xp:state.xp,weapon:state.weapon,weaponPower:state.weaponPower,sigils:state.sigils,checkpoint:state.checkpoint,bossDead:!boss.alive}));}catch{}}
function loadSave(){try{const s=JSON.parse(localStorage.getItem('forsaken-save'));if(!s)return;state.maxHealth=s.health||420;state.health=state.maxHealth;state.maxStamina=s.stamina||100;state.maxMana=s.mana||100;state.flasks=s.flasks??3;state.souls=s.souls||0;state.level=s.level||1;state.xp=s.xp||0;state.weapon=s.weapon||'Ashen Longsword';state.weaponPower=s.weaponPower||1;state.sigils=s.sigils||0;state.checkpoint=s.checkpoint||state.checkpoint;player.root.position.set(state.checkpoint.x,groundY(state.checkpoint.x,state.checkpoint.z),state.checkpoint.z);if(s.bossDead){boss.alive=false;boss.root.visible=false;boss.hp=0;state.won=true;}updateHud();}catch{}}
loadSave();
const obstacles=treeColliders;
function actorDamage(target,amount,heavy=false){if(!target.alive||target.hitFlash>0)return;target.hp-=amount;target.hitFlash=.18;target.state='hurt';if(target.hp<=0){target.hp=0;target.alive=false;target.state='dead';target.deathTime=0;state.souls+=target.reward;state.xp+=target.reward;toast(target.kind==='boss'?'THE WARDEN IS SLAIN  ·  1200 ASHEN MARKS':`${target.kind==='wolf'?'DARK WOLF':target.kind==='skeleton'?'BONE SENTINEL':'CORRUPTED KNIGHT'} FELLED  ·  ${target.reward} ASHEN MARKS`);if(target.kind==='boss'){state.won=true;document.querySelector('#victory').classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();}else if(target.kind==='skeleton'&&state.sigils<3){state.sigils++;if(state.sigils===3)toast('THREE ASHEN SIGILS GATHERED  ·  THE SHRINE REMEMBERS');}state.inventory[3]=`Ashen Mark × ${state.souls}`;save();}else{target.root.position.addScaledVector(new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),target.root.rotation.y),heavy?.35:.16);if(target.kind==='boss'&&target.hp<target.maxHp*.5)target.phase=2;}updateHud();}
function attack(type){if(!state.started||state.paused||state.dead||state.attackCd>0||state.dodge>0)return;const cost=type==='heavy'?30:19;if(state.stamina<cost){toast('NOT ENOUGH STAMINA');return;}state.stamina-=cost;state.attackCd=type==='heavy'?.82:.48;state.attackTime=type==='heavy'?.58:.34;state.attackType=type;player.weapon.rotation.x=-.8;const reach=type==='heavy'?3.45:2.7,damage=(type==='heavy'?92:52)*state.weaponPower;
 for(const e of enemies){if(!e.alive)continue;const d=player.root.position.distanceTo(e.root.position);if(d>reach)continue;const toward=e.root.position.clone().sub(player.root.position);toward.y=0;toward.normalize();const forward=new THREE.Vector3(0,0,-1).applyAxisAngle(new THREE.Vector3(0,1,0),player.root.rotation.y);if(forward.dot(toward)>.05)actorDamage(e,damage,type==='heavy');}
 playSound('swing');}
function useFlask(){if(state.flasks<=0||state.health>=state.maxHealth)return;state.flasks--;state.health=Math.min(state.maxHealth,state.health+170);toast('EMBER FLASK  ·  VIGOR RESTORED');playSound('heal');updateHud();save();}
function castSpell(){if(state.mana<32){toast('FOCUS DEPLETED');return;}state.mana-=32;const fwd=new THREE.Vector3(0,0,-1).applyAxisAngle(new THREE.Vector3(0,1,0),player.root.rotation.y);const orb=mesh(new THREE.SphereGeometry(.22,12,10),M.flame,scene,player.root.position.clone().add(new THREE.Vector3(0,1.3,0)).addScaledVector(fwd,1),false,false);const light=new THREE.PointLight('#ff6731',3,5);orb.add(light);let t=0;const projectile={obj:orb,vel:fwd.multiplyScalar(19),life:2};projectiles.push(projectile);playSound('spell');toast('EMBER BURST');}
const projectiles=[];
function beginDodge(){if(state.stamina<24||state.dodge>0||state.attackTime>0)return;state.stamina-=24;state.dodge=.48;state.invuln=.55;playSound('dodge');}
function nearestUsable(){let best=null,dist=2.7;const p=player.root.position;const d=p.distanceTo(shrine.position);if(d<dist){best={type:'shrine',dist:d};dist=d;}for(const item of pickups){if(!item.visible)continue;const di=p.distanceTo(item.position);if(di<dist){best={type:'pickup',item,dist:di};dist=di;}}if(Math.abs(p.x)<4&&p.z<-25&&p.z>-32){const di=Math.abs(p.z+29);if(di<3)best={type:'gate',dist:di};}return best;}
const pickups=[];
function makePickup(x,z,type,label){const g=group(scene,[x,groundY(x,z)+.45,z]);const color=type==='weapon'?M.edge:type==='shard'?M.rune:M.gold;const gem=mesh(new THREE.OctahedronGeometry(.25,1),color,g,[0,.25,0]);const ring=mesh(new THREE.TorusGeometry(.36,.025,6,20),M.gold,g,[0,.25,0]);ring.rotation.x=Math.PI/2;const l=new THREE.PointLight(type==='shard'?'#d77642':'#d5af66',.55,3);l.position.y=.4;g.add(l);g.userData={type,label};pickups.push(g);return g;}
makePickup(-12,5,'weapon','MOURNING GREATBLADE');makePickup(12,-5,'shard','EMBER SHARD');makePickup(13,-27,'shard','WARDEN SIGIL');
function interact(){const use=nearestUsable();if(!use){toast('NOTHING TO INTERACT WITH');return;}if(use.type==='shrine'){state.checkpoint={x:player.root.position.x,z:player.root.position.z};state.health=state.maxHealth;state.stamina=100;state.mana=100;state.flasks=3;state.souls+=0;toast('SHRINE KINDLED  ·  VIGOR RESTORED');playSound('checkpoint');save();updateHud();}
 else if(use.type==='pickup'){const item=use.item;const {type,label}=item.userData;if(type==='weapon'){state.weapon=label;state.weaponPower=1.5;document.querySelector('#weapon-name').textContent=label;document.querySelector('#weapon-type').textContent='GREAT SWORD · +2';toast(`${label}  ·  EQUIPPED`);}else if(label==='WARDEN SIGIL'){state.sigils++;state.souls+=125;toast('WARDEN SIGIL  ·  125 ASHEN MARKS');}else{state.mana=100;state.souls+=70;toast('EMBER SHARD  ·  FOCUS RESTORED');}state.inventory.push(label);item.visible=false;updateHud();save();}
 else if(use.type==='gate'){if(state.sigils>=3)toast('THE ASHEN GATE OPENS  ·  THE ROAD TO THE KINGDOM AWAITS');else toast(`THE ASHEN GATE IS SEALED  ·  SIGILS ${state.sigils} / 3`);}}
function playerHit(damage,attacker){if(state.invuln>0||state.dead)return;const reduced=state.blocking?damage*.32:damage;state.health=Math.max(0,state.health-reduced);state.invuln=.62;playSound('hit');if(state.health<=0){state.dead=true;document.querySelector('#death').classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();}updateHud();}

// Sound is generated locally: restrained metallic, ember and impact cues, no external audio dependencies.
let audio=null;function playSound(kind){try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const now=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();osc.connect(gain);gain.connect(audio.destination);const presets={swing:[180,75,.12,'sawtooth'],hit:[95,42,.16,'triangle'],heal:[480,720,.32,'sine'],spell:[180,520,.28,'sawtooth'],dodge:[125,230,.1,'triangle'],checkpoint:[260,590,.42,'sine'],clash:[900,170,.15,'square']};const [a,b,d,w]=presets[kind]||presets.swing;osc.type=w;osc.frequency.setValueAtTime(a,now);osc.frequency.exponentialRampToValueAtTime(b,now+d);gain.gain.setValueAtTime(.09,now);gain.gain.exponentialRampToValueAtTime(.001,now+d);osc.start(now);osc.stop(now+d);}catch{}}

const menu=document.querySelector('#menu');
function renderMenu(tab=state.tab){state.tab=tab;document.querySelector('#menu-title').textContent=tab[0].toUpperCase()+tab.slice(1);document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));const content=document.querySelector('#menu-content');
 if(tab==='inventory'){content.innerHTML=`<div class="inventory-grid"><div class="item-card"><strong>⚔ ${state.weapon}</strong><span>Equipped · ${state.weaponPower>1?'Greatsword +2':'Straight sword +1'}<br>RMB heavy · LMB light</span></div><div class="item-card"><strong>♜ Pilgrim’s Mail</strong><span>Well-worn plate &amp; ash-grey mantle<br>DEF 24 · RES 12</span></div><div class="item-card"><strong>♨ Ember Flask × ${state.flasks}</strong><span>Restores 170 vigor<br>Refilled at a shrine</span></div><div class="item-card"><strong>✧ Ember Burst</strong><span>Focus spell · costs 32 FP<br>Press 2 to cast</span></div><div class="item-card"><strong>◈ Ashen Marks × ${state.souls}</strong><span>Currency gathered from the fallen</span></div><div class="item-card"><strong>✦ Ashen Sigils × ${state.sigils}</strong><span>Relics of the old oath<br>${state.sigils>=3?'Gate key complete':'3 required to open the gate'}</span></div></div>`;}
 else if(tab==='character'){content.innerHTML=`<div class="stats-grid">${[['Vigor',state.maxHealth],['Endurance',state.maxStamina],['Attunement',state.maxMana],['Pilgrim level',state.level],['Ashen marks',state.souls],['Enemies felled',enemies.filter(e=>!e.alive&&e.kind!=='boss').length],['Weapon',state.weapon],['Weapon strength',`+${state.weaponPower>1?'2':'1'}`]].map(([k,v])=>`<div class="stat-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;}
 else if(tab==='journal'){content.innerHTML=`<div class="journal-entry"><b>THE HOLLOW WARDEN</b>A knight still keeps the dead king’s vigil beneath the broken canopy. Cross the ash gate into the old court and end his watch.</div><div class="journal-entry"><b>THREE SIGILS OF THE OATH · ${Math.min(state.sigils,3)} / 3</b>${state.sigils>=3?'The seals answer your touch. The broken arch may now be crossed.':'The dead keep fragments of an oath. Seek three ashen sigils in the forest.'}</div><div class="journal-entry"><b>THE LAST EMBER</b>Kindle the weathered shrine to restore vigor, focus, and your flask. The forest will stir again, but the path will remember you.</div>`;}
 else {content.innerHTML=`<div class="journal-entry"><b>FIELD SETTINGS</b><label style="display:block;padding:12px 0">Render quality <select id="quality-select" style="margin-left:20px;background:#1a201d;color:#e5d7b6;padding:6px;border:1px solid #8b7850"><option>High</option><option>Balanced</option><option>Performance</option></select></label><p>Mouse sensitivity <input id="sens-range" type="range" min=".3" max="2" step=".1" value="1" style="vertical-align:middle"></p><p style="color:#898779">Audio cues are synthesized locally. Graphics quality adapts to your browser.</p><button id="reset-save" style="background:none;border:1px solid #907a51;color:#d9c99f;padding:9px 13px;cursor:pointer">RESET PILGRIMAGE</button></div>`;document.querySelector('#quality-select')?.addEventListener('change',e=>{const v=e.target.value;renderer.setPixelRatio(Math.min(devicePixelRatio,v==='Performance'?1:v==='Balanced'?1.3:1.7));renderer.setSize(innerWidth,innerHeight);toast(`QUALITY: ${v.toUpperCase()}`);});document.querySelector('#sens-range')?.addEventListener('input',e=>sensitivity=Number(e.target.value));document.querySelector('#reset-save')?.addEventListener('click',()=>{localStorage.removeItem('forsaken-save');location.reload();});}
}
let sensitivity=1;
function openMenu(tab='inventory'){state.paused=true;menu.classList.remove('hidden');renderMenu(tab);if(document.pointerLockElement)document.exitPointerLock();}
function closeMenu(){menu.classList.add('hidden');if(state.started&&!state.dead&&!state.won){state.paused=false;canvas.requestPointerLock?.();}}
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>renderMenu(b.dataset.tab)));
document.querySelector('#close-menu').addEventListener('click',closeMenu);
document.querySelector('#begin').addEventListener('click',()=>{document.querySelector('#intro').classList.add('hidden');const loading=document.querySelector('#loading');loading.style.opacity='0';loading.style.pointerEvents='none';setTimeout(()=>loading.classList.add('hidden'),650);state.started=true;toast('THE FORGOTTEN FOREST  ·  FIND THE LAST SHRINE');canvas.requestPointerLock?.();});
document.querySelector('#respawn').addEventListener('click',()=>{state.dead=false;state.health=state.maxHealth;state.stamina=100;state.mana=100;state.flasks=3;state.souls=Math.floor(state.souls*.8);player.root.position.set(state.checkpoint.x,groundY(state.checkpoint.x,state.checkpoint.z),state.checkpoint.z);player.root.rotation.y=0;document.querySelector('#death').classList.add('hidden');updateHud();save();canvas.requestPointerLock?.();});
document.querySelector('#victory-continue').addEventListener('click',()=>{document.querySelector('#victory').classList.add('hidden');state.won=false;state.started=true;canvas.requestPointerLock?.();});
canvas.addEventListener('click',()=>{if(state.started&&!state.paused&&!state.dead&&!state.won&&!document.pointerLockElement)canvas.requestPointerLock?.();});
document.addEventListener('pointerlockchange',()=>{document.body.classList.toggle('locked',!!document.pointerLockElement);});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement&&state.started){state.camYaw-=e.movementX*.0022*sensitivity;state.camPitch=clamp(state.camPitch+e.movementY*.0018*sensitivity,-.18,.72);}});
canvas.addEventListener('wheel',e=>{state.camDistance=clamp(state.camDistance+Math.sign(e.deltaY)*.45,3.8,9.5);});
window.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('mousedown',e=>{if(!state.started||state.paused)return;if(e.button===0)attack('light');if(e.button===2)attack('heavy');});
window.addEventListener('keydown',e=>{if(['Tab',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();state.keys[e.code]=true;if(e.repeat)return;
 if(e.code==='Escape'){if(!menu.classList.contains('hidden'))closeMenu();else if(state.started&&!state.dead&&!state.won)openMenu('settings');}
 if(e.code==='Tab'&&state.started){if(menu.classList.contains('hidden'))openMenu();else closeMenu();}
 if(!state.started||state.paused)return;
 if(e.code==='KeyQ')beginDodge();if(e.code==='KeyE')interact();if(e.code==='KeyF')toggleLock();if(e.code==='Space'&&state.jump<=0)state.jump=.55;
 if(e.code==='Digit1')useFlask();if(e.code==='Digit2')castSpell();if(e.code==='KeyR')state.blocking=true;
});window.addEventListener('keyup',e=>{state.keys[e.code]=false;if(e.code==='KeyR')state.blocking=false;});
function toggleLock(){if(state.lock?.alive){state.lock=null;ui.lock.style.opacity=0;return;}let best=null,dist=22;for(const e of enemies){if(!e.alive)continue;const d=player.root.position.distanceTo(e.root.position);if(d<dist){best=e;dist=d;}}state.lock=best;if(best){if(best===boss&&!boss.awake){boss.awake=true;boss.state='hunt';ui.bossHud.classList.add('visible');toast('THE HOLLOW WARDEN  ·  LAST SENTINEL');playSound('clash');}}else toast('NO FOE IN SIGHT');}

// Gameplay and presentation loop. All actors are lightweight procedural rigs, so the slice runs without external assets.
let jumpHeight=0,jumpVelocity=0,attackElapsed=0,moveAmount=0,walkPhase=0;
const worldUp=new THREE.Vector3(0,1,0);
const forwardOf=yaw=>new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
function wakeBoss(){if(boss.alive&&!boss.awake){boss.awake=true;boss.state='hunt';ui.bossHud.classList.add('visible');toast('THE HOLLOW WARDEN  ·  LAST SENTINEL');playSound('clash');}}
function updatePlayer(dt){
  const keys=state.keys;let ix=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),iz=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
  const moving=ix!==0||iz!==0;let speed=keys.ShiftLeft||keys.ShiftRight?7.2:4.7;
  if(state.stamina<=1&&(keys.ShiftLeft||keys.ShiftRight))speed=4.7;
  if((keys.ShiftLeft||keys.ShiftRight)&&moving&&state.stamina>0)state.stamina=Math.max(0,state.stamina-20*dt);
  if(moving){const c=Math.cos(state.camYaw),s=Math.sin(state.camYaw),dx=ix*c+iz*s,dz=-ix*s+iz*c,len=Math.hypot(dx,dz)||1;ix=dx/len;iz=dz/len;}
  if(state.dodge>0){const v=moving?new THREE.Vector3(ix,0,iz):forwardOf(player.root.rotation.y);player.root.position.addScaledVector(v,9.5*dt);state.dodge=Math.max(0,state.dodge-dt);}
  else if(moving){player.root.position.x+=ix*speed*dt;player.root.position.z+=iz*speed*dt;if(!state.lock?.alive)player.root.rotation.y=Math.atan2(-ix,-iz);}
  if(state.lock?.alive){const to=state.lock.root.position.clone().sub(player.root.position);to.y=0;if(to.lengthSq()>.01)player.root.rotation.y=Math.atan2(-to.x,-to.z);}
  // Keep the knight on the forest path and slide around substantial fir trunks.
  player.root.position.x=clamp(player.root.position.x,-47,47);player.root.position.z=clamp(player.root.position.z,-49,48);
  for(const tree of obstacles){const dx=player.root.position.x-tree.x,dz=player.root.position.z-tree.z,d=Math.hypot(dx,dz),min=tree.r+.38;if(d<min&&d>.001){player.root.position.x=tree.x+dx/d*min;player.root.position.z=tree.z+dz/d*min;}}
  if(state.jump>.0){jumpVelocity=6.5;state.jump=0;}if(jumpHeight>0||jumpVelocity>0){jumpVelocity-=17*dt;jumpHeight=Math.max(0,jumpHeight+jumpVelocity*dt);if(jumpHeight===0)jumpVelocity=0;}
  player.root.position.y=groundY(player.root.position.x,player.root.position.z)+jumpHeight;
  moveAmount=moving?Math.min(1,moveAmount+dt*5):Math.max(0,moveAmount-dt*4);walkPhase+=dt*(speed*(keys.ShiftLeft||keys.ShiftRight?1.35:1));
  player.legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(walkPhase*1.7+i*Math.PI)*.34*moveAmount;});
  player.shoulders.forEach((arm,i)=>{arm.rotation.x=Math.sin(walkPhase*1.7+i*Math.PI)*.12*moveAmount;});
  player.cape.rotation.z=Math.sin(state.time*4)*.045+moveAmount*.08;player.cape.rotation.x=-.06+Math.sin(state.time*3)*.035;
  state.stamina=Math.min(100,state.stamina+(moving&&(keys.ShiftLeft||keys.ShiftRight)?0:24)*dt);state.mana=Math.min(100,state.mana+4*dt);
  state.attackCd=Math.max(0,state.attackCd-dt);state.attackTime=Math.max(0,state.attackTime-dt);state.invuln=Math.max(0,state.invuln-dt);
  if(state.attackTime>0){attackElapsed+=dt;const amt=1-state.attackTime/(state.attackType==='heavy'?.58:.34);player.weapon.rotation.x=-.8-Math.sin(amt*Math.PI)*1.8;player.weapon.rotation.z=Math.sin(amt*Math.PI)*.35;}
  else{player.weapon.rotation.x=.12;player.weapon.rotation.z=0;}
  if(state.dodge>0){player.model.rotation.z=Math.sin((.48-state.dodge)/.48*Math.PI)*.45;}else player.model.rotation.z*=.82;
  player.root.visible=!(state.invuln>0&&Math.floor(state.time*20)%2===0);
}
function updateEnemies(dt){
  const p=player.root.position;
  for(const e of enemies){
    if(!e.alive){e.deathTime=(e.deathTime||0)+dt;e.root.rotation.z=Math.min(1.45,e.deathTime*2.7);e.root.position.y=Math.max(groundY(e.root.position.x,e.root.position.z)-.25,e.root.position.y-dt*.24);continue;}
    e.hitFlash=Math.max(0,e.hitFlash-dt);e.attackCd=Math.max(0,e.attackCd-dt);e.root.position.y=groundY(e.root.position.x,e.root.position.z);
    if(e.kind==='boss'&&!e.awake){if(p.distanceTo(e.root.position)<13)wakeBoss();else continue;}
    const dx=p.x-e.root.position.x,dz=p.z-e.root.position.z,d=Math.hypot(dx,dz),aggro=e.kind==='boss'?19:13;
    if(e.state==='hurt'&&e.hitFlash>0){e.root.position.x-=Math.sin(e.root.rotation.y)*dt*.6;e.root.position.z-=Math.cos(e.root.rotation.y)*dt*.6;continue;}
    const speed=e.kind==='wolf'?3.15:e.kind==='boss'?(e.phase===2?3.7:2.35):1.8;
    if(d<aggro&&d>.01){e.root.rotation.y=Math.atan2(-dx,-dz);if(d>(e.kind==='boss'?2.8:e.kind==='wolf'?1.65:2.05)){e.root.position.x+=dx/d*speed*dt;e.root.position.z+=dz/d*speed*dt;e.state='hunt';}
      else if(e.attackCd<=0){e.state='windup';e.windup=e.kind==='boss'?.7:e.kind==='wolf'?.3:.48;e.attackCd=e.kind==='boss'?1.65:e.kind==='wolf'?1.25:1.55;}
    }else{e.state='idle';e.wander+=dt*.7;e.root.rotation.y+=Math.sin(e.wander)*dt*.12;}
    if(e.state==='windup'){e.windup-=dt;if(e.kind==='boss')e.weapon.rotation.x=-.8-Math.max(0,1-e.windup/.7)*.8;if(e.windup<=0){e.state='recover';e.recover=.48;const range=e.kind==='boss'?3.35:e.kind==='wolf'?1.95:2.4;if(d<range&&d>0.01){const toward=new THREE.Vector3(dx,0,dz).normalize(),fwd=forwardOf(e.root.rotation.y);if(fwd.dot(toward)>.25)playerHit(e.kind==='boss'?(e.phase===2?78:60):e.kind==='wolf'?34:42,e);}playSound('clash');}}
    else if(e.state==='recover'){e.recover-=dt;if(e.recover<=0)e.state='hunt';}
    const stride=e.kind==='wolf'?7:5;e.legs?.forEach((leg,i)=>{leg.rotation.x=Math.sin(state.time*stride+i*Math.PI)*.28*(e.state==='hunt'?.8:.12);});
    if(e.kind!=='wolf'){e.weapon.rotation.x=e.state==='windup'?-1.1:e.state==='recover'?.3:.12;e.cape.rotation.z=Math.sin(state.time*3+e.phase)*.05;}
  }
  if(state.lock&&!state.lock.alive){state.lock=null;ui.lock.style.opacity=0;}
  const bossNearby=boss.awake&&boss.alive;if(bossNearby)ui.bossHud.classList.add('visible');
}
function updateProjectiles(dt){for(let i=projectiles.length-1;i>=0;i--){const b=projectiles[i];b.life-=dt;b.obj.position.addScaledVector(b.vel,dt);b.obj.rotation.x+=dt*4;b.obj.rotation.y+=dt*5;let hit=false;for(const e of enemies){if(!e.alive||e.kind==='boss'&&!e.awake)continue;if(b.obj.position.distanceTo(e.root.position.clone().add(new THREE.Vector3(0,1,0)))<.9){actorDamage(e,155*state.weaponPower,true);hit=true;break;}}if(hit||b.life<=0){scene.remove(b.obj);b.obj.geometry.dispose();b.obj.material.dispose();projectiles.splice(i,1);}}}
function updateCamera(dt){const target=player.root.position.clone().add(new THREE.Vector3(0,1.35,0));const dist=state.camDistance;const horizontal=Math.cos(state.camPitch)*dist;const desired=target.clone().add(new THREE.Vector3(Math.sin(state.camYaw)*horizontal,Math.sin(state.camPitch)*dist,Math.cos(state.camYaw)*horizontal));camera.position.lerp(desired,1-Math.exp(-dt*9));camera.lookAt(target);if(state.lock?.alive){const projected=state.lock.root.position.clone().add(new THREE.Vector3(0,2.1,0)).project(camera);ui.lock.style.left=`${(projected.x*.5+.5)*innerWidth}px`;ui.lock.style.top=`${(-projected.y*.5+.5)*innerHeight}px`;ui.lock.style.opacity=projected.z<1?'1':'0';}else ui.lock.style.opacity=0;}
function updatePrompt(){if(!state.started||state.paused||state.dead){ui.prompt.classList.remove('show');return;}const use=nearestUsable();if(!use){ui.prompt.classList.remove('show');return;}let label=use.type==='shrine'?'KINDLE SHRINE':use.type==='gate'?'INSPECT ASHEN GATE':use.item.userData.label;ui.prompt.textContent=`[ E ]  ${label}`;ui.prompt.classList.add('show');}
function updateAtmosphere(dt){const a=dust.geometry.attributes.position;for(let i=0;i<a.count;i++){let y=a.getY(i)+dt*(.12+(i%5)*.025);if(y>12)y=-1;a.setY(i,y);}a.needsUpdate=true;emberLight.intensity=2.1+Math.sin(state.time*3)*.45;fogPlanes.forEach((f,i)=>{f.position.x+=Math.sin(state.time*.12+i)*dt*.12;});}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);state.time+=dt;if(state.toastTimer>0){state.toastTimer-=dt;if(state.toastTimer<=0)ui.toast.classList.remove('show');}if(state.started&&!state.paused&&!state.dead&&!state.won){updatePlayer(dt);updateEnemies(dt);updateProjectiles(dt);updatePrompt();}updateAtmosphere(dt);updateCamera(dt);updateHud();renderer.render(scene,camera);}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
window.__forsakenDebug=()=>({started:state.started,paused:state.paused,dead:state.dead,player:{x:player.root.position.x,z:player.root.position.z},health:state.health,checkpoint:state.checkpoint,enemies:enemies.map(e=>({kind:e.kind,x:e.root.position.x,z:e.root.position.z,state:e.state,alive:e.alive,cd:e.attackCd})),boss:{awake:boss.awake,alive:boss.alive}});updateHud();animate();
