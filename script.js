(() => {
  'use strict';

  const IMPROVISERS = [
    { name: 'Andrea Zanni', src: 'img/andrea-zanni.jpg' },
    { name: 'Barbara Buono', src: 'img/barbara-buono.jpg' },
    { name: 'Daniel Zotti', src: 'img/daniel-zotti.jpg' },
    { name: 'Daniele Ferrari', src: 'img/daniele-ferrari.jpg' },
    { name: 'Daniele Sala', src: 'img/daniele-sala.jpg' },
    { name: 'Diego Martone', src: 'img/diego-martone.jpg' },
    { name: 'Manuele Zecchini', src: 'img/manuele-zecchini.jpg' },
    { name: 'Max Caiti', src: 'img/max-caiti.jpg' },
    { name: 'Stefania Malaguti', src: 'img/stefania-malaguti.jpg' },
  ];

  const exhibit = document.querySelector('.exhibit');
  const paintingTrigger = document.getElementById('painting-trigger');
  const revealImg = document.getElementById('reveal-painting');
  const plaquePrompt = document.getElementById('plaque-prompt');
  const plaqueResult = document.getElementById('plaque-result');
  const personNameEl = document.getElementById('person-name');
  const retryBtn = document.getElementById('retry-btn');
  const announcer = document.getElementById('live-announcer');

  const preloaded = new Map();
  let deck = [];
  let lastPickedIndex = -1;
  let isRevealed = false;
  let isBusy = false;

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
   * Build a new equiprobable Fisher-Yates shuffled deck of all 9 improvisers,
   * ensuring the first draw of a new cycle never repeats the last draw of the previous one.
   */
  function refillDeck() {
    const indices = IMPROVISERS.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    if (indices.length > 1 && indices[indices.length - 1] === lastPickedIndex) {
      // Deck pops from the end; swap last element with a random earlier slot.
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
    // Prepare the next cycle's top image ahead of time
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

  function triggerBloom() {
    exhibit.classList.remove('is-blooming');
    // Force reflow so the bloom animation replays cleanly on every reveal
    void exhibit.offsetWidth;
    exhibit.classList.add('is-blooming');
  }

  async function revealNext() {
    if (isBusy || isRevealed) return;
    isBusy = true;

    const person = drawNextImproviser();

    try {
      await preloadImage(person.src);
    } catch (_) {
      // Proceed even if decode throws
    }

    revealImg.src = person.src;
    revealImg.alt = `Son of Impro: ${person.name} dietro la mela`;
    revealImg.removeAttribute('aria-hidden');

    personNameEl.textContent = person.name;
    plaquePrompt.hidden = true;
    plaqueResult.hidden = false;

    paintingTrigger.removeAttribute('aria-describedby');
    paintingTrigger.setAttribute(
      'aria-label',
      `Dietro la mela c'è ${person.name}. Clicca sul quadro per rimettere la mela e riprovare.`
    );

    requestAnimationFrame(() => {
      exhibit.classList.add('is-revealed');
      triggerBloom();
      isRevealed = true;
      announcer.textContent = `Dietro la mela c'è ${person.name}.`;
      window.setTimeout(() => {
        isBusy = false;
      }, 280);
    });
  }

  function resetToApple() {
    if (isBusy || !isRevealed) return;
    isBusy = true;

    exhibit.classList.remove('is-revealed', 'is-blooming');
    revealImg.setAttribute('aria-hidden', 'true');

    plaqueResult.hidden = true;
    plaquePrompt.hidden = false;

    paintingTrigger.setAttribute('aria-describedby', 'plaque-prompt');
    paintingTrigger.setAttribute(
      'aria-label',
      'Clicca sul quadro per vedere chi si nasconde dietro la mela'
    );

    isRevealed = false;
    announcer.textContent = 'Quadro ripristinato con la mela. Clicca sul quadro per scoprire un altro improvvisatore.';

    window.setTimeout(() => {
      isBusy = false;
    }, 280);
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

  // Initialize shuffled deck and gently preload images after LCP has settled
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
