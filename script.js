(function () {
  const CANDLE_COUNT = 5;
  const STORAGE_KEY = "prj-bday-candles-v1";
  const MUSIC_PREF_KEY = "prj-bday-music-v1";

  const row = document.getElementById("candlesRow");
  const hint = document.getElementById("statusHint");
  const cakeWrap = document.getElementById("cakeWrap");
  const spinner = document.getElementById("cakeSpinner");
  const confettiLayer = document.getElementById("confetti");
  const btnMusic = document.getElementById("btnMusic");
  const btnStop = document.getElementById("btnStop");
  const btnRestart = document.getElementById("btnRestart");

  const BirthdayMusic = (function () {
    const PITCH = {
      C4: 261.63,
      D4: 293.66,
      E4: 329.63,
      F4: 349.23,
      G4: 392.0,
      A4: 440.0,
      B4: 493.88,
      C5: 523.25,
      F5: 698.46,
      G5: 783.99,
      Bb4: 466.16,
    };

    const MELODY = [
      ["C4", 0.5],
      ["C4", 0.5],
      ["D4", 1],
      ["C4", 1],
      ["F4", 1],
      ["E4", 2],
      ["C4", 0.5],
      ["C4", 0.5],
      ["D4", 1],
      ["C4", 1],
      ["G4", 1],
      ["F4", 2],
      ["C4", 0.5],
      ["C4", 0.5],
      ["C5", 1],
      ["A4", 1],
      ["F4", 1],
      ["E4", 1],
      ["D4", 2],
      ["Bb4", 0.5],
      ["Bb4", 0.5],
      ["A4", 1],
      ["F4", 1],
      ["G4", 1],
      ["F4", 2.5],
    ];

    const BEAT = 0.42;
    let audioCtx = null;
    let playing = false;
    let loopTimer = null;

    function melodyDuration() {
      return MELODY.reduce((sum, [, beats]) => sum + beats * BEAT, 0);
    }

    function getCtx() {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      return audioCtx;
    }

    function playNote(freq, start, duration) {
      const ctx = getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const peak = 0.18;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.start(start);
      osc.stop(start + duration + 0.08);
    }

    function playOnce() {
      const ctx = getCtx();
      const startAt = ctx.currentTime + 0.05;
      let t = startAt;
      for (const [note, beats] of MELODY) {
        const dur = beats * BEAT * 0.92;
        playNote(PITCH[note], t, dur);
        t += beats * BEAT;
      }
      return melodyDuration();
    }

    function scheduleLoop() {
      const len = playOnce();
      loopTimer = window.setTimeout(() => {
        if (playing) scheduleLoop();
      }, len * 1000);
    }

    function start() {
      if (playing) return;
      playing = true;
      scheduleLoop();
    }

    function stop() {
      playing = false;
      if (loopTimer) {
        clearTimeout(loopTimer);
        loopTimer = null;
      }
    }

    return { start, stop };
  })();

  function loadMusicPref() {
    try {
      const raw = localStorage.getItem(MUSIC_PREF_KEY);
      if (raw === null) return true;
      return JSON.parse(raw) !== false;
    } catch (_) {
      return true;
    }
  }

  function saveMusicPref(enabled) {
    try {
      localStorage.setItem(MUSIC_PREF_KEY, JSON.stringify(enabled));
    } catch (_) {}
  }

  let musicEnabled = loadMusicPref();

  const SPIN_SPEED_CLASSES = ["is-spinning--2", "is-spinning--3", "is-spinning--4", "is-spinning--5"];

  let spinPaused = false;
  let confettiTimer = null;
  let celebrationEffectsStopped = false;

  const CONFETTI_COLORS = ["#ff6b9d", "#ffd56b", "#c4a8ff", "#7ec8e3", "#fff8f0"];
  const CONFETTI_MAX_PIECES = 120;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (data && Array.isArray(data.lit) && data.lit.length === CANDLE_COUNT) {
        return data.lit.map(Boolean);
      }
    } catch (_) {}
    return null;
  }

  function saveState(litFlags) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ lit: litFlags }));
    } catch (_) {}
  }

  const initialLit = loadState() || Array(CANDLE_COUNT).fill(false);

  const candles = [];

  for (let i = 0; i < CANDLE_COUNT; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "candle" + (initialLit[i] ? " is-lit" : "");
    btn.setAttribute("aria-pressed", initialLit[i] ? "true" : "false");
    btn.setAttribute("aria-label", initialLit[i] ? `Candle ${i + 1}, lit` : `Candle ${i + 1}, not lit. Tap to light.`);

    const striped = i % 2 === 1;
    btn.innerHTML = `
      <span class="flame-wrap" aria-hidden="true"><span class="flame"></span></span>
      <span class="wick" aria-hidden="true"></span>
      <span class="candle-body${striped ? " candle-body--striped" : ""}" aria-hidden="true"></span>
    `;

    row.appendChild(btn);
    candles.push({ el: btn, lit: initialLit[i] });
  }

  function countLit() {
    return candles.filter((c) => c.lit).length;
  }

  let celebrated = countLit() === CANDLE_COUNT;

  function getSpinnerAngle() {
    if (!spinner) return 0;
    const t = getComputedStyle(spinner).transform;
    if (!t || t === "none") return 0;
    const m = new DOMMatrix(t);
    return Math.atan2(m.b, m.a) * (180 / Math.PI);
  }

  function clearSpinnerInlineStyles() {
    if (!spinner) return;
    spinner.style.transition = "";
    spinner.style.transform = "";
  }

  function isSpinning() {
    return cakeWrap.classList.contains("is-spinning");
  }

  function updateMusicButton() {
    if (!btnMusic) return;
    btnMusic.classList.toggle("is-on", musicEnabled);
    btnMusic.setAttribute("aria-pressed", musicEnabled ? "true" : "false");
    btnMusic.setAttribute("aria-label", musicEnabled ? "Music on" : "Music off");
    btnMusic.title = musicEnabled ? "Music on" : "Music off";
  }

  function syncCelebrationMusic() {
    if (celebrated && musicEnabled && !celebrationEffectsStopped) {
      BirthdayMusic.start();
    } else {
      BirthdayMusic.stop();
    }
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    saveMusicPref(musicEnabled);
    updateMusicButton();
    syncCelebrationMusic();
  }

  function updateControls() {
    const n = countLit();
    const canStopSpin = n > 0 && n < CANDLE_COUNT && (isSpinning() || spinPaused);
    const canStopCelebration = celebrated && !celebrationEffectsStopped;
    const canStop = canStopCelebration || canStopSpin;

    if (btnStop) {
      btnStop.disabled = !canStop;
      btnStop.classList.toggle("is-active", spinPaused || celebrationEffectsStopped);
      if (canStopCelebration) {
        btnStop.setAttribute("aria-label", "Stop celebration");
        btnStop.title = "Stop";
      } else if (spinPaused) {
        btnStop.setAttribute("aria-label", "Spinning stopped");
        btnStop.title = "Stop";
      } else {
        btnStop.setAttribute("aria-label", "Stop spinning");
        btnStop.title = "Stop";
      }
    }
    updateMusicButton();
  }

  function spawnConfettiPiece() {
    const p = document.createElement("div");
    p.className = "confetti-piece";
    p.style.left = Math.random() * 100 + "%";
    p.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    p.style.animationDuration = 2.2 + Math.random() * 2.2 + "s";
    p.style.animationDelay = Math.random() * 0.15 + "s";
    const size = 6 + Math.floor(Math.random() * 6);
    p.style.width = size + "px";
    p.style.height = size + "px";
    confettiLayer.appendChild(p);
    p.addEventListener("animationend", () => p.remove(), { once: true });

    while (confettiLayer.children.length > CONFETTI_MAX_PIECES) {
      confettiLayer.firstElementChild?.remove();
    }
  }

  function startConfettiRain() {
    if (!confettiLayer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    stopConfettiRain();

    const tick = () => {
      const batch = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < batch; i++) spawnConfettiPiece();
    };

    tick();
    confettiTimer = window.setInterval(tick, 320);
  }

  function stopConfettiRain() {
    if (confettiTimer) {
      clearInterval(confettiTimer);
      confettiTimer = null;
    }
    clearConfetti();
  }

  function syncCelebrationEffects() {
    if (celebrated && !celebrationEffectsStopped) {
      startConfettiRain();
      syncCelebrationMusic();
    } else {
      stopConfettiRain();
    }
  }

  function stopCelebrationEffects() {
    celebrationEffectsStopped = true;
    stopConfettiRain();
    BirthdayMusic.stop();
    updateControls();
    setHint();
  }

  function onStopClick() {
    if (celebrated && !celebrationEffectsStopped) {
      stopCelebrationEffects();
      return;
    }
    pauseSpin();
  }

  function pauseSpin() {
    if (!isSpinning()) return;

    const angle = getSpinnerAngle();
    cakeWrap.classList.remove("is-spinning", ...SPIN_SPEED_CLASSES);
    spinner.style.transform = `rotate(${angle}deg)`;
    spinPaused = true;
    updateControls();
    setHint();
  }

  function updateSpin() {
    const n = countLit();
    cakeWrap.classList.remove("is-spinning", ...SPIN_SPEED_CLASSES);

    if (n === 0) {
      spinPaused = false;
      clearSpinnerInlineStyles();
      updateControls();
      return;
    }

    if (spinPaused || n >= CANDLE_COUNT) {
      updateControls();
      return;
    }

    clearSpinnerInlineStyles();
    cakeWrap.classList.add("is-spinning");
    if (n >= 2) {
      cakeWrap.classList.add(`is-spinning--${n}`);
    }
    updateControls();
  }

  function stopSpinForCelebration(onDone) {
    cakeWrap.classList.remove("is-spinning", ...SPIN_SPEED_CLASSES);

    if (!spinner || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onDone?.();
      return;
    }

    const angle = getSpinnerAngle();
    spinner.style.transform = `rotate(${angle}deg)`;
    spinner.style.transition = "transform 0.8s cubic-bezier(0.22, 1, 0.36, 1)";

    requestAnimationFrame(() => {
      spinner.style.transform = "rotate(0deg)";
    });

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearSpinnerInlineStyles();
      onDone?.();
    };

    spinner.addEventListener("transitionend", finish, { once: true });
    setTimeout(finish, 950);
  }

  function exitCelebration() {
    celebrated = false;
    celebrationEffectsStopped = false;
    cakeWrap.classList.remove("is-celebrating");
    spinPaused = false;
    clearSpinnerInlineStyles();
    stopConfettiRain();
    BirthdayMusic.stop();
  }

  function clearConfetti() {
    if (confettiLayer) confettiLayer.innerHTML = "";
  }

  function restart() {
    spinPaused = false;
    celebrated = false;
    celebrationEffectsStopped = false;
    cakeWrap.classList.remove("is-celebrating", "is-spinning", ...SPIN_SPEED_CLASSES);
    clearSpinnerInlineStyles();
    stopConfettiRain();
    BirthdayMusic.stop();

    candles.forEach((c, i) => {
      c.lit = false;
      c.el.classList.remove("is-lit");
      c.el.setAttribute("aria-pressed", "false");
      c.el.setAttribute("aria-label", `Candle ${i + 1}, not lit. Tap to light.`);
    });

    saveState(Array(CANDLE_COUNT).fill(false));
    updateSpin();
    setHint();
    updateControls();
  }

  function setHint() {
    const n = countLit();
    if (n === CANDLE_COUNT) {
      hint.textContent = celebrationEffectsStopped
        ? "Party paused — restart to play again"
        : "Every candle is lit — thank you for celebrating PRJ.";
      hint.classList.add("hint--celebrate");
    } else if (n === 0) {
      hint.textContent = "Light the first candle — then the cake starts spinning";
      hint.classList.remove("hint--celebrate");
    } else if (spinPaused) {
      hint.textContent = "Spinning stopped — light more candles or restart";
      hint.classList.remove("hint--celebrate");
    } else if (n === 1) {
      hint.textContent = "It's spinning! Light the rest while you can";
      hint.classList.remove("hint--celebrate");
    } else {
      hint.textContent = `${n} of ${CANDLE_COUNT} lit — the cake is picking up speed`;
      hint.classList.remove("hint--celebrate");
    }
  }

  function onAllLit() {
    if (celebrated) return;
    celebrated = true;
    celebrationEffectsStopped = false;

    stopSpinForCelebration(() => {
      cakeWrap.classList.add("is-celebrating");
      syncCelebrationEffects();
      updateControls();
    });
  }

  candles.forEach((c, i) => {
    c.el.addEventListener("click", () => {
      c.lit = !c.lit;
      c.el.classList.toggle("is-lit", c.lit);
      c.el.setAttribute("aria-pressed", c.lit ? "true" : "false");
      c.el.setAttribute(
        "aria-label",
        c.lit ? `Candle ${i + 1}, lit. Tap to extinguish.` : `Candle ${i + 1}, not lit. Tap to light.`
      );
      const flags = candles.map((x) => x.lit);
      saveState(flags);
      updateSpin();
      setHint();
      if (flags.every(Boolean)) {
        spinPaused = false;
        onAllLit();
      } else if (celebrated) {
        exitCelebration();
      }
      updateControls();
    });
  });

  btnStop?.addEventListener("click", onStopClick);
  btnRestart?.addEventListener("click", restart);
  btnMusic?.addEventListener("click", toggleMusic);

  if (celebrated) {
    cakeWrap.classList.add("is-celebrating");
  }

  updateSpin();
  setHint();
  updateControls();
  syncCelebrationEffects();
  if (celebrated) {
    hint.classList.add("hint--celebrate");
  }
})();
