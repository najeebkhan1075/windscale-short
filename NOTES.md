# Windscale Fire 1957 — build notes
Queue-3 #9, build-ahead. Platform assigned later (next free).
Platform-agnostic: GitHub workflow prepared locally at
~/workspace/windscale-workflow-render.yml (20 chunks 0-2079,
env-mode CHUNK_START/CHUNK_END/SCALE, jpeg frames %05d.jpeg,
stitch image2 -framerate 30 before -i, explicit maps, no -shortest)
+ modal/ folder (adapted from cleveland-gas-short/modal,
volume windscale-frames, 2080 frames, 42x50 chunks).
Repo has NO .github/workflows (workflow added by parent at launch).
Env-mode render-frames.mjs: jpeg .jpeg names, comp WindscaleShort.
- Facts verified 2026-12-07 (Wikipedia, History, HistoryExtra):
  Oct 1957 Windscale Cumbria Pile No.1 graphite reactor fire,
  Wigner-energy anneal, second heating too soon, uranium cartridges
  burned ~3 days, Cockcroft's Folly chimney filters trapped much
  dust, iodine-131 milk banned/discarded ~1 month over ~500 km2,
  no immediate deaths, pile sealed, twin shut, safety lessons.
- SENSITIVE: no jokes about harm, no people in fire shots (1/5/6),
  music dropout fuel-burning->Luckily (32.6-39.538).
- Script 229 words 15 sentences, voice avocado_v2:vdc_3756
  speed135, 69.321s, 2080 frames, words scale 0.9582.
  Mix -14.0 LUFS, true peak -1.2 dBTP, music +3 / SFX -6.
- Shots: 0-168 hook fire glow/filter golden, 168-354 two piles
  coast, 354-672 graphite cutaway + Wigner spring, 672-897 anneal
  gauge, 897-1026 fuel burns, 1026-1186 particles to filter,
  1186-1340 Cockcroft filter, 1340-1509 milk churns/cows,
  1509-1714 tea strainer, 1714-2080 sealed slabs/wreath golden.
- World: two concrete piles, brick chimneys with filter-gallery
  caps, channel grid + uranium cartridges, HDR fire glow/flames,
  dust dots trapped at filter, gauge, graphite block + spring,
  cows/churns/puddle, teapot/strainer/cup/steam, seal slabs, wreath,
  Irish Sea coast. Stills inspected with fix round (camera pullback,
  dust visibility, milk cows/puddle, strainer raised over cup).
- tsc clean. On finish verify exactly 2080 frames, 1440x2560,
  30fps, ending, blackdetect; numbered delivery + Drive
  "3D 2k shorts" + title/hashtags (parent assigns number/platform).
