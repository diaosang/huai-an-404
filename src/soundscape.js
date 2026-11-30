const scenes = {
  initial: {
    beat: 1.26,
    root: 50,
    line: [0, null, null, 7, null, 10, null, null, 5, null],
    gain: 0.09,
    drone: 0.026,
  },
  accepted: {
    beat: 0.94,
    root: 48,
    line: [0, null, 7, null, 2, null, 10, 5, null, null],
    gain: 0.1,
    drone: 0.046,
  },
  "game-1": {
    beat: 0.59,
    root: 60,
    line: [0, 2, 7, null, 5, 2, 0, null],
    gain: 0.13,
    drone: 0.012,
  },
  "game-2": {
    beat: 0.42,
    root: 55,
    line: [0, 2, 7, 10, 5, null, 2, 7],
    gain: 0.14,
    drone: 0.042,
  },
  "game-3": {
    beat: 0.29,
    root: 48,
    line: [0, 2, 7, 10, 0, 10, 5, 7],
    gain: 0.15,
    drone: 0.066,
  },
  failed: {
    beat: 1.14,
    root: 43,
    line: [0, null, null, 10, null, null],
    gain: 0.14,
    drone: 0.073,
  },
  call: {
    beat: 0.78,
    root: 43,
    line: [0, null, 7, null, null, 10, null, null],
    gain: 0.08,
    drone: 0.059,
  },
  room: {
    beat: 1.4,
    root: 45,
    line: [0, null, null, 10, null, 7, null, 2, null, null],
    gain: 0.09,
    drone: 0.071,
  },
  ended: {
    beat: 0.89,
    root: 53,
    line: [0, 5, 7, null, 12, 7, 5, null],
    gain: 0.085,
    drone: 0.016,
  },
};

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
const noise = () => Math.random() * 2 - 1;

function monoBuffer(context, duration, sample) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = sample(i / rate);
  return buffer;
}

function makePluck(context) {
  const partials = [
    [1, 0.47, 3.4],
    [2.005, 0.2, 5.6],
    [3.012, 0.133, 7.9],
    [4.039, 0.081, 11.7],
    [5.075, 0.045, 16.3],
    [7.132, 0.025, 25],
  ];
  return monoBuffer(context, 2, (time) => {
    let string = 0;
    for (const [ratio, weight, decay] of partials) {
      string +=
        Math.sin(2 * Math.PI * 220 * ratio * time) *
        weight *
        Math.exp(-time * decay);
    }
    const attack = Math.min(time / 0.004, 1);
    const finger = noise() * 0.09 * attack * Math.exp(-time * 260);
    return (string * attack + finger) * Math.min(1, (2 - time) * 20);
  });
}

function makeRoom(context) {
  const duration = 1.3;
  const rate = context.sampleRate;
  const impulse = context.createBuffer(2, Math.ceil(duration * rate), rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let wall = 0;
    const predelay = 0.022 + channel * 0.009;
    for (let i = Math.floor(predelay * rate); i < data.length; i++) {
      const time = i / rate - predelay;
      wall = 0.71 * wall + 0.29 * noise();
      data[i] = wall * 0.11 * Math.exp(-time * 5.4) * Math.min(time * 90, 1);
    }
    for (const [delay, gain] of [
      [0.035, 0.3],
      [0.071, -0.22],
      [0.115, 0.11],
    ]) {
      data[Math.floor((delay + channel * 0.009) * rate)] += gain;
    }
  }
  return impulse;
}

function makeKnock(context) {
  // The bright knuckle contact lasts only a few milliseconds. The door's
  // low, inharmonic panel modes account for most of the audible decay.
  const strike = 0.78 + Math.random() * 0.42;
  const modes = [
    [98, 0.3, 23],
    [151, 0.26, 32],
    [221, 0.16, 46],
    [345, 0.14, 58],
    [493, 0.1, 78],
    [728, 0.06, 105],
  ].map(([frequency, volume, decay]) => [
    frequency * strike * (0.94 + Math.random() * 0.12),
    volume,
    decay,
  ]);
  let impact = 0;
  let previousNoise = 0;
  return monoBuffer(context, 0.32, (time) => {
    const white = noise();
    impact = 0.76 * impact + 0.24 * white;
    const edge = white - previousNoise * 0.67;
    previousNoise = white;
    let panel = 0;
    for (const [frequency, volume, decay] of modes) {
      panel +=
        Math.sin(time * frequency * 2 * Math.PI) *
        volume *
        Math.exp(-time * decay);
    }
    const contact =
      0.51 * impact * Math.exp(-time * 142) +
      0.17 * edge * Math.exp(-time * 530);
    const attack = Math.min(1, time * 950);
    const tail = Math.min(1, (0.32 - time) * 28);
    return (panel + contact) * attack * tail;
  });
}

export function createSoundscape() {
  let context;
  let master;
  let music;
  let effects;
  let reverb;
  let pluck;
  let drone = [];
  let scene = scenes.initial;
  let muted = false;
  let paused = false;
  let disposed = false;
  let ticker;
  let nextNote = 0;
  let step = 0;
  const playing = new Set();

  function initialize() {
    const AudioContext =
      globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext({ latencyHint: "interactive" });
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -19;
    limiter.knee.value = 11;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.16;
    master = context.createGain();
    master.gain.value = 0;
    master.connect(limiter).connect(context.destination);
    music = context.createGain();
    effects = context.createGain();
    music.connect(master);
    effects.connect(master);

    const room = context.createConvolver();
    room.buffer = makeRoom(context);
    const roomFilter = context.createBiquadFilter();
    roomFilter.type = "lowpass";
    roomFilter.frequency.value = 1650;
    reverb = context.createGain();
    reverb.gain.value = 0.44;
    reverb.connect(room).connect(roomFilter).connect(master);
    pluck = makePluck(context);

    drone = [1, 1.009, 1.5].map((ratio, index) => {
      const voice = context.createOscillator();
      voice.type = index === 0 ? "triangle" : "sine";
      const gain = context.createGain();
      gain.gain.value = 0;
      voice.connect(gain).connect(music);
      voice.start();
      return { voice, ratio, gain };
    });
    updateDrone();
    return true;
  }

  function updateDrone() {
    if (!context) return;
    const now = context.currentTime;
    const fundamental = hz(scene.root - 12);
    drone.forEach(({ voice, ratio, gain }, index) => {
      voice.frequency.setTargetAtTime(fundamental * ratio, now, 0.65);
      gain.gain.setTargetAtTime(
        scene.drone * [0.6, 0.28, 0.23][index],
        now,
        0.62,
      );
    });
  }

  function playSource(
    source,
    bus,
    { when, duration, volume, pan = 0, wet = 0 },
  ) {
    const level = context.createGain();
    level.gain.value = volume;
    source.connect(level);
    const panner = context.createStereoPanner?.();
    if (panner) {
      panner.pan.value = pan;
      level.connect(panner).connect(bus);
    } else level.connect(bus);

    let send;
    if (wet > 0) {
      send = context.createGain();
      send.gain.value = wet;
      level.connect(send).connect(reverb);
    }
    playing.add(source);
    source.onended = () => {
      playing.delete(source);
      source.disconnect();
      level.disconnect();
      panner?.disconnect();
      send?.disconnect();
    };
    source.start(when);
    if (duration) source.stop(when + duration);
    return level.gain;
  }

  function playNote(midi, when, volume, pan) {
    const source = context.createBufferSource();
    source.buffer = pluck;
    source.playbackRate.value =
      (hz(midi) / 220) * (0.997 + Math.random() * 0.006);
    playSource(source, music, { when, volume, pan, wet: 0.35 });
  }

  function scheduleMusic() {
    if (context.state !== "running" || muted || paused) return;
    const now = context.currentTime;
    if (nextNote < now) nextNote = now + 0.035;
    while (nextNote < now + 0.13) {
      const index = step % scene.line.length;
      const note = scene.line[index];
      if (note !== null) {
        playNote(
          scene.root + note,
          nextNote,
          scene.gain * (index === 0 ? 1 : 0.64 + Math.random() * 0.18),
          noise() * 0.23,
        );
        if (index === 0)
          playNote(scene.root - 12, nextNote + 0.025, scene.gain * 0.42, -0.22);
      }
      nextNote += scene.beat * (index % 2 === 0 ? 1.04 : 0.96);
      step++;
    }
  }

  function refreshOutput() {
    if (!context) return;
    const audible = context.state === "running" && !muted && !paused;
    master.gain.setTargetAtTime(audible ? 0.83 : 0, context.currentTime, 0.035);
    if (audible && !ticker) {
      nextNote = context.currentTime + 0.12;
      ticker = setInterval(scheduleMusic, 55);
    } else if (!audible && ticker) {
      clearInterval(ticker);
      ticker = undefined;
    }
  }

  async function unlock() {
    if (disposed) return false;
    try {
      if (!context && !initialize()) return false;
      if (context.state !== "running") await context.resume();
      if (disposed) return false;
      refreshOutput();
      return context.state === "running";
    } catch {
      return false;
    }
  }

  function setScene(name) {
    const nextScene = scenes[name];
    if (!nextScene || nextScene === scene) return;
    scene = nextScene;
    step = 0;
    if (context) {
      nextNote = context.currentTime + 0.17;
      updateDrone();
    }
  }

  function mayPlay() {
    return !disposed && !muted && !paused && context?.state === "running";
  }

  function tone(
    frequency = 420,
    duration = 0.15,
    volume = 0.06,
    type = "sine",
  ) {
    if (!mayPlay()) return;
    const source = context.createOscillator();
    source.type = type;
    source.frequency.value = frequency;
    const when = context.currentTime + 0.003;
    const peak = clamp(volume, 0.0001, 0.27);
    const length = Math.max(0.03, duration);
    const envelope = playSource(source, effects, {
      when,
      duration: length,
      volume: 0.0001,
    });
    envelope.setValueAtTime(0.0001, when);
    envelope.linearRampToValueAtTime(peak, when + 0.008);
    envelope.exponentialRampToValueAtTime(0.0001, when + length - 0.004);
  }

  function knock({ count = 3, intensity = 0.82, pan = 0.28 } = {}) {
    if (!mayPlay()) return;
    let when = context.currentTime + 0.018;
    const hits = Math.round(clamp(count, 1, 6));
    const impact = clamp(intensity, 0, 1.4);
    for (let i = 0; i < hits; i++) {
      const source = context.createBufferSource();
      source.buffer = makeKnock(context);
      playSource(source, effects, {
        when,
        volume: impact * (i === 0 ? 0.79 : 0.59 + Math.random() * 0.23),
        pan: clamp(pan + noise() * 0.04, -1, 1),
        wet: 0.52,
      });
      when += (i === 0 ? 0.21 : 0.34) + Math.random() * 0.073;
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    refreshOutput();
  }

  function setPaused(value) {
    paused = Boolean(value);
    refreshOutput();
  }

  function dispose() {
    disposed = true;
    clearInterval(ticker);
    if (!context || context.state === "closed") return;
    for (const source of playing) source.stop();
    for (const { voice } of drone) voice.stop();
    context.close().catch(() => {});
  }

  return { unlock, setScene, tone, knock, setMuted, setPaused, dispose };
}
