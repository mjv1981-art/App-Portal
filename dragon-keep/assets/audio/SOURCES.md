# Dragon Keep battle audio sources

The original 12-bar battle score is arranged at 86 BPM with a D–F–E–A motif. It uses sampled bowed, spiccato, and tremolo cello, with staggered timpani hits. The title and campaign map share a softer, 10-bar arrangement at 72 BPM with longer bowed cello notes and sparse glockenspiel. Both scores preserve the natural sample attacks and vibrato and wrap stereo reflections through the loop boundary.

All instrument recordings come from Versilian Studios’ VSCO 2 Community Edition, under CC0 1.0. The library credits Sam Gossner and Simon Dalzell for recording and Elan Hickler/Soundemote for sample cutting. [Publisher and license](https://versilian-studios.com/vsco-community/) · [Source repository](https://github.com/sgossner/VSCO-2-CE) · [CC0 license](https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE)

The original WAVs were selected individually from the repository’s [master revision](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e).

| Credit | WAV path in the library |
| --- | --- |
| Cello sustain with vibrato | `Strings/Cello Section/susvib/susvib_D2_v1_1.wav`, `susvib_F2_v1_1.wav`, `susvib_A2_v1_1.wav` |
| Cello tremolo | `Strings/Cello Section/trem/trem_D2_v1_1.wav` |
| Cello spiccato, two takes | `Strings/Cello Section/spic/spic_D2_v1_RR1.wav`, `spic_D2_v1_RR2.wav` |
| Timpani, two takes | `Percussion/Timpani/Timpani5_Hit_v1_rr1_Sum.wav`, `Timpani5_Hit_v1_rr2_Sum.wav` |
| Claves | `Percussion/Claves1_Hit_v2_rr1_Sum.wav` |
| Anvil | `Percussion/Anvil_Hit1_v1_Sum.wav` |
| Glockenspiel | `Percussion/Glock/glock_medium_C6.wav` |
| Soft cymbal gong | `Miscellania Raw/Misc 1/cymbgong_pp.wav` |

| Render | Duration | True peak | Layers |
| --- | ---: | ---: | --- |
| `battle-loop.wav` | 33.49 s | −12.0 dBTP | Cello and timpani |
| `campaign-loop.wav` | 33.33 s | −14.0 dBTP | Sustained cello and glockenspiel |
| `ballista-shot.wav` | 0.48 s | −9.0 dBTP | Claves release, short cello twang, filtered air, low punch |
| `ballista-impact.wav` | 0.58 s | −10.0 dBTP | Anvil transient, timpani weight, short grit and wood |
| `frost-pulse.wav` | 1.14 s | −10.0 dBTP | Reversed cymbal gong, three spreading glock notes, noise tail |
| `magic-switch.wav` | 0.71 s | −12.0 dBTP | Claves click, two ascending glock notes, short cello |
| `keep-hit.wav` | 1.02 s | −8.0 dBTP | Low thud, timpani, debris and muffled anvil |
| `lightning.wav` | 1.26 s | −8.5 dBTP | Sharp noise and anvil crack, descending thud, low grit and gong tail |
| `ui-select.wav` | 0.31 s | −16.8 dBTP | Light claves click and glockenspiel |
| `wave-start.wav` | 1.12 s | −10.5 dBTP | Two timpani strokes, cello tone and claves |
| `tower-place.wav` | 0.58 s | −11.5 dBTP | Wooden mount, anvil, grit and low thud |
| `tower-upgrade.wav` | 0.86 s | −11.9 dBTP | Anvil tap and three ascending glockenspiel notes |
| `enemy-defeat.wav` | 0.57 s | −15.9 dBTP | Claves, short cello and debris |
| `victory.wav` | 2.95 s | −10.5 dBTP | Ascending cello and glockenspiel, sustained low cello and timpani |
| `defeat.wav` | 2.95 s | −10.5 dBTP | Descending cello, sustained low cello and timpani |

Game assets are 44.1 kHz stereo PCM WAV. The [first approval player](../../previews/dragon-keep-audio-approval.html) plays a 37-second MP3 with the original six cues against the score, a brief series of overlapping cues, and the loop transition. FFmpeg `ebur128` on the decoded MP3 measured −2.3 dBTP and −21.4 LUFS. In the first isolated placement of each cue over the score, its strongest 100 ms window within the first 400 ms was 3.9 to 16.1 dB above the corresponding music window by stereo RMS. Audibility on individual speakers is a listening check.

The [30-second busy mix](../../previews/dragon-keep-busy-mix.mp3) is an offline render using both loops, all 13 effects, the runtime maximum linear gains of 0.63 for music and 0.55 for effects, and the three-voice effects limit. FFmpeg `ebur128` measured the WAV at −8.9 dBTP and the decoded MP3 at −9.0 dBTP. Both measured −26.4 LUFS integrated. Loop-boundary sample differences were 0.00095 of full scale for battle and 0.00024 for the campaign. The renderer schedules cue overlaps directly, and the browser gate verifies live event routing separately.

## Super abilities

The environmental cues use pitch and speed changes, layered edits, equalization, panning and stereo reverberation. A few extracts are reversed for the buildup. All credits below apply to the game audio and to the listening files. No film or television clips were used.

### Armageddon

- Mike Koenig, [Thunder Strike 1](https://soundbible.com/2015-Thunder-Strike-1.html) and [Thunder Strike 2](https://soundbible.com/2016-Thunder-Strike-2.html), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Excerpts form the rising sky, lightning break and distant rolling thunder.
- spookymodem, [Falling Rock](https://opengameart.org/content/falling-rock), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Layered rockslide at two depths.
- rubberduck, [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Fractures, splintering and individual bouncing stones.
- NenadSimic, [Muffled Distant Explosion](https://opengameart.org/content/muffled-distant-explosion), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Low pressure swell behind the first break.

### Firestorm

- Mike Koenig, [Large Fireball](https://soundbible.com/1348-Large-Fireball.html) and [House On Fire](https://soundbible.com/1901-House-On-Fire.html), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Sweeping flares and the sustained burn.
- spookymodem, [Torch Fire Spell](https://opengameart.org/content/torch-fire-spell), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Torch sweeps underneath the impacts.
- Bart K., [Spell 4 (fire)](https://opengameart.org/content/spell-4-fire), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Opening and closing ignitions.
- AntumDeluge, [Fire Crackling](https://opengameart.org/content/fire-crackling), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). High ember snaps.

### Firestorm • impact revision

The first 188 ms of the prior licensed Firestorm mix remain intact. The sound dips before the first strike at 0.28 seconds. Seven staggered explosions follow the existing damage timing at 0.43-second intervals. The two strongest blows bookend five shorter responses. The original fire recording carries through the quieter spaces. The previous source credits for Firestorm still apply, along with rubberduck’s rock fragments cited above.

These additional [CC0](https://creativecommons.org/publicdomain/zero/1.0/) Freesound recordings were trimmed, pitch-shaped, filtered, panned and mixed with short reflections.

- craigsmith, [S17-28 Large explosion with debris](https://freesound.org/people/craigsmith/sounds/674899/) and [G33-18-Explosion with Debris](https://freesound.org/people/craigsmith/sounds/438524/), for the blast body and answering impacts.
- morganpurkis, [Explosion](https://freesound.org/people/morganpurkis/sounds/397691/), for the close impact edge.
- Wakerone, [Cinematic Trailer Hit Explosion](https://freesound.org/people/Wakerone/sounds/513110/), for the short, low pressure wave.

### Dragon fire jet

The dragon keeps the previous animal-call performances and fabric wing beats. The new fire begins with a hard ignition at about 0.35 seconds. Flame gun and flame wind recordings carry the jet until about 3.9 seconds. Three uneven surges and close burning wood give it movement. The pressurized jet cuts off at the end of the pass, leaving a brief scatter of embers.

| Layer | Recording and creator | Change in the render | Preview filename |
| --- | --- | --- | --- |
| Wingbeats | [Huge wing flaps for bird, dragon, dinosaur. by 2create](https://freesound.org/people/2create/sounds/670509/) | Six slowed sections with panning | 670509_621042-hq.mp3 |
| Scream | [Piglet_Squeal_01.flac by wwstudioswastaken](https://freesound.org/people/wwstudioswastaken/sounds/618483/) | Trim and falling playback rate | 618483_13582756-hq.mp3 |
| Scream body | [Pig - Scream 1 - 96kHz.wav by JarredGibb](https://freesound.org/people/JarredGibb/sounds/233155/) | Trim and lower pitch under the scream | 233155_4056007-hq.mp3 |
| Guttural roar | [Tiger Roar by lauramellis](https://freesound.org/people/lauramellis/sounds/263115/) | Trim and lower pitch under the snarl | 263115_672090-hq.mp3 |
| Snarl | [Dragon: Snarl, Roar + Attack by Breviceps](https://freesound.org/people/Breviceps/sounds/466830/) | Two edits cross into the flame | 466830_9159316-hq.mp3 |
| Ignition | [Whoosh.wav by kingsrow](https://freesound.org/people/kingsrow/sounds/181577/) | Short, reshaped ignition transient | 181577_1857065-hq.mp3 |
| Ignition and surges | [fire-whoosh.wav by hnhnh](https://freesound.org/people/hnhnh/sounds/244926/) | Trim and pitch shaping at ignition and during two pressure surges | 244926_3983630-hq.mp3 |
| Main jet and cutoff | [10_Flame gun.wav by 16FThumaF](https://freesound.org/people/16FThumaF/sounds/499028/) | A continuous jet with shaped pressure, plus a separate release | 499028_10791958-hq.mp3 |
| Pressure body | [flamewind.wav by scarbelly25](https://freesound.org/people/scarbelly25/sounds/33943/) | Full ignition cut and a lower-pressure layer | 33943_298165-hq.mp3 |
| Burning texture | [R24-12-Fire Burning.wav by craigsmith](https://freesound.org/people/craigsmith/sounds/483317/) | Two staggered cuts of recorded fire crackling | 483317_2524442-hq.mp3 |

Each source page lists [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
