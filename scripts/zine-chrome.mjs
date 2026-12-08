import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export async function launchChrome(executable, flags = []) {
  const profile = await mkdtemp(join(tmpdir(), 'spite-zine-chrome-'));
  const browser = spawn(executable, [
    '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--remote-debugging-pipe', `--user-data-dir=${profile}`,
    ...flags, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const requests = new Map();
  const listeners = new Map();
  let flushed = '';
  let id = 0;

  const exited = new Promise(resolve => {
    browser.once('exit', resolve);
    browser.once('error', resolve);
  });
  exited.then(() => {
    for (const { timeout, reject } of requests.values()) {
      clearTimeout(timeout);
      reject(new Error('Chrome exited before completing the render.'));
    }
    requests.clear();
  });
  browser.stdio[3].on('error', () => { /* pending requests report process exit or timeout */ });
  browser.stdio[4].setEncoding('utf8');
  browser.stdio[4].on('data', chunk => {
    const messages = (flushed + chunk).split('\0');
    flushed = messages.pop();
    for (const message of messages) {
      if (!message) continue;
      const event = JSON.parse(message);
      if (event.method) listeners.get(event.method)?.(event.params);
      const request = requests.get(event.id);
      if (!request) continue;
      clearTimeout(request.timeout);
      requests.delete(event.id);
      if (event.error) request.reject(new Error(event.error.message));
      else request.resolve(event.result);
    }
  });

  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const requestId = ++id;
      const timeout = setTimeout(() => {
        requests.delete(requestId);
        reject(new Error(`${method} timed out.`));
      }, 30000);
      requests.set(requestId, { resolve, reject, timeout });
      browser.stdio[3].write(JSON.stringify({ id: requestId, method, params, sessionId }) + '\0');
    });
  }

  async function close() {
    browser.kill();
    await Promise.race([exited, delay(1500)]);
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  }

  try {
    const { targetInfos } = await send('Target.getTargets');
    const target = targetInfos.find(target => target.type === 'page');
    const { sessionId } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    const evaluate = async expression => {
      const outcome = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (outcome.exceptionDetails) throw new Error(outcome.result.description ?? outcome.exceptionDetails.text);
      return outcome.result.value;
    };

    async function navigate(url) {
      const result = await call('Page.navigate', { url });
      if (result.errorText) throw new Error(result.errorText);
      for (let tries = 0; tries < 120; tries++) {
        if (await evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`)) return;
        await delay(100);
      }
      throw new Error(`Loading ${url} timed out.`);
    }

    return { call, evaluate, navigate, close, on: (event, handler) => listeners.set(event, handler) };
  } catch (error) {
    await close();
    throw error;
  }
}
