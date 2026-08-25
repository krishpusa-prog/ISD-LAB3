# Songs App - Terminal MP3 Player

A terminal-based MP3 player built with Node.js, featuring arrow-key song navigation, dynamic screen redrawing, audio metadata processing via the `audio` npm package, pause/resume controls using process signals, real-time duration and progress bar updates, and clean resource management.

---

## Architecture Diagram

```mermaid
flowchart TD
    subgraph User Terminal UI
        Input[Keypress Handler\nprocess.stdin raw mode]
        Output[Terminal Redraw Engine\nANSI escape: \\x1B[N A, \\x1B[2K]
    end

    subgraph Player Controller State
        State[Player State Machine\nselected, playingIndex, isPaused]
        AudioMod[audio NPM Package\nAudio buffer & PCM specs]
        Timer[100ms Progress Timer\nelapsedTime / duration calculation]
    end

    subgraph Audio Execution Engine
        PlaySound[play-sound Module]
        ChildProc[Native Audio Process\n(afplay / mplayer / mpg123)]
    end

    Input -->|Arrow Up / Down| State
    Input -->|Enter| State
    Input -->|'p' / 'r'| State
    Input -->|'q' / SIGINT| State

    State -->|Load Buffer & Specs| AudioMod
    State -->|Spawn Playback| PlaySound
    State -->|SIGSTOP Pause / SIGCONT Resume| ChildProc
    State -->|Trigger Screen Redraw| Output
    Timer -->|Tick & Update Progress| State
    PlaySound --> ChildProc
```

---

## Features Implemented

- **Arrow-Key Navigation (`handlekey.js` pattern)**: Use `↑` and `↓` arrow keys to navigate through available songs in `./songs`.
- **ANSI Escape Screen Redrawing (`handlekey.js` pattern)**: Redraws the terminal cleanly using `\x1B[${lines}A` cursor movement and `\x1B[2K` line clearing.
- **Enter Key Playback**: Press `Enter` on any highlighted track to play it immediately.
- **Pause & Resume with `audio` NPM Package**: Uses `require('audio')` for in-memory buffer handling and `SIGSTOP`/`SIGCONT` OS signals to pause and resume audio cleanly without losing playback position.
- **Song Duration & Live Progress Bar**: Calculates track duration and displays live progress formatted as `(M:SS / M:SS)` alongside a percentage progress bar `[######------------------]  25%` updating every 100ms.
- **Clean Cleanup**: Automatically terminates active audio child processes and clears timers when switching tracks or quitting (`q` / `SIGINT`).

---

## Chat History & Development Trajectory

### Session Overview & Requirements

#### 1. Initial Prompt & Feature Requirements
**User Request:**
> Implement features in `player.js`:
> - Navigate songs using up and down arrow keys as done in `handlekey.js`
> - Implement the redraw song list feature as done in `handlekey.js`
> - Play selected song using Enter
> - Pause and resume song from correct playback position using the `audio` npm module (`https://www.npmjs.com/package/audio`)
> - Show song duration
> - Show a percentage-based progress bar that updates while playing
> - Switch songs and quit without leaving old playback/timers running
> - Provide an architecture diagram

**Resolution:**
- Analyzed `handlekey.js` to extract keypress escape sequences (`input[2] === 'A'` for Up, `input[2] === 'B'` for Down) and line clear mechanics (`\x1B[${lines}A` and `\x1B[2K`).
- Designed implementation plan and architecture diagram using Mermaid.
- Updated `player.js` with integrated `audio` buffer metadata parsing, `afinfo` duration resolution, 100ms update timer, `SIGSTOP`/`SIGCONT` signals for pause/resume, and clean shutdown hooks.

---

#### 2. Inquiry: "how is the audio module working if its so old"
**User Question:**
> Clarification on why the `audio` package (v1.2.0) functions without issues on modern Node.js versions.

**Explanation Provided:**
1. **Pure JavaScript Implementation**: `audio` contains no native C/C++ build bindings, so it never breaks due to NaN/V8 header changes in new Node.js releases.
2. **Buffer Wrapper Abstraction**: Wraps Node's native `Buffer` class (`readUIntLE`, `copy`, `slice`), which maintains long-term backward compatibility in Node.js.
3. **Role in Player**: Serves as the in-memory PCM/buffer representation, while native OS tools (`afplay` via `play-sound`) handle sound output.

---

#### 3. Inquiry: "how can one implement jump 10 seconds forward feature"
**User Question:**
> Explanation of how to seek/jump 10 seconds forward during playback.

**Explanation & Code Design Provided:**
1. **State Update**: Advance `elapsedTime = Math.min(songDuration, elapsedTime + 10)`.
2. **Process Restart at Offset**: Kill active `audioProcess` and respawn `afplay` with `-t <elapsedTime>` flag.
3. **Key Binding**: Bind Right Arrow (`input[2] === 'C'`) or `f` key in `process.stdin` handler.

---

#### 4. Inquiry: "how is the progress percentage calulated and what happens if the song is stopped"
**User Question:**
> Details on the progress percentage formula and player behavior on track stop/finish.

**Explanation Provided:**
1. **Progress Formula**:
   $$\text{percent} = \left( \frac{\text{elapsedTime}}{\text{songDuration}} \right) \times 100$$
   Converted into a 24-character terminal bar string `[######------------------] 25%`.
2. **Track Stop Behavior**:
   - **Manual Stop / Switch / Quit (`stopCurrent()`)**: Clears timer interval (`clearInterval`), kills child process (`SIGTERM`), and resets state variables to `null`/`0`.
   - **Natural Completion**: Child process exit triggers `play-sound` callback, clearing timer and resetting UI to `"Nothing playing"`.

---

## How to Run

```bash
npm start
# or
node player.js
```

### Controls

| Key | Action |
| --- | --- |
| `↑` / `↓` | Navigate songs |
| `Enter` | Play selected song |
| `p` | Pause playback |
| `r` | Resume playback |
| `q` | Quit application |
