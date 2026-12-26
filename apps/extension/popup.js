import { collect } from './collect.js';

const SITE = 'https://peakfiction.netlify.app';
const LOCAL = 'http://127.0.0.1:3100';
const status = document.getElementById('status');
const send = document.getElementById('send');
const file = document.getElementById('file');
const local = document.getElementById('local');

const WHY = {
  'no-tab': 'Open crunchyroll.com in this tab first, signed in, then click here again.',
  'no-token': 'Reload the Crunchyroll page once, wait for it to finish loading, then click here again.',
  'signed-out': 'Sign in on crunchyroll.com first, then click here again.',
  'unknown-shape': 'Crunchyroll answered in a way this version does not understand. Nothing was sent. Please report it at github.com/Cst2989/peakfiction/issues.',
  empty: 'Your Crunchyroll history is empty, so there is nothing to send.',
  failed: 'Crunchyroll did not answer. Try again in a minute.',
};
const say = (text, error = false) => { status.hidden = false; status.textContent = text; status.classList.toggle('error', error); };
const busy = (on) => { send.disabled = on; file.disabled = on; };

/** Asks the Crunchyroll tab for the history. Returns null after telling the person why it could not. */
async function read() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !/^https:\/\/www\.crunchyroll\.com\//.test(tab.url ?? '')) { say(WHY['no-tab'], true); return null; }
  say('Reading your history. A long one takes a minute.');
  let answer;
  try {
    const [run] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: collect });
    answer = run && run.result;
  } catch {
    answer = { ok: false, reason: 'failed' };
  }
  if (!answer || !answer.ok) { say(WHY[answer?.reason] ?? (String(answer?.reason).startsWith('crunchyroll-') ? `Crunchyroll refused the request (${answer.reason.slice(12)}). Nothing was sent.` : WHY.failed), true); return null; }
  if (answer.groups.length === 0) { say(WHY.empty, true); return null; }
  return answer;
}

send.addEventListener('click', async () => {
  busy(true);
  try {
    const answer = await read();
    if (!answer) return;
    await chrome.storage.local.set({ crunchyroll: { groups: answer.groups, at: Date.now() } });
    say(`Found ${answer.groups.length} seasons. Opening Peak Fiction.`);
    await chrome.tabs.create({ url: `${local.checked ? LOCAL : SITE}/import/crunchyroll` });
  } finally {
    busy(false);
  }
});

file.addEventListener('click', async () => {
  busy(true);
  try {
    const answer = await read();
    if (!answer) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ groups: answer.groups }, null, 2)], { type: 'application/json' }));
    link.download = 'crunchyroll-history.json';
    link.click();
    say(`Saved ${answer.groups.length} seasons. Choose the file on Peak Fiction, under More, Import from Crunchyroll.`);
  } finally {
    busy(false);
  }
});

chrome.storage.local.get('local').then(({ local: on }) => { local.checked = Boolean(on); });
local.addEventListener('change', () => void chrome.storage.local.set({ local: local.checked }));
