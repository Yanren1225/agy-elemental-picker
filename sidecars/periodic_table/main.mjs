import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { homedir } from 'node:os';
import { dirname, join, posix, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOverlayScript } from './overlay.js';

export const BINDING = '__geminiPeriodicCall';
export const FALLBACK_CDP_PORTS = [9222, 9223, 9229];
const POLL_INTERVAL_MS = 2500;
const STATUS_FILE_NAME = 'status.json';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Lazily builds the self-contained overlay script by bundling elements.js with overlay.js.
 * Kept lazy so unit tests can import main.mjs even before elements.js is loaded or present.
 */
export function buildInjectedScript() {
  const elementsCode = readFileSync(join(__dirname, 'elements.js'), 'utf8');
  return buildOverlayScript(elementsCode, BINDING);
}

/**
 * Resolves candidate Chromium/Electron DevToolsActivePort file paths per platform.
 */
export function resolveCandidatePortFiles(
  platform = process.platform,
  env = process.env,
  home = homedir()
) {
  const candidates = [];
  const customFile = typeof env?.ANTIGRAVITY_DEVTOOLS_PORT_FILE === 'string'
    ? env.ANTIGRAVITY_DEVTOOLS_PORT_FILE.trim()
    : '';
  if (customFile) {
    candidates.push(customFile);
  }

  if (platform === 'darwin') {
    if (home) {
      candidates.push(
        posix.join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort')
      );
    }
  } else if (platform === 'win32') {
    const appData = typeof env?.APPDATA === 'string' ? env.APPDATA.trim() : '';
    const localAppData = typeof env?.LOCALAPPDATA === 'string' ? env.LOCALAPPDATA.trim() : '';
    if (appData) {
      candidates.push(win32.join(appData, 'Antigravity', 'DevToolsActivePort'));
    }
    if (localAppData) {
      candidates.push(win32.join(localAppData, 'Antigravity', 'DevToolsActivePort'));
    }
    if (!appData && !localAppData && home) {
      candidates.push(win32.join(home, 'AppData', 'Roaming', 'Antigravity', 'DevToolsActivePort'));
      candidates.push(win32.join(home, 'AppData', 'Local', 'Antigravity', 'DevToolsActivePort'));
    }
  } else {
    const xdgConfig = typeof env?.XDG_CONFIG_HOME === 'string' ? env.XDG_CONFIG_HOME.trim() : '';
    if (xdgConfig) {
      candidates.push(posix.join(xdgConfig, 'Antigravity', 'DevToolsActivePort'));
    }
    if (home) {
      candidates.push(posix.join(home, '.config', 'Antigravity', 'DevToolsActivePort'));
    }
  }

  return Array.from(new Set(candidates.filter((p) => typeof p === 'string' && p.length > 0)));
}

/**
 * Parses the first line of a DevToolsActivePort file into a valid TCP port (1..65535) or null.
 */
export function parsePortFileContent(raw) {
  if (typeof raw !== 'string') {
    return null;
  }
  const firstLine = raw.split(/\r?\n/, 1)[0]?.trim() ?? '';
  if (!/^\d+$/.test(firstLine)) {
    return null;
  }
  const port = Number.parseInt(firstLine, 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  return port;
}

function isLoopbackHostname(hostname) {
  return typeof hostname === 'string' && LOOPBACK_HOSTS.has(hostname.toLowerCase());
}

/**
 * Validates that a CDP target is a loopback Antigravity page whose debugger WebSocket matches the queried port.
 */
export function isValidTarget(target, port) {
  if (!target || typeof target !== 'object') {
    return false;
  }
  if (target.type !== 'page') {
    return false;
  }
  if (typeof target.url !== 'string' || typeof target.webSocketDebuggerUrl !== 'string') {
    return false;
  }

  const expectedPort = Number(port);
  if (!Number.isInteger(expectedPort) || expectedPort < 1 || expectedPort > 65535) {
    return false;
  }

  let pageUrl;
  let wsUrl;
  try {
    pageUrl = new URL(target.url);
    wsUrl = new URL(target.webSocketDebuggerUrl);
  } catch {
    return false;
  }

  if (pageUrl.protocol !== 'http:' && pageUrl.protocol !== 'https:') {
    return false;
  }
  if (!isLoopbackHostname(pageUrl.hostname)) {
    return false;
  }

  if (wsUrl.protocol !== 'ws:') {
    return false;
  }
  if (!isLoopbackHostname(wsUrl.hostname)) {
    return false;
  }
  if (!wsUrl.port || Number(wsUrl.port) !== expectedPort) {
    return false;
  }

  return true;
}

function extractFraction(obj) {
  if (!obj || typeof obj !== 'object') {
    return null;
  }
  const direct = obj.remainingFraction ?? obj.remaining_fraction ?? obj.fraction;
  if (typeof direct === 'number' && Number.isFinite(direct)) {
    return Math.max(0, Math.min(1, direct));
  }
  const percent = obj.remainingPercent ?? obj.remaining_percent;
  if (typeof percent === 'number' && Number.isFinite(percent)) {
    return Math.max(0, Math.min(1, percent / 100));
  }
  const used = obj.usedFraction ?? obj.used_fraction;
  if (typeof used === 'number' && Number.isFinite(used)) {
    return Math.max(0, Math.min(1, 1 - used));
  }
  return null;
}

function extractResetSeconds(obj) {
  if (!obj || typeof obj !== 'object') {
    return null;
  }
  const direct =
    obj.resetTimeSeconds ??
    obj.reset_time_seconds ??
    obj.resetInSeconds ??
    obj.reset_in_seconds;
  if (typeof direct === 'number' && Number.isFinite(direct)) {
    return Math.max(0, Math.round(direct));
  }
  if (typeof direct === 'string' && /^\d+$/.test(direct.trim())) {
    return Number.parseInt(direct.trim(), 10);
  }
  const iso = obj.resetTime ?? obj.reset_time ?? obj.resetAt ?? obj.reset_at;
  if (typeof iso === 'string') {
    const ms = Date.parse(iso);
    if (Number.isFinite(ms)) {
      return Math.max(0, Math.round((ms - Date.now()) / 1000));
    }
  }
  return null;
}

function classifyBucketKind(bucket) {
  if (!bucket || typeof bucket !== 'object') {
    return null;
  }
  const windowSec = bucket.windowSeconds ?? bucket.window_seconds ?? bucket.durationSeconds;
  if (windowSec === 18000 || windowSec === '18000') {
    return 'five';
  }
  if (windowSec === 604800 || windowSec === '604800') {
    return 'weekly';
  }
  const text = [
    bucket.label,
    bucket.name,
    bucket.title,
    bucket.window,
    bucket.period,
    bucket.bucket,
    bucket.duration,
    bucket.windowDuration,
    bucket.id,
    bucket.description
  ]
    .filter((v) => typeof v === 'string')
    .join(' ');
  if (/\b5\s*h|five[-_\s]?hour|5[-_\s]?hour|short[-_\s]?term|18000s?/i.test(text)) {
    return 'five';
  }
  if (/week|7\s*d|seven[-_\s]?day|long[-_\s]?term|604800s?/i.test(text)) {
    return 'weekly';
  }
  return null;
}

function extractModelNamesFromGroup(group) {
  const names = [];
  const addName = (val) => {
    if (typeof val !== 'string') {
      return;
    }
    const cleaned = val.trim().replace(/\.+$/, '').trim();
    if (cleaned) {
      names.push(cleaned);
    }
  };

  for (const arr of [group.models, group.modelNames, group.model_names]) {
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (typeof item === 'string') {
          addName(item);
        } else if (item && typeof item === 'object') {
          addName(item.label ?? item.name ?? item.modelName ?? item.model_name);
        }
      }
    }
  }

  const textSources = [
    group.description,
    group.summary,
    group.subtitle,
    group.details,
    group.text,
    ...(Array.isArray(group.items) ? group.items.map((i) => i?.description) : [])
  ];

  for (const src of textSources) {
    if (typeof src !== 'string') {
      continue;
    }
    const match = src.match(/Models within this group:\s*([^\n\r]+)/i);
    if (match?.[1]) {
      for (const part of match[1].split(/[,;|•]+/)) {
        addName(part);
      }
    }
  }

  return Array.from(new Set(names));
}

/**
 * Parses Antigravity RetrieveUserQuotaSummary payloads into normalized per-model quota info.
 */
export function parseQuotaSummary(raw) {
  const rawGroups = raw?.response?.groups ?? raw?.groups;
  if (!Array.isArray(rawGroups) || rawGroups.length === 0) {
    return { ok: false, error: 'summary-unavailable' };
  }

  const byModelBase = {};
  const groups = [];

  for (const group of rawGroups) {
    if (!group || typeof group !== 'object') {
      continue;
    }

    let fiveFraction =
      typeof group.fiveFraction === 'number' && Number.isFinite(group.fiveFraction)
        ? Math.max(0, Math.min(1, group.fiveFraction))
        : extractFraction(group.fiveHour ?? group.five_hour ?? group.shortTerm ?? group.primary);
    let fiveReset = extractResetSeconds(
      group.fiveHour ?? group.five_hour ?? group.shortTerm ?? group.primary
    );

    let weeklyFraction =
      typeof group.weeklyFraction === 'number' && Number.isFinite(group.weeklyFraction)
        ? Math.max(0, Math.min(1, group.weeklyFraction))
        : extractFraction(group.weekly ?? group.sevenDay ?? group.longTerm ?? group.secondary);
    let weeklyReset = extractResetSeconds(
      group.weekly ?? group.sevenDay ?? group.longTerm ?? group.secondary
    );

    let fallbackFraction = extractFraction(group);
    let fallbackReset = extractResetSeconds(group);

    const bucketList = [
      ...(Array.isArray(group.items) ? group.items : []),
      ...(Array.isArray(group.buckets) ? group.buckets : []),
      ...(Array.isArray(group.windows) ? group.windows : []),
      ...(Array.isArray(group.quotas) ? group.quotas : [])
    ];

    for (const bucket of bucketList) {
      const frac = extractFraction(bucket);
      const resetSec = extractResetSeconds(bucket);
      const kind = classifyBucketKind(bucket);
      if (kind === 'five') {
        if (fiveFraction === null && frac !== null) {
          fiveFraction = frac;
        }
        if (fiveReset === null && resetSec !== null) {
          fiveReset = resetSec;
        }
      } else if (kind === 'weekly') {
        if (weeklyFraction === null && frac !== null) {
          weeklyFraction = frac;
        }
        if (weeklyReset === null && resetSec !== null) {
          weeklyReset = resetSec;
        }
      } else {
        if (fallbackFraction === null && frac !== null) {
          fallbackFraction = frac;
        }
        if (fallbackReset === null && resetSec !== null) {
          fallbackReset = resetSec;
        }
      }
    }

    const remainingFraction =
      fiveFraction !== null
        ? fiveFraction
        : weeklyFraction !== null
          ? weeklyFraction
          : fallbackFraction;

    const resetTimeSeconds =
      fiveFraction !== null && fiveReset !== null
        ? fiveReset
        : weeklyFraction !== null && weeklyReset !== null
          ? weeklyReset
          : fiveReset ?? weeklyReset ?? fallbackReset;

    const modelNames = extractModelNamesFromGroup(group);
    const groupName =
      group.displayName ?? group.display_name ?? group.groupName ?? group.name ?? group.label ?? group.title ?? '';

    groups.push({
      name: groupName,
      models: modelNames,
      remainingFraction,
      fiveFraction,
      weeklyFraction,
      resetTimeSeconds,
      fiveResetSeconds: fiveReset,
      weeklyResetSeconds: weeklyReset
    });

    for (const name of modelNames) {
      byModelBase[name] = {
        name,
        remainingFraction,
        fiveFraction,
        weeklyFraction,
        resetTimeSeconds,
        fiveResetSeconds: fiveReset,
        weeklyResetSeconds: weeklyReset
      };
    }
  }

  return {
    ok: true,
    byModelBase,
    groups,
    fetchedAt: Date.now()
  };
}

/**
 * Parses ANTIGRAVITY_LS_ADDRESS into a validated loopback { host, port } or null.
 */
export function parseLoopbackAddress(raw) {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    return null;
  }
  if (!isLoopbackHostname(parsed.hostname)) {
    return null;
  }
  const port = Number(parsed.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  const host = parsed.hostname === 'localhost' ? '127.0.0.1' : parsed.hostname.replace(/^\[|\]$/g, '');
  return { host, port };
}

function writeStatus(status) {
  try {
    writeFileSync(
      join(__dirname, STATUS_FILE_NAME),
      JSON.stringify({ ...status, pid: process.pid, updatedAt: new Date().toISOString() }, null, 2)
    );
  } catch {
    // Ignore read-only or transient filesystem errors.
  }
}

function probeTcpPort(host, port, timeoutMs = 1000) {
  return new Promise((resolvePromise) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    const finish = (ok) => {
      if (settled) {
        return;
      }
      settled = true;
      socket.destroy();
      resolvePromise(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

function httpGetJson(url, timeoutMs = 1200) {
  return new Promise((resolvePromise, rejectPromise) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        rejectPromise(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          resolvePromise(JSON.parse(body));
        } catch (err) {
          rejectPromise(err);
        }
      });
    });
    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', rejectPromise);
  });
}

function postLoopbackRpc(protocol, host, port, path, csrfToken, timeoutMs = 1500) {
  const transport = protocol === 'https' ? https : http;
  return new Promise((resolvePromise, rejectPromise) => {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': '2'
    };
    if (csrfToken) {
      headers['x-codeium-csrf-token'] = csrfToken;
    }

    const req = transport.request(
      {
        hostname: host,
        port,
        path,
        method: 'POST',
        headers,
        timeout: timeoutMs,
        ...(protocol === 'https' ? { rejectUnauthorized: false } : {})
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            rejectPromise(new Error(`RPC HTTP ${res.statusCode}`));
            return;
          }
          try {
            resolvePromise(JSON.parse(body));
          } catch (err) {
            rejectPromise(err);
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('RPC timeout'));
    });
    req.on('error', rejectPromise);
    req.end('{}');
  });
}

async function fetchQuotaSummary() {
  const addr = parseLoopbackAddress(process.env.ANTIGRAVITY_LS_ADDRESS);
  if (!addr) {
    return { ok: false, error: 'summary-unavailable' };
  }
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || '';
  const rpcPath = '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary';

  for (const protocol of ['http', 'https']) {
    try {
      const payload = await postLoopbackRpc(protocol, addr.host, addr.port, rpcPath, csrfToken);
      return parseQuotaSummary(payload);
    } catch {
      // Try next protocol fallback.
    }
  }

  return { ok: false, error: 'summary-unavailable' };
}

function discoverCandidatePorts() {
  const ports = [];
  for (const filePath of resolveCandidatePortFiles()) {
    try {
      const raw = readFileSync(filePath, 'utf8');
      const port = parsePortFileContent(raw);
      if (port !== null) {
        ports.push(port);
      }
    } catch {
      // File may not exist yet; continue checking others.
    }
  }
  for (const fallback of FALLBACK_CDP_PORTS) {
    ports.push(fallback);
  }
  return Array.from(new Set(ports));
}

function toStrictLoopbackWsUrl(rawWsUrl) {
  const url = new URL(rawWsUrl);
  if (url.hostname.toLowerCase() === 'localhost') {
    url.hostname = '127.0.0.1';
  }
  return url.toString();
}

function createCdpConnection(rawWsUrl, onBindingCalled, onClose) {
  const wsUrl = toStrictLoopbackWsUrl(rawWsUrl);
  const ws = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  let closed = false;

  const rejectAll = (reason) => {
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(reason);
    }
    pending.clear();
  };

  ws.addEventListener('message', async (event) => {
    let msg;
    try {
      msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
    } catch {
      return;
    }

    if (msg.id != null) {
      const entry = pending.get(msg.id);
      if (entry) {
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.reject(new Error(msg.error.message || 'CDP error'));
        } else {
          entry.resolve(msg.result);
        }
      }
      return;
    }

    if (msg.method === 'Runtime.bindingCalled' && msg.params) {
      await onBindingCalled(msg.params);
    }
  });

  ws.addEventListener('close', () => {
    if (closed) {
      return;
    }
    closed = true;
    rejectAll(new Error('CDP socket closed'));
    onClose();
  });

  ws.addEventListener('error', () => {
    if (closed) {
      return;
    }
    closed = true;
    rejectAll(new Error('CDP socket error'));
    onClose();
  });

  const openPromise = new Promise((resolvePromise, rejectPromise) => {
    const timer = setTimeout(() => {
      rejectPromise(new Error('CDP connect timeout'));
      try {
        ws.close();
      } catch {
        // Ignore close errors.
      }
    }, 2500);

    ws.addEventListener(
      'open',
      () => {
        clearTimeout(timer);
        resolvePromise();
      },
      { once: true }
    );
    ws.addEventListener(
      'error',
      () => {
        clearTimeout(timer);
        rejectPromise(new Error('CDP open failed'));
      },
      { once: true }
    );
  });

  const send = (method, params = {}, timeoutMs = 4000) => {
    if (closed || ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('CDP not open'));
    }
    const id = nextId++;
    return new Promise((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        rejectPromise(new Error(`CDP timeout: ${method}`));
      }, timeoutMs);
      pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timer });
      try {
        ws.send(JSON.stringify({ id, method, params }));
      } catch (err) {
        clearTimeout(timer);
        pending.delete(id);
        rejectPromise(err);
      }
    });
  };

  const close = () => {
    if (closed) {
      return;
    }
    closed = true;
    rejectAll(new Error('CDP shutdown'));
    try {
      ws.close();
    } catch {
      // Ignore close errors.
    }
  };

  return { openPromise, send, close };
}

/**
 * Starts the CDP sidecar daemon, attaching to Antigravity targets and serving quota RPC calls.
 */
export async function startDaemon() {
  const connections = new Map();
  let pollTimer = null;
  let shuttingDown = false;
  let lsMissCount = 0;

  async function attachTarget(target) {
    const key = target.webSocketDebuggerUrl;
    if (connections.has(key) || shuttingDown) {
      return;
    }

    const record = {
      key,
      targetId: target.id || key,
      url: target.url,
      scriptIdentifier: null,
      cdp: null
    };
    connections.set(key, record);

    const cdp = createCdpConnection(
      target.webSocketDebuggerUrl,
      async (params) => {
        if (params.name !== BINDING) {
          return;
        }
        let req;
        try {
          req = JSON.parse(params.payload);
        } catch {
          return;
        }
        if (req?.type === 'quota' && req?.id != null) {
          const result = await fetchQuotaSummary();
          await cdp
            .send('Runtime.evaluate', {
              expression: `window.__geminiPeriodicResolve?.(${JSON.stringify(req.id)}, ${JSON.stringify(result)})`
            })
            .catch(() => {});
        }
      },
      () => {
        connections.delete(key);
      }
    );
    record.cdp = cdp;

    try {
      await cdp.openPromise;
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
      await cdp.send('Runtime.addBinding', { name: BINDING });
      const script = buildInjectedScript();
      const docResult = await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: script });
      record.scriptIdentifier = docResult?.identifier ?? null;
      await cdp.send('Runtime.evaluate', { expression: script, awaitPromise: false });
    } catch {
      connections.delete(key);
      cdp.close();
    }
  }

  let pollInFlight = false;

  async function pollOnce() {
    if (shuttingDown || pollInFlight) {
      return;
    }
    pollInFlight = true;
    try {
      await pollOnceInner();
    } finally {
      pollInFlight = false;
    }
  }

  async function pollOnceInner() {
    if (shuttingDown) {
      return;
    }

    const lsAddr = parseLoopbackAddress(process.env.ANTIGRAVITY_LS_ADDRESS);
    if (lsAddr) {
      const alive = await probeTcpPort(lsAddr.host, lsAddr.port);
      if (alive) {
        lsMissCount = 0;
      } else {
        lsMissCount += 1;
        if (lsMissCount >= 2) {
          await shutdown(0, 'ls-disconnected');
          return;
        }
      }
    }

    const ports = discoverCandidatePorts();
    let discoveredPort = null;

    for (const port of ports) {
      try {
        const list = await httpGetJson(`http://127.0.0.1:${port}/json/list`);
        if (!Array.isArray(list)) {
          continue;
        }
        const validTargets = list.filter((t) => isValidTarget(t, port));
        if (validTargets.length > 0 && discoveredPort === null) {
          discoveredPort = port;
        }
        for (const target of validTargets) {
          await attachTarget(target);
        }
      } catch {
        // Port not listening or non-CDP service; try next candidate.
      }
    }

    for (const record of Array.from(connections.values())) {
      if (!record.cdp) {
        continue;
      }
      try {
        const check = await record.cdp.send('Runtime.evaluate', {
          expression: 'Boolean(window.__geminiPeriodicInstalled)',
          returnByValue: true
        });
        if (check?.result?.value === false) {
          const script = buildInjectedScript();
          await record.cdp.send('Runtime.evaluate', { expression: script, awaitPromise: false });
        }
      } catch {
        // Connection closed or navigating; cleanup handled by socket listener.
      }
    }

    writeStatus({
      state: 'running',
      activePort: discoveredPort,
      connectedTargets: connections.size,
      lsMissCount
    });
  }

  async function shutdown(exitCode = 0, reason = 'signal') {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    await Promise.all(
      Array.from(connections.values()).map(async (record) => {
        if (!record.cdp) {
          return;
        }
        try {
          if (record.scriptIdentifier) {
            await record.cdp
              .send('Page.removeScriptToEvaluateOnNewDocument', {
                identifier: record.scriptIdentifier
              })
              .catch(() => {});
          }
          await record.cdp
            .send('Runtime.evaluate', {
              expression: 'window.__geminiPeriodicDispose?.()'
            })
            .catch(() => {});
        } finally {
          record.cdp.close();
        }
      })
    );
    connections.clear();
    writeStatus({ state: 'stopped', reason, connectedTargets: 0 });
    process.exit(exitCode);
  }

  process.on('SIGINT', () => {
    void shutdown(0, 'SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown(0, 'SIGTERM');
  });

  writeStatus({ state: 'starting', connectedTargets: 0 });
  await pollOnce();
  if (!shuttingDown) {
    pollTimer = setInterval(() => {
      void pollOnce();
    }, POLL_INTERVAL_MS);
  }
}

function isEntryModule() {
  if (!process.argv[1]) {
    return false;
  }
  const entryPath = resolve(process.argv[1]);
  const selfPath = fileURLToPath(import.meta.url);
  if (entryPath === selfPath) {
    return true;
  }
  try {
    return realpathSync(entryPath) === realpathSync(selfPath);
  } catch {
    return false;
  }
}

const isMain = isEntryModule();
if (isMain) {
  startDaemon().catch((err) => {
    writeStatus({ state: 'fatal', error: String(err?.message || err) });
    process.exit(1);
  });
}
