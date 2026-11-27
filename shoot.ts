// Takes the screenshots in screenshots/ from a real render of app/ (Node 22+, standard library only).
// It serves app/ with serve.ts, opens headless Chrome through the DevTools protocol, and for each entry of
// shots.json sets the viewport, opens the page and saves a JPEG kept under the gate's 256 KiB cap.
//
//   node shoot.ts            (set CHROME=/path/to/chrome if Chrome is not found)

import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Shot = { file: string; path: string; viewport: { width: number; height: number } };

const root = fileURLToPath(new URL('.', import.meta.url));
const shots: Shot[] = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const SITE_PORT = 8131;
const DEBUG_PORT = 9333;
const MAX_BYTES = 256 * 1024;

function findChrome(): string {
  const candidates = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome not found: set CHROME to its path.');
  return found;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls a local URL until it answers; returns its JSON body when `json` is set. */
async function waitFor(url: string, json = false): Promise<any> {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return json ? await res.json() : true;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

/** A minimal DevTools protocol client over the page's WebSocket. */
function connect(wsUrl: string) {
  const socket = new WebSocket(wsUrl);
  let nextId = 0;
  const pending = new Map<number, (msg: any) => void>();
  const waiters: Array<{ method: string; resolve: () => void }> = [];
  socket.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)!(msg); pending.delete(msg.id); }
    if (msg.method) for (const w of waiters.splice(0)) (w.method === msg.method ? w.resolve() : waiters.push(w));
  });
  const send = (method: string, params: object = {}) => new Promise<any>((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, (msg) => (msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const once = (method: string) => new Promise<void>((resolve) => waiters.push({ method, resolve }));
  const opened = new Promise<void>((resolve) => socket.addEventListener('open', () => resolve()));
  return { send, once, opened, close: () => socket.close() };
}

async function main(): Promise<void> {
  const server: ChildProcess = spawn(process.execPath, [join(root, 'serve.ts'), '--port', String(SITE_PORT)], { stdio: 'ignore' });
  const profile = mkdtempSync(join(tmpdir(), 'pennyhouse-shots-'));
  const chrome = spawn(findChrome(), ['--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
  try {
    await waitFor(`http://localhost:${SITE_PORT}/index.html`);
    const targets = await waitFor(`http://127.0.0.1:${DEBUG_PORT}/json/list`, true);
    const page = targets.find((t: any) => t.type === 'page');
    const cdp = connect(page.webSocketDebuggerUrl);
    await cdp.opened;
    await cdp.send('Page.enable');
    mkdirSync(join(root, 'screenshots'), { recursive: true });

    for (const [i, shot] of shots.entries()) {
      const { width, height } = shot.viewport;
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
      const loaded = cdp.once('Page.loadEventFired');
      // A distinct query string forces a full page load even when only the hash route differs.
      await cdp.send('Page.navigate', { url: `http://localhost:${SITE_PORT}/?shot=${i + 1}${shot.path}` });
      await loaded;
      await sleep(900);
      let quality = 88;
      let bytes: Buffer;
      do {
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality });
        bytes = Buffer.from(data, 'base64');
        quality -= 6;
      } while (bytes.length > MAX_BYTES && quality > 40);
      writeFileSync(join(root, 'screenshots', shot.file), bytes);
      console.log(`${shot.file}: ${width}x${height}, ${(bytes.length / 1024).toFixed(0)} KiB (quality ${quality + 6})`);
    }
    cdp.close();
  } finally {
    chrome.kill();
    server.kill();
    await sleep(500);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

await main();
