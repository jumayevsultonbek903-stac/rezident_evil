// Web Audio API Sound Synthesizer for Bio-Escape (Resident Evil Style)
// All sounds are procedurally generated in real-time. No external assets required.

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientOscs = [];
    this.ambientGain = null;
    this.musicInterval = null;
    this.musicGain = null;
    this.heartbeatTimer = null;
    this.noiseBuffer = null;
    this.isEnabled = false;
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.5, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Generate White Noise Buffer for gunshots/zombies/doors
      const bufferSize = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      this.isEnabled = true;
      console.log("Audio Engine initialized successfully.");
    } catch (e) {
      console.error("Failed to initialize Web Audio API:", e);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // --- MENU SOUNDS ---
  playMenuMove() {
    if (!this.isEnabled) return;
    this.resume();

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 0.1);

    gainNode.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);

    osc.connect(gainNode);
    gainNode.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  playMenuSelect() {
    if (!this.isEnabled) return;
    this.resume();

    // High pitch double-beep
    const now = this.ctx.currentTime;
    [0, 0.06].forEach((delay) => {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, now + delay);
      
      gainNode.gain.setValueAtTime(0.1, now + delay);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + delay + 0.05);

      osc.connect(gainNode);
      gainNode.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.05);
    });
  }

  // --- AMBIENT SOUNDTRACK (Horror Drone) ---
  startAmbient() {
    if (!this.isEnabled) return;
    this.stopAmbient();
    this.stopSaveRoomMusic();

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.ambientGain.gain.linearRampToValueAtTime(0.2, this.ctx.currentTime + 2.0); // Fade in
    this.ambientGain.connect(this.masterGain);

    // Deep rumble 1 (sine at 45Hz)
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(45, this.ctx.currentTime);
    osc1.connect(this.ambientGain);
    osc1.start();
    this.ambientOscs.push(osc1);

    // Deep rumble 2 (sawtooth at 55Hz + lowpass filter)
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(80, this.ctx.currentTime);
    
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(55, this.ctx.currentTime);
    osc2.connect(filter);
    filter.connect(this.ambientGain);
    osc2.start();
    this.ambientOscs.push(osc2);

    // Wind noise swept by an LFO
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.Q.setValueAtTime(3.0, this.ctx.currentTime);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.08, this.ctx.currentTime); // very slow sweep

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(150, this.ctx.currentTime); // sweep range

    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency); // modulate center frequency
    windFilter.frequency.setValueAtTime(250, this.ctx.currentTime);

    const windGain = this.ctx.createGain();
    windGain.gain.setValueAtTime(0.05, this.ctx.currentTime);

    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientGain);

    lfo.start();
    noise.start();

    this.ambientOscs.push(lfo);
    this.ambientOscs.push(noise);

    // Random creepy metallic clangs / high pitch notes
    this.creepyNotesInterval = setInterval(() => {
      if (Math.random() > 0.4) {
        this.playCreepyAmbientNote();
      }
    }, 6000);
  }

  playCreepyAmbientNote() {
    if (!this.isEnabled || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    
    const osc = this.ctx.createOscillator();
    const delay = this.ctx.createDelay();
    const delayGain = this.ctx.createGain();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    // Dissonant minor second / tritone intervals
    const freq = [220, 233, 311, 466, 493][Math.floor(Math.random() * 5)];
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 3.0);

    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.06, now + 0.5);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 4.0);

    // Add echo/delay
    delay.delayTime.setValueAtTime(0.4, now);
    delayGain.gain.setValueAtTime(0.4, now);

    osc.connect(gainNode);
    gainNode.connect(this.ambientGain);

    // Echo loop
    gainNode.connect(delay);
    delay.connect(delayGain);
    delayGain.connect(delay);
    delayGain.connect(this.ambientGain);

    osc.start(now);
    osc.stop(now + 4.0);
  }

  stopAmbient() {
    if (this.creepyNotesInterval) {
      clearInterval(this.creepyNotesInterval);
      this.creepyNotesInterval = null;
    }
    if (this.ambientGain) {
      try {
        this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, this.ctx.currentTime);
        this.ambientGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
      } catch (e) {}
      setTimeout(() => {
        this.ambientOscs.forEach(o => {
          try { o.stop(); } catch(e) {}
        });
        this.ambientOscs = [];
        this.ambientGain = null;
      }, 600);
    }
  }

  // --- SAVE ROOM MUSIC (Piano Arpeggio) ---
  startSaveRoomMusic() {
    if (!this.isEnabled) return;
    this.stopAmbient();
    this.stopSaveRoomMusic();

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(0.25, this.ctx.currentTime + 1.5);
    this.musicGain.connect(this.masterGain);

    // Soothing chord progression: A minor -> F major -> C major -> E7
    const chords = [
      [220, 261.63, 329.63, 440], // Am (A3, C4, E4, A4)
      [174.61, 261.63, 349.23, 440], // F (F3, C4, F4, A4)
      [261.63, 329.63, 392, 523.25], // C (C4, E4, G4, C5)
      [164.81, 246.94, 329.63, 415.3] // E7 (E3, B3, E4, G#4)
    ];

    let chordIndex = 0;
    let step = 0;
    
    const playNote = () => {
      const now = this.ctx.currentTime;
      const chord = chords[chordIndex];
      // Arpeggio pattern
      const noteIndices = [0, 1, 2, 3, 2, 1];
      const noteFreq = chord[noteIndices[step % noteIndices.length]];

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const delay = this.ctx.createDelay();
      const delayGain = this.ctx.createGain();

      osc.type = 'triangle'; // Soft flute/piano tone
      osc.frequency.setValueAtTime(noteFreq, now);

      // Attack decay sustain release (envelope)
      gainNode.gain.setValueAtTime(0.08, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

      // Delay effect for spacious feel
      delay.delayTime.setValueAtTime(0.3, now);
      delayGain.gain.setValueAtTime(0.3, now);

      osc.connect(gainNode);
      gainNode.connect(this.musicGain);

      gainNode.connect(delay);
      delay.connect(delayGain);
      delayGain.connect(delay);
      delayGain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 1.5);

      step++;
      if (step % 6 === 0) {
        chordIndex = (chordIndex + 1) % chords.length;
      }
    };

    // Play a note every 350ms
    this.musicInterval = setInterval(playNote, 350);
  }

  stopSaveRoomMusic() {
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    if (this.musicGain) {
      try {
        this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, this.ctx.currentTime);
        this.musicGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.0);
      } catch (e) {}
      const g = this.musicGain;
      setTimeout(() => {
        try { g.disconnect(); } catch(e) {}
      }, 1100);
      this.musicGain = null;
    }
  }

  // --- SOUND EFFECTS (SFX) ---

  playGunshot() {
    if (!this.isEnabled) return;
    this.resume();

    const now = this.ctx.currentTime;
    
    // Noise source for explosion
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, now);
    filter.Q.setValueAtTime(2.0, now);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.4, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    // Deep boom oscillator
    const boom = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(150, now);
    boom.frequency.linearRampToValueAtTime(40, now + 0.15);

    boomGain.gain.setValueAtTime(0.5, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.masterGain);

    boom.connect(boomGain);
    boomGain.connect(this.masterGain);

    noise.start(now);
    noise.stop(now + 0.4);
    boom.start(now);
    boom.stop(now + 0.3);
  }

  playShotgun() {
    if (!this.isEnabled) return;
    this.resume();

    const now = this.ctx.currentTime;

    // Heavy burst noise
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, now);

    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.6, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    // Strong sub rumble
    const boom = this.ctx.createOscillator();
    const boomGain = this.ctx.createGain();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(80, now);
    boom.frequency.linearRampToValueAtTime(20, now + 0.3);

    const boomFilter = this.ctx.createBiquadFilter();
    boomFilter.type = 'lowpass';
    boomFilter.frequency.setValueAtTime(100, now);

    boomGain.gain.setValueAtTime(0.8, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.masterGain);

    boom.connect(boomFilter);
    boomFilter.connect(boomGain);
    boomGain.connect(this.masterGain);

    noise.start(now);
    noise.stop(now + 0.6);
    boom.start(now);
    boom.stop(now + 0.4);

    // Synthesize shotgun pump sound 0.6s later
    setTimeout(() => {
      this.playShotgunPump();
    }, 600);
  }

  playShotgunPump() {
    if (!this.isEnabled) return;
    const now = this.ctx.currentTime;
    
    // First sliding metallic click
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1000, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.1);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);

    // Second click (forward action)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(600, now + 0.15);
    osc2.frequency.exponentialRampToValueAtTime(1200, now + 0.25);
    gain2.gain.setValueAtTime(0.08, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc2.connect(gain2);
    gain2.connect(this.masterGain);
    osc2.start(now + 0.15);
    osc2.stop(now + 0.25);
  }

  playZombieGroan() {
    if (!this.isEnabled) return;
    this.resume();

    const now = this.ctx.currentTime;
    const duration = 1.2 + Math.random() * 0.6;
    
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    
    // Tremolo LFO for crackly throat effect
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.setValueAtTime(18 + Math.random() * 8, now);
    lfoGain.gain.setValueAtTime(15, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    osc.type = 'sawtooth';
    const baseFreq = 85 + Math.random() * 20;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.7, now + duration);

    // Bandpass filter to sound hollow/throaty
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(350, now);
    filter.Q.setValueAtTime(1.5, now);

    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.12, now + 0.2);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    // Distortion/WaveShaper
    const shaper = this.ctx.createWaveShaper();
    const makeDistortionCurve = (amount) => {
      const k = typeof amount === 'number' ? amount : 50;
      const n_samples = 44100;
      const curve = new Float32Array(n_samples);
      const deg = Math.PI / 180;
      for (let i = 0; i < n_samples; ++i) {
        const x = (i * 2) / n_samples - 1;
        curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
      }
      return curve;
    };
    shaper.curve = makeDistortionCurve(100);
    shaper.oversample = '4x';

    osc.connect(filter);
    filter.connect(shaper);
    shaper.connect(gainNode);
    gainNode.connect(this.masterGain);

    lfo.start(now);
    osc.start(now);

    lfo.stop(now + duration);
    osc.stop(now + duration);
  }

  playZombieBite() {
    if (!this.isEnabled) return;
    const now = this.ctx.currentTime;

    // Wet/fleshy bite sound
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(150, now);
    filter.Q.setValueAtTime(4, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(now);
    noise.stop(now + 0.15);
  }

  playHeal() {
    if (!this.isEnabled) return;
    const now = this.ctx.currentTime;
    // Ascending pure tone synth harp
    [0, 0.08, 0.16, 0.24].forEach((delay, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 * Math.pow(1.25, idx), now + delay);
      
      gain.gain.setValueAtTime(0.08, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.4);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.45);
    });
  }

  playDoorOpen() {
    if (!this.isEnabled) return;
    this.resume();

    const now = this.ctx.currentTime;
    
    // Slow creaking noise (modulated pitch)
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.linearRampToValueAtTime(320, now + 0.8);

    // LFO to modulate pitch to make it creaky
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.setValueAtTime(25, now);
    lfoGain.gain.setValueAtTime(15, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, now);

    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.06, now + 0.1);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.masterGain);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.8);
    osc.stop(now + 0.8);

    // Clunk closing sound 0.7s later
    setTimeout(() => {
      this.playDoorClunk();
    }, 700);
  }

  playDoorClunk() {
    if (!this.isEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(now + 0.2);
  }

  playTypewriterKey() {
    if (!this.isEnabled) return;
    const now = this.ctx.currentTime;
    
    // Quick click
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1500, now);
    
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  playTypewriterBell() {
    if (!this.isEnabled) return;
    const now = this.ctx.currentTime;
    
    // Clean high pitch ring
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2200, now);
    
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  // --- HEARTBEAT MONITOR ---
  startHeartbeat(status) {
    if (!this.isEnabled) return;
    this.stopHeartbeat();

    let interval = 1500; // FINE
    if (status === 'caution') interval = 1000;
    if (status === 'danger') interval = 550;

    const playThump = () => {
      const now = this.ctx.currentTime;
      // First thump
      const osc1 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(55, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(this.masterGain);
      osc1.start(now);
      osc1.stop(now + 0.15);

      // Second thump (160ms later)
      const osc2 = this.ctx.createOscillator();
      const gain2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(50, now + 0.16);
      gain2.gain.setValueAtTime(0.12, now + 0.16);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.16 + 0.12);
      osc2.connect(gain2);
      gain2.connect(this.masterGain);
      osc2.start(now + 0.16);
      osc2.stop(now + 0.16 + 0.15);
    };

    playThump(); // Play immediately
    this.heartbeatTimer = setInterval(playThump, interval);
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}

export const gameAudio = new AudioEngine();
