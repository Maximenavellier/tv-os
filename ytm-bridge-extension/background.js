const SERVER_BASE = 'http://localhost:4321';
let pollingActive = false;

async function postBridge(path, body) {
  try {
    await fetch(`${SERVER_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    // Server offline
  }
}

async function pickYtMusicTab() {
  const tabs = await chrome.tabs.query({ url: 'https://music.youtube.com/*' });
  if (!tabs || tabs.length === 0) return null;
  return (
    tabs.find((t) => t.audible) ||
    tabs.find((t) => t.active) ||
    tabs[0]
  );
}

async function handleToggleLikeCommand() {
  const tab = await pickYtMusicTab();
  if (!tab || typeof tab.id !== 'number') {
    return {
      ok: false,
      liked: false,
      error: 'Aucun onglet music.youtube.com ouvert.',
    };
  }

  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_LIKE' });
    return {
      ok: Boolean(res?.ok),
      liked: Boolean(res?.liked),
      error: res?.error,
    };
  } catch {
    return {
      ok: false,
      liked: false,
      error: 'Rechargez l’onglet YouTube Music une fois.',
    };
  }
}

async function pollLoop() {
  if (pollingActive) return;
  pollingActive = true;

  try {
    while (true) {
      try {
        const res = await fetch(`${SERVER_BASE}/api/ytmusic/bridge/next-command`);
        if (!res.ok) {
          await new Promise((r) => setTimeout(r, 3000));
          continue;
        }
        const msg = await res.json();
        if (msg && msg.cmd === 'toggle_like' && msg.id) {
          const outcome = await handleToggleLikeCommand();
          await postBridge('/api/ytmusic/bridge/result', {
            id: msg.id,
            ...outcome,
          });
        }
      } catch {
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  } finally {
    pollingActive = false;
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === 'YTM_STATE') {
    void postBridge('/api/ytmusic/bridge/state', {
      liked: Boolean(msg.liked),
    });
  }
});

chrome.alarms.create('tvos-ytm-keepalive', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'tvos-ytm-keepalive') {
    void pollLoop();
  }
});

chrome.runtime.onStartup.addListener(() => void pollLoop());
chrome.runtime.onInstalled.addListener(() => void pollLoop());
void pollLoop();
