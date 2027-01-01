(() => {
  'use strict';

  const IMPROVISERS = [
    { name: 'Andrea Zanni', src: 'img/andrea-zanni.jpg' },
    { name: 'Antonio Vulpio', src: 'img/antonio-vulpio.jpg' },
    { name: 'Barbara Buono', src: 'img/barbara-buono.jpg' },
    { name: 'Daniel Zotti', src: 'img/daniel-zotti.jpg' },
    { name: 'Daniele Daniele', src: 'img/daniele-daniele.jpg' },
    { name: 'Daniele Ferrari', src: 'img/daniele-ferrari.jpg' },
    { name: 'Daniele Sala', src: 'img/daniele-sala.jpg' },
    { name: 'Diego Ingold', src: 'img/diego-ingold.jpg' },
    { name: 'Diego Martone', src: 'img/diego-martone.jpg' },
    { name: 'Emanuele Zazza Ceripa', src: 'img/emanuele-zazza-ceripa.jpg' },
    { name: 'Fabio Magnani', src: 'img/fabio-magnani.jpg' },
    { name: 'Felipe Ortiz', src: 'img/felipe-ortiz.jpg' },
    { name: 'Feña Ortalli', src: 'img/fena-ortalli.jpg' },
    { name: 'Gael Perry', src: 'img/gael-perry.jpg' },
    { name: 'Gregory Eve', src: 'img/gregory-eve.jpg' },
    { name: 'Hila Di Castro', src: 'img/hila-di-castro.jpg' },
    { name: 'Manuele Zecchini', src: 'img/manuele-zecchini.jpg' },
    { name: 'Max Caiti', src: 'img/max-caiti.jpg' },
    { name: 'Paula Galimberti', src: 'img/paula-galimberti.jpg' },
    { name: 'Stefania Malaguti', src: 'img/stefania-malaguti.jpg' },
    { name: 'Tiziano Storti', src: 'img/tiziano-storti.jpg' },
    { name: 'Vincent Van Nieuwenhuyze', src: 'img/vincent-van-nieuwenhuyze.jpg' },
  ];

  const REVEAL_DURATION_MS = 3400;
  const PLAQUE_REVEAL_DELAY_MS = 2650;
  const RESET_DURATION_MS = 750;

  const exhibit = document.querySelector('.exhibit');
  const paintingCard = document.querySelector('.painting-card');
  const paintingTrigger = document.getElementById('painting-trigger');
  const revealImg = document.getElementById('reveal-painting');
  const plaquePrompt = document.getElementById('plaque-prompt');
  const plaqueSuspense = document.getElementById('plaque-suspense');
  const plaqueResult = document.getElementById('plaque-result');
  const personNameEl = document.getElementById('person-name');
  const retryBtn = document.getElementById('retry-btn');
  const announcer = document.getElementById('live-announcer');

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const preloaded = new Map();
  let deck = [];
  let lastPickedIndex = -1;
  let isRevealed = false;
  let isBusy = false;
  let activeTimers = [];

  function clearTimers() {
    activeTimers.forEach((id) => window.clearTimeout(id));
    activeTimers = [];
  }

  /**
   * Cryptographically uniform integer in [0, maxExclusive).
   */
  function randomInt(maxExclusive) {
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
      const buf = new Uint32Array(1);
      let val;
      do {
        window.crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  /**
   * Build a new equiprobable Fisher-Yates shuffled deck of all improvisers,
   * ensuring the first draw of a new cycle never repeats the last draw of the previous one.
   */
  function refillDeck() {
    const indices = IMPROVISERS.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    if (indices.length > 1 && indices[indices.length - 1] === lastPickedIndex) {
      const swapWith = randomInt(indices.length - 1);
      const lastPos = indices.length - 1;
      [indices[lastPos], indices[swapWith]] = [indices[swapWith], indices[lastPos]];
    }
    deck = indices;
  }

  function peekNextIndex() {
    if (deck.length === 0) {
      refillDeck();
    }
    return deck[deck.length - 1];
  }

  function drawNextImproviser() {
    if (deck.length === 0) {
      refillDeck();
    }
    const idx = deck.pop();
    lastPickedIndex = idx;
    preloadImage(IMPROVISERS[peekNextIndex()].src);
    return IMPROVISERS[idx];
  }

  function preloadImage(src) {
    if (preloaded.has(src)) {
      return preloaded.get(src);
    }
    const img = new Image();
    img.decoding = 'async';
    const promise = new Promise((resolve) => {
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {}).finally(() => resolve(img));
        } else {
          resolve(img);
        }
      };
      img.onerror = () => resolve(img);
    });
    img.src = src;
    preloaded.set(src, promise);
    return promise;
  }

  function showResultPlaque(person) {
    plaqueSuspense.hidden = true;
    personNameEl.textContent = person.name;
    plaqueResult.hidden = false;

    paintingTrigger.removeAttribute('aria-describedby');
    paintingTrigger.setAttribute(
      'aria-label',
      `Dietro la mela c'è ${person.name}. Clicca sul quadro per rimettere la mela e riprovare.`
    );
    announcer.textContent = `Dietro la mela c'è ${person.name}.`;
  }

  async function revealNext() {
    if (isBusy || isRevealed) return;
    isBusy = true;
    clearTimers();

    const person = drawNextImproviser();

    try {
      await preloadImage(person.src);
    } catch (_) {
      // Proceed even if decode throws
    }

    revealImg.src = person.src;
    revealImg.alt = `Son of Impro: ${person.name} dietro la mela`;
    revealImg.removeAttribute('aria-hidden');

    if (reducedMotionQuery.matches) {
      exhibit.classList.add('is-revealed');
      plaquePrompt.hidden = true;
      showResultPlaque(person);
      isRevealed = true;
      isBusy = false;
      return;
    }

    // Start suspenseful plaque state immediately while the 3D frame lifts and turns
    plaquePrompt.hidden = true;
    plaqueResult.hidden = true;
    plaqueSuspense.hidden = false;
    paintingTrigger.setAttribute('aria-describedby', 'plaque-suspense');
    announcer.textContent = 'Il quadro si sta girando…';

    exhibit.classList.remove('is-revealing');
    void paintingCard.offsetWidth;
    exhibit.classList.add('is-revealing');

    // Reveal the name right as the portrait turns face-forward
    const plaqueTimer = window.setTimeout(() => {
      showResultPlaque(person);
    }, PLAQUE_REVEAL_DELAY_MS);

    const finishReveal = () => {
      clearTimers();
      exhibit.classList.remove('is-revealing');
      exhibit.classList.add('is-revealed');
      if (plaqueResult.hidden) {
        showResultPlaque(person);
      }
      isRevealed = true;
      isBusy = false;
    };

    const onAnimEnd = (event) => {
      if (event.target !== paintingCard) return;
      paintingCard.removeEventListener('animationend', onAnimEnd);
      finishReveal();
    };
    paintingCard.addEventListener('animationend', onAnimEnd);

    // Safety fallback in case animationend is skipped (e.g. tab backgrounded)
    const fallbackTimer = window.setTimeout(() => {
      paintingCard.removeEventListener('animationend', onAnimEnd);
      if (isBusy) finishReveal();
    }, REVEAL_DURATION_MS + 150);

    activeTimers.push(plaqueTimer, fallbackTimer);
  }

  function resetToApple() {
    if (isBusy || !isRevealed) return;
    isBusy = true;
    clearTimers();

    exhibit.classList.remove('is-revealed', 'is-revealing');
    revealImg.setAttribute('aria-hidden', 'true');

    plaqueResult.hidden = true;
    plaqueSuspense.hidden = true;
    plaquePrompt.hidden = false;

    paintingTrigger.setAttribute('aria-describedby', 'plaque-prompt');
    paintingTrigger.setAttribute(
      'aria-label',
      'Clicca sul quadro per vedere chi si nasconde dietro la mela'
    );
    announcer.textContent = 'Quadro ripristinato con la mela. Clicca sul quadro per scoprire un altro improvvisatore.';

    const unlockDelay = reducedMotionQuery.matches ? 100 : RESET_DURATION_MS;
    const resetTimer = window.setTimeout(() => {
      isRevealed = false;
      isBusy = false;
    }, unlockDelay);
    activeTimers.push(resetTimer);
  }

  paintingTrigger.addEventListener('click', () => {
    if (isRevealed) {
      resetToApple();
    } else {
      revealNext();
    }
  });

  retryBtn.addEventListener('click', () => {
    resetToApple();
    paintingTrigger.focus({ preventScroll: true });
  });

  refillDeck();

  window.addEventListener('load', () => {
    const firstUp = IMPROVISERS[peekNextIndex()];
    preloadImage(firstUp.src);

    const preloadRest = () => {
      IMPROVISERS.forEach((p) => preloadImage(p.src));
    };

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(preloadRest, { timeout: 2000 });
    } else {
      window.setTimeout(preloadRest, 600);
    }
  });
})();
