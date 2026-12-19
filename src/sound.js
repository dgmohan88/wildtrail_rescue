// Local Web Audio cues. No network or media permissions are needed.
const rescueMelody = [
  [72, 0, .25, .13], [76, .11, .28, .12], [79, .23, .34, .14],
  [84, .37, .48, .15], [60, .37, .48, .07]
];
const finaleMelody = [
  [69, 0, .27, .12], [72, .12, .3, .12], [76, .25, .32, .13],
  [79, .4, .36, .13], [84, .57, .66, .17], [76, .57, .66, .08],
  [67, .57, .66, .1], [60, .57, .66, .08]
];

let soundContext, soundOutput;

function setSoundEnabled(enabled) {
  if (!soundOutput) return;
  soundOutput.gain.setTargetAtTime(enabled ? .85 : 0, soundContext.currentTime, .015);
}

function unlockSound() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!state.soundEnabled || !AudioEngine) return;
  try {
    if (!soundContext) {
      soundContext = new AudioEngine();
      soundOutput = soundContext.createGain();
      soundOutput.gain.value = .85;
      soundOutput.connect(soundContext.destination);
    }
    if (soundContext.state !== 'running') soundContext.resume().catch(() => {});
  } catch {
    // A device can block or lack audio while the puzzle remains playable.
  }
}

function playVictorySound(finalLevel) {
  if (!state.soundEnabled || !soundContext || !soundOutput) return;
  const context = soundContext;
  const unlockedAt = performance.now();
  const startMelody = () => {
    if (!state.soundEnabled || context.state !== 'running' || performance.now() - unlockedAt > 750) return;
    const start = context.currentTime + .025;
    const notes = finalLevel ? finaleMelody : rescueMelody;
    for (const [midi, delay, length, volume] of notes) {
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      const at = start + delay;
      // A soft mallet fundamental with a short metallic overtone.
      playTone(context, at, frequency, length, volume);
      playTone(context, at, frequency * 2.005, length * .44, volume * .19);
    }
  };
  if (context.state === 'running') startMelody();
  else context.resume().then(startMelody).catch(() => {});
}

function playTone(context, at, frequency, length, volume) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(.001, at);
  envelope.gain.exponentialRampToValueAtTime(volume, at + .012);
  envelope.gain.exponentialRampToValueAtTime(.001, at + length);
  oscillator.connect(envelope);
  envelope.connect(soundOutput);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
  };
  oscillator.start(at);
  oscillator.stop(at + length + .01);
}
