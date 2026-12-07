// Windscale fire, Oct 1957: two graphite piles + filter chimneys on the
// Cumbrian coast, Wigner-energy spring, anneal, uranium fire glow (no
// people in fire), Cockcroft filter, milk churns, tea-strainer analogy,
// sealed pile memorial ending.
// update(id, f, camera) poses everything for shot `id` at frame f (pure).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, house, prop, Kit, kitClone } from "./build";
import { beam, rep, ctex, planksHD, grassHD, cloudHD, facadeHD, roofHD, water } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import {
  FPS, D0, SHOTS, POND_AT, camAt, smooth, clamp01,
  FOREGROUND, ShotDef, EXPLODE, clamp01 as clamp01b,
} from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: -55, el: 10 }, 10: { az: -55, el: 10 },
};

function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private fighter = new THREE.Group();
  private boats: THREE.Group[] = [];
  private blimp = new THREE.Group();
  private sea: THREE.Mesh;
  private uwBack: THREE.Mesh;
  private siltBed: THREE.Group = new THREE.Group();
  private bomber = new THREE.Group();
  private bomb = new THREE.Group();
  private bayDoors: THREE.Mesh[] = [];
  private warnLight: THREE.Mesh;
  private moon=new THREE.Group(); private earth=new THREE.Group(); private capsule=new THREE.Group();
  private rocket=new THREE.Group(); private flame:THREE.Mesh|null=null; private torts:THREE.Group[]=[];
  private bowl=new THREE.Group(); private ball:THREE.Mesh|null=null; private chute=new THREE.Group();
  private stars=new THREE.Group(); private lettuce=new THREE.Group();
  private boat=new THREE.Group(); private wheels:THREE.Group[]=[]; private fire=new THREE.Group();
  private steamPuffs:THREE.Mesh[]=[]; private boiler=new THREE.Group(); private kettle=new THREE.Group();
  private kettleLid:THREE.Mesh|null=null; private kettleSteam:THREE.Mesh[]=[]; private memorial=new THREE.Group();
  private inquiry=new THREE.Group(); private smoke:THREE.Mesh[]=[]; private cargo=new THREE.Group(); private goldBars:THREE.Mesh[]=[]; private cottonRain:THREE.Mesh[]=[];
  private statue=new THREE.Group(); private freight=new THREE.Group(); private torchFlame:THREE.Mesh|null=null;
  private lighthouse=new THREE.Group(); private reef=new THREE.Group(); private fish:THREE.Mesh[]=[];
  private analogy=new THREE.Group(); private radioBox=new THREE.Group(); private safe=new THREE.Group();
  private crate=new THREE.Group(); private castle=new THREE.Group(); private runway=new THREE.Group(); private legProp=new THREE.Group();
  private plant=new THREE.Group(); private tank4=new THREE.Group();
  private vapor:THREE.Mesh[]=[]; private flames:THREE.Mesh[]=[]; private covers:THREE.Mesh[]=[];
  private smokePuffs:THREE.Mesh[]=[]; private crackSegs:THREE.Mesh[]=[]; private frost:THREE.Mesh[]=[];
  private cityGround:THREE.Mesh|null=null; private gasBalloon:THREE.Mesh|null=null;
  private sinkG=new THREE.Group(); private sinkFog:THREE.Mesh[]=[];
  private dikeRing:THREE.Mesh[]=[]; private dikeG=new THREE.Group(); private dikeWalls:THREE.Mesh[]=[]; private plate:THREE.Mesh|null=null;
  private plateCrack:THREE.Mesh[]=[]; private wreath=new THREE.Group();
  private glowPanel:THREE.Mesh|null=null; private springG=new THREE.Group();
  private gaugeNeedle:THREE.Mesh|null=null; private sealSlabs:THREE.Mesh[]=[];
  private dustDots:THREE.Mesh[]=[]; private teaSteam:THREE.Mesh[]=[];
  private milkG=new THREE.Group(); private churns:THREE.Group[]=[];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light (same rig/look as the template) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    const grass = lam("grassHD", () => ({ map: grassHD() }));
    const dirt = lam("dirtRoad", () => ({ color: "#b08a5e" }));
    const soil = lam("gardenSoil", () => ({ color: "#7a5638" }));
    const wood = lam("wood", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const cream = lam("farmCream", () => ({ color: "#f2e3c2" }));
    const white = lam("paintWhite", () => ({ color: "#f7f2e4" }));
    const roofM = lam("farmRoof", () => ({ map: rep(roofHD("#a34a3a"), 3, 2) }));
    const facade = lam("farmFacade", () => ({ map: facadeHD("farm", 11, 4.6, { wall: "#f2e3c2", shutter: "#3e7d86", door: true }) }));
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#aeb6bd", specular: "#d8dde2", shininess: 45 }), 0.15);
    const steelDark = twoTone(new THREE.MeshPhongMaterial({ color: "#6e767e", specular: "#a8b0b8", shininess: 40 }), 0.15);
    const olive = lam("bombOlive", () => ({ color: "#75824f" }));
    const yellow = lam("bombBand", () => ({ color: "#e8b93a" }));
    const glass = twoTone(new THREE.MeshPhongMaterial({ color: "#7fb6c9", specular: "#ffffff", shininess: 80 }), 0.1);
    const craterM = lam("craterSoil", () => ({ color: "#6e4e30" }));
    const craterIn = lam("craterInner", () => ({ color: "#4e3620" }));

    // ---- ground: sand beach, sea, town, lighthouse, pond lawn ----
    const sand = lam("beachSand", () => ({ color: "#ecd9a8" }));
    const sandWet = lam("wetSand", () => ({ color: "#d9bd85" }));
    const marsh = lam("marshGrass", () => ({ color: "#7d9b52" }));
    const b = new Batch();
    b.add(quadUp(-900, 900, -900, 900, 450, 450, -0.6), grass);
    b.add(quadUp(-220, 220, -18, -12, 60, 2, 0.0), sand);                    // mud bank
    b.add(quadUp(-220, 220, -13, -11.5, 60, 1, 0.02), sandWet);                  // wet band
    b.add(quadUp(-220, 220, -70, -14, 60, 10, 0.01), lam("townGrass", () => ({ color: "#86b45e" })));
    b.add(quadUp(-220, 220, 58, 120, 60, 8, -0.1), marsh);                    // far marsh shore
    b.add(quadUp(POND_AT[0] - 30, POND_AT[0] + 30, POND_AT[2] - 30, POND_AT[2] + 30, 15, 15, 0.01), lam("parkGrass", () => ({ color: "#86c25e" })));
    // boardwalk + beach houses row
    b.add(quadUp(-70, 70, -16.5, -13.5, 40, 1.2, 0.04), planks);
    const houseCols = [2, 5, 3, 1, 4, 6];
    [-52, -36, -20, 14, 30, 46].forEach((x, i) => house(b, x, -24 - (i % 2) * 4, Math.PI * (0.96 + (i % 3) * 0.04), 10, 8, 5.4, houseCols[i]));
    house(b, 62, -30, Math.PI * 1.05, 11, 8, 5.8, 5);
    house(b, -66, -32, Math.PI * 0.94, 11, 8, 5.8, 3);
    // palms / oaks behind beach + pond trees, hedges, flowers
    for (const [x, z, h] of [[-36, -12, 9], [38, -11, 10], [46, -14, 8], [-48, -13, 9]] as const)
      prop(b, kit, "tree_oak", x, 0, z, h);
    for (let i = 0; i < 18; i++) prop(b, kit, "grass_large", -46 + i * 5.4, 0, -13.5 + ((i * 37) % 3) * 0.4, 1.1);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", POND_AT[0] + Math.cos(a) * 17, 0, POND_AT[2] + Math.sin(a) * 15, 7 + (i % 4));
    }
    for (const dx of [-8, -4.5, 5.5, 9]) prop(b, kit, "hedge", POND_AT[0] + dx, 0, POND_AT[2] + 11.5, 1.5);
    for (let i = 0; i < 16; i++)
      prop(b, kit, ["flower_redA", "flower_yellowA", "flower_purpleA"][i % 3], POND_AT[0] - 7 + (i % 8) * 2, 0, POND_AT[2] + 8.6 + Math.floor(i / 8) * 1.4, 0.55);
    b.build(R);
    // sea (Wassaw Sound): translucent so the sinking bomb reads in cutaway shots
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(440, 90),
      new THREE.MeshLambertMaterial({ map: rep(water(), 26, 6), transparent: true, opacity: 0.82 }));
    this.sea.rotation.x = -Math.PI / 2;
    this.sea.position.set(0, -0.25, 32);
    this.sea.receiveShadow = true;
    R.add(this.sea);
    // silt bed under the sound + mud mounds (bomb sleeps here)
    {
      const S = this.siltBed;
      const bed = mesh(new THREE.PlaneGeometry(120, 60), lam("silt", () => ({ color: "#6e6248" })), 0, -10.5, 42);
      bed.rotation.x = -Math.PI / 2; S.add(bed);
      for (let i = 0; i < 26; i++) {
        const x = -40 + ((i * 67) % 800) / 10, z = 20 + ((i * 43) % 380) / 10;
        if (false) continue;
        const mound = mesh(new THREE.SphereGeometry(1.2 + ((i * 29) % 40) / 22, 10, 7), lam("siltDark", () => ({ color: "#6e5a3e" })), x, -10.6, z);
        mound.scale.y = 0.38; S.add(mound);
      }
      // seaweed tufts
      for (let i = 0; i < 20; i++) {
        const x = -34 + ((i * 53) % 720) / 10, z = 22 + ((i * 31) % 340) / 10;
        const weed = mesh(new THREE.ConeGeometry(0.28, 2.8, 6), lam("seaweed", () => ({ color: "#2e6b4a" })), x, -9.2, z);
        weed.rotation.z = ((i * 17) % 40) / 100 - 0.2; S.add(weed);
      }
      // underwater backdrop so cutaway shots read as below the surface, not sky
      const back = new THREE.Mesh(new THREE.PlaneGeometry(220, 30),
        new THREE.MeshBasicMaterial({ color: "#2e6b7a", fog: false }));
      back.position.set(0, 0, 58); this.uwBack = back; back.rotation.y = Math.PI;
      back.layers.set(NOINK);
      S.add(back);
      R.add(S);
    }
    // lighthouse (Tybee light: black/white bands)
    {
      const L = this.lighthouse; L.position.set(17, 0, -20); L.scale.setScalar(0.85);
      for (let i = 0; i < 5; i++) {
        const seg = mesh(new THREE.CylinderGeometry(2.5 - i * 0.22, 2.72 - i * 0.22, 3.6, 18),
          i % 2 ? lam("lhBlack", () => ({ color: "#2c2c34" })) : white, 0, 1.8 + i * 3.6, 0);
        L.add(seg);
      }
      L.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.9, 14), glass, 0, 19.4, 0));
      const cap = mesh(new THREE.ConeGeometry(2.1, 1.8, 14), lam("lhCap", () => ({ color: "#2c2c34" })), 0, 21.2, 0);
      L.add(cap);
      L.add(mesh(boxGeo(V(-2.6, 0, -2.2), V(2.6, 3.2, 2.2), 0), cream, 4.6, 0, 0));
      R.add(L);
    }
    // beach umbrellas + towels
    for (const [x, z, col] of [[-10, 4, "#e2453c"], [8, 2, "#3e7d86"], [16, 9, "#e8b93a"], [-18, 9, "#7b5ac9"]] as const) {
      const U = new THREE.Group(); U.position.set(x, 0, z); U.rotation.z = 0.14; U.visible=false;
      U.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), wood, 0, 1.3, 0));
      U.add(mesh(new THREE.ConeGeometry(1.9, 0.7, 12), lam("umb" + col, () => ({ color: col })), 0, 2.7, 0));
      R.add(U);
      const towel = mesh(boxGeo(V(-0.8, 0, -1.6), V(0.8, 0.05, 1.6), 0), lam("towel" + col, () => ({ color: col })), x + 1.8, 0.03, z + 0.6);
      towel.rotation.y = 0.4; towel.visible=false; R.add(towel);
    }
    // analogy pond: murky disc + muddy rim + reeds
    {
      const pondM = mesh(new THREE.CircleGeometry(3.9, 30), lam("pondWater", () => ({ color: "#7fb069" })), POND_AT[0], 0.3, POND_AT[2]);
      pondM.rotation.x = -Math.PI / 2; pondM.visible=false; R.add(pondM);
      const rim = mesh(new THREE.TorusGeometry(3.9, 0.45, 8, 32), lam("pondMud", () => ({ color: "#7a5c38" })), POND_AT[0], 0.22, POND_AT[2]);
      rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1, 0.5); rim.visible=false; R.add(rim);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const reed = mesh(new THREE.ConeGeometry(0.16, 1.5, 6), lam("reed", () => ({ color: "#5e8c46" })),
          POND_AT[0] + Math.cos(a) * 4.4, 0.75, POND_AT[2] + Math.sin(a) * 4.4);
        reed.rotation.z = Math.cos(a) * 0.16; reed.visible=false; R.add(reed);
      }
    }
    // search boats (two) with cabin + mast
    for (const [x, z, yaw] of [[-8, 30, 0.35], [20, 40, -0.3]] as const) {
      const Bt = new THREE.Group(); Bt.position.set(x, 0, z); Bt.rotation.y = yaw;
      const hull = mesh(boxGeo(V(-4.4, -0.7, -1.5), V(4.4, 0.8, 1.5), 0), lam("hullGrey", () => ({ color: "#7e8894" })));
      const bow = mesh(new THREE.ConeGeometry(1.5, 3, 4), lam("hullGrey", () => ({ color: "#7e8894" })), 5.6, 0.05, 0);
      bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 0.55);
      const cabin = mesh(boxGeo(V(-2.6, 0.8, -1.15), V(0.4, 2.5, 1.15), 0), white);
      const win = mesh(boxGeo(V(-2.45, 1.7, -1.2), V(0.25, 2.3, 1.2), 0), glass);
      const mast = mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 6), wood, 1.8, 3, 0);
      Bt.add(hull, bow, cabin, win, mast);
      Bt.visible = false;
      this.boats.push(Bt); R.add(Bt);
    }
    // search blimp
    {
      const Bl = this.blimp;
      const env = mesh(new THREE.CapsuleGeometry(2.6, 8, 8, 18), lam("blimpSilver", () => ({ color: "#c8ccd2" })));
      env.rotation.z = Math.PI / 2; Bl.add(env);
      const stripe = mesh(new THREE.CylinderGeometry(2.66, 2.66, 1.2, 18, 1, true), lam("usafBlue", () => ({ color: "#2c4a7c" })), -1.5, 0, 0);
      stripe.rotation.z = Math.PI / 2; Bl.add(stripe);
      for (let i = 0; i < 4; i++) {
        const fin = mesh(boxGeo(V(-1.4, 0, -0.08), V(0.8, 2.0, 0.08), 0), lam("blimpSilver", () => ({ color: "#c8ccd2" })), -6.4, 0.5, 0);
        fin.rotation.x = (i * Math.PI) / 2; Bl.add(fin);
      }
      Bl.add(mesh(boxGeo(V(-1.8, -3.6, -0.9), V(1.8, -2.5, 0.9), 0), steelDark));
      Bl.position.set(-14, 24, 44);
      Bl.visible = false;
      R.add(Bl);
    }
    // ---- B-47 Stratojet ----
    {
      const B = this.bomber;
      const fus = mesh(new THREE.CylinderGeometry(1.55, 1.25, 26, 20), steel);
      fus.rotation.z = Math.PI / 2; B.add(fus);
      const nose = mesh(new THREE.SphereGeometry(1.55, 20, 14), steel, 13, 0, 0); nose.scale.set(1.5, 1, 1); B.add(nose);
      const canopy = mesh(new THREE.SphereGeometry(1.05, 18, 12), glass, 11.4, 1.05, 0); canopy.scale.set(1.9, 0.8, 0.95); B.add(canopy);
      const tailCone = mesh(new THREE.CylinderGeometry(1.25, 0.35, 6, 16), steel, -15.5, 0.35, 0);
      tailCone.rotation.z = Math.PI / 2 - 0.12; B.add(tailCone);
      const wing = mesh(boxGeo(V(-3.4, -0.16, -11), V(3.4, 0.16, 11), 0), steel, 0.5, 1.15, 0);
      B.add(wing);
      for (const sgn of [-1, 1]) {
        const tip = mesh(boxGeo(V(-2.2, -0.13, 0), V(2.2, 0.13, 5), 0), steel, -2.6, 1.3, sgn * 12.5);
        tip.rotation.y = sgn * 0.5; B.add(tip);
        for (const [pz, px] of [[4, 2.6], [7.5, 0.6], [10.5, -1.6]] as const) {
          const pod = mesh(new THREE.CylinderGeometry(0.62, 0.55, 4.6, 14), steelDark, px, 0.1, sgn * pz);
          pod.rotation.z = Math.PI / 2; B.add(pod);
          const intake = mesh(new THREE.CircleGeometry(0.5, 14), lam("intake", () => ({ color: "#22262c" })), px + 2.32, 0.1, sgn * pz);
          intake.rotation.y = Math.PI / 2; B.add(intake);
        }
      }
      const fin = mesh(boxGeo(V(-3.2, 0, -0.16), V(1.6, 4.6, 0.16), 0), steel, -16.5, 1.2, 0);
      fin.rotation.z = 0.35; B.add(fin);
      const stab = mesh(boxGeo(V(-1.5, -0.12, -5.5), V(1.5, 0.12, 5.5), 0), steel, -17.5, 3.4, 0);
      B.add(stab);
      const stripe = mesh(new THREE.CylinderGeometry(1.58, 1.58, 1.1, 20, 1, true), lam("usafBlue", () => ({ color: "#2c4a7c" })), -8, 0, 0);
      stripe.rotation.z = Math.PI / 2; B.add(stripe);
      for (const sgn of [-1, 1]) {
        const door = mesh(boxGeo(V(-3.6, -0.08, 0), V(3.6, 0.08, 1.5), 0), steelDark, 1, -1.5, sgn * 0.75);
        B.add(door); this.bayDoors.push(door);
      }
      this.warnLight = mesh(new THREE.SphereGeometry(0.34, 12, 10),
        new THREE.MeshBasicMaterial({ color: "#ff3b30" }), 9.2, 1.9, -1.2);
      this.warnLight.visible = false;
      B.add(this.warnLight);
      B.position.set(-26, 30, 0);
      R.add(B);
    }
    // ---- F-86 Sabre fighter ----
    {
      const F = this.fighter;
      const fus = mesh(new THREE.CylinderGeometry(0.95, 0.7, 11, 16), steel);
      fus.rotation.z = Math.PI / 2; F.add(fus);
      const nose = mesh(new THREE.SphereGeometry(0.95, 16, 12), steel, 5.5, 0, 0); nose.scale.set(1.2, 1, 1); F.add(nose);
      const intake = mesh(new THREE.CircleGeometry(0.62, 16), lam("intake", () => ({ color: "#22262c" })), 6.55, 0, 0);
      intake.rotation.y = Math.PI / 2; F.add(intake);
      const canopy = mesh(new THREE.SphereGeometry(0.72, 16, 12), glass, 3.4, 0.75, 0); canopy.scale.set(1.8, 0.8, 0.9); F.add(canopy);
      const wing = mesh(boxGeo(V(-2.0, -0.12, -5.6), V(2.0, 0.12, 5.6), 0), steel, -0.4, -0.25, 0);
      F.add(wing);
      const fin = mesh(boxGeo(V(-2.0, 0, -0.12), V(0.9, 2.7, 0.12), 0), lam("sabreRed", () => ({ color: "#c0353a" })), -5.2, 0.6, 0);
      fin.rotation.z = 0.4; F.add(fin);
      const stab = mesh(boxGeo(V(-1.0, -0.1, -3.2), V(1.0, 0.1, 3.2), 0), steel, -5.6, 1.6, 0);
      F.add(stab);
      F.visible = false;
      R.add(F);
    }
    // ---- Mark 15 bomb ----
    {
      const M = this.bomb;
      const body = mesh(new THREE.CapsuleGeometry(1.05, 3.4, 8, 18), olive);
      body.rotation.z = Math.PI / 2; M.add(body);
      const band = mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.7, 18, 1, true), yellow, 1.4, 0, 0);
      band.rotation.z = Math.PI / 2; M.add(band);
      for (let i = 0; i < 4; i++) {
        const fin = mesh(boxGeo(V(-1.1, 0, -0.07), V(0.5, 1.5, 0.07), 0), olive, -2.9, 0.4, 0);
        fin.rotation.x = (i * Math.PI) / 2; M.add(fin);
      }
      R.add(M);
    }

    // ---- Zond 5 props ----
    {
      const moonM=new THREE.MeshBasicMaterial({color:"#e9e4d8"}); const craterM2=new THREE.MeshBasicMaterial({color:"#c9c2b2"});
      const mm=mesh(new THREE.SphereGeometry(11,28,20),moonM); this.moon.add(mm);
      for(const [x,y,r] of [[-4,3,2.2],[3,5,1.6],[5,-2,2.6],[-2,-5,1.8],[0,0,1.2]] as const){
        const c=mesh(new THREE.CircleGeometry(r,18),craterM2,x,y,10.4); this.moon.add(c);
      }
      R.add(this.moon);
      const em=mesh(new THREE.SphereGeometry(6,24,18),new THREE.MeshBasicMaterial({color:"#3e7fd2"})); this.earth.add(em);
      for(const [x,y,r] of [[-2,1.5,2],[2.5,-1,1.7],[0.5,3,1.3]] as const){
        const c=mesh(new THREE.CircleGeometry(r,16),new THREE.MeshBasicMaterial({color:"#5e9b4a"}),x,y,5.7); this.earth.add(c);
      }
      R.add(this.earth);
      // capsule: sphere + cone + antenna + window
      const capBody=mesh(new THREE.SphereGeometry(2.6,24,18),steel); this.capsule.add(capBody);
      const capTop=mesh(new THREE.CylinderGeometry(1.1,2.0,2.2,18),steelDark,0,2.8,0); this.capsule.add(capTop);
      const win2=mesh(new THREE.CircleGeometry(0.75,18),glass,0,0.7,2.55); this.capsule.add(win2);
      const ant=mesh(new THREE.CylinderGeometry(0.06,0.06,3.4,6),steelDark,1.8,3.6,0); ant.rotation.z=-0.5; this.capsule.add(ant);
      const dish=mesh(new THREE.ConeGeometry(1.1,0.7,16),white,2.7,5.1,0); dish.rotation.z=-0.9; this.capsule.add(dish);
      const band2=mesh(new THREE.CylinderGeometry(2.64,2.64,0.8,24,1,true),lam("sovRed",()=>({color:"#c0353a"})),0,-1.2,0); this.capsule.add(band2);
      R.add(this.capsule);
      // parachute
      const canopy2=mesh(new THREE.SphereGeometry(4.2,20,10,0,Math.PI*2,0,Math.PI/2),lam("chuteOrange",()=>({color:"#e8732c"})),0,5.5,0);
      canopy2.scale.y=0.55; this.chute.add(canopy2);
      for(const a of [0,1.57,3.14,4.71]){const line=mesh(new THREE.CylinderGeometry(0.04,0.04,5.6,4),steelDark,Math.cos(a)*2,2.8,Math.sin(a)*2);line.rotation.z=Math.cos(a)*0.65;line.rotation.x=-Math.sin(a)*0.65;this.chute.add(line);}
      this.chute.visible=false; R.add(this.chute);
      // Proton rocket
      const core=mesh(new THREE.CylinderGeometry(1.7,1.9,26,18),white,0,13,0); this.rocket.add(core);
      const nose2=mesh(new THREE.ConeGeometry(1.7,5,18),lam("sovRed",()=>({color:"#c0353a"})),0,28.5,0); this.rocket.add(nose2);
      for(let i=0;i<6;i++){const a=i/6*Math.PI*2;const bst=mesh(new THREE.CylinderGeometry(0.85,1.0,13,12),steel,Math.cos(a)*2.6,6.5,Math.sin(a)*2.6);this.rocket.add(bst);
        const tip=mesh(new THREE.ConeGeometry(0.85,2.4,12),steelDark,Math.cos(a)*2.6,14.2,Math.sin(a)*2.6);this.rocket.add(tip);}
      const stripe2=mesh(new THREE.CylinderGeometry(1.74,1.74,2.2,18,1,true),lam("sovRed",()=>({color:"#c0353a"})),0,20,0); this.rocket.add(stripe2);
      this.flame=mesh(new THREE.ConeGeometry(2.4,9,16),new THREE.MeshBasicMaterial({color:"#ffb03a"}),0,-4.5,0);
      this.flame.rotation.x=Math.PI; this.flame.visible=false; this.rocket.add(this.flame);
      // launch tower
      const tower=mesh(boxGeo(V(-0.4,0,-0.4),V(0.4,24,0.4),0),steelDark,5.5,12,0); this.rocket.add(tower);
      for(let i=0;i<5;i++){const arm=mesh(boxGeo(V(0,-0.18,-0.18),V(4.2,0.18,0.18),0),steelDark,1.2,4+i*5,0);this.rocket.add(arm);}
      R.add(this.rocket);
      // tortoises x2
      for(let k=0;k<2;k++){
        const T=new THREE.Group();
        const shell=mesh(new THREE.SphereGeometry(1.35,20,14),lam("shell"+k,()=>({color:k?"#7d8c46":"#8c9a52"})),0,0.75,0);
        shell.scale.set(1.25,0.62,1); T.add(shell);
        const rim2=mesh(new THREE.TorusGeometry(1.32,0.22,8,22),lam("shellRim",()=>({color:"#c9b078"})),0,0.55,0);
        rim2.rotation.x=Math.PI/2; rim2.scale.set(1.25,1,0.6); T.add(rim2);
        for(const [x,z,r] of [[-0.6,0,0.5],[0.5,0.4,0.42],[0.4,-0.5,0.42]] as const){
          const spot=mesh(new THREE.CircleGeometry(r,12),lam("shellSpot",()=>({color:"#5e6b34"})),x,1.52,z); spot.rotation.x=-Math.PI/2; T.add(spot);
        }
        const head=mesh(new THREE.SphereGeometry(0.48,14,10),lam("tortSkin",()=>({color:"#a8b878"})),1.85,0.65,0); T.add(head);
        for(const dz of [-0.22,0.22]){const eye=mesh(new THREE.SphereGeometry(0.09,8,8),lam("eyeBlk",()=>({color:"#1c1c22"})),2.22,0.85,dz);T.add(eye);}
        for(const [x,z] of [[-1.1,-0.95],[-1.1,0.95],[1.05,-0.95],[1.05,0.95]] as const){
          const leg=mesh(new THREE.CylinderGeometry(0.3,0.36,0.7,10),lam("tortSkin",()=>({color:"#a8b878"})),x,0.35,z); T.add(leg);
        }
        this.torts.push(T); R.add(T);
      }
      // lettuce pile
      for(let i=0;i<7;i++){const leaf=mesh(new THREE.SphereGeometry(0.55,10,8),lam("lettuce",()=>({color:"#7fc24e"})),((i*37)%10)/5-1,0.3,((i*53)%10)/5-1);leaf.scale.y=0.45;this.lettuce.add(leaf);}
      this.lettuce.visible=false; R.add(this.lettuce);
      // bowl analogy at PARK
      this.bowl.position.set(POND_AT[0],0,POND_AT[2]+7);
      const bowlM=mesh(new THREE.CylinderGeometry(3.6,1.6,1.7,26,1,true),lam("bowlBlue",()=>({color:"#3e7d86"})),0,1.15,0);
      (bowlM.material as THREE.Material).side=THREE.DoubleSide; this.bowl.add(bowlM);
      const bowlIn=mesh(new THREE.CircleGeometry(3.55,26),lam("bowlIn",()=>({color:"#bfe3f2"})),0,1.95,0); bowlIn.rotation.x=-Math.PI/2; this.bowl.add(bowlIn);
      const base=mesh(new THREE.CylinderGeometry(1.7,1.9,0.4,20),lam("bowlBlue",()=>({color:"#3e7d86"})),0,0.2,0); this.bowl.add(base);
      this.ball=mesh(new THREE.SphereGeometry(0.62,16,12),lam("ballRed",()=>({color:"#e2453c"})),0,2.4,0); this.bowl.add(this.ball);
      this.bowl.visible=false; R.add(this.bowl);
      // stars
      for(let i=0;i<90;i++){
        const a=(i*137.5)%360*Math.PI/180, y=18+((i*53)%70), d=260+((i*31)%120);
        const st=mesh(new THREE.SphereGeometry(0.7,6,6),new THREE.MeshBasicMaterial({color:"#ffffff"}),Math.cos(a)*d,y,Math.sin(a)*d);
        st.castShadow=false; this.stars.add(st);
      }
      R.add(this.stars);
    }

    // ---- Eastland steamboat ----
    {
      const B=this.boat;
      const hullM=lam("eastHull",()=>({color:"#23242c"}));
      const whiteM=lam("eastWhite",()=>({color:"#f7f2e4"}));
      const trimM=lam("eastTrim",()=>({color:"#8c3b4a"}));
      const deckM=lam("eastDeck",()=>({map:planksHD()}));
      const darkM=lam("eastDark",()=>({color:"#2c2c34"}));
      const hull=mesh(boxGeo(V(-21,-1.2,-4.2),V(17,2.6,4.2),0),hullM); B.add(hull);
      const bow=mesh(new THREE.ConeGeometry(4.2,9,4),hullM,21.5,0.7,0);
      bow.rotation.z=-Math.PI/2; bow.rotation.y=Math.PI/4; bow.scale.set(1,1,0.62); B.add(bow);
      const stern=mesh(boxGeo(V(-23,-0.6,-3.6),V(-21,2.6,3.6),0),hullM); B.add(stern);
      // decks + cabins
      const deck1=mesh(boxGeo(V(-20,2.6,-4.6),V(18,3.05,4.6),0),deckM); B.add(deck1);
      const cab1=mesh(boxGeo(V(-18,3.05,-3.4),V(14,5.5,3.4),0),whiteM); B.add(cab1);
      const win1=mesh(boxGeo(V(-17.6,4.15,3.4),V(13.6,5.05,3.52),0),glass); B.add(win1);
      const win1b=mesh(boxGeo(V(-17.6,4.15,-3.52),V(13.6,5.05,-3.4),0),glass); B.add(win1b);
      const deck2=mesh(boxGeo(V(-19,5.5,-4.3),V(16,5.9,4.3),0),deckM); B.add(deck2);
      const cab2=mesh(boxGeo(V(-16,5.9,-2.9),V(11,8.1,2.9),0),whiteM); B.add(cab2);
      const win2=mesh(boxGeo(V(-15.6,6.9,2.9),V(10.6,7.7,3.02),0),glass); B.add(win2);
      const deck3=mesh(boxGeo(V(-17.5,8.1,-3.9),V(14,8.45,3.9),0),deckM); B.add(deck3);
      const pilot=mesh(boxGeo(V(8,8.45,-2),V(13,11,2),0),whiteM); B.add(pilot);
      const pilotWin=mesh(boxGeo(V(8.4,9.7,2),V(12.6,10.6,2.12),0),glass); B.add(pilotWin);
      const pilotRoof=mesh(boxGeo(V(7.6,11,-2.4),V(13.4,11.35,2.4),0),trimM); B.add(pilotRoof);
      // single funnel (Bader) + fore/aft masts
      {
        const stack=mesh(new THREE.CylinderGeometry(1.15,1.35,10.5,16),darkM,2.5,12.5,0); B.add(stack);
        const crown=mesh(new THREE.CylinderGeometry(1.65,1.25,1.5,16,1,true),darkM,2.5,18.2,0); B.add(crown);
        const band=mesh(new THREE.CylinderGeometry(1.22,1.22,0.8,16,1,true),trimM,2.5,16.4,0); B.add(band);
        for(const mx of [13,-13]){
          B.add(mesh(new THREE.CylinderGeometry(0.14,0.2,17,8),darkM,mx,15,0));
          B.add(mesh(boxGeo(V(-2.2,-0.09,-0.09),V(2.2,0.09,0.09),0),darkM,mx,20.5,0));
        }
      }
      // paddle wheels + housings
      for(const dz of [-5.4,5.4]){
        
        const W=new THREE.Group(); W.position.set(-3,3.4,dz+(dz>0?0.85:-0.85));
        const rim=mesh(new THREE.TorusGeometry(3.1,0.28,8,24),trimM); W.add(rim);
        for(let i=0;i<8;i++){const sp=mesh(boxGeo(V(-3.1,-0.22,-0.18),V(3.1,0.22,0.18),0),wood); sp.rotation.z=i*Math.PI/8; W.add(sp);}
        const hub=mesh(new THREE.CylinderGeometry(0.55,0.55,0.7,12),darkM); hub.rotation.x=Math.PI/2; W.add(hub);
        this.wheels.push(W); B.add(W);
      }
      // rails on hurricane deck
      for(let x=-17;x<=13.5;x+=2.2){
        B.add(mesh(new THREE.CylinderGeometry(0.06,0.06,1.05,6),darkM,x,8.95,3.8));
        B.add(mesh(new THREE.CylinderGeometry(0.06,0.06,1.05,6),darkM,x,8.95,-3.8));
      }
      B.add(mesh(boxGeo(V(-17.5,9.42,3.74),V(14,9.55,3.86),0),darkM));
      B.add(mesh(boxGeo(V(-17.5,9.42,-3.86),V(14,9.55,-3.74),0),darkM));
      // many lifeboats + rafts piled on top deck (1915 Seamen's Act)
      for(const lz of [-2.2,2.2]) for(let li=0;li<5;li++){
        const lb=new THREE.Group(); lb.position.set(-14+li*6.4,9.0,lz);
        lb.add(mesh(boxGeo(V(-2.7,-0.35,-0.9),V(2.7,0.45,0.9),0),whiteM));
        lb.add(mesh(boxGeo(V(-2.7,0.45,-0.9),V(2.7,0.62,0.9),0),trimM));
        const lbBow=mesh(new THREE.ConeGeometry(0.9,1.6,4),whiteM,3.4,0.05,0);
        lbBow.rotation.z=-Math.PI/2; lbBow.rotation.y=Math.PI/4; lbBow.scale.set(1,1,0.55); lb.add(lbBow);
        B.add(lb);
        const raft=mesh(boxGeo(V(-2.2,0,-0.8),V(2.2,0.35,0.8),0),lam("raftWood",()=>({color:"#c9a86a"})),-14+li*6.4,10.15,lz);
        B.add(raft);
      }
      // flag staff + plain ensign (no text)
      B.add(mesh(new THREE.CylinderGeometry(0.07,0.07,6,6),wood,-19,11,0));
      const flag=mesh(boxGeo(V(0,-0.75,-0.04),V(2.6,0.75,0.04),0),lam("ensign",()=>({color:"#2c4a7c"})),-19,13.2,0);
      B.add(flag);
      B.traverse(o=>{o.frustumCulled=false;});
      R.add(B);
      // fire cones + steam/smoke puffs (posed in update)
      for(let i=0;i<9;i++){
        const cone=mesh(new THREE.ConeGeometry(1.5+((i*37)%10)/6,5+((i*53)%10)/2.2,10),
          new THREE.MeshBasicMaterial({color:i%2?"#ff8a2c":"#ffb03a"}),-8+i*2.1,10.5,((i*29)%5)-2);
        cone.castShadow=false; cone.layers.set(NOINK); this.fire.add(cone);
      }
      this.fire.visible=false; R.add(this.fire);
      for(let i=0;i<14;i++){
        const puff=mesh(new THREE.SphereGeometry(1.6+((i*41)%10)/5,12,10),
          new THREE.MeshBasicMaterial({color:"#f4f1ea",transparent:true,opacity:0.25}),0,14,0);
        puff.castShadow=false; puff.visible=false; puff.layers.set(NOINK); this.steamPuffs.push(puff); R.add(puff);
      }
      for(let i=0;i<10;i++){
        const sm=mesh(new THREE.SphereGeometry(2+((i*31)%10)/4,12,10),
          new THREE.MeshBasicMaterial({color:"#8a8494",transparent:true,opacity:0.13}),0,16,0);
        sm.castShadow=false; sm.visible=false; sm.layers.set(NOINK); this.smoke.push(sm); R.add(sm);
      }
    }

    // ---- Richard Montgomery cargo: cotton bales, oil barrels, shell crates, gold crates ----
    {
      const G=this.cargo;
      const cottonM=lam("cottonBale",()=>({color:"#9a8a5e"}));
      const strapM=lam("baleStrap",()=>({color:"#8c6a4a"}));
      const oilM=lam("oilBarrel",()=>({color:"#3d5a6b"}));
      const crateM=lam("shellCrate",()=>({color:"#7d8c46"}));
      const goldM=new THREE.MeshBasicMaterial({color:"#6b6f4a"});
      for(let i=0;i<14;i++){
        const x=-15+(i%7)*4.6, y=9.0+Math.floor(i/7)*1.5, z=(i%2?2.1:-2.1);
        G.add(mesh(boxGeo(V(-1.9,-0.65,-1.1),V(1.9,0.65,1.1),0),cottonM,x,y,z));
        G.add(mesh(boxGeo(V(-0.18,-0.68,-1.14),V(0.18,0.68,1.14),0),strapM,x,y,z));
      }
      for(let i=0;i<8;i++){
        const x=-13+i*3.8;
        G.add(mesh(new THREE.CylinderGeometry(0.75,0.75,1.9,14),oilM,x,9.0,-3.3));
        G.add(mesh(boxGeo(V(-1.1,-0.7,-0.9),V(1.1,0.7,0.9),0),crateM,x+1.6,9.0,3.3));
      }
      for(let i=0;i<5;i++){
        G.add(mesh(boxGeo(V(-1.0,-0.55,-0.8),V(1.0,0.55,0.8),0),lam("goldCrate",()=>({color:"#7d6a42"})),-8+i*4.2,11.2,0));
        G.add(mesh(boxGeo(V(-0.85,0.55,-0.3),V(0.85,0.95,0.3),0),goldM,-8+i*4.2,11.2,0));
      }
      G.traverse(o=>{o.frustumCulled=false;});
      this.boat.add(G);
      // falling gold bars + burning cotton (posed in update, world space)
      for(let i=0;i<26;i++){
        const bar=mesh(boxGeo(V(-0.85,-0.22,-0.32),V(0.85,0.22,0.32),0),goldM,0,20,0);
        bar.castShadow=false; bar.visible=false; this.goldBars.push(bar); R.add(bar);
      }
      for(let i=0;i<20;i++){
        const bale=mesh(boxGeo(V(-1.1,-0.5,-0.7),V(1.1,0.5,0.7),0),
          new THREE.MeshBasicMaterial({color:i%2?"#ffb03a":"#f2ead8"}),0,20,0);
        bale.castShadow=false; bale.visible=false; this.cottonRain.push(bale); R.add(bale);
      }
    }
    // ---- boiler close-up group (shot 4, on dock at z=8) ----
    {
      const G=this.boiler; G.position.set(0,0,8);
      const iron=twoTone(new THREE.MeshPhongMaterial({color:"#6e767e",specular:"#a8b0b8",shininess:40}),0.15);
      const ironD=lam("boilerDark",()=>({color:"#3d444c"}));
      for(const dz of [-2.6,0,2.6]){
        const cyl=mesh(new THREE.CylinderGeometry(1.45,1.45,10,20),iron,0,1.9,dz);
        cyl.rotation.z=Math.PI/2; G.add(cyl);
        const cap=mesh(new THREE.SphereGeometry(1.45,18,12),ironD,5,1.9,dz); cap.scale.x=0.45; G.add(cap);
        for(const bx of [-3.6,-1.2,1.2,3.6]){
          const band=mesh(new THREE.TorusGeometry(1.47,0.09,8,24),ironD,bx,1.9,dz);
          band.rotation.y=Math.PI/2; G.add(band);
        }
      }
      // patch plate + rivets on front boiler
      const patch=mesh(boxGeo(V(-1.7,-1.05,0),V(1.7,1.05,0.16),0),lam("patchPlate",()=>({color:"#9aa2ab"})),0.4,1.95,4.02);
      G.add(patch);
      for(let i=0;i<8;i++){
        const riv=mesh(new THREE.SphereGeometry(0.13,8,8),ironD,-1.1+(i%4)*1.0,1.25+Math.floor(i/4)*1.4,4.2);
        G.add(riv);
      }
      // steam leak jet origin marker pipes + gauge
      const pipe=mesh(new THREE.CylinderGeometry(0.28,0.28,3.2,10),iron,3.8,4.4,0); G.add(pipe);
      const gauge=mesh(new THREE.CylinderGeometry(0.62,0.62,0.22,18),lam("gaugeFace",()=>({color:"#f7f2e4"})),3.8,6.2,0.4);
      gauge.rotation.x=Math.PI/2.4; G.add(gauge);
      const needle=mesh(boxGeo(V(-0.05,0,0),V(0.05,0.5,0.06),0),lam("needleRed",()=>({color:"#c0353a"})),3.8,6.25,0.72);
      needle.rotation.z=-0.9; G.add(needle);
      // brick base
      G.add(mesh(boxGeo(V(-5.6,0,-4.4),V(5.6,0.75,4.4),0),lam("boilerBrick",()=>({color:"#9a5a48"}))));
      G.visible=false; R.add(G);
    }
    // ---- bookcase analogy (park): every book on the TOP shelf, then it tips ----
    {
      const G=this.kettle; G.position.set(0,0,-12); G.rotation.y=0;
      const frameM=lam("caseWood",()=>({map:planksHD()}));
      const darkW=lam("caseDark",()=>({color:"#6e4e30"}));
      // narrow bookcase: sides, back, 4 shelves (pivot at base for tipping)
      for(const sx of [-2.2,2.2]) G.add(mesh(boxGeo(V(sx-0.16,0,-0.75),V(sx+0.16,7.2,0.75),0),frameM));
      G.add(mesh(boxGeo(V(-2.36,0,-0.92),V(2.36,7.2,-0.72),0),darkW));
      G.add(mesh(boxGeo(V(-2.36,7.05,-0.85),V(2.36,7.35,0.85),0),frameM));
      G.add(mesh(boxGeo(V(-2.36,-0.05,-0.85),V(2.36,0.28,0.85),0),frameM));
      const shelfY=[1.9,3.7,5.5];
      for(const y of shelfY) G.add(mesh(boxGeo(V(-2.2,y,-0.72),V(2.2,y+0.18,0.72),0),frameM));
      // books: ALL on top shelf (5.68..), lower shelves empty; a few leaning
      const cols=["#f2ead8","#e8dcc2","#f7f2e4","#e8b93a","#f2ead8","#d9c9a8","#f2ead8","#e8732c"];
      let bx2=-1.95;
      for(let i=0;i<13;i++){
        const w=0.26+((i*37)%10)/38, h=1.05+((i*53)%10)/16;
        const bk=mesh(boxGeo(V(-w/2,0,-0.5),V(w/2,h,0.5),0),new THREE.MeshBasicMaterial({color:cols[i%8]}),bx2+w/2,5.68,0);
        if(i>=11) bk.rotation.z=-0.38;
        G.add(bk); bx2+=w+0.045;
      }
      // second row stacked flat on top of the case
      for(let i=0;i<4;i++){
        const bk=mesh(boxGeo(V(-0.85,0,-0.55),V(0.85,0.3,0.55),0),new THREE.MeshBasicMaterial({color:cols[(i+3)%8]}),-0.9+i*0.55,7.35+i*0.31,0);
        bk.rotation.y=(i-1.5)*0.16; G.add(bk);
      }
      // one lonely book on the bottom shelf for contrast
      G.add(mesh(boxGeo(V(-0.16,0,-0.5),V(0.16,1.1,0.5),0),lam("bookLow",()=>({color:"#8a8494"})),-1.7,0.28,0));
      for(let i=0;i<8;i++){
        const puff=mesh(new THREE.SphereGeometry(0.42,10,8),
          new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0.8}),0,8,0);
        puff.castShadow=false; puff.visible=false; this.kettleSteam.push(puff); G.add(puff);
      }
      G.visible=false; R.add(G);
    }
    // ---- memorial wreath + flowers (bank) ----
    {
      const G=this.memorial; G.position.set(0,0,-15);
      const wreath=mesh(new THREE.TorusGeometry(1.35,0.34,10,26),lam("wreathGreen",()=>({color:"#3f6b3a"})),0,1.7,0);
      G.add(wreath);
      const cols=["#e2453c","#f4f1ea","#e8b93a","#c25a7a"];
      for(let i=0;i<16;i++){
        const a=i/16*Math.PI*2;
        G.add(mesh(new THREE.SphereGeometry(0.24,10,8),lam("memFl"+(i%4),()=>({color:cols[i%4]})),
          Math.cos(a)*1.35,1.7+Math.sin(a)*1.35,0.34));
      }
      G.add(mesh(new THREE.CylinderGeometry(0.09,0.09,1.6,8),wood,0,0.55,-0.2));
      for(let i=0;i<12;i++){
        G.add(mesh(new THREE.SphereGeometry(0.3,10,8),lam("memFl"+(i%4),()=>({color:cols[i%4]})),
          -3.4+i*0.62,0.32,0.9+((i*29)%3)*0.35));
      }
      G.visible=false; R.add(G);
    }
    // ---- inquiry table ----
    {
      const G=this.inquiry; G.position.set(0,0,-16);
      G.add(mesh(boxGeo(V(-4.2,1.0,-1.3),V(4.2,1.24,1.3),0),lam("inqTable",()=>({map:planksHD()}))));
      for(const [lx,lz] of [[-3.8,-1],[3.8,-1],[-3.8,1],[3.8,1]] as const)
        G.add(mesh(boxGeo(V(lx-0.14,0,lz-0.14),V(lx+0.14,1.0,lz+0.14),0),wood));
      for(let i=0;i<5;i++){
        const paper=mesh(boxGeo(V(-0.85,0,-0.6),V(0.85,0.05,0.6),0),lam("paperW",()=>({color:"#f7f2e4"})),-2.8+i*1.45,1.3,((i*37)%3-1)*0.3);
        paper.rotation.y=(i-2)*0.22; G.add(paper);
      }
      G.visible=false; R.add(G);
    }

    // ---- Statue of Liberty + freight cars (Bader) ----
    {
      const G=this.statue; G.position.set(9,0,-20); G.scale.setScalar(1.25); G.rotation.y=-0.35;
      const teal=lam("libertyTeal",()=>({color:"#4fae9b"}));
      const tealD=lam("libertyTealD",()=>({color:"#3a8a7a"}));
      const stone=lam("libertyStone",()=>({color:"#c9b896"}));
      G.add(mesh(boxGeo(V(-3.4,0,-3.4),V(3.4,2.2,3.4),0),stone));
      G.add(mesh(boxGeo(V(-2.4,2.2,-2.4),V(2.4,5.2,2.4),0),stone));
      G.add(mesh(new THREE.CylinderGeometry(1.15,2.15,7.5,14),teal,0,8.9,0));
      G.add(mesh(new THREE.CylinderGeometry(0.95,1.2,2.6,14),tealD,0,13.6,0));
      G.add(mesh(new THREE.SphereGeometry(0.85,16,12),teal,0,15.7,0));
      for(let i=0;i<7;i++){const a=(i/6-0.5)*1.9;
        const spike=mesh(new THREE.ConeGeometry(0.16,1.5,6),tealD,Math.sin(a)*0.85,16.7,Math.cos(a)*0.3-0.15);
        spike.rotation.z=-Math.sin(a)*0.7; G.add(spike);}
      const arm=mesh(new THREE.CylinderGeometry(0.34,0.42,4.6,10),teal,2.0,15.6,0);
      arm.rotation.z=-0.62; G.add(arm);
      const armL=mesh(new THREE.CylinderGeometry(0.32,0.4,3.4,10),tealD,-1.5,12.9,0.4);
      armL.rotation.z=0.55; G.add(armL);
      G.add(mesh(boxGeo(V(-2.5,11.2,0.1),V(-1.5,12.7,0.55),0),tealD));
      G.add(mesh(new THREE.CylinderGeometry(0.62,0.3,0.8,12),lam("torchGold",()=>({color:"#e8b93a"})),3.35,17.9,0));
      this.torchFlame=mesh(new THREE.ConeGeometry(0.55,1.7,12),new THREE.MeshBasicMaterial({color:"#ffb03a"}),3.35,19.1,0);
      this.torchFlame.castShadow=false; G.add(this.torchFlame);
      G.traverse(o=>{o.frustumCulled=false;}); R.add(G);
      const F=this.freight;
      const cols=["#8c4a3a","#6e5638","#5a6b4a","#7a3b4a","#8c4a3a","#6e5638"];
      for(let i=0;i<6;i++){
        const car=new THREE.Group(); car.position.set(-20+i*8.2,0,16);
        car.add(mesh(boxGeo(V(-3.6,1.1,-1.5),V(3.6,4.1,1.5),0),lam("freight"+i,()=>({color:cols[i]}))));
        car.add(mesh(boxGeo(V(-3.8,4.1,-1.65),V(3.8,4.45,1.65),0),lam("freightRoof",()=>({color:"#4a3a30"}))));
        car.add(mesh(boxGeo(V(-1.1,1.5,1.5),V(1.1,3.7,1.62),0),lam("freightDoor",()=>({color:"#3d2f28"}))));
        for(const wx of [-2.6,2.6]) for(const wz of [-1.2,1.2]){
          const wheel=mesh(new THREE.CylinderGeometry(0.55,0.55,0.3,12),lam("wheelDark",()=>({color:"#2c2c34"})),wx,0.55,wz);
          wheel.rotation.x=Math.PI/2; car.add(wheel);}
        F.add(car);
      }
      F.add(mesh(boxGeo(V(-27,-0.2,10.5),V(27,0.35,20),0),lam("pierPlanks",()=>({map:planksHD()}))));
      F.add(mesh(boxGeo(V(-28,-0.4,10),V(28,0.35,24),0),lam("dockStone",()=>({color:"#9a8a72"}))));
      for(const rz of [14.8,17.2]) F.add(mesh(boxGeo(V(-26,0.12,rz-0.09),V(26,0.3,rz+0.09),0),lam("railSteel",()=>({color:"#8a929c"}))));
      F.traverse(o=>{o.frustumCulled=false;}); R.add(F);
    }
    // ---- Bader reef: coral + fish around the wreck (shots 8-9) ----
    {
      const G=this.reef;
      // underwater tank: sand floor above grass + teal back wall covering town
      G.add(mesh(boxGeo(V(-85,-0.1,-18),V(85,0.25,72),0),lam("reefSand",()=>({color:"#cbb98a"}))));
      const backWall=mesh(boxGeo(V(-85,0,-19),V(85,44,-18),0),new THREE.MeshBasicMaterial({color:"#2e6b7a"}));
      backWall.castShadow=false; backWall.layers.set(NOINK); G.add(backWall);
      const cols=["#e8732c","#c25a7a","#e8b93a","#7b5ac9","#e2453c","#3e9b8a"];
      for(let i=0;i<34;i++){
        const x=-20+((i*61)%400)/10, z=2+((i*37)%120)/10;
        const c=mesh(new THREE.ConeGeometry(0.5+((i*29)%10)/14,1.2+((i*41)%10)/6,7),
          lam("coral"+(i%6),()=>({color:cols[i%6]})),x,1.0,z+4);
        c.rotation.z=((i*17)%40)/100-0.2; G.add(c);
        const ball=mesh(new THREE.SphereGeometry(0.42+((i*23)%10)/22,10,8),
          lam("coralB"+(i%6),()=>({color:cols[(i+3)%6]})),x+0.8,0.55,z+4.6);
        ball.scale.y=0.65; G.add(ball);
      }
      for(let i=0;i<22;i++){
        const f=mesh(new THREE.ConeGeometry(0.32,1.15,8),
          lam("fish"+(i%6),()=>({color:cols[i%6]})),0,0,0);
        f.rotation.z=-Math.PI/2; f.castShadow=false; this.fish.push(f); G.add(f);
      }
      G.visible=false; R.add(G);
      // diver safe prop (shot 8): steel box + dial, raised beside wreck
      const S=this.safe;
      S.add(mesh(boxGeo(V(-1.1,-1.1,-0.8),V(1.1,1.1,0.8),0),lam("safeSteel",()=>({color:"#4a5568"}))));
      S.add(mesh(boxGeo(V(-0.9,-0.9,0.8),V(0.9,0.9,0.95),0),lam("safeDoor",()=>({color:"#6e7a8a"}))));
      const dial=mesh(new THREE.CylinderGeometry(0.34,0.34,0.18,16),lam("safeDial",()=>({color:"#e8b93a"})),0,0,1.0);
      dial.rotation.x=Math.PI/2; S.add(dial);
      S.position.set(9,2.6,14); S.scale.setScalar(1.3); S.visible=false; R.add(S);
    }
    // ---- boxed-radio analogy: little car + cardboard box with radio (shot 7) ----
    {
      const G=this.analogy; G.position.set(-1.5,0,-12); G.scale.setScalar(0.62);
      G.add(mesh(boxGeo(V(-9,-0.05,-3.2),V(11,0.12,3.2),0),lam("analogyRoad",()=>({color:"#8a8f96"}))));
      const carM=lam("carRed",()=>({color:"#c0353a"}));
      const darkM2=lam("carDark",()=>({color:"#2c2c34"}));
      G.add(mesh(boxGeo(V(-3.4,0.7,-1.5),V(3.4,1.9,1.5),0),carM));
      G.add(mesh(boxGeo(V(-1.9,1.9,-1.35),V(1.4,3.3,1.35),0),carM));
      G.add(mesh(boxGeo(V(-1.7,2.3,1.35),V(1.2,3.1,1.45),0),glass));
      G.add(mesh(boxGeo(V(-1.7,2.3,-1.45),V(1.2,3.1,-1.35),0),glass));
      for(const wx of [-2.3,2.3]) for(const wz of [-1.55,1.55]){
        const wheel=mesh(new THREE.CylinderGeometry(0.72,0.72,0.4,16),darkM2,wx,0.72,wz);
        wheel.rotation.x=Math.PI/2; G.add(wheel);
        const hub=mesh(new THREE.CylinderGeometry(0.3,0.3,0.44,12),white,wx,0.72,wz);
        hub.rotation.x=Math.PI/2; G.add(hub);
      }
      // cardboard box beside car, radio inside with antenna (still boxed = uninstalled)
      const RB=this.radioBox; RB.position.set(5.6,0,1.2);
      const cardM=lam("cardboard",()=>({color:"#c9a86a"}));
      RB.add(mesh(boxGeo(V(-1.3,0,-1.1),V(1.3,1.7,1.1),0),cardM));
      RB.add(mesh(boxGeo(V(-1.45,1.7,-1.2),V(0,1.9,1.2),0),cardM)).children;
      const flap=mesh(boxGeo(V(0,0,-1.2),V(1.5,0.18,1.2),0),cardM,0.1,1.95,0); flap.rotation.z=0.55; RB.add(flap);
      RB.add(mesh(boxGeo(V(-0.95,1.55,-0.7),V(0.95,2.6,0.7),0),lam("radioBody",()=>({color:"#7a5638"}))));
      const spk=mesh(new THREE.CylinderGeometry(0.42,0.42,0.12,18),lam("radioSpk",()=>({color:"#e8dcc2"})),-0.35,2.05,0.72);
      spk.rotation.x=Math.PI/2; RB.add(spk);
      const dial2=mesh(new THREE.CylinderGeometry(0.2,0.2,0.12,14),lam("radioDial",()=>({color:"#e8b93a"})),0.55,2.05,0.72);
      dial2.rotation.x=Math.PI/2; RB.add(dial2);
      const ant=mesh(new THREE.CylinderGeometry(0.045,0.045,2.6,6),darkM2,0.8,3.6,0);
      ant.rotation.z=-0.5; RB.add(ant);
      G.add(RB);
      G.visible=false; R.add(G);
    }

    // ---- Bader props: leg crate, hospital/castle, runway, prosthetic leg ----
    {
      const C=this.crate;
      C.add(mesh(boxGeo(V(-1.6,-1.1,-1.1),V(1.6,1.1,1.1),0),lam("crateWood",()=>({color:"#b08a5e"}))));
      C.add(mesh(boxGeo(V(-1.7,1.1,-1.2),V(1.7,1.35,1.2),0),lam("crateLid",()=>({color:"#8a6a44"}))));
      for(const sx of [-1.2,1.2]) C.add(mesh(boxGeo(V(sx-0.16,-1.15,1.1),V(sx+0.16,1.15,1.22),0),lam("crateStrap",()=>({color:"#4a5568"}))));
      // prosthetic leg leaning on crate front: socket, shin, shoe
      const sock=mesh(new THREE.CylinderGeometry(0.34,0.24,1.1,12),lam("legSocket",()=>({color:"#d9b48a"})),0,0.55,1.45); C.add(sock);
      C.add(mesh(new THREE.CylinderGeometry(0.13,0.11,1.5,10),lam("legShin",()=>({color:"#c9ccd2"})),0,-0.65,1.45));
      C.add(mesh(boxGeo(V(-0.22,-1.55,1.25),V(0.22,-1.25,2.15),0),lam("legShoe",()=>({color:"#3a2c22"}))));
      C.visible=false; R.add(C);
      const L=this.legProp;
      L.add(mesh(new THREE.CylinderGeometry(0.36,0.25,1.2,12),lam("legSocket",()=>({color:"#d9b48a"})),0,1.9,0));
      L.add(mesh(new THREE.CylinderGeometry(0.14,0.12,1.7,10),lam("legShin",()=>({color:"#c9ccd2"})),0,0.55,0));
      L.add(mesh(boxGeo(V(-0.24,-0.45,-0.25),V(0.24,-0.12,0.75),0),lam("legShoe",()=>({color:"#3a2c22"}))));
      L.visible=false; R.add(L);
      const G=this.castle; G.position.set(0,0,-18);
      const stoneM=lam("castleStone",()=>({color:"#c9b896"}));
      const roofM2=lam("castleRoof",()=>({color:"#5a4a5e"}));
      G.add(mesh(boxGeo(V(-13,0,-4),V(13,11,4),0),stoneM));
      G.add(mesh(boxGeo(V(-14,11,-4.6),V(14,12.2,4.6),0),roofM2));
      for(const tx of [-13,13]){
        G.add(mesh(new THREE.CylinderGeometry(3.2,3.6,16,14),stoneM,tx,8,0));
        G.add(mesh(new THREE.ConeGeometry(3.9,4.6,14),roofM2,tx,18.3,0));
      }
      for(let i=0;i<7;i++) for(let j=0;j<3;j++)
        G.add(mesh(boxGeo(V(-10.5+i*3.5-0.7,2+j*3.2,4),V(-10.5+i*3.5+0.7,4+j*3.2,4.18),0),glass));
      G.add(mesh(boxGeo(V(-1.6,0,4),V(1.6,4.4,4.25),0),lam("castleDoor",()=>({color:"#4a3626"}))));
      // red-cross-free hospital wing sign: plain white panel (no labels in video)
      G.visible=false; R.add(G);
      const RW=this.runway;
      RW.add(mesh(boxGeo(V(-42,-0.05,-7),V(42,0.08,7),0),lam("runway",()=>({color:"#8a8f96"}))));
      for(let i=0;i<9;i++) RW.add(mesh(boxGeo(V(-36+i*9,0.08,-0.5),V(-31+i*9,0.14,0.5),0),white));
      RW.position.set(0,0,-2); RW.visible=false; R.add(RW);
    }

    // ---- Windscale: piles, chimneys+filters, coast, graphite, milk, tea ----
    {
      const groundM=lam("cityGround",()=>({color:"#7fa653"}));
      const concrete=lam("pileConcrete",()=>({color:"#c9c2b2"}));
      const concreteD=lam("pileConcreteD",()=>({color:"#a39a86"}));
      const steelD=lam("windSteelD",()=>({color:"#6e767e"}));
      const graphiteM=lam("graphite",()=>({color:"#3c4046"}));
      const uraniumM=lam("uranium",()=>({color:"#c8a24a"}));
      const brick=lam("factoryBrick",()=>({color:"#a8664e"}));
      const trim=lam("cityTrim",()=>({color:"#e8dcc2"}));
      const sg=mesh(new THREE.PlaneGeometry(280,200),groundM,0,0.03,-28);
      sg.rotation.x=-Math.PI/2; sg.receiveShadow=true; this.cityGround=sg; R.add(sg);
      // Irish Sea behind + shore
      const sea2=mesh(new THREE.PlaneGeometry(280,60),lam("irishSea",()=>({color:"#4f83b8"})),0,0.06,-78);
      sea2.rotation.x=-Math.PI/2; R.add(sea2);
      R.add(mesh(boxGeo(V(-110,0.04,-50),V(110,0.3,-46),0),lam("shore",()=>({color:"#d9c49a"}))));
      // pasture foreground + road
      R.add(mesh(boxGeo(V(-70,0.04,-4),V(70,0.16,14),0),lam("pasture",()=>({color:"#86b45e"}))));
      R.add(mesh(boxGeo(V(-70,0.16,2.5),V(70,0.26,6.5),0),lam("road",()=>({color:"#5a5e66"}))));
      for(let i=0;i<12;i++) R.add(mesh(boxGeo(V(-55+i*10,0.27,4.15),V(-51+i*10,0.32,4.85),0),trim));
      const P=this.plant; R.add(P);
      // yard slab + fence
      P.add(mesh(boxGeo(V(-34,0.05,-42),V(36,0.22,-10),0),lam("yard",()=>({color:"#b7ac96"}))));
      for(let i=0;i<24;i++) P.add(mesh(boxGeo(V(-33+i*3,0.2,-10.4),V(-32.8+i*3,2.1,-10.2),0),steelD));
      P.add(mesh(boxGeo(V(-33,1.95,-10.35),V(36,2.1,-10.25),0),steelD));
      // two piles: concrete block + tall chimney + filter gallery cap
      const mkPile=(cx:number,hero:boolean)=>{
        const G=new THREE.Group(); G.position.set(cx,0,-27); P.add(G);
        G.add(mesh(boxGeo(V(-9,0,-6.5),V(9,13,6.5),0),concrete));
        G.add(mesh(boxGeo(V(-9.6,13,-7.1),V(9.6,14,7.1),0),concreteD));
        G.add(mesh(boxGeo(V(-9.6,0,-7.1),V(9.6,1.2,7.1),0),concreteD));
        // vertical ribs + lit windows
        for(let i=-3;i<=3;i++) G.add(mesh(boxGeo(V(i*2.6-0.35,1.2,6.5),V(i*2.6+0.35,13,6.85),0),concreteD));
        for(let i=0;i<5;i++) G.add(mesh(boxGeo(V(-7+i*3.5,10.6,6.86),V(-5.4+i*3.5,12.2,7.0),0),
          new THREE.MeshBasicMaterial({color:new THREE.Color(1.5,1.1,0.55)})));
        // charge face: channel grid (dark holes) lower front
        for(let r=0;r<4;r++) for(let c=0;c<9;c++){
          const hole=mesh(new THREE.CylinderGeometry(0.34,0.34,0.25,12),graphiteM,-7.2+c*1.8,2.6+r*1.9,6.9);
          hole.rotation.x=Math.PI/2; G.add(hole);
          if(hero&&(r*9+c)%5===0){ const cart=mesh(new THREE.CylinderGeometry(0.26,0.26,2.4,10),uraniumM,-7.2+c*1.8,2.6+r*1.9,7.6);
            cart.rotation.x=Math.PI/2; G.add(cart); }
        }
        // chimney behind block + Cockcroft filter gallery (wide cap at top)
        const chim=mesh(new THREE.CylinderGeometry(2.0,2.7,34,20),brick,0,17,-9.5); G.add(chim);
        for(const by of [8,16,24]){ const bnd=mesh(new THREE.TorusGeometry(2.55-by*0.02,0.18,8,28),trim,0,by,-9.5); bnd.rotation.x=Math.PI/2; G.add(bnd); }
        const filt=mesh(new THREE.CylinderGeometry(3.6,3.2,4.2,20),steelD,0,35.5,-9.5); G.add(filt);
        const filtTop=mesh(new THREE.CylinderGeometry(3.9,3.9,0.8,20),concreteD,0,37.9,-9.5); G.add(filtTop);
        for(let i=0;i<10;i++){ const a=i/10*Math.PI*2;
          G.add(mesh(boxGeo(V(-0.22,0,-0.22),V(0.22,4.2,0.22),0),concreteD,Math.cos(a)*3.45,33.4,Math.sin(a)*3.45-9.5)); }
        return G;
      };
      mkPile(-12,true); mkPile(14,false);
      // fire glow panel on Pile 1 charge face (HDR, posed in update)
      const glow=mesh(new THREE.PlaneGeometry(13,7.5),
        new THREE.MeshBasicMaterial({color:new THREE.Color(3.2,1.25,0.25),transparent:true,opacity:0,depthWrite:false}),-12,5.4,-19.7);
      glow.castShadow=false; glow.layers.set(NOINK); glow.renderOrder=3; this.glowPanel=glow; R.add(glow);
      // seal slabs (shot 10, slide over Pile 1 face)
      for(let i=0;i<3;i++){ const slab=mesh(boxGeo(V(-4.6,0,-0.5),V(4.6,9.5,0.5),0),concrete,-20+i*0,0,-19.2);
        slab.visible=false; R.add(slab); this.sealSlabs.push(slab); }
      // low ancillary buildings + houses far sides
      const hb=new Batch();
      house(hb,-40,-16,Math.PI,10,8,5.6,2); house(hb,42,-16,Math.PI,10,8,5.8,5);
      house(hb,-34,16,0,10,8,5.4,1); house(hb,36,16,0,10,8,5.6,4);
      for(const [x,z,h] of [[-30,-8,8],[32,-8,9],[-44,-6,8],[46,-6,8],[-24,12,7],[26,12,7]] as const) prop(hb,kit,"tree_oak",x,0,z,h);
      hb.build(R);
      // dust particles: pile -> up chimney -> trapped at filter / few escape
      const dustM=new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.35,0.35),transparent:true,opacity:0.98,depthWrite:false});
      for(let i=0;i<42;i++){ const d=mesh(new THREE.SphereGeometry(0.46,8,7),dustM,0,-60,0);
        d.castShadow=false; d.layers.set(NOINK); d.renderOrder=5; this.dustDots.push(d); R.add(d); }
      // vapour/smoke puffs (chimney smoke + pasture drift)
      const vapM=new THREE.MeshBasicMaterial({color:"#b9c8d4",transparent:true,opacity:0.75,depthWrite:false});
      for(let i=0;i<30;i++){ const v=mesh(new THREE.SphereGeometry(1,12,9),vapM,0,-60,0);
        v.castShadow=false; v.receiveShadow=false; v.layers.set(NOINK); v.renderOrder=4; this.vapor.push(v); R.add(v); }
      // flames inside pile face (HDR cones)
      const flameM=new THREE.MeshBasicMaterial({color:new THREE.Color(3.4,1.35,0.28),transparent:true,opacity:0.92,depthWrite:false});
      const flameY=new THREE.MeshBasicMaterial({color:new THREE.Color(3.6,2.4,0.7),transparent:true,opacity:0.95,depthWrite:false});
      for(let i=0;i<18;i++){ const fl=mesh(new THREE.ConeGeometry(0.7,3.0,10),i%2?flameY:flameM,0,-60,0);
        fl.castShadow=false; fl.receiveShadow=false; fl.layers.set(NOINK); fl.renderOrder=5; this.flames.push(fl); R.add(fl); }
      for(let i=0;i<16;i++){ const pf=mesh(new THREE.SphereGeometry(1,10,8),
        new THREE.MeshBasicMaterial({color:"#8d939c",transparent:true,opacity:0.45,depthWrite:false}),0,-60,0);
        pf.castShadow=false; pf.layers.set(NOINK); pf.renderOrder=4; this.smokePuffs.push(pf); R.add(pf); }
      // ---- graphite cutaway (shot 3, dikeG) + Wigner spring ----
      const DG=this.dikeG; DG.position.set(0,0,-13); DG.visible=false; R.add(DG);
      DG.add(mesh(boxGeo(V(-8.5,0,-2.6),V(8.5,9.5,2.6),0),graphiteM));
      DG.add(mesh(boxGeo(V(-9.1,9.5,-3.1),V(9.1,10.3,3.1),0),concreteD));
      for(let r=0;r<5;r++) for(let c=0;c<8;c++){
        const hole=mesh(new THREE.CylinderGeometry(0.42,0.42,0.3,12),lam("holeBlk",()=>({color:"#17191d"})),-7+c*2,1.6+r*1.75,2.65);
        hole.rotation.x=Math.PI/2; DG.add(hole);
        if((r+c)%3===0){ const rod=mesh(new THREE.CylinderGeometry(0.3,0.3,3.2,10),uraniumM,-7+c*2,1.6+r*1.75,3.6);
          rod.rotation.x=Math.PI/2; DG.add(rod); }
      }
      // spring: helix tube in front, compresses as Wigner energy stores
      {
        const pts:THREE.Vector3[]=[]; const turns=7;
        for(let i=0;i<=140;i++){ const u=i/140, a=u*turns*Math.PI*2;
          pts.push(V(Math.cos(a)*1.5,u*6.4,Math.sin(a)*1.5)); }
        const tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),220,0.22,8),
          lam("springSteel",()=>({color:"#d86a3a"})));
        tube.castShadow=true; this.springG.add(tube);
        this.springG.position.set(0,0.4,6.2); DG.add(this.springG);
        DG.add(mesh(boxGeo(V(-2.4,0,4.2),V(2.4,0.45,8.2),0),concreteD));
        DG.add(mesh(boxGeo(V(-2.4,6.9,4.2),V(2.4,7.35,8.2),0),concreteD));
      }
      // gauge (shots 4-5): dial + needle on a stand by Pile 1
      {
        const GG=new THREE.Group(); GG.position.set(2.5,0,-12); R.add(GG); (this as any).gaugeG=GG;
        GG.add(mesh(boxGeo(V(-0.3,0,-0.3),V(0.3,4.6,0.3),0),steelD));
        const dial=mesh(new THREE.CylinderGeometry(2.3,2.3,0.5,28),trim,0,6.4,0); dial.rotation.x=Math.PI/2; GG.add(dial);
        const rim=mesh(new THREE.TorusGeometry(2.3,0.28,10,32),steelD,0,6.4,0.28); GG.add(rim);
        for(let i=0;i<7;i++){ const a=Math.PI*0.85-i*(Math.PI*1.2/6);
          GG.add(mesh(boxGeo(V(-0.12,-0.42,-0.06),V(0.12,0.42,0.06),0),
            lam(i>4?"gaugeRed":"gaugeTick",()=>({color:i>4?"#c23b2e":"#33383f"})),
            Math.cos(a)*1.75,6.4+Math.sin(a)*1.75,0.32)); }
        const needle=mesh(boxGeo(V(-0.13,0,-0.05),V(0.13,1.85,0.05),0),
          lam("needleRed",()=>({color:"#c23b2e"})),0,6.4,0.42);
        needle.geometry.translate(0,0,0); GG.add(needle); this.gaugeNeedle=needle;
        GG.add(mesh(new THREE.SphereGeometry(0.34,12,10),steelD,0,6.4,0.45));
      }
      // ---- milk pasture (shot 8): cows, churns, tipped churn + puddle ----
      const MG=this.milkG; MG.visible=false; R.add(MG);
      const cowM=lam("cowWhite",()=>({color:"#f4efe2"})); const cowD=lam("cowPatch",()=>({color:"#4a3a30"}));
      for(const [cx,cz,ry] of [[-12.5,-7.8,0.4],[-8,-11,-0.3],[11,-8.2,2.8],[15.5,-11,3.4]] as const){
        const C=new THREE.Group(); C.position.set(cx,0,cz); C.rotation.y=ry; MG.add(C);
        const body=mesh(new THREE.CapsuleGeometry(1.05,2.2,6,14),cowM,0,1.75,0); body.rotation.z=Math.PI/2; C.add(body);
        for(const [px,py] of [[-0.9,2.2],[0.6,2.35],[0.1,1.5]] as const){
          const patch=mesh(new THREE.SphereGeometry(0.62,10,8),cowD,px,py,0.82); patch.scale.set(1.2,0.8,0.4); C.add(patch); }
        C.add(mesh(boxGeo(V(1.9,1.5,-0.55),V(3.0,2.6,0.55),0),cowM));
        C.add(mesh(boxGeo(V(2.9,1.35,-0.42),V(3.55,2.0,0.42),0),lam("cowNose",()=>({color:"#e8b8b0"}))));
        for(const [lx,lz] of [[-1.5,-0.6],[-1.5,0.6],[1.4,-0.6],[1.4,0.6]] as const)
          C.add(mesh(new THREE.CylinderGeometry(0.2,0.24,1.5,8),cowM,lx,0.75,lz));
        const tail=mesh(new THREE.CylinderGeometry(0.09,0.09,1.7,6),cowD,-2.35,1.8,0); tail.rotation.z=0.35; C.add(tail);
      }
      const churnM=lam("churnSteel",()=>({color:"#c8ccd2"}));
      for(let i=0;i<6;i++){ const CH=new THREE.Group(); CH.position.set(-4.5+i*1.9,0,-6.5+(i%2)*1.1); MG.add(CH);
        CH.add(mesh(new THREE.CylinderGeometry(0.62,0.78,1.7,16),churnM,0,0.85,0));
        CH.add(mesh(new THREE.CylinderGeometry(0.42,0.6,0.55,16),churnM,0,1.95,0));
        CH.add(mesh(new THREE.CylinderGeometry(0.5,0.5,0.22,16),steelD,0,2.3,0));
        this.churns.push(CH); }
      const puddle=mesh(new THREE.CircleGeometry(1.7,24),lam("milkPuddle",()=>({color:"#fdfbf4"})),1.8,0.3,-3.6);
      puddle.rotation.x=-Math.PI/2; puddle.scale.set(1.35,0.7,1); MG.add(puddle);
      // fence rails pasture
      for(let i=0;i<16;i++) MG.add(mesh(boxGeo(V(-24+i*3.2,0,-9.6),V(-23.8+i*3.2,1.5,-9.4),0),lam("fenceWood",()=>({color:"#8a5f3c"}))));
      MG.add(mesh(boxGeo(V(-24,1.25,-9.55),V(26,1.45,-9.45),0),lam("fenceWood",()=>({color:"#8a5f3c"}))));
      // ---- tea strainer analogy (shot 9, sinkG) ----
      const SG=this.sinkG; SG.position.set(0,0,-6); SG.scale.setScalar(0.92); SG.visible=false; R.add(SG);
      const tableM=lam("sinkTable",()=>({color:"#8a5f3c"}));
      SG.add(mesh(boxGeo(V(-6.2,2.6,-3),V(6.2,3.0,3),0),tableM));
      for(const [lx,lz] of [[-5.4,-2.4],[5.4,-2.4],[-5.4,2.4],[5.4,2.4]] as const)
        SG.add(mesh(boxGeo(V(lx-0.3,0,lz-0.3),V(lx+0.3,2.65,lz+0.3),0),tableM));
      SG.add(mesh(boxGeo(V(-7,3.0,-3.6),V(7,3.18,3.6),0),lam("cloth",()=>({color:"#f2e6ce"}))));
      // teapot left, pouring toward strainer
      const potM=lam("teapot",()=>({color:"#3e7d86"}));
      const pot=new THREE.Group(); pot.position.set(-3.6,4.35,0); pot.rotation.z=-0.42; SG.add(pot);
      const potBody=mesh(new THREE.SphereGeometry(1.55,24,18),potM); potBody.scale.y=0.85; pot.add(potBody);
      pot.add(mesh(new THREE.CylinderGeometry(0.55,0.8,0.6,16),potM,0,1.35,0));
      pot.add(mesh(new THREE.SphereGeometry(0.34,12,10),lam("potKnob",()=>({color:"#e8b93a"})),0,1.8,0));
      const spout=mesh(new THREE.CylinderGeometry(0.22,0.42,2.0,12),potM,1.75,0.55,0); spout.rotation.z=-0.85; pot.add(spout);
      const handle=mesh(new THREE.TorusGeometry(0.95,0.18,10,22),potM,-1.65,0.35,0); pot.add(handle);
      // tea stream
      const stream=mesh(new THREE.CylinderGeometry(0.11,0.15,2.1,8),
        new THREE.MeshBasicMaterial({color:new THREE.Color(1.5,0.85,0.3),transparent:true,opacity:0.9}),-0.55,5.15,0);
      stream.visible=false; stream.castShadow=false; SG.add(stream);
      // strainer over cup (centre): mesh bowl rings + handle, leaves caught
      const strainM=lam("strainerSteel",()=>({color:"#d8dde2"}));
      for(let i=0;i<4;i++){ const ring=mesh(new THREE.TorusGeometry(1.55-i*0.34,0.1,8,28),strainM,0.6,5.75-i*0.34,0);
        ring.rotation.x=Math.PI/2; SG.add(ring); }
      for(let i=0;i<8;i++){ const a=i/8*Math.PI*2;
        const rib=mesh(boxGeo(V(-0.07,0,-0.07),V(0.07,1.25,0.07),0),strainM,0.6+Math.cos(a)*1.28,5.1,Math.sin(a)*1.28);
        rib.rotation.z=Math.cos(a)*0.5; rib.rotation.x=-Math.sin(a)*0.5; SG.add(rib); }
      const sHandle=mesh(new THREE.CylinderGeometry(0.13,0.13,3.4,8),strainM,3.55,5.85,0); sHandle.rotation.z=Math.PI/2-0.12; SG.add(sHandle);
      for(let i=0;i<9;i++) SG.add(mesh(new THREE.SphereGeometry(0.2,8,7),
        lam("teaLeaf",()=>({color:"#4a3520"})),0.6+Math.cos(i*2.4)*0.75,5.62,Math.sin(i*2.4)*0.75));
      // cup + saucer right of centre under strainer
      const cupM=lam("cupWhite",()=>({color:"#fdfbf4"}));
      SG.add(mesh(new THREE.CylinderGeometry(1.5,1.05,1.7,24,1,true),cupM,0.6,3.95,0));
      SG.add(mesh(new THREE.CylinderGeometry(1.42,1.42,0.16,24),lam("teaInCup",()=>({color:"#a86a2e"})),0.6,4.72,0));
      const cupHandle=mesh(new THREE.TorusGeometry(0.62,0.15,10,20),cupM,2.15,4.0,0); SG.add(cupHandle);
      SG.add(mesh(new THREE.CylinderGeometry(2.1,1.5,0.28,24),cupM,0.6,3.25,0));
      // steam puffs rise past strainer (steam cannot be stopped)
      for(let i=0;i<12;i++){ const v=mesh(new THREE.SphereGeometry(1,12,9),
        new THREE.MeshBasicMaterial({color:"#dfeaf2",transparent:true,opacity:0.8,depthWrite:false}),0,-60,0);
        v.castShadow=false; v.layers.set(NOINK); v.renderOrder=4; this.teaSteam.push(v); SG.add(v); }
      // ---- memorial wreath ----
      const W=this.wreath; W.position.set(0,2.2,-3.2);
      const ring=mesh(new THREE.TorusGeometry(1.25,0.42,10,28),lam("wreathGreen",()=>({color:"#3e6b3a"}))); W.add(ring);
      for(let i=0;i<10;i++){ const a=i/10*Math.PI*2;
        W.add(mesh(new THREE.SphereGeometry(0.13,8,7),lam("wreathRed",()=>({color:"#c23b4a"})),Math.cos(a)*1.25,Math.sin(a)*1.25,0.38)); }
      W.add(mesh(boxGeo(V(-0.16,-2.2,-0.16),V(0.16,0,0.16),0),lam("wreathStand",()=>({color:"#4a3a2c"}))));
      W.visible=false; R.add(W);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- story state (Windscale) ----
    this.bomber.visible=false; this.fighter.visible=false; this.bomb.visible=false; this.blimp.visible=false;
    this.siltBed.visible=false; this.uwBack.visible=false;
    this.moon.visible=false; this.earth.visible=false; this.capsule.visible=false;
    this.rocket.visible=false; this.chute.visible=false; this.bowl.visible=false;
    this.lettuce.visible=false; this.stars.visible=false;
    this.torts.forEach(T=>T.visible=false);
    const bx=0;
    this.boat.visible=false; this.sea.visible=false; this.lighthouse.visible=false;
    this.reef.visible=false; this.safe.visible=false;
    for(const W of this.wheels) W.visible=false;
    this.cargo.visible=false; this.statue.visible=false; this.freight.visible=false; this.fire.visible=false;
    this.boiler.visible=false; this.kettle.visible=false; this.memorial.visible=false;
    this.boats.forEach(bt=>bt.visible=false);
    this.goldBars.forEach(bar=>bar.visible=false);
    this.cottonRain.forEach(bale=>bale.visible=false);
    this.smoke.forEach(sm=>sm.visible=false);
    this.steamPuffs.forEach(puff=>puff.visible=false);
    this.castle.visible=false; this.runway.visible=false; this.crate.visible=false; this.legProp.visible=false;
    this.analogy.visible=false; this.inquiry.visible=false;
    if(this.gasBalloon) this.gasBalloon.visible=false;
    this.crackSegs.forEach(seg=>seg.visible=false);
    this.frost.forEach(fr=>fr.visible=false);
    this.covers.forEach(c=>c.visible=false);
    const plantShot=(id!==3&&id!==9);
    this.plant.visible=plantShot;
    if(this.cityGround) this.cityGround.visible=true;
    this.sinkG.visible=(id===9);
    this.dikeG.visible=(id===3);
    this.milkG.visible=(id===8);
    const gaugeG=(this as any).gaugeG as THREE.Group|undefined;
    if(gaugeG) gaugeG.visible=(id===4||id===5);
    this.wreath.visible=(id===10);
    this.wreath.scale.setScalar(0.9);
    this.wreath.position.set(1.6,2.0,-1.6);
    // fire intensity: hook glow, anneal warm, burn, three days, filter, sealed out
    let fireK=0;
    if(id===1) fireK=0.75+0.25*Math.sin(tau*3.1);
    if(id===4) fireK=0.16*smooth((tau-22.4)/4.5)+0.3*smooth((tau-27.5)/2.2);
    if(id===5) fireK=0.45+0.55*smooth((tau-29.9)/3.4);
    if(id===6) fireK=1;
    if(id===7) fireK=0.65;
    if(id===8) fireK=0.12;
    if(id===10) fireK=0.35*(1-smooth((tau-58.5)/3.5));
    if(this.glowPanel){ const m=this.glowPanel.material as THREE.MeshBasicMaterial;
      m.opacity=0.82*fireK*(0.88+0.12*Math.sin(tau*7.3));
      this.glowPanel.visible=fireK>0.02&&plantShot; }
    this.flames.forEach((fl,i)=>{
      const fx=-17.5+(i%6)*2.2, fy=3.0+Math.floor(i/6)*2.1;
      const flick=0.82+0.3*Math.sin(tau*11+i*2.39)+0.12*Math.sin(tau*23+i);
      const h=fireK*flick;
      fl.visible=h>0.06&&plantShot;
      if(!fl.visible) return;
      fl.position.set(fx,fy+1.1*h,-19.4);
      fl.scale.set(0.85+0.3*h,h,0.85+0.3*h);
      fl.rotation.z=Math.sin(tau*7+i*1.7)*0.09;
    });
    // Wigner spring compresses through shot 3 (tighter and tighter)
    if(id===3){ const u=smooth((tau-16.9)/5.2);
      this.springG.scale.y=1-0.52*u;
      this.springG.position.y=0.4+3.3*u; }
    // gauge needle: anneal gentle, second heating into red
    if(this.gaugeNeedle){ let u=0.25;
      if(id===4) u=0.25+0.35*smooth((tau-22.4)/4.5)+0.35*smooth((tau-27.5)/2.4);
      if(id===5) u=0.95;
      this.gaugeNeedle.rotation.z=2.25-u*3.6; }
    // dust: pile face -> chimney -> filter (most trapped, few escape in 6/8)
    const dustU=(id===1||id===6||id===7)?1:id===5?smooth((tau-31.5)/2.4):id===8?0.55:0;
    this.dustDots.forEach((d,i)=>{
      const ph=((tau*0.14+i/this.dustDots.length)%1);
      d.visible=dustU>0&&plantShot;
      if(!d.visible) return;
      let x=0,y=0,z=0;
      if(ph<0.45){ const k=ph/0.45; x=-12+Math.sin(i*2.7)*4.5*(1-k); y=5+k*9; z=-19.5-k*17; }
      else if(ph<0.8){ const k=(ph-0.45)/0.35; x=-12+Math.sin(i*3.1)*1.1; y=14+k*20; z=-36.5; }
      else { const k=(ph-0.8)/0.2; const trapped=i%5!==0;
        if(trapped){ x=-12+Math.cos(i*2.4)*2.6; y=34.6+Math.sin(i*1.9)*1.4; z=-36.5+Math.sin(i*2.4)*2.6; }
        else { x=-12+k*7; y=36.5+k*3.2; z=-36.5+k*4; } }
      d.position.set(x,y,z);
      const sc=(0.8+ph*0.9)*dustU; d.scale.setScalar(sc);
    });
    // chimney smoke / drift
    const smokeU=(id===1||id===6||id===7)?0.9:id===5?0.55:id===8?0.4:id===10?0.25*(1-smooth((tau-60)/5)):id===2?0.3:0;
    this.vapor.forEach((v,i)=>{
      v.visible=smokeU>0&&plantShot;
      if(!v.visible) return;
      const rise=((tau*0.5+i*0.77)%7);
      const cx=i%3===2?14:-12;
      v.position.set(cx+rise*1.5+Math.sin(i*2.2)*1.2,38.5+rise*1.9,-36.5+rise*0.7);
      const sc=(1.5+rise*0.8)*smokeU; v.scale.set(sc*1.35,sc*0.7,sc);
      (v.material as THREE.MeshBasicMaterial).opacity=0.34*smokeU*(1-rise/8);
    });
    this.smokePuffs.forEach(pf=>pf.visible=false);
    // milk churns: one tipped on "discarded", rest upright
    if(id===8){ const u=smooth((tau-47.6)/1.2);
      this.churns.forEach((ch,i)=>{ if(i===4){ ch.rotation.z=u*1.45; ch.position.y=u*0.55; }
        else { ch.rotation.z=0; ch.position.y=0; } }); }
    // tea steam rises through/past strainer
    if(id===9){ const u=smooth((tau-50.3)/2.5);
      this.teaSteam.forEach((v,i)=>{
        const rise=((tau*0.65+i*0.61)%3.4);
        v.visible=u>0.05;
        v.position.set(0.6+Math.sin(tau*2+i*2.1)*0.5+rise*0.55,6.1+rise*1.15,Math.cos(i*1.7)*0.5);
        const sc=(0.55+rise*0.42)*u; v.scale.set(sc*1.3,sc*0.65,sc);
        (v.material as THREE.MeshBasicMaterial).opacity=0.75*u*(1-rise/3.8);
      }); }
    // seal slabs slide over Pile 1 face on "sealed"
    { const u=id===10?smooth((tau-58.6)/2.6):0;
      this.sealSlabs.forEach((slab,i)=>{ slab.visible=u>0.02;
        slab.position.set(-20.2+i*8.2+(1-u)*(i-1)*7,0,-19.15); }); }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, bx);
    sparkFx(tau, st, bx);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
