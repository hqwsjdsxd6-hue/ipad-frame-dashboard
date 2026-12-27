const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');
const EXAMPLE_PATH = path.join(__dirname, '..', 'config.example.json');

if (!fs.existsSync(CONFIG_PATH)) {
  fs.copyFileSync(EXAMPLE_PATH, CONFIG_PATH);
  console.warn(`No config.json found — created one from config.example.json at ${CONFIG_PATH}. Edit it with your real values and restart.`);
}

function load() {
  const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    // Fail fast with a message that says what to fix (launchd will keep
    // retrying every ~10s until config.json is valid again).
    throw new Error(`config.json is not valid JSON (${err.message}) — fix ${CONFIG_PATH} and the dashboard will start`);
  }
}

let cached = load();

// Re-read from disk periodically so editing config.json doesn't require a restart.
function get() {
  return cached;
}

function reload() {
  cached = load();
  return cached;
}

module.exports = { get, reload, CONFIG_PATH };
