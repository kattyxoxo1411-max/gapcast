// Venue and timing settings. Change these at the venue; nothing else needs editing.
export const CONFIG = Object.freeze({
  stage: Object.freeze({ width: 1920, height: 1080 }),

  // Keep critical content inside this margin on every edge (fraction of the stage).
  margin: 0.05,

  // Where the speaker stands, as fractions of the stage. Press G to see it. Adjust at the venue.
  speakerBand: Object.freeze({ x0: 0.25, x1: 0.75, y0: 0.62, y1: 1.0 }),

  // Seconds per scene in auto mode (scenes 1-9). Retime these to your speech.
  durations: Object.freeze([8, 10, 10, 14, 14, 12, 12, 10, 8]),

  // Optional team line on the outro, e.g. "Team name · School". Leave empty to hide it.
  teamLine: "",

  cursorHideMs: 1500,
  transitionSec: 0.5,
  typeCharsPerSec: 40,
});
