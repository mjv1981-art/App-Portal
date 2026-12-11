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
