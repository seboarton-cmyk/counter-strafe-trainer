// Rendering: planar floor reflections, volumetric fog with light shafts, bloom and colour grading.
// "low" skips all of that and draws straight to the screen. Timing never depends on any of this.
import * as T from './lib/three.module.js';
import { Reflector } from './lib/Reflector.js';
import { UnrealBloomPass } from './lib/UnrealBloomPass.js';
import { FullScreenQuad } from './lib/Pass.js';
const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .55*n3(p)+.3*n3(p*2.1)+.15*n3(p*4.3);}`;
const QUAD = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

export function makeSky() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth, fog: false,
    uniforms: { top: { value: new T.Color() }, low: { value: new T.Color() }, sun: { value: new T.Vector3(0, 1, 0) }, sunCol: { value: new T.Color() }, cloud: { value: 0.5 }, stars: { value: 0 }, lite: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
    fragmentShader: `uniform vec3 top,low,sun,sunCol;uniform float cloud,stars,time,lite;varying vec3 d;${NOISE}
void main(){vec3 v=normalize(d);float h=clamp(v.y,0.,1.);vec3 c=mix(low,top,pow(h,.55));
 vec2 q=v.xz/(v.y+.18);float k=0.;if(lite<.5){vec3 w=vec3(q*1.25+time*.008,1.7);float a=fbm(w)+.16*n3(w*9.)+.08*n3(w*19.)-.12,b=fbm(w+vec3(normalize(sun.xz+1e-4)*.16,0.));k=smoothstep(.46,.7,a)*smoothstep(.02,.2,v.y)*cloud;float lit=clamp(.62+(a-b)*3.2,0.,1.);c=mix(c,mix(mix(top,low,.55)*.82,mix(low,sunCol,.45)*1.12+.12,lit),k);}
 float s=max(dot(v,sun),0.);c+=sunCol*(pow(s,420.)*5.+pow(s,14.)*.16);
 if(stars>0.){vec3 g=floor(v*230.),e=fract(v*230.)-.5;float r=h3(g+3.);c+=vec3(step(.996,r)*smoothstep(.42,.1,length(e)))*stars*smoothstep(.12,.45,v.y)*(1.-k);}
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const o = new T.Mesh(new T.SphereGeometry(115, 32, 20), m); o.renderOrder = 10;   // drawn last, only where nothing covers it
  o.frustumCulled = false; return o;
}

export function makeFloorMirror() {
  const r = new Reflector(new T.PlaneGeometry(26, 26), { textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.002, shader: {
    name: 'FloorMirror', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 0.3 }, blur: { value: 1 }, puddles: { value: 0 }, joint: { value: 0.5 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float strength,blur,puddles,joint;varying vec4 u;varying vec3 w;${NOISE}
void main(){vec3 v=normalize(cameraPosition-w);float f=.12+.88*pow(1.-clamp(v.y,0.,1.),3.);vec2 q=u.xy/u.w;
 float n=fbm(vec3(w.xz*1.6,0.));q+=(vec2(n,fbm(vec3(w.zx*1.6,4.)))-.5)*.012*blur;
 float s=.0035*blur;vec3 c=texture2D(tDiffuse,q).rgb*.24;
 for(int i=0;i<4;i++){float a=float(i)*1.5708+.6;c+=texture2D(tDiffuse,q+vec2(cos(a),sin(a)*1.8)*s).rgb*.12+texture2D(tDiffuse,q+vec2(cos(a+.8),sin(a+.8)*1.8)*s*2.2).rgb*.07;}
 vec2 t=abs(fract(w.xz/joint)-.5);float line=smoothstep(.5,.485,max(t.x,t.y));
 float wet=mix(1.,smoothstep(.46,.62,fbm(vec3(w.xz*.42,9.))),puddles);
 gl_FragColor=vec4(c,clamp(f*strength*wet*mix(.35,1.,line)*mix(.75,1.1,n),0.,.9));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` } });
  r.material.transparent = true; r.material.depthWrite = false; r.rotation.x = -Math.PI / 2; r.position.set(0, 0.006, -8); r.renderOrder = 1; return r;
}

const BOXES = 10;
export function makePipeline(renderer, scene, cam, sky, mirror) {
  const quad = new FullScreenQuad(), size = new T.Vector2(); let W = 0, H = 0, high = null; const cheap = new Map();
  const half = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
  const main = new T.WebGLRenderTarget(4, 4, { ...half, samples: 4 }); main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const fog = new T.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }), comb = new T.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }), ao = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.4, 0.55, 1.15);
  const fogMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: QUAD,
    uniforms: { depth: { value: main.depthTexture }, inv: { value: new T.Matrix4() }, eye: { value: new T.Vector3() }, sun: { value: new T.Vector3() }, sunCol: { value: new T.Color() }, air: { value: new T.Color() }, density: { value: 0.02 }, shafts: { value: 1 }, time: { value: 0 }, lo: { value: Array.from({ length: BOXES }, () => new T.Vector3()) }, hi: { value: Array.from({ length: BOXES }, () => new T.Vector3()) }, count: { value: 0 } },
    fragmentShader: `uniform sampler2D depth;uniform mat4 inv;uniform vec3 eye,sun,sunCol,air,lo[${BOXES}],hi[${BOXES}];uniform float density,shafts,time;uniform int count;varying vec2 vUv;${NOISE}
float lit(vec3 p){vec3 iv=1./sun;for(int i=0;i<${BOXES};i++){if(i>=count)break;vec3 a=(lo[i]-p)*iv,b=(hi[i]-p)*iv,n=min(a,b),f=max(a,b);if(max(max(n.x,n.y),max(n.z,0.))<min(min(f.x,f.y),f.z))return 0.;}return 1.;}
void main(){vec4 q=inv*vec4(vUv*2.-1.,texture2D(depth,vUv).r*2.-1.,1.);vec3 e=q.xyz/q.w-eye;float L=min(length(e),42.);vec3 v=normalize(e);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),st=L/22.,T=1.;vec3 S=vec3(0.);
 float c=dot(v,sun),g=.6,ph=.25*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)+.22;
 for(int i=0;i<22;i++){vec3 p=eye+v*(float(i)+j)*st;float d=density*exp(-max(p.y,0.)*.28)*(.35+1.3*n3(p*vec3(.35,.6,.35)+vec3(time*.09,0.,time*.05)));
  float a=exp(-d*st);S+=T*(1.-a)*(air+sunCol*ph*shafts*lit(p));T*=a;}
 gl_FragColor=vec4(S,T);}` });
  // soft shadows where surfaces meet
  const aoMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: QUAD, uniforms: { depth: { value: main.depthTexture }, proj: { value: new T.Matrix4() }, inv: { value: new T.Matrix4() }, px: { value: new T.Vector2() } },
    fragmentShader: `uniform sampler2D depth;uniform mat4 proj,inv;uniform vec2 px;varying vec2 vUv;
vec3 at(vec2 u){vec4 p=inv*vec4(u*2.-1.,texture2D(depth,u).r*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=at(vUv);if(-p.z>60.||-p.z<1.2){gl_FragColor=vec4(1.);return;}
 vec3 l=p-at(vUv-vec2(px.x,0.)),r=at(vUv+vec2(px.x,0.))-p,d=p-at(vUv-vec2(0.,px.y)),u=at(vUv+vec2(0.,px.y))-p;vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.,R=.55;
 for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,a=float(i)*2.39996+j,z=1.-f;vec3 v=vec3(cos(a)*sqrt(1.-z*z),sin(a)*sqrt(1.-z*z),z);v=normalize(v);if(dot(v,n)<0.)v=-v;v=normalize(v+n*.35);
  vec3 s=p+v*R*mix(.12,1.,f*f);vec4 q=proj*vec4(s,1.);vec2 w=q.xy/q.w*.5+.5;float h=at(w).z;o+=step(s.z+.02,h)*smoothstep(1.,0.,abs(p.z-h)/(R*2.2));}
 gl_FragColor=vec4(vec3(clamp(1.-o/12.*1.25,0.,1.)),1.);}` });
  const combMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: QUAD, uniforms: { o: { value: ao.texture }, a: { value: main.texture }, f: { value: fog.texture }, px: { value: new T.Vector2() } },
    fragmentShader: 'uniform sampler2D a,f,o;uniform vec2 px;varying vec2 vUv;void main(){vec4 g=(texture2D(f,vUv+px)+texture2D(f,vUv-px)+texture2D(f,vUv+vec2(px.x,-px.y))+texture2D(f,vUv+vec2(-px.x,px.y)))*.25;float s=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++)s+=texture2D(o,vUv+(vec2(float(i),float(j))-.5)*px*1.3334).r;s/=16.;vec3 c=min(texture2D(a,vUv).rgb,vec3(24.));float lum=dot(c,vec3(.33));c*=mix(mix(vec3(.12,.1,.13),vec3(1.),s),vec3(1.),smoothstep(1.2,2.,lum));gl_FragColor=vec4(c*g.a+g.rgb,1.);}' });
  const grade = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: QUAD,
    uniforms: { a: { value: comb.texture }, exposure: { value: 1 }, lift: { value: new T.Color(0, 0, 0) }, gain: { value: new T.Color(1, 1, 1) }, sat: { value: 1.1 }, contrast: { value: 1.05 }, vig: { value: 0.15 } },
    fragmentShader: `uniform sampler2D a;uniform vec3 lift,gain;uniform float exposure,sat,contrast,vig;varying vec2 vUv;
vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){vec3 c=aces(texture2D(a,vUv).rgb*exposure);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
 c=c*gain+lift*(1.-c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=(c-.5)*contrast+.5;
 vec2 q=vUv-.5;c*=1.-vig*smoothstep(.25,.85,length(q)*1.25);c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}` });
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); quad.render(renderer); };
  function fit() {
    renderer.getDrawingBufferSize(size); if (size.x === W && size.y === H) return; W = size.x; H = size.y; const w = Math.ceil(W / 2), h = Math.ceil(H / 2);
    main.setSize(W, H); comb.setSize(W, H); fog.setSize(w, h); ao.setSize(w, h); aoMat.uniforms.px.value.set(1 / w, 1 / h); bloom.setSize(W, H); mirror.getRenderTarget().setSize(w, h); combMat.uniforms.px.value.set(0.75 / w, 0.75 / h);
  }
  renderer.info.autoReset = false; let calls = 0;
  return {
    calls: () => calls,
    // "low" also swaps every surface for a much cheaper material without bumps, shine or cloud noise
    set(hq) {
      const change = hq !== high; high = hq; mirror.visible = hq; renderer.toneMapping = hq ? T.NoToneMapping : T.ACESFilmicToneMapping; sky.material.uniforms.lite.value = hq ? 0 : 1;
      scene.traverse(o => {
        if (!o.isMesh) { if (change && o.material) o.material.needsUpdate = true; return; }
        const std = o.userData.std || o.material; if (!std.isMeshStandardMaterial) { if (change) std.needsUpdate = true; return; }
        o.userData.std = std; if (hq) { o.material = std; return; }
        let c = cheap.get(std); if (!c) cheap.set(std, c = new T.MeshLambertMaterial()); if (c.map !== std.map) c.needsUpdate = true; c.map = std.map; c.color.copy(std.color); c.side = std.side; c.emissive.copy(std.emissive); o.material = c;
      });
    },
    look(l, sunDir) {
      const f = fogMat.uniforms, g = grade.uniforms; f.sun.value.copy(sunDir); f.sunCol.value.set(l.sun[0]).multiplyScalar(l.shaft ?? 1.5); f.air.value.set(l.air).multiplyScalar(l.airK ?? 0.55); f.density.value = l.density;
      g.exposure.value = l.exposure; renderer.toneMappingExposure = l.exposure * 1.05; g.lift.value.set(l.lift).multiplyScalar(0.35); g.gain.value.setRGB(...l.gain); g.sat.value = l.sat; g.contrast.value = l.contrast; bloom.strength = l.bloom ?? 0.35;
      Object.assign(mirror.material.uniforms.strength, { value: l.mirror[0] }); mirror.material.uniforms.blur.value = l.mirror[1]; mirror.material.uniforms.puddles.value = l.mirror[2]; mirror.material.uniforms.joint.value = l.mirror[3];
    },
    walls(list) { const f = fogMat.uniforms; f.count.value = Math.min(BOXES, list.length); list.slice(0, BOXES).forEach(([x, z, w, d, h], i) => { f.lo.value[i].set(x - w / 2, 0, z - d / 2); f.hi.value[i].set(x + w / 2, h, z + d / 2); }); },
    render(time) {
      calls = renderer.info.render.calls; renderer.info.reset();
      sky.material.uniforms.time.value = time;
      if (!high) { renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
      fit(); renderer.setRenderTarget(main); renderer.render(scene, cam);
      const f = fogMat.uniforms; f.time.value = time; f.eye.value.setFromMatrixPosition(cam.matrixWorld); f.inv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      aoMat.uniforms.proj.value.copy(cam.projectionMatrix); aoMat.uniforms.inv.value.copy(cam.projectionMatrixInverse); draw(aoMat, ao); draw(fogMat, fog); draw(combMat, comb); bloom.render(renderer, null, comb, 0, false); draw(grade, null);
    },
  };
}
