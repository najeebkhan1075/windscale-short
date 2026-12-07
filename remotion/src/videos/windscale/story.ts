// Windscale fire, Oct 1957. Timed to voice/words.json (229 words, 69.321 s). Sensitive: no people in fire, no harm jokes.
export const FPS = 30;
export const TOTAL = 2080;
export const D0 = 0.0;
export const PARK: V3 = [70, D0, -75];
export const POND_AT: V3 = [70, D0, -75];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 32.6; // "burn" (kick)
export const PATCH = 59.5; // pile sealed
export const KETTLE = 50.302; // tea strainer analogy
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 168, light: "golden", crowd: "none", tau: (t) => t },
  { id: 2, a: 168, b: 354, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 354, b: 672, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 672, b: 897, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 897, b: 1026, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 1026, b: 1186, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 1186, b: 1340, light: "day", crowd: "none", tau: (t) => t },
  { id: 8, a: 1340, b: 1509, light: "day", crowd: "none", tau: (t) => t },
  { id: 9, a: 1509, b: 1714, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1714, b: TOTAL, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 2: 8, 8: 8, 9: 8, 10: 10 };
export const FLASH_AT = 168;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera (bridge grammar: glides 18-40 f, creeping holds, rolls) ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });


const S1a=(f:number)=>dolly([20,15,44],[-4,12,-24],pushK(f,0,0.0018),{fov:47});
const S1b=(f:number)=>dolly([-19,16,42],[-5,12.5,-24],pushK(f,85,0.0018,0.0035,28),{fov:45,roll:-0.04});
const S2a=(f:number)=>dolly([25,17,50],[0,11,-25],pushK(f,168,0.0017),{fov:47});
const S2b=(f:number)=>dolly([-23,15,48],[0,11,-25],pushK(f,265,0.0017),{fov:45,roll:0.035});
const S3a=(f:number)=>dolly([15,10,25],[0,5.5,-13],pushK(f,354,0.0017),{fov:46});
const S3b=(f:number)=>dolly([-14,9,24],[0,5.5,-13],pushK(f,520,0.0018),{fov:44,roll:-0.04});
const S4a=(f:number)=>dolly([15,10,22],[-4,8,-22],pushK(f,672,0.0018),{fov:46});
const S4b=(f:number)=>dolly([-14,9,20],[-5,8,-22],pushK(f,800,0.002),{fov:44,roll:0.035});
const S5a=(f:number)=>dolly([12,8,14],[-5,6.5,-20],pushK(f,897,0.002,0.004,26),{fov:45});
const S5b=(f:number)=>dolly([-11,7.5,13],[-5,6.5,-20],pushK(f,965,0.002),{fov:43,roll:-0.04});
const S6a=(f:number)=>dolly([19,17,36],[-4,14,-25],pushK(f,1026,0.0016),{fov:47});
const S6b=(f:number)=>dolly([-18,18,34],[-5,15,-25],pushK(f,1110,0.0017),{fov:45,roll:0.04});
const S7a=(f:number)=>dolly([14,20,26],[-6,19,-26],pushK(f,1186,0.0017),{fov:46});
const S7b=(f:number)=>dolly([-15,21,25],[-6,19.5,-26],pushK(f,1270,0.0018),{fov:44,roll:-0.035});
const S8a=(f:number)=>dolly([15,8,31],[0,3.5,-9],pushK(f,1340,0.0018),{fov:46});
const S8b=(f:number)=>dolly([-14,7.5,29],[0,3.5,-9],pushK(f,1430,0.0018),{fov:44,roll:0.035});
const S9a=(f:number)=>dolly([10,6.5,19],[0,4.0,-6],pushK(f,1509,0.0018),{fov:44});
const S9b=(f:number)=>dolly([-9,6,18],[0,4.0,-6],pushK(f,1615,0.0018),{fov:42,roll:-0.035});
const S10a=(f:number)=>zoom([23,16,50],[0,11,-24],47,pushK(f,1714,0.0014));
const S10b=(f:number)=>dolly([14,13,42],[-3,10.5,-23],pushK(f,1930,0.0014),{fov:44,roll:-0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:85,dur:28,s:S1b}],2:[{f:168,s:S2a},{f:265,dur:28,s:S2b}],
 3:[{f:354,s:S3a},{f:520,dur:28,s:S3b}],4:[{f:672,s:S4a},{f:800,dur:28,s:S4b}],
 5:[{f:897,s:S5a},{f:965,dur:24,s:S5b}],6:[{f:1026,s:S6a},{f:1110,dur:28,s:S6b}],
 7:[{f:1186,s:S7a},{f:1270,dur:26,s:S7b}],8:[{f:1340,s:S8a},{f:1430,dur:28,s:S8b}],
 9:[{f:1509,s:S9a},{f:1615,dur:24,s:S9b}],10:[{f:1714,s:S10a},{f:1930,dur:28,s:S10b}],
};

const KICKS: [number, number][] = [[EXPLODE, 0.8]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
 {f:0,cInf:0},{f:168,cInf:4,focus:()=>[0,10,-25]},{f:354,cInf:7,focus:()=>[0,5.5,-13]},
 {f:672,cInf:6,focus:()=>[-4,8,-22]},{f:897,cInf:8,focus:()=>[-5,6.5,-20]},
 {f:1026,cInf:3,focus:()=>[-4,14,-25]},{f:1186,cInf:6,focus:()=>[-6,19,-26]},
 {f:1340,cInf:7,focus:()=>[0,3,-8]},{f:1509,cInf:8,focus:()=>[0,3.4,-6]},
 {f:1714,cInf:0},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
