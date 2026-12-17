# Neon Bastion sound effects

`boss-death.wav` and `victory.wav` were generated on 2026-12-17 using the public Stability AI Stable Audio 3 Hugging Face Space, variant `small-sfx`, 8 steps, CFG 1.3, sampler `pingpong`, at 44.1 kHz stereo. The Space returned 16-bit PCM stereo WAV. Victory prompt requested a short heroic celebratory stinger and nonverbal crowd hurray. Music assets were not regenerated.

Stable Audio 3 Space: https://huggingface.co/spaces/stabilityai/stable-audio-3

The first seven tower and superweapon sounds were generated with the locally cached `cvssp/audioldm-s-full-v2` model after the free Space ZeroGPU quota ran out. They were output at 16 kHz mono, then converted to 44.1 kHz stereo PCM and normalized with approximately 2.6 dB peak headroom. The generation prompts and seeds are listed below. The local model is for noncommercial evaluation, see `audio-lab/README.md`.

## Original AudioLDM prompts

- **Tower burst** (`td-shot.wav`, seed 1701, 1 s). Short energetic sci-fi turret burst, tight metallic staccato energy weapon, crisp transient and fast close decay, no music, isolated game effect.
- **Rocket fire** (`td-rocket.wav`, seed 1702, 1.2 s). Futuristic rocket launcher ignition, deep mechanical launch thump with rushing rocket flame whoosh, no explosion, isolated game effect.
- **Cryo zap** (`td-freeze.wav`, seed 1703, 1.2 s). Bright icy cryogenic science fiction weapon zap with glassy frost crystals and shimmering tail, isolated effect, no music.
- **Laser beam** (`td-laser.wav`, seed 1704, 1 s). Precise futuristic laser turret energy beam, bright electric zap and resonant synthetic hum fading quickly, isolated effect, no music.
- **Orbital strike** (`td-orbital.wav`, seed 1705, 1.8 s). Massive cinematic orbital beam impacts ground, crushing bass explosion with crackling energy debris tail, isolated game effect, no music.
- **Thunderstorm** (`td-storm.wav`, seed 1706, 1.8 s). Several powerful futuristic lightning strikes, branching electrical cracks and deep thunderous impacts, isolated game effect, no music.
- **Singularity** (`td-rift.wav`, seed 1707, 1.8 s). Cosmic gravity vortex sucks inward then collapses in an explosive bass shockwave, futuristic game sound effect, no music.

## Combat sound redesign

The current laser is a newly synthesized 205 ms shot with a fast tonal attack, steep frequency drop and short stereo reflections. The current Orbital Strike, Thunderstorm and Rift activation files mix the prior AudioLDM textures with new stereo layers. Their impact sounds are separate files triggered by the actual combat events. Orbital impact combines a descending bass hit and a debris tail, Lightning uses staggered stereo cracks and low thunder, and Rift alternates short gravity pulses with a separate collapse. All eight redesigned files were mastered as 16-bit PCM at 44.1 kHz with distinct left and right signals. Music and victory cues are unchanged.

Offline Chrome played all 13 generated and designed audio files from the normal local launch. Muting stopped local playback. The eight redesigned WAVs passed channel and peak checks. Physical-device listening and speaker translation have not been verified.

## Vulcan firing tiers

The three Vulcan WAVs are original sound design at 44.1 kHz, 16-bit stereo. Each uses a low pressure wave, a short muzzle crack, and quiet stereo reflections. Mk I has a single report, Mk II layers the two barrel reports across the stereo field, and Mk III adds a stronger low-end hit and uses one cue for each shot in the automatic burst. The game triggers the corresponding sample from the same firing event as the muzzle flash. Browser playback of all three cues and mute were verified from the local entry point.

The current Mk III Vulcan uses a seamless 44.1 kHz stereo loop synthesized in Web Audio. It runs across consecutive firing cycles and releases when firing ends or the battle pauses. Mk I and Mk II still use separate reports. The rocket launch sample gain is now 0.60 (previously 0.25).
