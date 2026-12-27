// Shared network/robustness helpers for the background fetchers.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fetch with a hard timeout, so one hung request can never wedge a refresh.
async function fetchWithTimeout(url, init = {}, timeoutMs = 20000) {
  try {
    return await fetch(url, { ...init, signal: init.signal || AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error(`timed out after ${timeoutMs / 1000}s (${new URL(String(url)).host})`);
    const code = err.cause && (err.cause.code || err.cause.message);
    throw new Error(`network error reaching ${new URL(String(url)).host}${code ? `: ${code}` : ''}`);
  }
}

// Run fn up to `attempts` times with exponential backoff between tries.
async function withRetry(fn, { attempts = 3, baseDelayMs = 2000 } = {}) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn(i);
    } catch (err) {
      lastErr = err;
      if (err.noRetry || i === attempts - 1) break;
      await sleep(baseDelayMs * 2 ** i);
    }
  }
  throw lastErr;
}

// Wrap an async refresh so overlapping calls share one in-flight run.
function singleFlight(fn) {
  let inFlight = null;
  const wrapped = () => {
    if (!inFlight) inFlight = Promise.resolve().then(fn).finally(() => { inFlight = null; });
    return inFlight;
  };
  wrapped.inFlight = () => inFlight;
  return wrapped;
}

module.exports = { sleep, fetchWithTimeout, withRetry, singleFlight };
