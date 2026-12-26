// 实时 3D：场景和角色在 Blender 里建模，场景光影由 Cycles 烘焙到贴图；这里负责走动、镜头和表情
window.W3=(()=>{
 const T=window.T3; if(!T)return null;
 let R,S,cam,cv,clock,mode='',host=null,ok=false,raf=0,seen=true;
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const V=(x,y,z=0)=>new T.Vector3(x,z,-y);            // Blender 坐标 → three 坐标
 try{
  cv=document.createElement('canvas');cv.className='gl';
  R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'low-power'});
  R.outputColorSpace=T.SRGBColorSpace;R.toneMapping=T.NoToneMapping;ok=true;
 }catch(e){return null}
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();ok=false;api.ok=false;api.onlost&&api.onlost()});
 S=new T.Scene();cam=new T.PerspectiveCamera(36,1,.1,60);clock=new T.Clock();
 S.add(new T.HemisphereLight(0xffffff,0xc9b48f,2.1));const sun=new T.DirectionalLight(0xfff0d8,2.2);sun.position.set(3,6,4);S.add(sun);
 const GL=new T.GLTFLoader(),TX=new T.TextureLoader(),cache={};
 const once=(k,f)=>cache[k]||(cache[k]=f().catch(e=>{delete cache[k];throw e}));
 const glb=k=>once('g'+k,()=>GL.loadAsync(`world/${k}.glb`)),tex=k=>once('t'+k,()=>TX.loadAsync(`world/${k}.webp`).then(t=>{t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}));
 // 溶解：出事的样子和复原的样子共用一张噪声，数值从 1 降到 0，世界一块一块变回来
 const mats=(t,broken)=>{const m=new T.MeshBasicMaterial({map:t,color:0xf1f1f1}),u={value:0};m.userData.u=u;m.customProgramCacheKey=()=>broken?'b':'h';
  m.onBeforeCompile=s=>{s.uniforms.lv=u;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=position;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float lv;varying vec3 wp;
float nz(vec3 p){return .5+.2*sin(p.x*2.3+p.z*1.7)+.17*sin(p.z*3.1-p.y*2.2+1.3)+.13*sin(p.x*5.2+p.y*4.1+.7);}`)
   .replace('#include <map_fragment>',`float n=clamp(nz(wp),.02,.98);${broken?'if(n>=lv)discard;':'if(n<lv)discard;'}
#include <map_fragment>
float ed=1.-smoothstep(0.,.035,abs(n-lv));if(lv>.001&&lv<.999)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.86,.35),ed*.85);`)};return m};
 const worlds={};
 async function world(k){if(worlds[k])return worlds[k];
  const two=k!=='room',[a,ta,b,tb]=await Promise.all([glb(k),tex(k),two?glb(k+'_b'):null,two?tex(k+'_b'):null]);
  const g=new T.Group(),add=(x,t,br)=>{const m=mats(t,br);x.scene.traverse(o=>{if(o.isMesh)o.material=m});g.add(x.scene);return[x.scene,m.userData.u]};
  const w={g,k,lv:0,to:0};[w.ga,w.ua]=add(a,ta,false);if(two)[w.gb,w.ub]=add(b,tb,true);worlds[k]=w;return w}
 const level=(w,x)=>{w.lv=x;w.ua.value=x;w.ga.visible=x<.999;if(w.ub){w.ub.value=x;w.gb.visible=x>.001}};
 const shadowT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,4,32,32,31);g.addColorStop(0,'rgba(20,28,50,.5)');g.addColorStop(1,'rgba(20,28,50,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();
 const chars={};
 async function who(k){if(chars[k])return chars[k];const s=(await glb(k)).scene,g=new T.Group(),b=new T.Group(),c={k,g,b,seed:Math.random()*9,talk:false,act:null,t0:0};
  b.add(s);g.add(b);for(const p of['body','eyes','mouth','armL','armR']){c[p]=s.getObjectByName(k+'_'+p);if(c[p])c[p].userData.p=c[p].position.clone()}
  const sh=new T.Mesh(new T.PlaneGeometry(1.7,1.5),new T.MeshBasicMaterial({map:shadowT,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.012;g.add(sh);c.sh=sh;return chars[k]=c}
 // 表情和动作
 function pose(c,t){const s=t*1+c.seed,tk=c.talk,mv=c.moving;let y=0,sq=1+Math.sin(s*2.2)*.012,rz=0;
  if(tk){sq+=Math.sin(t*13)*.022;y=Math.abs(Math.sin(t*5.2))*.03;rz=Math.sin(t*3.1)*.035}
  if(mv){y=Math.abs(Math.sin(t*11))*.13;rz=Math.sin(t*11)*.09;sq=1+Math.sin(t*22)*.03}
  if(c.act){const a=(t-c.t0);if(c.act==='hop'){if(a<1.5){y+=Math.abs(Math.sin(a*Math.PI*2))*.42;}else c.act=null}if(c.act==='pick'){if(a<.5)y+=Math.sin(a*Math.PI*2)*.3;else c.act=null}}
  c.b.position.y=y;c.b.scale.set(1/Math.sqrt(sq),sq,1/Math.sqrt(sq));c.b.rotation.z=rz;c.sh.material.opacity=1-Math.min(.6,y*1.4);
  const bl=(s%3.7)<.13?.08:1;if(c.eyes)c.eyes.scale.y=bl;
  if(c.mouth){const m=tk?.45+Math.abs(Math.sin(t*9.7)*Math.cos(t*6.1+1))*1.05:.95;c.mouth.scale.set(tk?1.05:1,m,1)}
  const up=c.act==='hop'?1.9:0,sw=mv?Math.sin(t*11)*.7:tk?Math.sin(t*4.3)*.28+.12:Math.sin(s*1.6)*.05;
  if(c.armL)c.armL.rotation.set(mv?sw:0,0,-(up||(tk?Math.max(0,sw)*1.6:0))-(c.wave?1.5+Math.sin(t*9)*.45:0));if(c.armR)c.armR.rotation.set(mv?-sw:0,0,up*.5+(tk?sw*.5:0))}
 let cast=[],cur=null,cp=new T.Vector3(0,2,6),cl=new T.Vector3(0,.6,0),tp=cp.clone(),tl=cl.clone(),token=0;
 const clear=()=>{while(S.children.length>2)S.remove(S.children[2]);cast=[];fx=[]};
 let fx=[];
 function sparkle(p,n=26){if(calm)return;const m=dotMesh();if(!m)return;for(let i=0;i<n;i++){const d=m.clone();const k=.035+Math.random()*.06;d.scale.setScalar(k);d.position.copy(p);S.add(d);const a=Math.random()*6.28,v=.8+Math.random()*1.6;fx.push({d,v:new T.Vector3(Math.cos(a)*v,2+Math.random()*2.4,Math.sin(a)*v),t:0,k})}}
 let dotG=null;const dotMesh=()=>dotG;glb('dot').then(g=>{dotG=g.scene}).catch(()=>{});
 function mount(el){if(host!==el){el.prepend(cv);host=el}size();if(!raf)raf=requestAnimationFrame(loop)}
 function size(){if(!host)return;const w=host.clientWidth||1,h=host.clientHeight||1,pr=Math.min(devicePixelRatio||1,2);if(cv.width!==Math.round(w*pr)||cv.height!==Math.round(h*pr)){R.setPixelRatio(pr);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}}
 function stop(){cancelAnimationFrame(raf);raf=0;mode='';token++;if(hunt){hunt.off();hunt=null}cv.remove();host=null}
 let hunt=null,home=null;
 function loop(){raf=requestAnimationFrame(loop);if(document.hidden||!host)return;size();step(Math.min(clock.getDelta(),.05),clock.elapsedTime);R.render(S,cam)}
 function step(dt,t){
  if(cur&&cur.lv!==cur.to){const d=dt/(calm?.01:1.9);level(cur,cur.lv<cur.to?Math.min(cur.to,cur.lv+d):Math.max(cur.to,cur.lv-d))}
  if(hunt)hunt.tick(dt,t);
  if(mode==='home'&&!calm){tp.x=Math.sin(t*.22)*1.1+.2}
  const e=1-Math.exp(-dt*(mode==='hunt'?7:3.2));cp.lerp(tp,e);cl.lerp(tl,e);cam.position.copy(cp);cam.lookAt(cl);
  for(const c of cast)pose(c,t);
  fx=fx.filter(f=>{f.t+=dt;f.v.y-=5.5*dt;f.d.position.addScaledVector(f.v,dt);f.d.scale.setScalar(f.k*Math.max(0,1-f.t/1.6));if(f.t>1.6){S.remove(f.d);return false}return true})}
 const put=(c,x,y,z,k,ry=0)=>{c.g.position.copy(V(x,y,z));c.g.scale.setScalar(k);c.g.rotation.y=ry;c.moving=false;S.add(c.g);cast.push(c)};
 const wide=()=>Math.max(1,.86/Math.max(.35,cam.aspect));
 // 首页：教室
 async function goHome(el){const me=++token;const [w,d]=await Promise.all([world('room'),who('dian')]);if(me!==token)return false;clear();mode='home';cur=w;w.to=0;level(w,0);S.add(w.g);d.talk=false;d.wave=false;put(d,-.15,-5.2,0,1.25);mount(el);frame(false);cp.copy(tp);cl.copy(tl);return true}
 function frame(open){if(mode!=='home')return;const k=Math.max(1,.62/cam.aspect);tp.set(.2,open?4.6:4.6,(open?14.6:13.4)*Math.min(1.25,k));tl.set(0,open?-.35:1.75,0);}
 // 对话
 async function goTalk(el,{sc,lv,npc,speaker,sign}){const me=++token;const need=[world(sc),who('dian')];if(npc)need.push(who(npc));const[w,d,n]=await Promise.all(need);if(me!==token)return false;
  const fresh=mode!=='talk'||cur!==w;if(mode!=='talk'&&hunt){hunt.off();hunt=null}
  clear();mode='talk';cur=w;if(fresh)level(w,lv);w.to=lv;S.add(w.g);
  d.wave=false;d.talk=false;put(d,-.62,-1.42,0,.5,.32);if(n){n.talk=false;put(n,.64,-1.42,0,.5,-.32)}
  mount(el);const f=wide(),sp=speaker==='dian'?-1:n?1:0;
  tl.set(sp*.12,sign?.95:.62,.35);tp.set(sp*.3,sign?2.2:1.75,(sign?6.2:5.5)*f);if(fresh){cp.set(0,3.4,8*f);cl.set(0,.5,0)}
  api.speaker=speaker==='dian'?d:n;return true}
 // 找点：点地面走路，拖动转镜头
 const INFO={
  water:{hill:[[1.04,.87,.34,.5],[.68,1.18,.34,.36],[1.28,.47,.3,.3],[-.63,1.2,.36,.56],[-.31,1.32,.34,.34]],solid:[[-.45,.45,.34]],dots:[[1.22,1.22],[-.75,1.52],[.25,-.55]],bridge:true},
  ice:{hill:[],solid:[[-.45,.25,.92],[1.18,.24,.16],[1.22,.59,.16],[.86,.76,.16],[.73,1.14,.16]],dots:[[1.42,.95],[-.62,1.28]]},
  bless:{hill:[],solid:[[0,.1,.42],[-1.35,.55,.2],[1.35,.5,.2],[1.3,-.7,.2]],dots:[[.12,.62]],deck:true},
  cloth:{hill:[],solid:[[-1,.72,.36],[-.55,.72,.36],[-.12,.72,.36],[1,.45,.24],[.7,-.75,.36],[-1.25,-.35,.16]],dots:[[1.2,.78],[-.72,1.22]]}};
 function high(I,x,y){let h=.03;if(I.deck&&Math.abs(x)<1&&Math.abs(y)<.85)h=.18;if(I.bridge){const t=x/1.3;if(Math.abs(t)<1.12&&y>-.82&&y<-.28)h=Math.max(h,.25+.38*Math.max(0,1-t*t))}
  for(const[a,b,r,z]of I.hill){const d=Math.hypot(x-a,y-b);if(d<r)h=Math.max(h,z*Math.sqrt(1-(d/r)**2))}return h}
 // 在 0.1 的格子上找最短的路，绕开高的东西
 function route(I,a,b){const s=.1,N=17,free=(i,j)=>{const x=i*s,y=j*s;return Math.hypot(x,y)<=1.7&&I.solid.every(([p,q,r])=>Math.hypot(x-p,y-q)>=r+.06)};
  const near=p=>{let B=null,D=9;for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){const d=Math.hypot(i*s-p[0],j*s-p[1]);if(d<D&&free(i,j)){D=d;B=[i,j]}}return B};
  const S0=near(a),E=near(b),id=(i,j)=>(i+N)*99+j+N,dist={[id(...S0)]:0},from={},Q=[S0],h=(i,j)=>Math.hypot(i-E[0],j-E[1]);
  while(Q.length){let m=0;for(let k=1;k<Q.length;k++)if(dist[id(...Q[k])]+h(...Q[k])<dist[id(...Q[m])]+h(...Q[m]))m=k;const[i,j]=Q.splice(m,1)[0];if(i===E[0]&&j===E[1])break;
   for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)if((u||v)&&free(i+u,j+v)){const n=dist[id(i,j)]+Math.hypot(u,v),k=id(i+u,j+v);if(!(n>=dist[k])){dist[k]=n;from[k]=[i,j];Q.push([i+u,j+v])}}}
  const P=[];let c=E;while(c){P.unshift([c[0]*s,c[1]*s]);c=from[id(...c)]}
  const clear=(p,q)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1]);for(let d=0;d<=L;d+=.04){const x=p[0]+(q[0]-p[0])*d/(L||1),y=p[1]+(q[1]-p[1])*d/(L||1);if(Math.hypot(x,y)>1.72||I.solid.some(([m,n,r])=>Math.hypot(x-m,y-n)<r+.03))return false}return true};
  const O=[];let k=0,at=a;while(k<P.length){let n=k;for(let q=P.length-1;q>k;q--)if(clear(at,P[q])){n=q;break}O.push(P[n]);at=P[n];k=n+1}
  if(I.solid.every(([m,n,r])=>Math.hypot(b[0]-m,b[1]-n)>=r+.06)&&Math.hypot(...b)<=1.7&&clear(at,b))O.push([...b]);return O}
 async function goHunt(el,{sc,lv,got,found,still}){const me=++token;const[w,d]=await Promise.all([world(sc),who('dian'),glb('dot')]);if(me!==token)return false;if(hunt)hunt.off();clear();mode='hunt';cur=w;level(w,lv);w.to=lv;S.add(w.g);
  const I=INFO[sc];d.wave=false;d.talk=false;put(d,0,-1.45,.03,.36);mount(el);
  const P={x:0,y:-1.45,h:.03,face:0,go:null},D=[];let az=0,tz=0,drag=null,moved=0,spin=false,step=0;
  I.dots.forEach((p,i)=>{if(got.includes(i))return;const g=(dotG||cache.gdot).clone();g.scale.setScalar(.24);g.position.copy(V(p[0],p[1],high(I,p[0],p[1])+.2));S.add(g);D.push({g,i,p,y:g.position.y})});
  const ring=new T.Mesh(new T.RingGeometry(.09,.14,28),new T.MeshBasicMaterial({color:0xffc524,transparent:true,opacity:0,depthTest:false}));ring.rotation.x=-Math.PI/2;S.add(ring);
  const ray=new T.Raycaster(),pl=new T.Plane(new T.Vector3(0,1,0),-.05),v=new T.Vector3();
  const tap=e=>{const r=cv.getBoundingClientRect(),m=new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(m,cam);
   let best=null;for(const q of D){v.copy(q.g.position).project(cam);const px=Math.hypot((v.x-m.x)*r.width/2,(v.y-m.y)*r.height/2);if(px<34){const dir=q.g.position.clone().sub(cam.position),L=dir.length();const hit=new T.Raycaster(cam.position,dir.normalize(),0,L-.12).intersectObject(w.lv>.5?w.gb||w.ga:w.ga,true);if(!hit.length)best=q}}
   if(best){P.go=[...best.p];}else{const h=ray.ray.intersectPlane(pl,v);if(!h)return;let x=v.x,y=-v.z;const l=Math.hypot(x,y);if(l>1.66){x*=1.66/l;y*=1.66/l}P.go=[x,y]}
   P.t=0;ring.position.copy(V(P.go[0],P.go[1],high(I,...P.go)+.03));ring.material.opacity=1};
  const dn=e=>{drag={x:e.clientX,y:e.clientY,a:tz};moved=0;el.setPointerCapture?.(e.pointerId);still&&still()},mvf=e=>{if(!drag)return;moved=Math.max(moved,Math.hypot(e.clientX-drag.x,e.clientY-drag.y));if(moved>8)tz=drag.a-(e.clientX-drag.x)/el.clientWidth*4.2},upf=e=>{if(drag&&moved<=8&&e.type==='pointerup')tap(e);drag=null};
  const ky=e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(!k)return;e.preventDefault();const c=Math.cos(az),s=Math.sin(az);let x=P.x+(k[0]*c-k[1]*s)*.45,y=P.y+(k[0]*s+k[1]*c)*.45;const l=Math.hypot(x,y);if(l>1.66){x*=1.66/l;y*=1.66/l}P.go=[x,y];P.t=0;still&&still()};
  el.addEventListener('pointerdown',dn);el.addEventListener('pointermove',mvf);el.addEventListener('pointerup',upf);el.addEventListener('pointercancel',upf);el.addEventListener('keydown',ky);
  hunt={off(){el.removeEventListener('pointerdown',dn);el.removeEventListener('pointermove',mvf);el.removeEventListener('pointerup',upf);el.removeEventListener('pointercancel',upf);el.removeEventListener('keydown',ky)},
   dots:D,at:P,P,turn:a=>tz+=a,view:q=>{v.copy(q.g.position).project(cam);const r=cv.getBoundingClientRect();return[r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]},
   win(to){w.to=to;d.act='hop';d.t0=clock.elapsedTime;sparkle(d.g.position.clone().add(new T.Vector3(0,.4,0)),34);spin=!calm},
   tick(dt,t){if(P.go&&P.go!==P.aim){P.aim=P.go;P.way=route(I,[P.x,P.y],P.go)}
     if(P.go){let left=1.6*dt;while(left>0&&P.way.length){const[a,b]=P.way[0],dx=a-P.x,dy=b-P.y,l=Math.hypot(dx,dy);if(l>1e-3)P.face=Math.atan2(dx,-dy);if(l<=left){P.x=a;P.y=b;P.way.shift();left-=l}else{P.x+=dx/l*left;P.y+=dy/l*left;left=0}}if(!P.way.length)P.go=null}
     d.moving=!!P.go;ring.material.opacity=P.go?.9:Math.max(0,ring.material.opacity-dt*4);
     const h=high(I,P.x,P.y);P.h+=(h-P.h)*Math.min(1,dt*12);d.g.position.copy(V(P.x,P.y,P.h));
     let f=(spin?az:P.go?P.face:P.face)-d.g.rotation.y;f=Math.atan2(Math.sin(f),Math.cos(f));d.g.rotation.y+=f*Math.min(1,dt*9);
     for(let j=D.length-1;j>=0;j--){const q=D[j];q.g.position.y=q.y+Math.sin(t*3+q.i*2)*.05;q.g.scale.setScalar(.24+Math.sin(t*5+q.i)*.02);if(Math.hypot(q.p[0]-P.x,q.p[1]-P.y)<.36){D.splice(j,1);S.remove(q.g);sparkle(q.g.position,16);d.act='pick';d.t0=t;P.go=null;found(q.i)}}
     if(spin)tz+=dt*.55;else if(P.go&&!drag&&Math.hypot(P.x,P.y)>.8){let a=Math.atan2(P.x,-P.y)-tz;a=Math.atan2(Math.sin(a),Math.cos(a));if(Math.abs(a)>.9)tz+=a*dt*.55}
     az+=(tz-az)*Math.min(1,dt*9);const k=wide()*5.6;tp.set(Math.sin(az)*k,3.6*Math.min(1.25,wide()),Math.cos(az)*k);tl.set(0,.2,0);cp.copy(tp);cl.copy(tl)}};
  return true}
 const api={get ok(){return ok},set ok(v){ok=v},goHome,goTalk,goHunt,frame,stop,speaker:null,get hunt(){return hunt},get mode(){return mode},preload:k=>world(k).catch(()=>{}),preChar:k=>who(k).catch(()=>{}),
  talking(on){for(const c of cast)c.talk=on&&(mode!=='talk'||c===api.speaker)},wave(){const d=chars.dian;if(d&&mode==='home'){d.wave=true;setTimeout(()=>d.wave=false,3600);d.act='hop';d.t0=clock.elapsedTime}},cv};
 return api})();
