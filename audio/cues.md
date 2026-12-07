# Windscale Fire - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,327,384 samples = 69.320 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.3 LU, max momentary -8.9 LUFS, max short-term -12.0 LUFS
- Stems: voice -13.8 LUFS, music -24.3 LUFS, sfx -33.1 LUFS (voice gain +6.16 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 4.68 dB, active (>0.1 dB) on 21.26 % of samples, >0.5 dB on 9.44 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         2.3 LU
    Threshold: -34.1 LUFS
    LRA low:   -15.2 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-5.61 | -13.0 | -22.5 | -43.1 | -22.5 | 9.5 | 9.7 | 6.1 |
| setting | 5.61-11.81 | -13.4 | -23.9 | -30.8 | -23.1 | 9.7 | 9.4 | 4.9 |
| action | 11.81-32.60 | -13.5 | -23.5 | -36.6 | -23.3 | 9.8 | 10.4 | 3.8 |
| burst (dropout) | 32.60-39.54 | -14.2 | -24.2 | -28.6 | -28.0 | 13.7 | 14.4 | 9.4 |
| return | 39.54-50.30 | -14.3 | -26.3 | -34.4 | -25.7 | 11.3 | 12.5 | 5.4 |
| bowl | 50.30-57.15 | -14.8 | -26.3 | -31.9 | -26.0 | 11.1 | 11.5 | 5.5 |
| consequence | 57.15-62.98 | -13.9 | -24.4 | -37.0 | -24.1 | 10.3 | 9.8 | 4.5 |
| callback | 62.98-69.32 | -14.4 | -25.7 | -39.0 | -25.5 | 11.1 | 11.6 | 4.2 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.6, setting -9.0, action -7.6, return -9.0, bowl -9.9, consequence -9.2, callback -10.8, dropout -7.6.

Rides (music only, dB): 4.00-4.70 s -3.0, 32.20-32.90 s -4.0, 64.00-64.70 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'killed eight people.' |
| 4.90 | 147 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under the great vat holding thousands of barrels of porter |
| 16.00 | 480 | action: soft oompah as Crick watches the hoop, snare roll crescendo into the dead stop |
| 17.00 | 510 | action: light theme repeats, snow loading the flat roof, beams bending |
| 18.10 | 543 | DEAD STOP on the burst - music silent through the burst, the wave and the deadpan |
| 42.35 | 1270 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes on 'Luckily, the brewery survived...' |
| 54.50 | 1635 | balloon: music-box theme A1 over the balloon analogy |
| 57.00 | 1710 | consequence: march returns soft, 6 whistlers, theme A1-A2 |
| 63.40 | 1902 | callback: relaxed swung version, laid-back vibes melody, walking pizzicato bass, brushes |
| 67.20 | 2016 | final Bb chord on 'drowned in beer', rings out, faded to silence at 67.60 |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.8 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | Cumbrian coast air: breeze, distant birds (hook-setting) | -29 | -29.0 | -42.8 | +0.00 |
| 2 | 5.609 | 168.3 | family_murmur | coast workers murmur | -10 | -16.0 | -29.9 | +0.00 |
| 3 | 22.409 | 672.3 | warning_clank | anneal begins: metal clank + heat hiss | -7 | -13.0 | -26.8 | +0.00 |
| 4 | 27.508 | 825.2 | fall_whistle | second heating whoosh | -6 | -12.0 | -25.8 | +0.00 |
| 5 | 32.600 | 978.0 | amb_blast (bed, integrated) | fire rumble bed (fuel burning to Luckily) | -18 | -18.0 | -31.8 | +0.00 |
| 6 | 32.600 | 978.0 | impact_boom | fuel ignites: low boom, then quiet | -12 | -18.0 | -31.8 | +0.00 |
| 7 | 32.600 | 978.0 | release_clank | fuel ignites: low boom | -10 | -16.0 | -29.8 | +0.00 |
| 8 | 34.212 | 1026.4 | exploded_hit | three-day fire rumble, cartridge clank | -6 | -12.0 | -25.8 | +0.00 |
| 9 | 36.800 | 1104.0 | house_wreck | particles ride cooling air whoosh | -5 | -11.0 | -24.8 | +0.00 |
| 10 | 39.538 | 1186.1 | amb_farm2 (bed, integrated) | quiet air returns (memorial-analogy-callback) | -30 | -30.0 | -43.8 | +0.00 |
| 11 | 41.800 | 1254.0 | doors_smash | filter gallery dust clank | -5 | -11.0 | -24.8 | +0.00 |
| 12 | 44.664 | 1339.9 | chickens_gone | hushed pasture murmur | -13 | -19.0 | -33.1 | +0.00 |
| 13 | 50.302 | 1509.1 | cat_bell | tea strainer clink | -16 | -22.0 | -35.8 | +0.20 |
| 14 | 50.302 | 1509.1 | squeeze_creak | strainer handle creak | -9 | -15.0 | -28.8 | +0.00 |
| 15 | 53.300 | 1599.0 | empty_swell | steam swell past strainer | -10 | -16.0 | -29.8 | +0.00 |
| 16 | 55.800 | 1674.0 | empty_pop | tea drip soft pop | -5 | -11.0 | -24.8 | +0.00 |
| 17 | 57.681 | 1730.4 | survived_clank | containment wall clanks | -11 | -17.0 | -30.8 | +0.00 |
| 18 | 59.500 | 1785.0 | hands_strain | seal slabs strain whoosh | -10 | -16.0 | -29.8 | +0.00 |
| 19 | 62.985 | 1889.5 | crater_steps | footsteps by sealed pile | -16 | -22.0 | -35.8 | +0.00 |
| 20 | 63.785 | 1913.5 | theatre_step | quiet footstep 2/3 by the crater | -16 | -22.0 | -35.8 | +0.20 |
| 21 | 64.585 | 1937.5 | theatre_step | quiet footstep 3/3 by the crater | -16 | -22.0 | -35.8 | +0.00 |
| 22 | 68.420 | 2052.6 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.8 | +0.30 |
