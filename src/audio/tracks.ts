import type { MoodId } from '../lib/moods';

export interface TrackController {
  stop: (fadeSec: number) => void;
}

export interface GenerativeTrackDef {
  id: string;
  name: string;
  en: string;
  mood: MoodId;
  moodLabel: string;
  hue: number;
  desc: string;
  start: (ctx: AudioContext, out: AudioNode, reverb: ConvolverNode | null) => TrackController;
}

function createNoiseBuffer(ctx: AudioContext, seconds: number, pink = false): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  if (!pink) {
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
    b6 = white * 0.115926;
  }
  return buf;
}

function makeTrackFade(
  ctx: AudioContext,
  out: AudioNode,
  cleanup: (stopAt: number) => void,
): { gain: GainNode; stop: (fadeSec: number) => void } {
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(1, now + 1.5);
  gain.connect(out);

  let stopped = false;
  return {
    gain,
    stop: (fadeSec: number) => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.05, fadeSec));
      const stopAt = t + Math.max(0.08, fadeSec + 0.06);
      cleanup(stopAt);
      window.setTimeout(() => {
        try {
          gain.disconnect();
        } catch {
          // ignore
        }
      }, (fadeSec + 0.15) * 1000);
    },
  };
}

export const GENERATIVE_TRACKS: GenerativeTrackDef[] = [
  {
    id: 'dusk',
    name: '晚风',
    en: 'Lo-fi Dusk',
    mood: 'calm',
    moodLabel: '平静',
    hue: 190,
    desc: '72 BPM 暖电钢和弦 · 轻微黑胶底噪',
    start(ctx, out, reverb) {
      const continuousNodes: AudioScheduledSourceNode[] = [];
      let timerId = 0;

      const { gain, stop } = makeTrackFade(ctx, out, (stopAt) => {
        window.clearInterval(timerId);
        for (const n of continuousNodes) {
          try {
            n.stop(stopAt);
          } catch {
            // ignore
          }
        }
      });

      // Subtle vinyl hiss
      const crackleBuf = createNoiseBuffer(ctx, 4, true);
      const hiss = ctx.createBufferSource();
      hiss.buffer = crackleBuf;
      hiss.loop = true;
      const hissFilter = ctx.createBiquadFilter();
      hissFilter.type = 'bandpass';
      hissFilter.frequency.value = 2100;
      hissFilter.Q.value = 0.7;
      const hissGain = ctx.createGain();
      hissGain.gain.value = 0.045;
      hiss.connect(hissFilter);
      hissFilter.connect(hissGain);
      hissGain.connect(gain);
      hiss.start();
      continuousNodes.push(hiss);

      // Chord filter + reverb send
      const chordLp = ctx.createBiquadFilter();
      chordLp.type = 'lowpass';
      chordLp.frequency.value = 1800;
      const chordGain = ctx.createGain();
      chordGain.gain.value = 0.24;
      chordLp.connect(chordGain);
      chordGain.connect(gain);
      if (reverb) {
        const revSend = ctx.createGain();
        revSend.gain.value = 0.45;
        chordLp.connect(revSend);
        revSend.connect(reverb);
      }

      const chords = [
        [220.0, 261.63, 329.63, 392.0],   // Am7
        [146.83, 220.0, 261.63, 349.23],  // Dm7
        [196.0, 246.94, 293.66, 349.23],  // G7
        [130.81, 196.0, 246.94, 329.63],  // Cmaj7
      ];

      const whiteBuf = createNoiseBuffer(ctx, 1, false);
      const eighthSec = 60 / 72 / 2;
      let step = 0;
      let nextTime = ctx.currentTime + 0.06;

      const scheduleStep = (t: number, idx: number) => {
        const barStep = idx % 8;
        if (barStep === 0) {
          const chord = chords[Math.floor(idx / 8) % chords.length];
          const dur = eighthSec * 7.6;
          chord.forEach((freq, i) => {
            const tri = ctx.createOscillator();
            tri.type = 'triangle';
            tri.frequency.setValueAtTime(freq, t);
            tri.detune.setValueAtTime((i - 1.5) * 3, t);

            const sine = ctx.createOscillator();
            sine.type = 'sine';
            sine.frequency.setValueAtTime(freq, t);
            sine.detune.setValueAtTime((1.5 - i) * 4, t);

            const vGain = ctx.createGain();
            vGain.gain.setValueAtTime(0.0001, t);
            vGain.gain.linearRampToValueAtTime(0.16, t + 0.14);
            vGain.gain.setValueAtTime(0.14, t + dur - 0.5);
            vGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

            tri.connect(vGain);
            sine.connect(vGain);
            vGain.connect(chordLp);
            tri.start(t);
            sine.start(t);
            tri.stop(t + dur + 0.05);
            sine.stop(t + dur + 0.05);
          });
        }

        // Soft kick on 0 and 5
        if (barStep === 0 || barStep === 5) {
          const kick = ctx.createOscillator();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(118, t);
          kick.frequency.exponentialRampToValueAtTime(45, t + 0.14);

          const kGain = ctx.createGain();
          kGain.gain.setValueAtTime(0.001, t);
          kGain.gain.linearRampToValueAtTime(0.28, t + 0.008);
          kGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);

          kick.connect(kGain);
          kGain.connect(gain);
          kick.start(t);
          kick.stop(t + 0.3);
        }

        // Soft hat on odd eighths
        if (barStep % 2 === 1) {
          const hat = ctx.createBufferSource();
          hat.buffer = whiteBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 7000;
          const hGain = ctx.createGain();
          hGain.gain.setValueAtTime(0.045, t);
          hGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);

          hat.connect(hp);
          hp.connect(hGain);
          hGain.connect(gain);
          hat.start(t);
          hat.stop(t + 0.055);
        }

        // Occasional vinyl click
        if (Math.random() < 0.25) {
          const clickT = t + Math.random() * eighthSec;
          const click = ctx.createBufferSource();
          click.buffer = whiteBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 3200 + Math.random() * 2000;
          bp.Q.value = 4;
          const cGain = ctx.createGain();
          cGain.gain.setValueAtTime(0.025, clickT);
          cGain.gain.exponentialRampToValueAtTime(0.0005, clickT + 0.014);
          click.connect(bp);
          bp.connect(cGain);
          cGain.connect(gain);
          click.start(clickT);
          click.stop(clickT + 0.02);
        }
      };

      timerId = window.setInterval(() => {
        while (nextTime < ctx.currentTime + 0.12) {
          scheduleStep(nextTime, step);
          nextTime += eighthSec;
          step++;
        }
      }, 25);

      return { stop };
    },
  },
  {
    id: 'rain',
    name: '雨夜',
    en: 'Rain Room',
    mood: 'sad',
    moodLabel: '难过',
    hue: 230,
    desc: '细密白雨 · 缓慢低通铺底合成器',
    start(ctx, out, reverb) {
      const continuousNodes: AudioScheduledSourceNode[] = [];
      let dropletTimer = 0;

      const { gain, stop } = makeTrackFade(ctx, out, (stopAt) => {
        window.clearInterval(dropletTimer);
        for (const n of continuousNodes) {
          try {
            n.stop(stopAt);
          } catch {
            // ignore
          }
        }
      });

      // Rain body (pink-ish noise through LP + BP)
      const pinkBuf = createNoiseBuffer(ctx, 5, true);
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = pinkBuf;
      rainSrc.loop = true;

      const rainLp = ctx.createBiquadFilter();
      rainLp.type = 'lowpass';
      rainLp.frequency.value = 1400;

      const rainBp = ctx.createBiquadFilter();
      rainBp.type = 'bandpass';
      rainBp.frequency.value = 780;
      rainBp.Q.value = 0.5;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.36;

      rainSrc.connect(rainLp);
      rainLp.connect(rainBp);
      rainBp.connect(rainGain);
      rainGain.connect(gain);
      rainSrc.start();
      continuousNodes.push(rainSrc);

      // Slow Fmaj7 / Em7 pad with 0.05 Hz LFO on filter
      const padLp = ctx.createBiquadFilter();
      padLp.type = 'lowpass';
      padLp.frequency.value = 820;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.05;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(padLp.frequency);
      lfo.start();
      continuousNodes.push(lfo);

      const padGain = ctx.createGain();
      padGain.gain.value = 0.16;
      padLp.connect(padGain);
      padGain.connect(gain);
      if (reverb) {
        const revSend = ctx.createGain();
        revSend.gain.value = 0.55;
        padLp.connect(revSend);
        revSend.connect(reverb);
      }

      const padFreqs = [174.61, 220.0, 261.63, 329.63]; // Fmaj7
      padFreqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1.5) * 6;
        const g = ctx.createGain();
        g.gain.value = 0.18;
        osc.connect(g);
        g.connect(padLp);
        osc.start();
        continuousNodes.push(osc);
      });

      // Random droplet blips
      dropletTimer = window.setInterval(() => {
        if (Math.random() > 0.65) return;
        const t = ctx.currentTime + Math.random() * 0.2;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const base = 600 + Math.random() * 1100;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.04);

        const dGain = ctx.createGain();
        dGain.gain.setValueAtTime(0.001, t);
        dGain.gain.linearRampToValueAtTime(0.035, t + 0.008);
        dGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);

        osc.connect(dGain);
        if (reverb) dGain.connect(reverb);
        else dGain.connect(gain);
        osc.start(t);
        osc.stop(t + 0.11);
      }, 320);

      return { stop };
    },
  },
  {
    id: 'abyss',
    name: '深海',
    en: 'Abyss',
    mood: 'anxious',
    moodLabel: '焦虑',
    hue: 38,
    desc: '低频脉冲长鸣 · 远海鲸吟混响',
    start(ctx, out, reverb) {
      const continuousNodes: AudioScheduledSourceNode[] = [];
      let whaleTimer = 0;

      const { gain, stop } = makeTrackFade(ctx, out, (stopAt) => {
        window.clearInterval(whaleTimer);
        for (const n of continuousNodes) {
          try {
            n.stop(stopAt);
          } catch {
            // ignore
          }
        }
      });

      // Sine drones at 55 / 82.5 / 110 Hz with slow amplitude LFOs
      const drones = [
        { freq: 55, lfoRate: 0.07, baseAmp: 0.22 },
        { freq: 82.5, lfoRate: 0.11, baseAmp: 0.15 },
        { freq: 110, lfoRate: 0.05, baseAmp: 0.12 },
      ];

      drones.forEach(({ freq, lfoRate, baseAmp }) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const amp = ctx.createGain();
        amp.gain.value = baseAmp;

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = lfoRate;
        const lfoDepth = ctx.createGain();
        lfoDepth.gain.value = baseAmp * 0.45;
        lfo.connect(lfoDepth);
        lfoDepth.connect(amp.gain);

        osc.connect(amp);
        amp.connect(gain);
        osc.start();
        lfo.start();
        continuousNodes.push(osc, lfo);
      });

      // Low rumbling filtered noise
      const rumbleBuf = createNoiseBuffer(ctx, 4, true);
      const rumble = ctx.createBufferSource();
      rumble.buffer = rumbleBuf;
      rumble.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 140;
      const rGain = ctx.createGain();
      rGain.gain.value = 0.25;
      rumble.connect(lp);
      lp.connect(rGain);
      rGain.connect(gain);
      rumble.start();
      continuousNodes.push(rumble);

      // Occasional gliding whale tone through heavy reverb
      const triggerWhale = () => {
        const t = ctx.currentTime + 0.1;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300 + Math.random() * 40, t);
        osc.frequency.exponentialRampToValueAtTime(175 + Math.random() * 20, t + 3.0);

        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(0.0005, t);
        wGain.gain.linearRampToValueAtTime(0.09, t + 0.9);
        wGain.gain.exponentialRampToValueAtTime(0.0005, t + 3.2);

        osc.connect(wGain);
        if (reverb) wGain.connect(reverb);
        wGain.connect(gain);
        osc.start(t);
        osc.stop(t + 3.3);
      };

      whaleTimer = window.setInterval(() => {
        if (Math.random() < 0.72) triggerWhale();
      }, 6500);

      return { stop };
    },
  },
  {
    id: 'stardust',
    name: '星尘',
    en: 'Stardust',
    mood: 'tired',
    moodLabel: '疲惫',
    hue: 270,
    desc: '五声音阶玻璃钟声 · 回声延迟漫游',
    start(ctx, out, reverb) {
      const continuousNodes: AudioScheduledSourceNode[] = [];
      let bellTimer = 0;

      const { gain, stop } = makeTrackFade(ctx, out, (stopAt) => {
        window.clearInterval(bellTimer);
        for (const n of continuousNodes) {
          try {
            n.stop(stopAt);
          } catch {
            // ignore
          }
        }
      });

      // Soft airy high pad underneath
      const padVoices = [261.63, 392.0, 493.88];
      padVoices.forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = 0.04;
        osc.connect(g);
        g.connect(gain);
        osc.start();
        continuousNodes.push(osc);
      });

      // Feedback delay (0.38s, fb 0.4) -> gain + reverb
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.38;
      const fb = ctx.createGain();
      fb.gain.value = 0.4;
      delay.connect(fb);
      fb.connect(delay);

      const delayOut = ctx.createGain();
      delayOut.gain.value = 0.55;
      delay.connect(delayOut);
      delayOut.connect(gain);
      if (reverb) delayOut.connect(reverb);

      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

      const playBell = () => {
        const t = ctx.currentTime + 0.05;
        const freq = scale[Math.floor(Math.random() * scale.length)];

        const fund = ctx.createOscillator();
        fund.type = 'sine';
        fund.frequency.setValueAtTime(freq, t);

        const over = ctx.createOscillator();
        over.type = 'sine';
        over.frequency.setValueAtTime(freq * 2, t);

        const fGain = ctx.createGain();
        fGain.gain.setValueAtTime(0.001, t);
        fGain.gain.linearRampToValueAtTime(0.11, t + 0.015);
        fGain.gain.exponentialRampToValueAtTime(0.0005, t + 2.5);

        const oGain = ctx.createGain();
        oGain.gain.setValueAtTime(0.001, t);
        oGain.gain.linearRampToValueAtTime(0.028, t + 0.01);
        oGain.gain.exponentialRampToValueAtTime(0.0005, t + 1.4);

        fund.connect(fGain);
        over.connect(oGain);
        fGain.connect(delay);
        oGain.connect(delay);
        fGain.connect(gain);
        if (reverb) fGain.connect(reverb);

        fund.start(t);
        over.start(t);
        fund.stop(t + 2.6);
        over.stop(t + 1.5);
      };

      playBell();
      bellTimer = window.setInterval(() => {
        if (Math.random() < 0.85) playBell();
      }, 1150);

      return { stop };
    },
  },
  {
    id: 'pulse',
    name: '心跳',
    en: 'Pulse',
    mood: 'angry',
    moodLabel: '愤怒',
    hue: 0,
    desc: '88 BPM 暗调心跳鼓点 · 情绪宣泄律动',
    start(ctx, out, reverb) {
      const continuousNodes: AudioScheduledSourceNode[] = [];
      let timerId = 0;

      const { gain, stop } = makeTrackFade(ctx, out, (stopAt) => {
        window.clearInterval(timerId);
        for (const n of continuousNodes) {
          try {
            n.stop(stopAt);
          } catch {
            // ignore
          }
        }
      });

      // Dark D-minor drone
      const droneLp = ctx.createBiquadFilter();
      droneLp.type = 'lowpass';
      droneLp.frequency.value = 340;
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.22;
      droneLp.connect(droneGain);
      droneGain.connect(gain);

      [73.42, 110.0, 174.61].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.24 : 0.14;
        osc.connect(g);
        g.connect(droneLp);
        osc.start();
        continuousNodes.push(osc);
      });

      const noiseBuf = createNoiseBuffer(ctx, 2, false);
      const beatSec = 60 / 88;
      let beat = 0;
      let nextTime = ctx.currentTime + 0.06;

      const triggerKick = (t: number, level: number) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(98, t);
        osc.frequency.exponentialRampToValueAtTime(36, t + 0.18);

        const kGain = ctx.createGain();
        kGain.gain.setValueAtTime(0.001, t);
        kGain.gain.linearRampToValueAtTime(level, t + 0.008);
        kGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);

        osc.connect(kGain);
        kGain.connect(gain);
        osc.start(t);
        osc.stop(t + 0.28);
      };

      const scheduleBeat = (t: number, idx: number) => {
        const barBeat = idx % 4;
        if (barBeat === 0 || barBeat === 2) {
          // Heartbeat lub-dub
          triggerKick(t, 0.38);
          triggerKick(t + 0.21, 0.24);
        }

        // Filtered noise riser every 8 bars (32 beats)
        if (idx % 32 === 24) {
          const dur = beatSec * 7.5;
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          src.loop = true;

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 2.2;
          bp.frequency.setValueAtTime(220, t);
          bp.frequency.exponentialRampToValueAtTime(2200, t + dur);

          const rGain = ctx.createGain();
          rGain.gain.setValueAtTime(0.001, t);
          rGain.gain.linearRampToValueAtTime(0.16, t + dur * 0.85);
          rGain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

          src.connect(bp);
          bp.connect(rGain);
          rGain.connect(gain);
          if (reverb) rGain.connect(reverb);
          src.start(t);
          src.stop(t + dur + 0.05);
        }
      };

      timerId = window.setInterval(() => {
        while (nextTime < ctx.currentTime + 0.12) {
          scheduleBeat(nextTime, beat);
          nextTime += beatSec;
          beat++;
        }
      }, 25);

      return { stop };
    },
  },
];
