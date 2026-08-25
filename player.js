const fs = require("fs");
const path = require("path");
const player = require("play-sound")({});
const Audio = require("audio");
const { execSync } = require("child_process");

const SONGS_DIR = path.join(__dirname, "songs");
const songs = fs.readdirSync(SONGS_DIR).filter((f) => f.endsWith(".mp3"));

if (songs.length === 0) {
  console.log("No mp3 files found in ./songs");
  process.exit(1);
}

// ---- State -----------------------------------------------------------
let selected = 0;
let playingIndex = null;
let audioProcess = null;
let isPaused = false;
let linesLastPrinted = 0;

let currentAudio = null;
let songDuration = 0;
let elapsedTime = 0;
let timerId = null;
let lastStartTime = 0;

// ---- Utilities -------------------------------------------------------
function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function progressBar(percent, width = 24) {
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = Math.round((width * clamped) / 100);
  return `[${"#".repeat(filled)}${"-".repeat(width - filled)}] ${clamped
    .toFixed(0)
    .padStart(3)}%`;
}

function loadSongAudio(filePath) {
  try {
    const buffer = fs.readFileSync(filePath);
    currentAudio = new Audio(buffer);
  } catch (e) {
    currentAudio = null;
  }

  let duration = 0;
  try {
    const out = execSync(`afinfo "${filePath}"`, {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "ignore"],
    });
    const match = out.match(/estimated duration:\s*([\d.]+)/);
    if (match && parseFloat(match[1]) > 0) {
      duration = parseFloat(match[1]);
    }
  } catch (e) {}

  if (duration <= 0 && currentAudio && currentAudio.length > 100) {
    duration = (currentAudio.length * 8) / (128 * 1000);
  }

  return duration;
}

// ---- Rendering -------------------------------------------------------
function render() {
  if (linesLastPrinted > 0) {
    process.stdout.write(`\x1B[${linesLastPrinted}A`);
  }

  const lines = [];

  songs.forEach((song, i) => {
    const marker = i === selected ? "->" : "  ";
    const nowPlaying = i === playingIndex ? " \u266A" : "";
    lines.push(`${marker}${i + 1}: ${song.replace(/\.mp3$/i, "")}${nowPlaying}`);
  });

  lines.push("");

  if (playingIndex !== null) {
    const state = isPaused ? "Paused" : "Playing";
    const songName = songs[playingIndex].replace(/\.mp3$/i, "");
    const timeStr = `(${formatTime(elapsedTime)} / ${formatTime(songDuration)})`;
    const percent = songDuration > 0 ? (elapsedTime / songDuration) * 100 : 0;

    lines.push(`${state}: ${songName} ${timeStr}`);
    lines.push(progressBar(percent));
  } else {
    lines.push("Nothing playing");
    lines.push(progressBar(0));
  }

  lines.push("");
  lines.push("\u2191/\u2193 navigate  Enter play  p pause  r resume  q quit");

  for (const line of lines) {
    process.stdout.write("\x1B[2K" + line + "\n");
  }
  linesLastPrinted = lines.length;
}

// ---- Timer & Playback Controls ---------------------------------------
function startProgressTimer() {
  stopProgressTimer();
  lastStartTime = Date.now();
  timerId = setInterval(() => {
    if (playingIndex !== null && !isPaused) {
      const now = Date.now();
      const delta = (now - lastStartTime) / 1000;
      lastStartTime = now;
      elapsedTime += delta;
      if (songDuration > 0 && elapsedTime >= songDuration) {
        elapsedTime = songDuration;
      }
      render();
    }
  }, 100);
}

function stopProgressTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function stopCurrent() {
  stopProgressTimer();
  if (audioProcess) {
    audioProcess.kill();
    audioProcess = null;
  }
  playingIndex = null;
  isPaused = false;
  elapsedTime = 0;
  songDuration = 0;
  currentAudio = null;
}

function playSong(index) {
  stopCurrent();

  playingIndex = index;
  isPaused = false;
  elapsedTime = 0;

  const filePath = path.join(SONGS_DIR, songs[index]);
  songDuration = loadSongAudio(filePath);

  lastStartTime = Date.now();
  startProgressTimer();

  const currentProcess = player.play(filePath, (err) => {
    if (audioProcess === currentProcess) {
      stopProgressTimer();
      audioProcess = null;
      playingIndex = null;
      isPaused = false;
      elapsedTime = 0;
      render();
    }
  });

  audioProcess = currentProcess;
  render();
}

function pause() {
  if (audioProcess && playingIndex !== null && !isPaused) {
    audioProcess.kill("SIGSTOP");
    isPaused = true;
    stopProgressTimer();
    render();
  }
}

function resume() {
  if (audioProcess && playingIndex !== null && isPaused) {
    audioProcess.kill("SIGCONT");
    isPaused = false;
    lastStartTime = Date.now();
    startProgressTimer();
    render();
  }
}

function quit() {
  stopCurrent();
  if (typeof process.stdin.setRawMode === "function") {
    process.stdin.setRawMode(false);
  }
  process.stdin.pause();
  process.stdout.write("\n");
  process.exit(0);
}

// ---- Input Handling --------------------------------------------------
console.log(`\u{1F3B6} Welcome to the Songs App \u270C\uFE0F \u{1F602}\u{1F3B6}\n`);
render();

process.stdin.setEncoding("utf-8");
if (typeof process.stdin.setRawMode === "function") {
  process.stdin.setRawMode(true);
}
process.stdin.resume();

process.stdin.on("data", (input) => {
  if (input === "q") return quit();
  if (input === "\r" || input === "\n" || input === "\x0d") return playSong(selected);
  if (input === "p") return pause();
  if (input === "r") return resume();

  // Up Arrow (as done in handlekey.js)
  if (input[2] === "A") {
    if (selected === 0) return;
    selected -= 1;
    render();
  }

  // Down Arrow (as done in handlekey.js)
  if (input[2] === "B") {
    if (selected === songs.length - 1) return;
    selected += 1;
    render();
  }
});

process.on("SIGINT", quit);