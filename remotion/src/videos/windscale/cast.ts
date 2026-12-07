// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so townsfolk in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, INK, bodyFront, bodySide, swingKid, soldier, townsfolk, OFFICER, KID, PARENT, fxNote, fxBurst, fxPuff, fxStars, fxCreak, fxRing, fxBlob, fxShadow, fxContact, fxPlank, fxDrum, fxSplash,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, D0, POND_AT, SHOTS, smooth, clamp01, EXPLODE,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const SOLDIER = [0, 1, 2, 3].map((v) => soldier(v));
const BARE = [0, 1, 2, 3].map((v) => soldier(v, { hat: null }));
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = { 4: [27.5], 9: [53.3] };
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- crowd by shot ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };

// ---------------- Eastland cast: Western Electric picnic families ----------------
const UNION=(v:number)=>soldier(v,{hat:"cap",cap:"#2c4a7c",jacket:"#2c4a7c",pants:"#4a5568",rifle:false,belt:null});
const deckCrowd=(t:number,cam:CamInfo,out:Stage,dense:boolean)=>{
  const decks:[number,number][]=dense?[[1.9,8.2],[3.66,7.7],[5.24,7.2]]:[[1.9,8.2],[3.66,7.7]];
  let i=0;
  for(const [y,z] of decks){
    const n=dense?17:11;
    for(let k=0;k<n;k++){
      const x=-11.5+k*(23/(n-1))+((k*37)%5-2)*0.14;
      out.places.push(person(cam,{i:100+i,o:i%6===5?KID:(i%3===0?PARENT:FOLK[i%6]),okey:`pic${i%6}`},x,y,z,{side:false,mirror:false},
        {mode:"stand",expr:i%4===0?"grin":"neutral",blink:lidAt(t,100+i),look:(i%3-1)*0.35},{},1.0));
      i++;
    }
  }
};
const dockCrowd=(t:number,cam:CamInfo,out:Stage)=>{
  for(let k=0;k<22;k++){
    const x=-17+k*1.62, z=-12.6-((k*29)%3)*0.9;
    out.places.push(person(cam,{i:200+k,o:k%5===4?KID:(k%3===0?PARENT:FOLK[k%6]),okey:`dock${k%6}`},x,D0,z,{side:false,mirror:false},
      {mode:k%4===0?"stroll":"stand",phase:(t*1.4+k*0.37)%1,expr:k%4===0?"grin":"neutral",blink:lidAt(t,200+k),look:0.3},{},0.95));
    blob(out,x,D0,z,0.95);
  }
};
const boilerCrew=(t:number,cam:CamInfo,out:Stage)=>{
  // mechanic with hammer by boiler (z=8), captain stern beside
  out.places.push(person(cam,{i:300,o:townsfolk(1),okey:"mech"},-5.2,D0,15,{side:false,mirror:false},
    {mode:"stand",expr:"nervous",blink:lidAt(t,300),look:0.5,prop:["hammer",Math.sin(t*3.2)*0.5]},{},1));
  blob(out,-5.2,D0,15,1.15);
  out.places.push(person(cam,{i:301,o:OFFICER,okey:"capt"},5.2,D0,15,{side:false,mirror:false},
    {mode:"stand",expr:"stern",blink:lidAt(t,301),look:-0.5},{},1));
  blob(out,5.2,D0,15,1.15);
};
const rescueFolk=(t:number,cam:CamInfo,out:Stage)=>{
  [[-12,-11],[-7,-12.5],[8,-11.5],[13,-12.8],[2,-13]].forEach(([x,z],i)=>{
    out.places.push(person(cam,{i:400+i,o:i%2?PARENT:FOLK[i%6],okey:`res${i}`},x,D0,z,{side:false,mirror:false},
      {mode:"stand",expr:"neutral",blink:lidAt(t,400+i),look:0.2},{},0.95));
    blob(out,x,D0,z,0.95);
  });
  // survivors seated on bank, wrapped (townsfolk, dazed/relief)
  [[-4,-10.2],[0,-10.6],[4.5,-10.2]].forEach(([x,z],i)=>{
    out.places.push(person(cam,{i:410+i,o:FOLK[(i+2)%6],okey:`surv${i}`},x,D0,z,{side:false,mirror:false},
      {mode:"stand",expr:i===1?"relief":"dazed",blink:lidAt(t,410+i),look:0},{},0.82));
    blob(out,x,D0,z,0.82);
  });
};
const kettleFolk=(t:number,cam:CamInfo,out:Stage)=>{
  out.places.push(person(cam,{i:78,o:KID,okey:"kid"},-3.2,D0,-9.8,{side:false,mirror:false},{mode:"stand",expr:"neutral",blink:lidAt(t,78),look:0.5},{},0.72));
  blob(out,-3.2,D0,-9.8,0.72);
  out.places.push(person(cam,{i:77,o:PARENT,okey:"parent"},3.4,D0,-9.8,{side:false,mirror:false},{mode:"stand",expr:"neutral",blink:lidAt(t,77),look:-0.5},{},1));
  blob(out,3.4,D0,-9.8,1);
};
const memorialFolk=(t:number,cam:CamInfo,out:Stage)=>{
  [[-4,-16.2],[4,-16.2],[-2,-17.4],[2.2,-17.4]].forEach(([x,z],i)=>{
    out.places.push(person(cam,{i:500+i,o:i%2?PARENT:FOLK[(i+2)%6],okey:`mem${i}`},x,D0,z,{side:false,mirror:false},
      {mode:"stand",expr:"neutral",blink:lidAt(t,500+i),look:0},{},0.95));
    blob(out,x,D0,z,0.95);
  });
};
const inquiryFolk=(t:number,cam:CamInfo,out:Stage)=>{
  [[-4.6,-15],[0,-17.6],[4.6,-15]].forEach(([x,z],i)=>{
    out.places.push(person(cam,{i:600+i,o:i===1?OFFICER:townsfolk(i*2),okey:`inq${i}`},x,D0,z,{side:false,mirror:false},
      {mode:"stand",expr:"stern",blink:lidAt(t,600+i),look:(i-1)*0.4},{},1));
    blob(out,x,D0,z,1);
  });
};
const RAF=(v:number)=>soldier(v,{hat:"cap",cap:"#2c4a7c",jacket:"#2c4a7c",pants:"#33415e",rifle:false,belt:null});
const GREY=(v:number)=>soldier(v,{hat:"cap",cap:"#5a5e52",jacket:"#6b6f60",pants:"#4c5044",rifle:false,belt:null});
const one=(t:number,cam:CamInfo,out:Stage,i:number,o:Outfit,okey:string,x:number,z:number,expr:Expr,mode:"stand"|"stroll"="stand",scale=1,y=0)=>{
  out.places.push(person(cam,{i,o,okey},x,y,z,{side:false,mirror:false},
    {mode,phase:(t*1.5+i*0.37)%1,expr,blink:lidAt(t,i),look:0.25},{},scale*1.55));
  if(y===0) blob(out,x,0,z,scale*1.55);
};
export const stage=(id:number,t:number,cam:CamInfo,_x:number):Stage=>{
  const out:Stage={places:[],fx:[]};const s=SHOTS[id-1],tau=s.tau(t);LNAME=s.light;findSun(cam,SUN);
  const WORK=(v:number)=>soldier(v,{hat:"cap",cap:"#5a4632",jacket:"#6b7a5e",pants:"#4a4238",rifle:false,belt:null});
  const SCI=(v:number)=>soldier(v,{hat:"cap",cap:"#33415e",jacket:"#e8e2d2",pants:"#4a5568",rifle:false,belt:null});
  if(id===2){ for(let k=0;k<4;k++){ const u=smooth((tau-5.6-k*0.9)/9);
      one(t,cam,out,30+k,k%2?PARENT:FOLK[k%6],`n${k%6}`,-12+u*9+k*2.6,9.5-(k%2)*2.4,"neutral","stroll",1.05); }
    one(t,cam,out,40,WORK(1),"w1",-7,-6.5,"neutral"); one(t,cam,out,41,WORK(2),"w2",8,-6.5,"neutral"); }
  if(id===3){ one(t,cam,out,42,SCI(0),"sci0",-8,-2,"neutral"); one(t,cam,out,43,SCI(1),"sci1",8,-2,"neutral"); }
  if(id===4){ one(t,cam,out,44,SCI(2),"op0",-3,-5.5,tau>27.5?"nervous":"neutral");
    one(t,cam,out,45,WORK(3),"op1",5.5,-5.5,tau>28.5?"nervous":"neutral"); }
  // shots 1,5,6: NO people (fire inside pile, sensitive)
  if(id===7){ one(t,cam,out,46,SCI(3),"cock",-2,-4,"stern"); one(t,cam,out,47,WORK(0),"eng7",3.5,-4.5,"neutral"); }
  if(id===8){ one(t,cam,out,48,WORK(1),"farmer",-6.5,-0.5,"neutral");
    one(t,cam,out,49,PARENT,"par8",5.2,-0.8,"neutral"); one(t,cam,out,50,FOLK[2],"folk8",8,-2.5,"neutral"); }
  if(id===9){ one(t,cam,out,33,KID,"kid",-6.8,0.8,"grin","stand",0.82);
    one(t,cam,out,32,PARENT,"par",6.8,0.8,"neutral"); }
  if(id===10){ one(t,cam,out,90,FOLK[0],"m0",-3.6,2.2,"neutral","stand",1.12); one(t,cam,out,91,PARENT,"par3",3.8,2.2,"neutral","stand",1.12);
    one(t,cam,out,93,FOLK[4],"m4",-6.4,1.2,"neutral","stand",1.05); }
  return out;
};
export const splashFx=(tau:number,out:Stage)=>{const u=(tau-999)/1.6;if(u<0||u>=1)return;out.fx.push({key:`ring${q(u,24)}`,cw:256,ch:256,draw:(p)=>fxRing(p,q(u,24)),x:-8,y:0.4,z:2,w:16+u*26,h:7+u*11,flat:true});};
export const sparkFx=(_tau:number,_out:Stage,_bx:number)=>{};
export { FPS };
