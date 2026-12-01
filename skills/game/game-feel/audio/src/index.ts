export {
  BAND_LEVEL_SCALE,
  bandTableModule,
  DEFAULT_BAND_ANALYSIS,
  encodeBandTable,
  measurePatternBands,
  readBandTable,
} from './analysis/bands.ts'
export type { BandAnalysisOptions, BandReader, Bands, BandTable, EncodedBandTable } from './analysis/bands.ts'
export { measureLoudness, SILENT_LUFS } from './analysis/loudness.ts'
export type { LoudnessMeasurement } from './analysis/loudness.ts'
export { createMixer, MIXER_DEFAULTS } from './mixer/mixer.ts'
export type {
  DroppedPlayEntry,
  DropReason,
  GestureTarget,
  Mixer,
  MixerOptions,
  PlayLogEntry,
  PlayOptions,
  PlayResult,
} from './mixer/mixer.ts'
export { musicNoise, musicNote, noteHz } from './music/notes.ts'
export type { MusicNoteOptions } from './music/notes.ts'
export { ARENA_LOOP, CALM_AMBIENT, MUSIC_PATTERNS, VICTORY_STING } from './music/patterns.ts'
export { initialLevels, patternLengthSteps, planBar, STEPS_PER_BEAT, stepSeconds, targetLevel } from './music/plan.ts'
export type { BarPlan, MusicLayer, MusicPattern, PlanBarOptions, PlannedNote, StepEntry, StepNote } from './music/plan.ts'
export { renderPatternLoop, renderPatternSamples } from './music/render.ts'
export type { PatternRenderOptions } from './music/render.ts'
export { createSequencer, SEQUENCER_DEFAULTS } from './music/sequencer.ts'
export type { ScheduledNote, Sequencer, SequencerOptions } from './music/sequencer.ts'
export { createSongPlayer } from './music/song-player.ts'
export type { SongPlayer, SongPlayerOptions } from './music/song-player.ts'
export { createSeededRandom } from './math.ts'
export { RENDER_SAMPLE_RATE, renderRecipeSamples } from './synth/recipe-render.ts'
export type { RenderOptions } from './synth/recipe-render.ts'
export {
  arpeggio,
  DECAY_FLOOR,
  decibelsToGain,
  DEFAULT_ATTACK_SECONDS,
  gainToDecibels,
  layerEndSeconds,
  recipeDurationSeconds,
  recipeNominalPeak,
} from './synth/recipe.ts'
export type { Distortion, FilterKind, FilterSpec, NoiseLayer, SoundLayer, SoundRecipe, ToneLayer, ToneShape } from './synth/recipe.ts'
export { analyseSignal, bandShares, CLIP_AMPLITUDE, measureLoopSeam } from './analysis/signal.ts'
export type { BandShares, LoopSeam, SignalAnalysis } from './analysis/signal.ts'
export { defineSoundEvents } from './mixer/sound-events.ts'
export type { BusName, SoundEvent, SoundEventTable } from './mixer/sound-events.ts'
export { createSoundEvidence, renderPlayLog, summariseEvents } from './analysis/evidence.ts'
export type { LoopEvidence, SoundEventSummary, SoundEvidence, SoundEvidenceOptions } from './analysis/evidence.ts'
export { measureSamples, SILENT_DBFS } from './analysis/measure.ts'
export type { SoundMeasurement } from './analysis/measure.ts'
export { createSoundPlayer } from './synth/zzfx/player.ts'
export type { SoundPlayer, SoundPlayerOptions } from './synth/zzfx/player.ts'
export { SOUND_RECIPES, STARTER_SOUND_EVENTS } from './synth/sound-recipes.ts'
export type { StarterSoundName } from './synth/sound-recipes.ts'
export { measureSounds } from './synth/zzfx/render.ts'
export { applyEnvelope, noiseBurst, scheduleRecipe, tone } from './synth/synth.ts'
export type { ScheduledSound, ScheduleOptions } from './synth/synth.ts'
export { encodeWav16 } from './analysis/wav.ts'
export { JSFXR_PRESET_SEEDS, zzfxParameters } from './synth/zzfx/fields.ts'
export type { ZzfxFields } from './synth/zzfx/fields.ts'
