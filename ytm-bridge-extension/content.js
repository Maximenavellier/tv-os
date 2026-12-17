(() => {
  function findLikeElements() {
    const bar = document.querySelector('ytmusic-player-bar');
    if (!bar) return { renderer: null, button: null };

    const renderer =
      bar.querySelector('ytmusic-like-button-renderer') ||
      bar.querySelector('#like-button-renderer');

    const root = renderer || bar;
    let button =
      root.querySelector('#button-shape-like button') ||
      root.querySelector('.like button') ||
      root.querySelector('yt-button-shape.like button');

    if (!button) {
      const candidates = root.querySelectorAll('button[aria-pressed], button[aria-label]');
      for (const btn of candidates) {
        const label = (btn.getAttribute('aria-label') || '').toLowerCase();
        if (label.includes("n'aime pas") || label.includes('dislike')) continue;
        if (
          label.includes('like') ||
          label.includes("j'aime") ||
          label.includes('j’aime') ||
          label.includes('aime')
        ) {
          button = btn;
          break;
        }
      }
    }

    return { renderer, button };
  }

  function readLiked() {
    const { renderer, button } = findLikeElements();
    if (renderer) {
      const status = renderer.getAttribute('like-status');
      if (status === 'LIKE') return true;
      if (status === 'INDIFFERENT' || status === 'DISLIKE') return false;
    }
    if (button) {
      return button.getAttribute('aria-pressed') === 'true';
    }
    return false;
  }

  let lastSentLiked = null;
  function reportState(force = false) {
    const liked = readLiked();
    if (!force && liked === lastSentLiked) return;
    lastSentLiked = liked;
    try {
      chrome.runtime.sendMessage({ type: 'YTM_STATE', liked });
    } catch {
      // Ignore if service worker is waking up
    }
  }

  const observer = new MutationObserver(() => {
    reportState(false);
  });

  function attachObserver() {
    const bar = document.querySelector('ytmusic-player-bar');
    if (bar) {
      observer.observe(bar, {
        subtree: true,
        attributes: true,
        attributeFilter: ['like-status', 'aria-pressed'],
      });
      reportState(true);
      return true;
    }
    return false;
  }

  if (!attachObserver()) {
    const waitTimer = window.setInterval(() => {
      if (attachObserver()) {
        window.clearInterval(waitTimer);
      }
    }, 800);
  }

  window.setInterval(() => reportState(false), 2000);

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'GET_LIKE_STATE') {
      sendResponse({ ok: true, liked: readLiked() });
      return false;
    }

    if (msg?.type === 'TOGGLE_LIKE') {
      const { button } = findLikeElements();
      if (!button) {
        sendResponse({
          ok: false,
          liked: readLiked(),
          error: 'Bouton J’aime introuvable dans le lecteur YouTube Music.',
        });
        return false;
      }

      button.click();
      window.setTimeout(() => {
        const nextLiked = readLiked();
        lastSentLiked = nextLiked;
        sendResponse({ ok: true, liked: nextLiked });
      }, 200);
      return true;
    }

    return false;
  });
})();
