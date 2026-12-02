// Bobby Carrot 3: Evolution (FDG) — Faithful Web Engine Port from Bobby_3.java / a_4.java / b_4.java
// Features: 32x32 HD graphics, 7 Episodes (65 levels + Secret Bonus 00.dat), 4 Languages (.lng),
// Water Diving (Snorkel), Wooden Rafts, River Currents, Current Switches, Rotary Stones, Traps, Locks,
// 3x3 End-Picture Unlock Grid, Custom JSON Levels & Mod Hooks
window.Bobby3Engine = (function () {
  const SAVE_KEY = 'bobby3_rms_data';

  const FALLBACK_STRINGS = [
    'Episode 1', 'Episode 2', 'Episode 3', 'Episode 4', 'Episode 5', 'Episode 6', 'Episode 7',
    'Menu', 'Select', 'Continue', 'Back', 'Erase', 'Yes', 'No',
    'Are you sure you want to exit?', 'Are you sure you want to quit?', 'Episode locked!',
    'Bobby Carrot 3: Evolution!\nCollect all carrots across 7 exciting episodes featuring water diving, wooden rafts and river currents!\n\n',
    'Controls:\nMove Bobby with WASD or Arrow keys (', ', ', 'Press Space or 5 for overview.\n',
    'Press R to restart the level.',
    'Bobby Carrot 3: Evolution v', '\n(c) FDG\nBC Engine v5.27 Edition',
    'Carrot:\nCollect all land and water carrots to open the exit.',
    'Exit:\nRun across once all carrots are collected.',
    'Key & Lock:\nCollect matching keys to unlock gates.',
    'Trap:\nActivates after you step off it. Do not step back on!',
    'Rotary stone:\nCross from open sides; rotates 90 degrees after leaving.',
    'Rotary switch:\nTurns all rotary stones 90 degrees.',
    'Wooden raft:\nStep onto a raft to glide across water until it hits an obstacle.',
    'Snorkel:\nPick up diving gear to enter water from docks and swim freely.',
    'Water current:\nPushes swimming Bobby and rafts in the arrow direction.',
    'Current switch:\nReverses the direction of all water currents.',
    'Continue', 'New Game', 'Best Times', 'Sound', 'Sound: on', 'Sound: off',
    'Help', 'About', 'Exit', 'Language',
    'Pause', 'Continue', 'Restart level', 'Help', 'Exit',
    'Steps: ', 'S:', 'Steps: 0', 'S:0', 'Time: ', 'New Best Time!', 'Name: ',
    'Press fire / type', 'Paused', 'Level ', 'New Highscore!', 'Episode Complete!', 'Bonus Level'
  ];

  const HELP_ICONS = [
    [24, 52, -1, -1],
    [19, -1, -1, -1],
    [36, 39, 38, 41],
    [34, 35, -1, -1],
    [26, 27, 28, 30],
    [32, 33, -1, -1],
    [45, -1, -1, -1],
    [42, -1, -1, -1],
    [48, 49, 50, 51],
    [47, 46, -1, -1]
  ];

  const PUZZLE_EP_MAP = [0, 1, 2, 5, 6, 3, 5, 4, 4]; // cn[]
  const CHEAT_SEQ = [50, 54, 50, 50, 57]; // 2-6-2-2-9 ("BOBBY")

  function readLngStrings(uint8) {
    if (!uint8 || uint8.length < 2) return null;
    try {
      const dec = new TextDecoder('utf-8');
      const view = new DataView(uint8.buffer, uint8.byteOffset, uint8.byteLength);
      let pos = 0;
      const count = view.getUint16(pos); pos += 2;
      const out = [];
      for (let i = 0; i < count && pos + 2 <= uint8.length; i++) {
        const len = view.getUint16(pos); pos += 2;
        if (pos + len > uint8.length) break;
        out.push(dec.decode(uint8.subarray(pos, pos + len)));
        pos += len;
      }
      return out.length >= 40 ? out : null;
    } catch (e) {
      return null;
    }
  }

  class Bobby3Instance {
    constructor(canvas, pack, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.ctx.imageSmoothingEnabled = false;
      this.pack = pack;
      this.gameId = pack.gameId || 'b3';
      this.onSoftkeysChange = options.onSoftkeysChange || (() => {});
      this.onExit = options.onExit || (() => {});
      this.onCustomComplete = options.onCustomComplete || null;
      this.customLevel = options.customLevel || null;
      this.startLevel = options.startLevel || null;
      this.replayMode = !!options.replayMode;

      this.renderScale = Math.max(1, Math.min(12, Math.round(options.renderScale || 1)));
      this.w = options.logicalW || Math.round((canvas.width || 512) / this.renderScale);
      this.h = options.logicalH || Math.round((canvas.height || 512) / this.renderScale);
      this.ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);
      this.speed = options.speed || 1.0;

      this.leftCmd = null;
      this.rightCmd = null;

      // Inputs
      this.inUp = false;
      this.inDown = false;
      this.inLeft = false;
      this.inRight = false;
      this.inFire = false;
      this.inSoftLeft = false;
      this.inSoftRight = false;

      // Cheat detector on title screen
      this.cheatActive = false;
      this.cheatPos = 0;

      // State Machine (bX = 0..17)
      this.bc = 0;
      this.prevBc = 4;
      this.running = false;
      this.rafId = 0;
      this.lastTs = 0;
      this.accum = 0;
      this.logoTimer = 0;
      this.loadPct = 0;
      this.loadFrame = 0;
      this.loadToggle = true;

      // Localization & Settings
      this.strings = FALLBACK_STRINGS.slice();
      this.langIdx = -1; // bL (-1 = ask language on first launch)
      this.langFromMenu = false;
      this.soundOn = true;
      this.titleMusicPlaying = false;

      // Persistent Progression (7 Episodes)
      this.playerName = 'FDG   ';
      this.epUnlocked = [true, false, false, false, false, false, false];
      this.epCleared = [false, false, false, false, false, false, false];
      this.epSaveLevel = [0, 0, 0, 0, 0, 0, 0];
      this.epSaveTimeMs = [0, 0, 0, 0, 0, 0, 0];
      this.epSaveSteps = [0, 0, 0, 0, 0, 0, 0];
      this.epBestTimes = Array.from({ length: 7 }, (_, ep) =>
        Array.from({ length: ep === 0 ? 5 : 10 }, () => ({ packed: 0, steps: 0, name: 'FDG   ' }))
      );

      // Playfield Grid (32x32 tiles!)
      this.cols = 16;
      this.rows = 16;
      this.grid = [];
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;
      this.camX = 0;
      this.camY = 0;
      this.maxCamX = 0;
      this.maxCamY = 0;

      // Dynamic Rafts (tile 45)
      this.rafts = []; // { x, y, dir, rem }

      // Bobby Entity
      this.tileX = 0;
      this.tileY = 0;
      this.px = 0;
      this.py = 0;
      this.dir = 6;
      this.prevDir = 3;
      this.moveRem = 0;   // 0..32 (2px/tick)
      this.frame = 9;
      this.animFwd = false;
      this.animSkip = false;
      this.idleTicks = 0;
      this.onCurrent = false;   // aG
      this.stepTriggered = false;
      this.swimming = false;    // W
      this.nextSwim = false;    // bx
      this.hasSnorkel = false;  // an
      this.pushRaft = false;    // cx
      this.raftIdx = -1;        // Y
      this.onRaftVisual = false; // aC (draw 8px higher)
      this.snorkelWarn = 0;     // cc
      this.snorkelBlink = 0;    // bE
      this.endDelay = 0;
      this.endAction = -1;
      this.exitFrame = 0;
      this.tideFrame = 0;
      this.tileAnimSkip = false;

      // Episode & Level state
      this.episodeIdx = 0; // bF (-1 = secret bonus 00.dat, 0..6 = 01..07.dat)
      this.levelNum = 1;   // bG (1..5 for ep0, 1..10 for ep1..6)
      this.carrotsLeft = 0;
      this.steps = 0;
      this.totalSteps = 0;
      this.totalTimeMs = 0;
      this.levelTimePacked = 0;
      this.levelStartMs = 0;
      this.pausedAccumMs = 0;
      this.showHud = true;
      this.overviewMode = false;
      this.menuAllowed = true;
      this.showLevelBanner = false;

      // Keys & pending tile effects
      this.keys1 = 0; this.keys2 = 0; this.keys3 = 0;
      this.pendTrapX = -1; this.pendTrapY = -1;
      this.pendRotX = -1;  this.pendRotY = -1;

      // Menus & Screens
      this.fontPx = 12;
      this.lineH = 15;
      this.menuRowH = 22;
      this.visLines = Math.max(4, Math.floor((this.h - 24) / this.lineH));
      this.visMenuRows = Math.max(4, Math.floor((this.h - 24) / (this.menuRowH + 2)));
      this.menuItems = [];
      this.menuSel = 0;
      this.menuTop = 0;
      this.epListAction = 0; // ab: 0=new, 1=continue, 3=best times
      this.epListMap = [];
      this.epListUnlocked = [];
      this.confirmKind = 0;  // bT: 0=exit game, 1=quit app, 2=locked msg
      this.textLines = [];
      this.textScroll = 0;
      this.helpIdx = 0;
      this.scoreScroll = 0;
      this.scoreRows = 10;
      this.scoreTick = 0;
      this.clearedSub = 0;
      this.nameEntryDone = false;
      this.nameCursor = 0;
      this.nameGridX = 0;
      this.nameGridY = 0;
      this.nameBlink = 0;
      this.nameReturnBc = 7;

      // Title wandering Bobby
      this.titleWait = -1;
      this.titleTargetX = 0;

      // Assets
      this.img = {};
      this.bobbySprites = new Array(8).fill(null);
    }

    getImg(name) { return window.BobbyVault.getImageWithMods(this.pack, name); }
    getFile(name) { return window.BobbyVault.getFileWithMods(this.pack, name); }
    str(idx) {
      const base = (this.strings && this.strings[idx]) || FALLBACK_STRINGS[idx] || '';
      return window.BobbyMods.emit('onTranslateString', this.gameId, this, base, idx);
    }

    loadLanguage(idx) {
      const target = (idx >= 0 && idx <= 3) ? idx : 1;
      const bytes = this.getFile(`${target}.lng`) || this.getFile('1.lng') || this.getFile('0.lng');
      const parsed = readLngStrings(bytes);
      this.strings = parsed ? parsed : FALLBACK_STRINGS.slice();
    }

    setResolution(w, h, renderScale) {
      this.w = Math.max(176, w | 0);
      this.h = Math.max(176, h | 0);
      if (renderScale != null) this.renderScale = Math.max(1, Math.min(12, Math.round(renderScale)));
      const rs = this.renderScale || 1;
      this.canvas.width = this.w * rs;
      this.canvas.height = this.h * rs;
      this.ctx.setTransform(rs, 0, 0, rs, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      this.visLines = Math.max(4, Math.floor((this.h - 24) / this.lineH));
      this.visMenuRows = Math.max(4, Math.floor((this.h - 24) / (this.menuRowH + 2)));
      this.recalcCameraBounds();
      if (this.bc === 4 || this.bc === 5) this.updateCamera();
      if (this.bc === 2) {
        this.py = this.h - 10;
        this.px = Math.max(16, Math.min(this.w - 16, this.px || (this.w >> 1)));
      }
      this.render();
    }

    setSpeed(mult) { this.speed = Math.max(0.5, Math.min(3, mult || 1)); }

    setSoftkeys(left, right) {
      if (this.leftCmd === left && this.rightCmd === right) return;
      this.leftCmd = left;
      this.rightCmd = right;
      this.onSoftkeysChange(left, right);
    }

    async start() {
      window.BobbyAudio.reset();
      for (const [normPath, data] of this.pack.files.entries()) {
        if (normPath.endsWith('.mid') || normPath.endsWith('.wav')) {
          const overridden = this.getFile(normPath) || data;
          await window.BobbyAudio.registerFile(normPath, overridden);
        }
      }

      this.loadAssets();
      this.loadPersistentData();
      this.loadLanguage(this.langIdx !== -1 ? this.langIdx : 1);
      window.BobbyMods.emit('onInit', this.gameId, this);

      if (this.customLevel) {
        this.bc = 4;
        this.startCustomLevel(this.customLevel);
      } else if (this.startLevel) {
        this.customLevel = null;
        this.episodeIdx = (this.startLevel.episodeIdx != null) ? (this.startLevel.episodeIdx | 0) : 0;
        this.levelNum = Math.max(1, this.startLevel.level | 0);
        this.totalTimeMs = 0; this.totalSteps = 0;
        this.resetAndLoadLevel();
        this.bc = 4;
      } else {
        this.loadPct = 0;
        this.bc = 1;
        this.setSoftkeys(null, null);
      }

      this.running = true;
      this.lastTs = performance.now();
      this.accum = 0;
      const loop = (ts) => {
        if (!this.running) return;
        this.rafId = requestAnimationFrame(loop);
        let dt = ts - this.lastTs;
        this.lastTs = ts;
        if (dt > 120) dt = 120;
        // Original Bobby 3 runs 2 ticks per 62ms => ~31ms/tick (32Hz, 2px per tick on 32px tiles)
        const stepMs = 31 / this.speed;
        this.accum += dt;
        let n = 0;
        while (this.accum >= stepMs && n < 4) {
          this.accum -= stepMs;
          n++;
          this.tick(stepMs);
        }
        this.render();
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      window.BobbyAudio.stopAll();
    }

    loadAssets() {
      this.img.title = this.getImg('title.png');
      this.img.end = this.getImg('end.png');
      this.img.blend = this.getImg('blend.png');
      this.img.cleared = this.getImg('cleared.png');
      this.img.misc = this.getImg('misc.png');
      this.img.arrows = this.getImg('arrows.png');
      this.img.numbers = this.getImg('numbers.png');
      this.img.tide = this.getImg('tile_tide.png');
      this.img.hud = this.getImg('hud.png');
      this.img.tileset = this.getImg('tileset.png');

      this.bobbySprites[0] = this.getImg('bobby_left.png');
      this.bobbySprites[1] = this.getImg('bobby_right.png');
      this.bobbySprites[2] = this.getImg('bobby_up.png');
      this.bobbySprites[3] = this.getImg('bobby_down.png');
      this.bobbySprites[4] = this.getImg('bobby_idle.png');
      this.bobbySprites[5] = this.getImg('bobby_death.png');
      this.bobbySprites[6] = this.getImg('bobby_fade.png');
      this.bobbySprites[7] = this.getImg('bobby_dive.png');
    }

    // ---- Persistence ----
    loadPersistentData() {
      try {
        const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
        if (!raw) return;
        if (typeof raw.soundOn === 'boolean') this.soundOn = raw.soundOn;
        if (typeof raw.langIdx === 'number') this.langIdx = raw.langIdx;
        if (raw.playerName) this.playerName = raw.playerName;
        if (Array.isArray(raw.epUnlocked)) this.epUnlocked = raw.epUnlocked;
        if (Array.isArray(raw.epCleared)) this.epCleared = raw.epCleared;
        if (Array.isArray(raw.epSaveLevel)) this.epSaveLevel = raw.epSaveLevel;
        if (Array.isArray(raw.epSaveTimeMs)) this.epSaveTimeMs = raw.epSaveTimeMs;
        if (Array.isArray(raw.epSaveSteps)) this.epSaveSteps = raw.epSaveSteps;
        if (Array.isArray(raw.epBestTimes)) this.epBestTimes = raw.epBestTimes;
      } catch (e) {}
    }

    savePersistentData() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({
          soundOn: this.soundOn,
          langIdx: this.langIdx,
          playerName: this.playerName,
          epUnlocked: this.epUnlocked,
          epCleared: this.epCleared,
          epSaveLevel: this.epSaveLevel,
          epSaveTimeMs: this.epSaveTimeMs,
          epSaveSteps: this.epSaveSteps,
          epBestTimes: this.epBestTimes
        }));
      } catch (e) {}
    }

    // ---- Level Loading (.dat episodes & .json custom) ----
    recalcCameraBounds() {
      this.maxCamX = Math.max(0, (this.cols << 5) - this.w);
      this.maxCamY = Math.max(0, (this.rows << 5) - this.h);
    }

    episodeMaxLevels(ep) { return ep === 0 ? 5 : 10; }

    loadDatLevel() {
      const fileNum = this.episodeIdx + 1;
      const fname = (fileNum < 10 ? '0' : '') + fileNum + '.dat';
      const data = this.getFile(fname);
      const offset = (this.levelNum - 1) * 260 + 4;
      if (!data || offset + 256 > data.length) {
        throw new Error(`Уровень ${this.levelNum} не найден в файле ${fname}`);
      }
      this.cols = Math.max(16, Math.ceil(this.w / 32));
      this.rows = Math.max(16, Math.ceil(this.h / 32));
      this.grid = Array.from({ length: this.rows }, () => new Int8Array(this.cols));
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;

      const offX = (this.cols - 16) >> 1;
      const offY = (this.rows - 16) >> 1;
      let ptr = offset;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          this.grid[offY + y][offX + x] = (data[ptr++] << 24) >> 24;
        }
      }
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, {
        custom: false, episode: this.episodeIdx, levelNum: this.levelNum, grid: this.grid
      });
    }

    startCustomLevel(lvl) {
      this.customLevel = lvl;
      this.episodeIdx = 0;
      this.levelNum = 1;
      this.totalTimeMs = 0;
      this.totalSteps = 0;
      this.resetAndLoadLevel();
      this.bc = 4;
    }

    loadCustomGrid(lvl) {
      const w = Math.max(8, Math.min(48, lvl.width || (lvl.tiles && lvl.tiles[0] ? lvl.tiles[0].length : 16)));
      const h = Math.max(8, Math.min(48, lvl.height || (lvl.tiles ? lvl.tiles.length : 16)));
      this.cols = w;
      this.rows = h;
      this.grid = Array.from({ length: h }, (_, y) => {
        const row = new Int8Array(w);
        for (let x = 0; x < w; x++) row[x] = (lvl.tiles && lvl.tiles[y] && lvl.tiles[y][x] != null) ? (lvl.tiles[y][x] | 0) : 0;
        return row;
      });
      this.visualOverrides = lvl.visualOverrides || null;
      this.tilesetSource = lvl.tilesetSource || this.gameId;
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, { custom: true, level: lvl, grid: this.grid });
    }

    scanLevelObjects() {
      this.carrotsLeft = 0;
      this.rafts = [];
      let foundStart = false;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const b = this.grid[y][x];
          if (b === 18) {
            this.tileX = x; this.tileY = y;
            this.px = (x << 5) + 16; this.py = (y << 5) + 16;
            foundStart = true;
          } else if (b === 24 || b === 52) {
            this.carrotsLeft++;
          } else if (b === 45) {
            this.rafts.push({ x: x << 5, y: y << 5, dir: 4, rem: 0 });
            this.grid[y][x] = 44; // underlying calm water
          }
        }
      }
      if (!foundStart) { this.tileX = 1; this.tileY = 1; this.px = 48; this.py = 48; }
    }

    resetAndLoadLevel() {
      this.steps = 0;
      this.carrotsLeft = 0;
      this.showHud = true;
      this.overviewMode = false;
      if (this.customLevel) this.loadCustomGrid(this.customLevel);
      else this.loadDatLevel();
      this.scanLevelObjects();
      this.updateCamera();
      this.dir = 6;
      this.animFwd = false;
      this.animSkip = false;
      this.frame = 9;
      this.moveRem = 0;
      this.onCurrent = false;
      this.stepTriggered = false;
      this.swimming = false;
      this.nextSwim = false;
      this.hasSnorkel = false;
      this.pushRaft = false;
      this.raftIdx = -1;
      this.onRaftVisual = false;
      this.snorkelWarn = 0;
      this.snorkelBlink = 0;
      this.idleTicks = 0;
      this.endDelay = 16;
      this.endAction = -1;
      this.keys1 = 0; this.keys2 = 0; this.keys3 = 0;
      this.pendTrapX = -1; this.pendRotX = -1;
      this.exitFrame = 0;
      this.tideFrame = 0;
      this.tileAnimSkip = false;
      if (this.soundOn) window.BobbyAudio.playMidi('ingame.mid', true);
      this.pausedAccumMs = 0;
      this.levelStartMs = performance.now();
      this.menuAllowed = true;
      this.showLevelBanner = true;
      this.setSoftkeys(this.str(7), null);
      if (window.BobbyReplays) {
        const isBonus = (this.episodeIdx === -1);
        window.BobbyReplays.onLevelStart(this, {
          custom: !!this.customLevel,
          gameId: this.gameId,
          levelKey: isBonus ? 'b3:bonus:1' : `b3:ep${this.episodeIdx + 1}:${this.levelNum}`,
          levelLabel: isBonus ? 'Секретный уровень' : `Эпизод ${this.episodeIdx + 1} · Ур. ${this.levelNum}`,
          startSpec: { episodeIdx: this.episodeIdx, level: this.levelNum }
        });
      }
    }

    // ---- Core Evolution Mechanics (1-to-1 with a_4.java) ----
    packTime(ms) {
      const m = Math.floor(ms / 60000);
      const rem = ms % 60000;
      const s = Math.floor(rem / 1000);
      const cs = Math.floor((rem % 1000) / 10);
      return (m << 16) | (s << 8) | cs;
    }

    formatPackedTime(packed, shortOnly = false) {
      const m = (packed >>> 16) & 0xff;
      const s = (packed >>> 8) & 0xff;
      const cs = packed & 0xff;
      const mm = m < 10 ? '0' + m : String(m);
      const ss = s < 10 ? '0' + s : String(s);
      if (shortOnly) return `${mm}:${ss}`;
      const cc = cs < 10 ? '0' + cs : String(cs);
      return `${mm}:${ss}:${cc}`;
    }

    overlap32(x1, y1, x2, y2) {
      return (y1 + 31) >= y2 && y1 <= (y2 + 31) && (x1 + 31) >= x2 && x1 <= (x2 + 31);
    }

    raftBlockedByOther(px, py, selfIdx, moveDir) {
      for (let i = 0; i < this.rafts.length; i++) {
        if (i === selfIdx) continue;
        const r = this.rafts[i];
        if (selfIdx === -1) {
          let rx = r.x, ry = r.y;
          if (r.dir === 0) rx -= r.rem;
          else if (r.dir === 1) rx += r.rem;
          else if (r.dir === 2) ry -= r.rem;
          else if (r.dir === 3) ry += r.rem;
          if (this.overlap32(px, py, rx, ry)) return true;
        } else if (r.dir !== moveDir && this.overlap32(px, py, r.x, r.y)) {
          return true;
        }
      }
      return false;
    }

    canRaftEnterTile(tx, ty, moveDir) {
      if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return false;
      const b = this.grid[ty][tx];
      if (b < 44 || b > 52) return false;
      if (b === 48 && moveDir === 2) return false;
      if (b === 49 && moveDir === 3) return false;
      if (b === 50 && moveDir === 0) return false;
      if (b === 51 && moveDir === 1) return false;
      if ((this.swimming || this.nextSwim) && this.overlap32(tx << 5, ty << 5, this.tileX << 5, this.tileY << 5)) return false;
      return true;
    }

    findIdleRaftAt(tx, ty) {
      const rx = tx << 5, ry = ty << 5;
      for (let i = 0; i < this.rafts.length; i++) {
        const r = this.rafts[i];
        if (r.dir === 4 && r.x === rx && r.y === ry) {
          this.pushRaft = true;
          this.raftIdx = i;
          return true;
        }
      }
      return false;
    }

    tickRafts() {
      for (let i = 0; i < this.rafts.length; i++) {
        const r = this.rafts[i];
        if (r.rem > 0) {
          let dx = 0, dy = 0;
          if (r.dir === 0) dx = -2;
          else if (r.dir === 1) dx = 2;
          else if (r.dir === 2) dy = -2;
          else if (r.dir === 3) dy = 2;
          r.x += dx; r.y += dy;
          if (this.raftIdx === i) {
            this.px += dx; this.py += dy;
            this.tileX = this.px >> 5;
            this.tileY = this.py >> 5;
          }
          r.rem -= 2;
        }
        if (r.rem <= 0) {
          const tx = r.x >> 5, ty = r.y >> 5;
          const b = this.grid[ty][tx];
          r.rem = 0;
          if (b === 51) {
            if (this.canRaftEnterTile(tx - 1, ty, 0) && !this.raftBlockedByOther(r.x - 32, r.y, i, 0)) { r.dir = 0; r.rem = 32; }
          } else if (b === 50) {
            if (this.canRaftEnterTile(tx + 1, ty, 1) && !this.raftBlockedByOther(r.x + 32, r.y, i, 1)) { r.dir = 1; r.rem = 32; }
          } else if (b === 49) {
            if (this.canRaftEnterTile(tx, ty - 1, 2) && !this.raftBlockedByOther(r.x, r.y - 32, i, 2)) { r.dir = 2; r.rem = 32; }
          } else if (b === 48) {
            if (this.canRaftEnterTile(tx, ty + 1, 3) && !this.raftBlockedByOther(r.x, r.y + 32, i, 3)) { r.dir = 3; r.rem = 32; }
          } else {
            if (r.dir === 0 && this.canRaftEnterTile(tx - 1, ty, 0) && !this.raftBlockedByOther(r.x - 32, r.y, i, 0)) r.rem = 32;
            else if (r.dir === 1 && this.canRaftEnterTile(tx + 1, ty, 1) && !this.raftBlockedByOther(r.x + 32, r.y, i, 1)) r.rem = 32;
            else if (r.dir === 2 && this.canRaftEnterTile(tx, ty - 1, 2) && !this.raftBlockedByOther(r.x, r.y - 32, i, 2)) r.rem = 32;
            else if (r.dir === 3 && this.canRaftEnterTile(tx, ty + 1, 3) && !this.raftBlockedByOther(r.x, r.y + 32, i, 3)) r.rem = 32;
          }
          if (r.rem === 0) r.dir = 4;
        }
      }
    }

    rotateStone(b) {
      if (b === 33) return 32;
      if (b === 32) return 33;
      if (b === 30) return 31;
      if (b === 31) return 30;
      if (b < 26 || b > 29) return b;
      return b === 29 ? 26 : b + 1;
    }

    flipCurrentTile(b) {
      if (b === 46) return 47;
      if (b === 47) return 46;
      if (b === 48) return 49;
      if (b === 49) return 48;
      if (b === 50) return 51;
      if (b === 51) return 50;
      return b;
    }

    toggleAllRotary() {
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) this.grid[y][x] = this.rotateStone(this.grid[y][x]);
    }

    toggleAllCurrents() {
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) this.grid[y][x] = this.flipCurrentTile(this.grid[y][x]);
    }

    canMove(dx, dy) {
      const nx = this.tileX + dx, ny = this.tileY + dy;
      if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) return false;
      const cur = this.grid[this.tileY][this.tileX];
      const tgt = this.grid[ny][nx];
      let enteringWater = false;

      if (this.swimming) {
        if (cur >= 48 && cur <= 51) {
          if (cur === 51 && dx !== -1) return false;
          if (cur === 50 && dx !== 1) return false;
          if (cur === 49 && dy !== -1) return false;
          if (cur === 48 && dy !== 1) return false;
        }
      } else if (cur >= 26 && cur <= 31) {
        if (cur === 30 && dx === 0) return false;
        if (cur === 31 && dy === 0) return false;
        if (cur === 26 && !(dx === 1 || dy === 1)) return false;
        if (cur === 27 && !(dx === -1 || dy === 1)) return false;
        if (cur === 28 && !(dx === -1 || dy === -1)) return false;
        if (cur === 29 && !(dx === 1 || dy === -1)) return false;
      } else if (cur >= 20 && cur <= 23) {
        let offDock = false;
        if (cur === 20) offDock = (dy === 1);
        else if (cur === 21) offDock = (dx === -1);
        else if (cur === 22) offDock = (dy === -1);
        else if (cur === 23) offDock = (dx === 1);
        if (offDock) {
          if (this.findIdleRaftAt(nx, ny)) return true;
          if (this.hasSnorkel) enteringWater = true;
          else this.snorkelWarn = 4;
        }
      }

      if (!this.swimming && !enteringWater) {
        if (this.findIdleRaftAt(nx, ny)) return true;
        if (tgt < 7 || tgt > 42) return false;
        if (tgt >= 26 && tgt <= 31) {
          if (tgt === 30) return dx !== 0;
          if (tgt === 31) return dy !== 0;
          if (tgt === 26) return dx === -1 || dy === -1;
          if (tgt === 27) return dx === 1 || dy === -1;
          if (tgt === 28) return dx === 1 || dy === 1;
          if (tgt === 29) return dx === -1 || dy === 1;
          return false;
        }
        if (tgt >= 39 && tgt <= 41) {
          if (tgt === 40) return this.keys1 > 0;
          if (tgt === 41) return this.keys2 > 0;
          return tgt === 39 && this.keys3 > 0;
        }
        return true;
      }

      // Swimming or entering water: check stepping back onto a dock (20..23)
      if (tgt >= 20 && tgt <= 23) {
        let onDock = false;
        if (tgt === 20) onDock = (dy === -1);
        else if (tgt === 21) onDock = (dx === 1);
        else if (tgt === 22) onDock = (dy === 1);
        else if (tgt === 23) onDock = (dx === -1);
        if (onDock) this.nextSwim = false;
        return onDock;
      }

      if (tgt < 44 || tgt > 52 || this.raftBlockedByOther(nx << 5, ny << 5, -1, -1)) return false;
      if (tgt === 51 && dx === 1) return false;
      if (tgt === 50 && dx === -1) return false;
      if (tgt === 49 && dy === 1) return false;
      if (tgt === 48 && dy === -1) return false;
      if (enteringWater) this.nextSwim = true;
      return true;
    }

    tryStartMove() {
      const b = this.grid[this.tileY][this.tileX];
      if (this.swimming) {
        this.onCurrent = true;
        if (b === 51 && this.canMove(-1, 0)) { this.tileX--; this.dir = 0; }
        else if (b === 50 && this.canMove(1, 0)) { this.tileX++; this.dir = 1; }
        else if (b === 49 && this.canMove(0, -1)) { this.tileY--; this.dir = 2; }
        else if (b === 48 && this.canMove(0, 1)) { this.tileY++; this.dir = 3; }
        else this.onCurrent = false;
        if (this.onCurrent) { this.moveRem = 32; return true; }
      } else {
        this.onCurrent = false;
      }

      if (this.overviewMode) return false;

      if (this.inLeft && this.canMove(-1, 0)) {
        if (this.dir !== 0) this.steps++;
        this.tileX--; this.dir = 0; this.moveRem = 32; return true;
      }
      if (this.inRight && this.canMove(1, 0)) {
        if (this.dir !== 1) this.steps++;
        this.tileX++; this.dir = 1; this.moveRem = 32; return true;
      }
      if (this.inUp && this.canMove(0, -1)) {
        if (this.dir !== 2) this.steps++;
        this.tileY--; this.dir = 2; this.moveRem = 32; return true;
      }
      if (this.inDown && this.canMove(0, 1)) {
        if (this.dir !== 3) this.steps++;
        this.tileY++; this.dir = 3; this.moveRem = 32; return true;
      }
      return false;
    }

    onArriveTile() {
      const b = this.grid[this.tileY][this.tileX];
      window.BobbyMods.emit('onTileStep', this.gameId, this, b, this.tileX, this.tileY);

      if (this.pendTrapX !== -1) { this.grid[this.pendTrapY][this.pendTrapX] = 35; this.pendTrapX = -1; }
      else if (this.pendRotX !== -1) { this.grid[this.pendRotY][this.pendRotX] = this.rotateStone(this.grid[this.pendRotY][this.pendRotX]); this.pendRotX = -1; }

      if (b === 32) { this.toggleAllRotary(); return; }
      if (b === 47) { this.toggleAllCurrents(); return; }
      if (b === 42) { this.snorkelWarn = 0; this.hasSnorkel = true; this.grid[this.tileY][this.tileX] = 7; return; }
      if (b >= 36 && b <= 41) {
        if (b === 37) this.keys1++;
        else if (b === 38) this.keys2++;
        else if (b === 36) this.keys3++;
        else if (b === 40) this.keys1--;
        else if (b === 41) this.keys2--;
        else if (b === 39) this.keys3--;
        this.grid[this.tileY][this.tileX] = 7;
        return;
      }
      if (b === 24 || b === 52) {
        this.carrotsLeft--;
        this.grid[this.tileY][this.tileX] = (b === 24) ? 25 : 44;
        return;
      }
      if (b === 34) { this.pendTrapX = this.tileX; this.pendTrapY = this.tileY; return; }
      if (b >= 26 && b <= 31) { this.pendRotX = this.tileX; this.pendRotY = this.tileY; return; }
      if (b === 35) { this.triggerDeath(0); return; }
      if (this.carrotsLeft === 0 && b === 19) {
        this.setSoftkeys(null, null);
        this.menuAllowed = false;
        this.showHud = false;
        this.commitElapsedTime();
        this.totalSteps += this.steps;
        this.prevDir = this.dir;
        this.dir = 6;
        this.frame = -1;
        this.animFwd = true;
        if (this.soundOn) window.BobbyAudio.playMidi('cleared.mid', false);
      }
    }

    triggerDeath(afterAction) {
      this.setSoftkeys(null, null);
      this.menuAllowed = false;
      this.showHud = false;
      this.commitElapsedTime();
      this.moveRem = 0;
      this.swimming = false;
      this.dir = 5;
      this.endAction = afterAction;
      this.frame = -1;
      if (this.soundOn) window.BobbyAudio.playMidi('death.mid', false);
    }

    commitElapsedTime() {
      const elapsed = Math.max(0, Math.floor((performance.now() - this.levelStartMs) + this.pausedAccumMs));
      this.levelElapsedMs = elapsed;
      this.levelTimePacked = this.packTime(elapsed);
      this.totalTimeMs += elapsed;
    }

    updateCamera() {
      if (this.overviewMode) return;
      if (window.BobbyMods.emit('onUpdateCamera', this.gameId, this)) return;
      this.camX = Math.max(0, Math.min(this.maxCamX, this.px - (this.w >> 1)));
      this.camY = Math.max(0, Math.min(this.maxCamY, this.py - (this.h >> 1)));
    }

    advanceBobbyAnim() {
      if (this.animSkip) { this.animSkip = false; return; }
      switch (this.dir) {
        case 0: case 1: case 2: case 3:
          if (this.moveRem !== 0 && !this.onCurrent) this.frame = (this.frame + 1) & 7;
          break;
        case 4:
          if (!this.animFwd) { if (--this.frame < 0) { this.frame = 1; this.animFwd = true; } }
          else { if (++this.frame >= 3) { this.frame = 1; this.animFwd = false; } }
          break;
        case 5:
          if (++this.frame >= 8) { this.frame = 7; this.endDelay = 32; }
          break;
        case 6:
          if (!this.animFwd) { if (--this.frame < 0) { this.dir = 3; this.frame = 3; } }
          else { if (++this.frame >= 8) this.enterClearedScreen(); }
          break;
      }
      this.animSkip = true;
    }

    advanceTileAnim() {
      if (this.tileAnimSkip) { this.tileAnimSkip = false; return; }
      if (this.carrotsLeft === 0) this.exitFrame = (this.exitFrame + 1) & 3;
      this.tideFrame = (this.tideFrame + 1) % 3;
      this.tileAnimSkip = true;
    }

    // ---- Navigation & Screens ----
    enterTitle(resetBobby) {
      this.customLevel = null;
      this.cheatActive = true;
      this.cheatPos = 0;
      this.onRaftVisual = false;
      this.nextSwim = false;
      this.swimming = false;
      this.setSoftkeys(this.str(7), null);
      if (resetBobby) {
        this.camX = 0; this.camY = 0;
        this.px = (this.w >> 2) << 1;
        this.titleTargetX = this.px;
        this.py = this.h - 10;
        this.titleWait = -1;
        this.dir = 6;
        this.animFwd = false;
        this.animSkip = false;
        this.frame = 9;
        this.moveRem = 0;
        this.idleTicks = 0;
        if (this.soundOn && !this.titleMusicPlaying) {
          window.BobbyAudio.playMidi('title.mid', true);
          this.titleMusicPlaying = true;
        }
      }
      this.bc = 2;
    }

    openLanguageSelect(fromMenu) {
      this.langFromMenu = fromMenu;
      this.menuItems = ['Deutsch', 'English', 'Français', 'Italiano'];
      this.menuSel = this.langIdx !== -1 ? this.langIdx : 1;
      this.menuTop = 0;
      this.setSoftkeys(this.str(8), this.str(10));
      this.bc = 16;
    }

    openMainMenu() {
      this.cheatActive = false;
      this.cheatPos = 0;
      this.menuItems = [];
      if (this.epSaveLevel.some((lv) => lv > 0)) this.menuItems.push(this.str(34));
      this.menuItems.push(
        this.str(35), this.str(36),
        this.soundOn ? this.str(38) : this.str(39),
        this.str(43), this.str(40), this.str(41), this.str(42)
      );
      this.menuItems = window.BobbyMods.emit('onFilterMainMenu', this.gameId, this, this.menuItems);
      this.menuSel = 0; this.menuTop = 0;
      this.setSoftkeys(this.str(8), this.str(10));
      this.bc = 3;
    }

    openEpisodeList(action) {
      this.epListAction = action;
      this.menuItems = [];
      this.epListMap = [];
      this.epListUnlocked = [];
      for (let i = 0; i < 7; i++) {
        if (action === 1 && this.epSaveLevel[i] <= 0) continue;
        this.epListMap.push(i);
        this.epListUnlocked.push(action === 1 ? true : this.epUnlocked[i]);
        this.menuItems.push(this.str(i));
      }
      this.menuSel = 0; this.menuTop = 0;
      this.setSoftkeys(this.str(8), this.str(10));
      this.bc = 15;
    }

    openPauseMenu() {
      if (this.bc === 4) this.pausedAccumMs += (performance.now() - this.levelStartMs);
      this.prevBc = this.bc;
      this.menuAllowed = false;
      this.menuItems = [
        this.bc === 4 ? this.str(44) : this.str(45),
        this.str(46),
        this.str(47),
        this.soundOn ? this.str(38) : this.str(39),
        this.customLevel ? 'Exit to Launcher' : this.str(48)
      ];
      this.menuItems = window.BobbyMods.emit('onFilterPauseMenu', this.gameId, this, this.menuItems);
      this.menuSel = 0; this.menuTop = 0;
      this.setSoftkeys(this.str(8), this.str(10));
      this.bc = 6;
    }

    openConfirm(kind, msg) {
      this.confirmKind = kind;
      this.textLines = this.wrapText(msg, this.w - 28);
      this.textScroll = 0;
      if (kind === 0 || kind === 1) this.setSoftkeys(this.str(12), this.str(13));
      else this.setSoftkeys(null, this.str(10));
      this.bc = 14;
    }

    enterClearedScreen() {
      const elapsedMs = this.levelElapsedMs || 0;
      const isBonus = (this.episodeIdx === -1);
      if (this.replayMode) {
        if (window.BobbyReplays) window.BobbyReplays.onReplayFinished(this);
        this.clearedSub = 0; this.bc = 7; this.setSoftkeys(null, null);
        return;
      }
      if (window.BobbyReplays && !this.customLevel) {
        window.BobbyReplays.onLevelCleared(this, {
          custom: false,
          levelLabel: isBonus ? 'Секретный уровень' : `Эпизод ${this.episodeIdx + 1} · Ур. ${this.levelNum}`,
          timeMs: elapsedMs,
          steps: this.steps
        });
      }
      if (window.BobbyProgress && !this.customLevel) window.BobbyProgress.markCompleted(isBonus ? 'b3:bonus:1' : `b3:ep${this.episodeIdx + 1}:${this.levelNum}`);
      window.BobbyMods.emit('onLevelCleared', this.gameId, this, {
        gameId: this.gameId,
        custom: !!this.customLevel,
        levelKey: this.customLevel
          ? `custom:${this.customLevel.id || this.customLevel.title || 'b3'}`
          : (isBonus ? 'b3:bonus:1' : `b3:ep${this.episodeIdx + 1}:${this.levelNum}`),
        groupKey: this.customLevel ? 'custom' : (isBonus ? 'bonus' : `ep${this.episodeIdx + 1}`),
        groupLabel: this.customLevel ? 'Свои уровни' : (isBonus ? 'Бонус-уровень' : `Эпизод ${this.episodeIdx + 1}`),
        levelNum: this.customLevel ? 0 : this.levelNum,
        levelLabel: this.customLevel
          ? (this.customLevel.title || 'Свой уровень')
          : (isBonus ? 'Секретный уровень' : `Эпизод ${this.episodeIdx + 1} · Ур. ${this.levelNum}`),
        timeMs: elapsedMs,
        steps: this.steps
      });
      if (this.customLevel) {
        this.clearedSub = 0;
        this.bc = 7;
        this.setSoftkeys(this.str(9), this.str(10));
        if (this.onCustomComplete) this.onCustomComplete({ time: this.formatPackedTime(this.levelTimePacked), steps: this.steps });
        return;
      }
      if (this.episodeIdx >= 0) {
        const maxLv = this.episodeMaxLevels(this.episodeIdx);
        if (this.levelNum < maxLv) {
          this.epSaveLevel[this.episodeIdx] = this.levelNum + 1;
          this.epSaveTimeMs[this.episodeIdx] = this.totalTimeMs;
          this.epSaveSteps[this.episodeIdx] = this.totalSteps;
        } else {
          this.epSaveLevel[this.episodeIdx] = 0;
          this.epCleared[this.episodeIdx] = true;
          if (this.episodeIdx < 6) this.epUnlocked[this.episodeIdx + 1] = true;
        }
        this.savePersistentData();
      }
      this.clearedSub = 0;
      this.bc = 7;
      this.setSoftkeys(this.str(9), null);
    }

    openNameEntry() {
      const autoName = window.BobbyMods.emit('onAutoPlayerName', this.gameId, this, null);
      if (typeof autoName === 'string' && autoName.trim()) {
        this.playerName = autoName.trim().slice(0, 6).padEnd(6, ' ');
        return;
      }
      this.nameReturnBc = this.bc;
      this.nameCursor = Math.min(6, this.playerName.trimEnd().length);
      this.nameGridX = 0; this.nameGridY = 0; this.nameBlink = 0;
      this.setSoftkeys(this.str(9), this.str(11));
      this.bc = 17;
    }

    wrapText(str, maxW) {
      const ctx = this.ctx;
      ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
      const out = [];
      for (const para of String(str).split('\n')) {
        if (!para.trim()) { out.push(''); continue; }
        let line = '';
        for (const word of para.split(' ')) {
          const test = line ? line + ' ' + word : word;
          if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; }
          else line = test;
        }
        if (line) out.push(line);
      }
      return out;
    }

    openTextScreen(str) {
      this.textLines = this.wrapText(str, this.w - 24);
      this.textScroll = 0;
      this.setSoftkeys(null, this.str(10));
      this.bc = 12;
    }

    openHelpScreen() {
      this.helpIdx = 0;
      this.textLines = this.wrapText(this.str(24), this.w - 24);
      this.textScroll = 0;
      this.setSoftkeys(null, this.str(10));
      this.bc = 13;
    }

    openBestTimes() {
      this.scoreScroll = 0;
      this.scoreTick = 0;
      this.scoreRows = this.episodeMaxLevels(this.episodeIdx) * 2;
      this.setSoftkeys(null, this.str(10));
      this.bc = 8;
    }

    // ---- Tick (32Hz) ----
    tick(dtMs) {
      window.BobbyMods.emit('onTick', this.gameId, this, dtMs);
      switch (this.bc) {
        case 0:
          this.logoTimer -= dtMs;
          if (this.logoTimer <= 0 || this.inFire || this.inSoftLeft) {
            this.inFire = false; this.inSoftLeft = false;
            this.loadPct = 0; this.bc = 1;
          }
          break;
        case 1:
          if (!this.loadToggle) this.loadFrame = (this.loadFrame + 1) & 7;
          this.loadToggle = !this.loadToggle;
          this.loadPct += 8;
          if (this.loadPct >= 100) {
            this.loadPct = 100;
            if (this.langIdx !== -1) this.enterTitle(true);
            else this.openLanguageSelect(false);
          }
          break;
        case 2: this.tickTitle(); break;
        case 3: this.tickMainMenu(); break;
        case 4:
          if (this.snorkelWarn > 0) {
            this.snorkelBlink = (this.snorkelBlink + 1) & 7;
            if (this.snorkelBlink === 0) this.snorkelWarn--;
          }
          this.tickGameplay();
          this.tickRafts();
          break;
        case 5: if (this.inSoftLeft) { this.inSoftLeft = false; this.openPauseMenu(); } break;
        case 6: this.tickPauseMenu(); break;
        case 7: this.tickCleared(); break;
        case 8: this.tickScoreList(); break;
        case 11:
          if (this.inSoftLeft || this.inFire) {
            this.inSoftLeft = false; this.inFire = false;
            window.BobbyAudio.stopMidi();
            this.enterTitle(true);
          }
          break;
        case 12: this.tickTextScreen(); break;
        case 13: this.tickHelpScreen(); break;
        case 14: this.tickConfirm(); break;
        case 15: this.tickEpisodeList(); break;
        case 16: this.tickLanguageSelect(); break;
        case 17: this.tickNameEntry(); break;
      }
    }

    tickTitle() {
      if (this.cheatPos >= CHEAT_SEQ.length) {
        this.cheatActive = false; this.cheatPos = 0;
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.episodeIdx = -1; this.levelNum = 1; this.totalTimeMs = 0; this.totalSteps = 0;
        this.resetAndLoadLevel();
        this.bc = 4;
        return;
      }
      if (this.inSoftLeft || this.inFire) {
        this.inSoftLeft = false; this.inFire = false;
        this.openMainMenu();
        return;
      }
      this.advanceBobbyAnim();
      if (this.dir <= 4) {
        if (this.moveRem > 0) {
          this.moveRem -= 2;
          if (this.dir === 0) this.px -= 2; else if (this.dir === 1) this.px += 2;
          return;
        }
        this.moveRem = 0;
        if (this.titleWait > 0) {
          this.titleWait--;
          if (this.dir !== 4 && ++this.idleTicks >= 64) { this.dir = 4; this.frame = 0; this.animFwd = true; }
          return;
        }
        if (this.titleWait === -1) {
          this.titleWait = (Math.floor(Math.random() * 6) + 1) << 5;
          this.frame = 3; this.dir = 3; return;
        }
        this.titleTargetX = Math.floor(Math.random() * Math.max(16, this.w - 32)) + 16;
        if (this.px < this.titleTargetX) { this.dir = 1; this.moveRem = this.titleTargetX - this.px; }
        else { this.dir = 0; this.moveRem = this.px - this.titleTargetX; }
        this.frame = 3; this.titleWait = -1; this.idleTicks = 0;
      }
    }

    pollMenuSelection() {
      if (this.inUp) { this.inUp = false; this.menuSel = this.menuSel > 0 ? this.menuSel - 1 : this.menuItems.length - 1; }
      else if (this.inDown) { this.inDown = false; this.menuSel = this.menuSel < this.menuItems.length - 1 ? this.menuSel + 1 : 0; }
      else if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; return this.menuSel; }
      else if (this.inSoftRight) { this.inSoftRight = false; return -1; }
      if (this.menuSel < this.menuTop) this.menuTop = this.menuSel;
      else if (this.menuSel >= this.menuTop + this.visMenuRows) this.menuTop = this.menuSel - this.visMenuRows + 1;
      return -2;
    }

    tickLanguageSelect() {
      const sel = this.pollMenuSelection();
      if (sel === -2) return;
      if (sel >= 0 && sel !== this.langIdx) {
        this.langIdx = sel;
        this.loadLanguage(sel);
        this.savePersistentData();
      } else if (this.langIdx === -1) {
        this.langIdx = 1;
        this.loadLanguage(1);
        this.savePersistentData();
      }
      if (this.langFromMenu) this.openMainMenu();
      else this.enterTitle(true);
    }

    tickMainMenu() {
      const sel = this.pollMenuSelection();
      if (sel === -1) { this.enterTitle(false); return; }
      if (sel < 0) return;
      const item = this.menuItems[sel];
      if (item === this.str(34)) this.openEpisodeList(1);
      else if (item === this.str(35)) this.openEpisodeList(0);
      else if (item === this.str(36)) this.openEpisodeList(3);
      else if (item.startsWith(this.str(37))) {
        this.soundOn = !this.soundOn;
        this.savePersistentData();
        if (this.soundOn) { window.BobbyAudio.playMidi('title.mid', true); this.titleMusicPlaying = true; }
        else { window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false; }
        this.menuItems[sel] = this.soundOn ? this.str(38) : this.str(39);
      } else if (item.startsWith(this.str(43))) this.openLanguageSelect(true);
      else if (item === this.str(40)) this.openTextScreen(this.str(17) + this.str(18) + 'WASD / Arrows.\n' + this.str(20) + 'Space' + this.str(21));
      else if (item === this.str(41)) this.openTextScreen(this.str(22) + '1.0.0' + this.str(23));
      else if (item === this.str(42)) this.openConfirm(1, this.str(15));
    }

    tickEpisodeList() {
      const sel = this.pollMenuSelection();
      if (sel === -1) { this.openMainMenu(); return; }
      if (sel < 0) return;
      this.episodeIdx = this.epListMap[sel];
      if (this.epListAction === 0) {
        if (!this.epListUnlocked[sel]) { this.openConfirm(2, this.str(16)); return; }
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.levelNum = 1; this.totalTimeMs = 0; this.totalSteps = 0;
        this.resetAndLoadLevel();
        this.bc = 4;
      } else if (this.epListAction === 1) {
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.levelNum = this.epSaveLevel[this.episodeIdx];
        this.totalTimeMs = this.epSaveTimeMs[this.episodeIdx];
        this.totalSteps = this.epSaveSteps[this.episodeIdx];
        this.resetAndLoadLevel();
        this.bc = 4;
      } else if (this.epListAction === 3) {
        if (!this.epListUnlocked[sel]) { this.openConfirm(2, this.str(16)); return; }
        this.openBestTimes();
      }
    }

    tickPauseMenu() {
      const sel = this.pollMenuSelection();
      if (sel === -1) {
        this.setSoftkeys(this.str(7), null);
        this.menuAllowed = true;
        if (this.prevBc === 4) this.levelStartMs = performance.now();
        this.bc = this.prevBc;
        return;
      }
      if (sel < 0) return;
      const item = this.menuItems[sel];
      if (item === this.str(44) || item === this.str(45)) {
        this.setSoftkeys(this.str(7), null);
        this.menuAllowed = true;
        if (this.prevBc === 4) this.bc = 5;
        else { this.levelStartMs = performance.now(); this.bc = 4; }
      } else if (item === this.str(46)) {
        if (this.prevBc === 4) this.levelStartMs = performance.now();
        this.triggerDeath(0);
        this.bc = 4;
      } else if (item === this.str(47)) {
        this.openHelpScreen();
      } else if (item.startsWith(this.str(37))) {
        this.soundOn = !this.soundOn;
        this.savePersistentData();
        if (this.soundOn) window.BobbyAudio.playMidi('ingame.mid', true);
        else window.BobbyAudio.stopMidi();
        this.menuItems[sel] = this.soundOn ? this.str(38) : this.str(39);
      } else if (item === this.str(48) || item === 'Exit to Launcher') {
        if (this.customLevel) { this.stop(); this.onExit(); return; }
        this.openConfirm(0, this.str(14));
      }
    }

    tickConfirm() {
      if (this.inSoftLeft || this.inFire) {
        this.inSoftLeft = false; this.inFire = false;
        if (this.confirmKind === 1) { this.stop(); this.onExit(); return; }
        if (this.confirmKind === 0) {
          if (this.prevBc === 4) this.levelStartMs = performance.now();
          this.triggerDeath(1);
          this.bc = 4;
          return;
        }
        // Locked message -> dismiss
        this.openEpisodeList(this.epListAction);
      } else if (this.inSoftRight) {
        this.inSoftRight = false;
        if (this.confirmKind === 0) { this.setSoftkeys(this.str(8), this.str(10)); this.bc = 6; }
        else if (this.confirmKind === 1) { this.setSoftkeys(this.str(8), this.str(10)); this.bc = 3; }
        else { this.setSoftkeys(this.str(8), this.str(10)); this.bc = 15; }
      }
    }

    tickGameplay() {
      if (this.endDelay > 0) {
        this.advanceTileAnim();
        this.endDelay--;
        if (this.endDelay === 0) {
          if (this.endAction === 0) this.resetAndLoadLevel();
          else if (this.endAction === 1) this.enterTitle(true);
        }
        return;
      }

      if (!this.replayMode && this.menuAllowed && (this.inSoftLeft || this.inSoftRight)) {
        this.inSoftLeft = false; this.inSoftRight = false;
        this.openPauseMenu();
        return;
      }
      if (window.BobbyReplays && window.BobbyReplays.onGameplayTick(this)) return;

      if (this.dir <= 4 && this.moveRem === 0) {
        // Trigger raft glide right after Bobby lands on a raft!
        if (this.pushRaft && this.raftIdx >= 0) {
          this.pushRaft = false;
          const r = this.rafts[this.raftIdx];
          const tx = r.x >> 5, ty = r.y >> 5;
          const b = this.grid[ty][tx];
          let ok = true;
          if (b === 48 && this.dir === 2) ok = false;
          else if (b === 49 && this.dir === 3) ok = false;
          else if (b === 50 && this.dir === 0) ok = false;
          else if (b === 51 && this.dir === 1) ok = false;
          if (ok) {
            let canSlide = false;
            if (this.dir === 0 && this.canRaftEnterTile(tx - 1, ty, 0) && !this.raftBlockedByOther(r.x - 32, r.y, this.raftIdx, 0)) canSlide = true;
            else if (this.dir === 1 && this.canRaftEnterTile(tx + 1, ty, 1) && !this.raftBlockedByOther(r.x + 32, r.y, this.raftIdx, 1)) canSlide = true;
            else if (this.dir === 2 && this.canRaftEnterTile(tx, ty - 1, 2) && !this.raftBlockedByOther(r.x, r.y - 32, this.raftIdx, 2)) canSlide = true;
            else if (this.dir === 3 && this.canRaftEnterTile(tx, ty + 1, 3) && !this.raftBlockedByOther(r.x, r.y + 32, this.raftIdx, 3)) canSlide = true;
            if (canSlide) { r.rem = 32; r.dir = this.dir; }
          }
        }

        if (this.raftIdx === -1 || (this.rafts[this.raftIdx] && this.rafts[this.raftIdx].dir === 4)) {
          if (this.tryStartMove()) {
            if (!this.pushRaft) this.raftIdx = -1;
            this.stepTriggered = true;
            this.frame = this.onCurrent ? 1 : 3;
          } else if (this.idleTicks === 0) {
            this.frame = 3;
          }
        }
      }

      this.advanceBobbyAnim();
      if (this.moveRem !== 0) {
        if (this.stepTriggered && this.moveRem === 16) {
          this.swimming = this.nextSwim;
          this.stepTriggered = false;
          this.onArriveTile();
          this.onRaftVisual = (this.raftIdx !== -1);
        }
        this.idleTicks = 0;
        const moveDir = this.dir === 6 ? this.prevDir : this.dir;
        this.moveRem -= 2;
        if (moveDir === 0) this.px -= 2;
        else if (moveDir === 1) this.px += 2;
        else if (moveDir === 2) this.py -= 2;
        else if (moveDir === 3) this.py += 2;
      } else if (this.dir < 4 && !this.swimming) {
        if (++this.idleTicks >= 160) { this.dir = 4; this.frame = 0; this.animFwd = true; }
      }

      this.updateCamera();
      if (this.overviewMode) {
        if (this.inLeft) this.camX = Math.max(0, this.camX - 8);
        else if (this.inRight) this.camX = Math.min(this.maxCamX, this.camX + 8);
        else if (this.inUp) this.camY = Math.max(0, this.camY - 8);
        else if (this.inDown) this.camY = Math.min(this.maxCamY, this.camY + 8);
      }
      if (this.inFire) {
        this.inFire = false;
        this.overviewMode = !this.overviewMode;
        if (!this.overviewMode) this.updateCamera();
      }
      this.advanceTileAnim();
    }

    tickCleared() {
      if (this.customLevel) {
        if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; this.resetAndLoadLevel(); this.bc = 4; }
        else if (this.inSoftRight) { this.inSoftRight = false; this.stop(); this.onExit(); }
        return;
      }
      if (this.episodeIdx === -1) {
        if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; this.enterTitle(true); }
        return;
      }
      const bestArr = this.epBestTimes[this.episodeIdx];
      const curBest = bestArr[this.levelNum - 1];
      if (this.clearedSub === 0) {
        if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          const isBetter = (curBest.packed === 0 || this.levelTimePacked < curBest.packed ||
            (this.levelTimePacked === curBest.packed && this.steps < curBest.steps));
          if (isBetter) { this.clearedSub = 1; this.nameEntryDone = false; this.setSoftkeys(this.str(9), null); }
          else this.advanceNextLevel();
        }
      } else {
        if (this.nameEntryDone) {
          bestArr[this.levelNum - 1] = { packed: this.levelTimePacked, steps: this.steps, name: this.playerName.padEnd(6, ' ').slice(0, 6) };
          this.savePersistentData();
          this.advanceNextLevel();
        } else if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          this.nameEntryDone = true;
          this.openNameEntry();
        }
      }
    }

    advanceNextLevel() {
      this.levelNum++;
      if (this.levelNum <= this.episodeMaxLevels(this.episodeIdx)) {
        this.resetAndLoadLevel();
        this.bc = 4;
      } else {
        this.setSoftkeys(this.str(9), null);
        if (this.soundOn) window.BobbyAudio.playMidi('end.mid', false);
        this.bc = 11;
      }
    }

    tickNameEntry() {
      const cols = Math.max(7, Math.floor((this.w - 16) / 14));
      if (this.inLeft) { this.inLeft = false; if (--this.nameGridX < 0) { this.nameGridX = cols - 1; if (--this.nameGridY < 0) { this.nameGridY = Math.floor(36 / cols); this.nameGridX = 36 - this.nameGridY * cols; } } }
      else if (this.inRight) { this.inRight = false; if (++this.nameGridX >= cols) { this.nameGridX = 0; this.nameGridY++; } if (this.nameGridY * cols + this.nameGridX >= 37) { this.nameGridY = 0; this.nameGridX = 0; } }
      else if (this.inDown) { this.inDown = false; this.nameGridY++; if (this.nameGridY * cols + this.nameGridX >= 37) this.nameGridY = 0; }
      else if (this.inUp) { this.inUp = false; if (--this.nameGridY < 0) { this.nameGridY = Math.floor(36 / cols); if (this.nameGridY * cols + this.nameGridX >= 37) this.nameGridY--; } }
      else if (this.inFire) { this.inFire = false; const idx = this.nameGridY * cols + this.nameGridX; this.appendNameChar(idx < 26 ? String.fromCharCode(65 + idx) : idx === 26 ? ' ' : String.fromCharCode(48 + idx - 27)); }
      else if (this.inSoftRight) { this.inSoftRight = false; this.backspaceNameChar(); }
      else if (this.inSoftLeft) { this.inSoftLeft = false; this.bc = this.nameReturnBc; return; }
      this.nameBlink = (this.nameBlink + 1) & 7;
    }

    appendNameChar(ch) {
      const arr = this.playerName.padEnd(6, ' ').slice(0, 6).split('');
      if (this.nameCursor < 6) { arr[this.nameCursor++] = ch; this.playerName = arr.join(''); }
    }
    backspaceNameChar() {
      const arr = this.playerName.padEnd(6, ' ').slice(0, 6).split('');
      if (this.nameCursor > 0) { arr[--this.nameCursor] = ' '; this.playerName = arr.join(''); }
    }

    tickScoreList() {
      if (this.inSoftRight) { this.inSoftRight = false; this.openMainMenu(); return; }
      if (this.scoreTick === 0) {
        if (this.inUp && this.scoreScroll > 0) this.scoreScroll--;
        else if (this.inDown && this.scoreScroll < this.scoreRows - this.visLines) this.scoreScroll++;
      }
      this.scoreTick = (this.scoreTick + 1) & 3;
    }

    tickTextScreen() {
      if (this.inSoftRight) { this.inSoftRight = false; this.openMainMenu(); return; }
      if (this.inUp) { this.inUp = false; if (this.textScroll > 0) this.textScroll--; }
      else if (this.inDown) { this.inDown = false; if (this.textScroll < this.textLines.length - this.visLines) this.textScroll++; }
    }

    tickHelpScreen() {
      if (this.inSoftRight) { this.inSoftRight = false; this.openPauseMenu(); return; }
      if (this.inUp) { this.inUp = false; if (this.textScroll > 0) this.textScroll--; }
      else if (this.inDown) { this.inDown = false; if (this.textScroll < this.textLines.length - (this.visLines - 2)) this.textScroll++; }
      else if (this.inRight) { this.inRight = false; if (this.helpIdx < 9) { this.helpIdx++; this.textLines = this.wrapText(this.str(24 + this.helpIdx), this.w - 24); this.textScroll = 0; } }
      else if (this.inLeft) { this.inLeft = false; if (this.helpIdx > 0) { this.helpIdx--; this.textLines = this.wrapText(this.str(24 + this.helpIdx), this.w - 24); this.textScroll = 0; } }
    }

    // ---- Rendering (32x32 HD Tiles!) ----
    drawTileAt(ctx, tileId, dx, dy, gx, gy) {
      if (this.visualOverrides && gx !== undefined) {
        const ov = this.visualOverrides[`${gy},${gx}`];
        if (ov && ov.source) {
          const srcPack = window.BobbyVault.getPack(ov.source);
          if (srcPack && srcPack.tilesetImg) {
            const cols = srcPack.tileCols || 8;
            const ts = srcPack.tileSize || 16;
            ctx.drawImage(srcPack.tilesetImg, (ov.tileId % cols) * ts, Math.floor(ov.tileId / cols) * ts, ts, ts, dx, dy, 32, 32);
            return;
          }
        }
      }

      if (tileId === 19 && this.carrotsLeft === 0 && this.exitFrame !== 0 && this.img.tileset) {
        ctx.drawImage(this.img.tileset, ((this.exitFrame - 1) + 5) << 5, 192, 32, 32, dx, dy, 32, 32);
        return;
      }
      if (this.tideFrame !== 0 && tileId >= 48 && tileId <= 51 && this.img.tide) {
        ctx.drawImage(this.img.tide, (this.tideFrame - 1) << 5, (tileId - 48) << 5, 32, 32, dx, dy, 32, 32);
        return;
      }
      if (this.img.tileset) {
        const row = tileId >> 3;
        const col = tileId - (row << 3);
        ctx.drawImage(this.img.tileset, col << 5, row << 5, 32, 32, dx, dy, 32, 32);
      } else {
        ctx.fillStyle = tileId >= 44 ? '#0284c7' : (tileId < 7 ? '#1e3a1e' : '#65a30d');
        ctx.fillRect(dx, dy, 32, 32);
      }
    }

    drawPlayfield(ctx) {
      ctx.fillStyle = '#0c1b14';
      ctx.fillRect(0, 0, this.w, this.h);
      const startCol = Math.max(0, this.camX >> 5);
      const endCol = Math.min(this.cols - 1, ((this.camX + this.w) >> 5) + 1);
      const startRow = Math.max(0, this.camY >> 5);
      const endRow = Math.min(this.rows - 1, ((this.camY + this.h) >> 5) + 1);
      const offX = (this.cols << 5) < this.w ? ((this.w - (this.cols << 5)) >> 1) : -this.camX;
      const offY = (this.rows << 5) < this.h ? ((this.h - (this.rows << 5)) >> 1) : -this.camY;

      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          this.drawTileAt(ctx, this.grid[y][x], (x << 5) + offX, (y << 5) + offY, x, y);
        }
      }
    }

    drawRafts(ctx) {
      if (!this.img.tileset) return;
      const offX = (this.cols << 5) < this.w ? ((this.w - (this.cols << 5)) >> 1) : -this.camX;
      const offY = (this.rows << 5) < this.h ? ((this.h - (this.rows << 5)) >> 1) : -this.camY;
      for (const r of this.rafts) {
        ctx.drawImage(this.img.tileset, 5 << 5, 5 << 5, 32, 32, r.x + offX, r.y + offY, 32, 32);
      }
    }

    drawBobby(ctx) {
      const offX = (this.cols << 5) < this.w && this.bc >= 4 ? ((this.w - (this.cols << 5)) >> 1) : -this.camX;
      const offY = (this.rows << 5) < this.h && this.bc >= 4 ? ((this.h - (this.rows << 5)) >> 1) : -this.camY;
      let spIdx = this.dir;
      let fr = Math.max(0, this.frame);
      let sw = 32, sh = 48, ox = 16, oy = 40;
      if (this.dir !== 5 && this.swimming) {
        spIdx = 7;
        sh = 38;
        oy = 22;
        fr = (Math.min(3, this.dir) << 1) + (fr >> 2);
      }
      const sp = this.bobbySprites[spIdx];
      if (!sp) return;
      const dy = (this.py - oy) + offY - (this.onRaftVisual ? 8 : 0);
      ctx.drawImage(sp, fr * sw, 0, sw, sh, (this.px - ox) + offX, dy, sw, sh);
    }

    drawNumber(ctx, x, y, val, digits) {
      if (!this.img.numbers) return;
      let mod = 10, div = 1, cx = x + 13 * (digits - 1);
      for (let i = 0; i < digits; i++) {
        const d = Math.floor((val % mod) / div);
        ctx.drawImage(this.img.numbers, d * 12, 0, 12, 13, cx, y, 12, 13);
        cx -= 13; div = mod; mod *= 10;
      }
    }

    drawArrow(ctx, type, x, y) {
      if (!this.img.arrows) return;
      const map = [[0,0,9,5], [0,5,9,5], [9,0,5,9], [14,0,5,9]];
      const [sx, sy, sw, sh] = map[type] || map[0];
      ctx.drawImage(this.img.arrows, sx, sy, sw, sh, x, y, sw, sh);
    }

    drawHud(ctx) {
      const elapsed = this.bc === 4 ? Math.max(0, (performance.now() - this.levelStartMs) + this.pausedAccumMs) : this.pausedAccumMs;
      const mins = Math.floor(elapsed / 60000);
      const secs = Math.floor((elapsed % 60000) / 1000);
      this.drawNumber(ctx, 2, 2, mins, 2);
      this.drawNumber(ctx, 34, 2, secs, 2);
      if ((this.bc !== 4 || secs % 2 === 0) && this.img.numbers) {
        ctx.drawImage(this.img.numbers, 120, 0, 5, 13, 28, 2, 5, 13);
      }
      if (this.img.hud) {
        const ix = this.w - 25;
        ctx.drawImage(this.img.hud, 0, 0, 23, 23, ix, 2, 23, 23);
        this.drawNumber(ctx, ix - 28, 7, this.carrotsLeft, 2);
        if (this.overviewMode) ctx.drawImage(this.img.hud, 23, 0, 29, 27, (this.w - 29) >> 1, 2, 29, 27);
        let kx = this.w, ky = 27;
        if (this.hasSnorkel) { kx -= 29; ctx.drawImage(this.img.hud, 97, 0, 27, 32, kx, ky, 27, 32); }
        if (this.keys1 > 0) { kx -= 17; ctx.drawImage(this.img.hud, 52, 0, 15, 25, kx, ky, 15, 25); }
        if (this.keys2 > 0) { kx -= 17; ctx.drawImage(this.img.hud, 67, 0, 15, 25, kx, ky, 15, 25); }
        if (this.keys3 > 0) { kx -= 17; ctx.drawImage(this.img.hud, 82, 0, 15, 25, kx, ky, 15, 25); }
      }
      window.BobbyMods.emit('onHudDraw', this.gameId, this, ctx);
    }

    drawBlend(ctx) {
      if (window.BobbyMods.emit('onDrawBlend', this.gameId, this, ctx)) return;
      if (this.img.blend) {
        for (let y = 0; y < this.h; y += 32) for (let x = 0; x < this.w; x += 32) ctx.drawImage(this.img.blend, x, y);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, this.w, this.h);
      }
    }

    drawBlueFrame(ctx) {
      const cols = ['#0d5399', '#4887c6', '#82baf3', '#4887c6', '#0d5399'];
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = cols[i]; ctx.lineWidth = 1;
        ctx.strokeRect(i + 0.5, i + 0.5, this.w - 1 - i * 2, this.h - 1 - i * 2);
      }
    }

    drawShadowText(ctx, text, x, y, color = '#ffffff') {
      ctx.font = `bold ${this.fontPx + 1}px Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000000'; ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = color; ctx.fillText(text, x, y);
    }

    drawMenu(ctx) {
      if (window.BobbyMods.emit('onDrawMenu', this.gameId, this, ctx)) return;
      const isEp = (this.bc === 15);
      const isLang = (this.bc === 16);
      ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const count = Math.min(this.visMenuRows, this.menuItems.length);
      const rowStep = this.menuRowH + 2;
      let y = (this.h - count * rowStep) >> 1;

      for (let i = 0; i < count; i++) {
        const idx = this.menuTop + i;
        const isSel = (idx === this.menuSel);
        if (isSel) {
          ctx.fillStyle = '#529ae1';
          ctx.fillRect(4, y, this.w - 8, this.menuRowH);
          ctx.strokeStyle = '#82b9f3';
          ctx.strokeRect(4.5, y + 0.5, this.w - 9, this.menuRowH - 1);
        }
        const label = this.menuItems[idx];
        const unlocked = !isEp || this.epListUnlocked[idx];
        const txtColor = isEp ? (unlocked ? '#40ff40' : '#808080') : (isSel ? '#000000' : '#ffffff');
        if (!isSel) {
          ctx.fillStyle = '#000000';
          ctx.fillText(label, (this.w >> 1) + 1, y + (this.menuRowH >> 1) + 1);
        }
        ctx.fillStyle = txtColor;
        ctx.fillText(label, this.w >> 1, y + (this.menuRowH >> 1));

        // Episode icons (lock / open / trophy + difficulty stars from misc.png)
        if (isEp && this.img.misc) {
          const ep = this.epListMap[idx];
          const sx = !this.epUnlocked[ep] ? 0 : (this.epCleared[ep] ? 37 : 18);
          const sw = !this.epUnlocked[ep] ? 18 : (this.epCleared[ep] ? 27 : 19);
          ctx.drawImage(this.img.misc, sx, 0, sw, 20, 14, y + 1, sw, 20);
          const sy = ep <= 4 ? 10 : 0;
          const dw = ep <= 2 ? 11 : 23;
          const dh = ep <= 4 ? 9 : 19;
          ctx.drawImage(this.img.misc, 64, sy, dw, dh, this.w - 14 - dw, y + ((this.menuRowH - dh) >> 1), dw, dh);
        }
        // Language flags from misc.png
        if (isLang && this.img.misc) {
          ctx.drawImage(this.img.misc, 103 + idx * 30, 0, 30, 20, 20, y + 1, 30, 20);
        }
        y += rowStep;
      }
      if (this.menuTop > 0) this.drawArrow(ctx, 0, (this.w - 9) >> 1, 2);
      if (this.menuTop + count < this.menuItems.length) this.drawArrow(ctx, 1, (this.w - 9) >> 1, this.h - 7);
    }

    render() {
      const ctx = this.ctx;
      const rs = this.renderScale || 1;
      ctx.setTransform(rs, 0, 0, rs, 0, 0);
      ctx.imageSmoothingEnabled = false;
      window.BobbyMods.emit('onBeforeDraw', this.gameId, this, ctx);

      switch (this.bc) {
        case 0:
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, this.w, this.h);
          break;
        case 1: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          const barW = Math.floor(((this.w - 32) * this.loadPct) / 100);
          const y0 = (this.h - 48) >> 1;
          ctx.fillStyle = '#82b9f3'; ctx.fillRect(0, y0 + 32, barW, 1);
          ctx.fillStyle = '#529ae1'; ctx.fillRect(0, y0 + 33, barW, 14);
          ctx.fillStyle = '#0d5399'; ctx.fillRect(0, y0 + 47, barW, 1);
          this.drawShadowText(ctx, 'Loading...', this.w >> 1, y0 - 10, '#529ae1');
          if (this.bobbySprites[1]) ctx.drawImage(this.bobbySprites[1], this.loadFrame * 32, 0, 32, 48, barW, y0, 32, 48);
          break;
        }
        case 2:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.title) window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { fullscreen: true });
          if (!window.BobbyMods.emit('onDrawTitleOverlay', this.gameId, this, ctx)) this.drawBobby(ctx);
          break;
        case 3:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.title) window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { fullscreen: true });
          this.drawBlend(ctx);
          this.drawMenu(ctx);
          break;
        case 4:
        case 5: {
          this.drawPlayfield(ctx);
          if (this.swimming) { this.drawBobby(ctx); this.drawRafts(ctx); }
          else { this.drawRafts(ctx); this.drawBobby(ctx); }
          if (this.snorkelWarn > 0 && this.snorkelBlink >= 4 && this.img.hud) {
            const offX = (this.cols << 5) < this.w ? ((this.w - (this.cols << 5)) >> 1) : -this.camX;
            const offY = (this.rows << 5) < this.h ? ((this.h - (this.rows << 5)) >> 1) : -this.camY;
            const bx = this.px + offX - 13;
            let by = this.py + offY - 73;
            if (by < 0) by += 82;
            ctx.drawImage(this.img.hud, 97, 0, 27, 32, bx, by, 27, 32);
          }
          if (this.showHud) this.drawHud(ctx);
          if (this.bc === 5) this.drawShadowText(ctx, this.str(57), this.w >> 1, this.h >> 1);
          else if (this.showLevelBanner) {
            const label = this.customLevel ? (this.customLevel.title || 'Custom Level')
              : (this.episodeIdx === -1 ? this.str(61) : `${this.str(58)}${this.episodeIdx + 1}-${this.levelNum}`);
            this.drawShadowText(ctx, label, this.w >> 1, this.h >> 1);
            if (performance.now() - this.levelStartMs > 2200) this.showLevelBanner = false;
          }
          break;
        }
        case 6:
          this.drawPlayfield(ctx); this.drawBlend(ctx); this.drawMenu(ctx);
          break;
        case 7:
          if (this.clearedSub === 0) {
            this.drawPlayfield(ctx);
            const y0 = (this.h - 80) >> 1;
            if (this.img.cleared) ctx.drawImage(this.img.cleared, (this.w - this.img.cleared.width) >> 1, y0);
            this.drawShadowText(ctx, this.str(53) + this.formatPackedTime(this.levelTimePacked), this.w >> 1, y0 + 52);
            this.drawShadowText(ctx, this.str(49) + this.steps, this.w >> 1, y0 + 72);
          } else {
            ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
            this.drawShadowText(ctx, this.str(54), this.w >> 1, (this.h >> 1) - 14, '#529ae1');
            this.drawShadowText(ctx, this.str(53) + this.formatPackedTime(this.levelTimePacked), this.w >> 1, (this.h >> 1) + 12, '#529ae1');
          }
          break;
        case 8: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          const list = this.epBestTimes[this.episodeIdx] || [];
          ctx.font = `bold ${this.fontPx}px monospace`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#529ae1';
          const count = Math.min(this.visLines, this.scoreRows);
          let y = (this.h - count * this.lineH) >> 1;
          for (let i = 0; i < count; i++) {
            const row = this.scoreScroll + i, idx = row >> 1;
            const rec = list[idx] || { packed: 0, steps: 0, name: 'FDG   ' };
            if ((row & 1) === 0) {
              ctx.fillText(`${idx + 1 < 10 ? '0' + (idx + 1) : idx + 1} ${rec.packed ? this.formatPackedTime(rec.packed) : '00:00:00'} ${rec.name || 'FDG   '}`, 14, y);
            } else {
              ctx.fillText(`   ${this.str(49)}${rec.packed ? rec.steps : 0}`, 14, y);
            }
            y += this.lineH;
          }
          this.drawBlueFrame(ctx);
          break;
        }
        case 11: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.end) {
            const ex = (this.w - this.img.end.width) >> 1;
            const ey = (this.h - this.img.end.height) >> 1;
            ctx.drawImage(this.img.end, ex, ey);
            const cw = Math.ceil(this.img.end.width / 3), ch = Math.ceil(this.img.end.height / 3);
            ctx.fillStyle = '#000000';
            for (let r = 0; r < 3; r++) {
              for (let c = 0; c < 3; c++) {
                if (!this.epCleared[PUZZLE_EP_MAP[r * 3 + c]]) ctx.fillRect(ex + c * cw, ey + r * ch, cw, ch);
              }
            }
          }
          this.drawShadowText(ctx, this.str(60), this.w >> 1, 14);
          break;
        }
        case 12:
        case 13: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawBlueFrame(ctx);
          let topY = 14;
          if (this.bc === 13) {
            const icons = HELP_ICONS[this.helpIdx].filter((v) => v !== -1);
            let ix = (this.w - icons.length * 34) >> 1;
            for (const tid of icons) { this.drawTileAt(ctx, tid, ix, 8); ix += 34; }
            if (this.helpIdx > 0) this.drawArrow(ctx, 2, 8, 20);
            if (this.helpIdx < 9) this.drawArrow(ctx, 3, this.w - 13, 20);
            topY = 48;
          }
          ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#ffffff';
          const maxL = this.bc === 13 ? Math.max(3, this.visLines - 3) : this.visLines;
          for (let i = 0; i < maxL && this.textScroll + i < this.textLines.length; i++) {
            ctx.fillText(this.textLines[this.textScroll + i], 10, topY + i * this.lineH);
          }
          if (this.textScroll > 0) this.drawArrow(ctx, 0, (this.w - 9) >> 1, topY - 8);
          if (this.textScroll + maxL < this.textLines.length) this.drawArrow(ctx, 1, (this.w - 9) >> 1, this.h - 11);
          break;
        }
        case 14: {
          if (this.confirmKind === 0) this.drawPlayfield(ctx);
          else if (this.confirmKind === 1) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h); if (this.img.title) window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { fullscreen: true }); }
          else { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h); }
          this.drawBlend(ctx);
          let y = (this.h - this.textLines.length * this.lineH) >> 1;
          for (const line of this.textLines) { this.drawShadowText(ctx, line, this.w >> 1, y); y += this.lineH; }
          break;
        }
        case 15:
        case 16:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawMenu(ctx);
          break;
        case 17: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawBlueFrame(ctx);
          const cols = Math.max(7, Math.floor((this.w - 16) / 14));
          const ox = (this.w - cols * 14) >> 1, oy = 60;
          this.drawShadowText(ctx, this.str(55) + this.playerName.padEnd(6, '_'), this.w >> 1, 26, '#529ae1');
          ctx.font = `bold ${this.fontPx}px monospace`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          for (let idx = 0; idx < 37; idx++) {
            const cx = idx % cols, cy = Math.floor(idx / cols);
            const ch = idx < 26 ? String.fromCharCode(65 + idx) : idx === 26 ? '_' : String.fromCharCode(48 + idx - 27);
            ctx.fillStyle = (cx === this.nameGridX && cy === this.nameGridY) ? (this.nameBlink < 4 ? '#ffffff' : '#0d5399') : '#529ae1';
            ctx.fillText(ch, ox + cx * 14 + 7, oy + cy * 16);
          }
          this.drawShadowText(ctx, this.str(56), this.w >> 1, this.h - 20, '#aaaaaa');
          break;
        }
      }
      window.BobbyMods.emit('onAfterDraw', this.gameId, this, ctx);
    }

    // ---- External Controls ----
    triggerSoftLeft() { window.MidiSynth.ensureContext(); this.inSoftLeft = true; }
    triggerSoftRight() { window.MidiSynth.ensureContext(); this.inSoftRight = true; }
    quickRestart() { if (this.bc === 4 && this.dir < 5) this.triggerDeath(0); }

    handleKeyDown(e) {
      window.MidiSynth.ensureContext();
      // Secret T9 cheat code on title screen (2-6-2-2-9)
      if (this.cheatActive && /^[0-9]$/.test(e.key)) {
        const code = e.key.charCodeAt(0);
        if (code === CHEAT_SEQ[this.cheatPos]) this.cheatPos++;
        else this.cheatPos = 0;
      }
      if (this.bc === 17) {
        if (e.key === 'Enter') { this.inSoftLeft = true; return true; }
        if (e.key === 'Backspace') { this.backspaceNameChar(); return true; }
        if (/^[a-zA-Z0-9 ]$/.test(e.key)) { this.appendNameChar(e.key.toUpperCase()); return true; }
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Numpad8') { this.inUp = true; return true; }
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Numpad2') { this.inDown = true; return true; }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'Numpad4') { this.inLeft = true; return true; }
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Numpad6') { this.inRight = true; return true; }
      if (e.code === 'Space' || e.code === 'Numpad5' || e.code === 'Digit5') { this.inFire = true; return true; }
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyQ' || e.code === 'KeyZ') {
        if (this.bc === 4 && (e.code === 'Enter' || e.code === 'NumpadEnter')) { this.inFire = true; return true; }
        this.inSoftLeft = true; return true;
      }
      if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyE' || e.code === 'KeyX') { this.inSoftRight = true; return true; }
      if (e.code === 'KeyR' && !e.repeat && this.bc === 4) { this.quickRestart(); return true; }
      return false;
    }

    handleKeyUp(e) {
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Numpad8') this.inUp = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Numpad2') this.inDown = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'Numpad4') this.inLeft = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Numpad6') this.inRight = false;
      if (e.code === 'Space' || e.code === 'Numpad5' || e.code === 'Digit5') this.inFire = false;
    }

    handleCanvasClick(lx, ly, button) {
      window.MidiSynth.ensureContext();
      if (button === 2) { this.inSoftRight = true; return; }
      if (this.bc === 2 || this.bc === 7 || this.bc === 11 || this.bc === 14) { this.inSoftLeft = true; return; }
      if (this.bc === 3 || this.bc === 6 || this.bc === 15 || this.bc === 16) {
        const cmg = window.BobbyStdCamMod && window.BobbyStdCamMod.getMenuGeometry(this);
        const count = cmg ? cmg.count : Math.min(this.visMenuRows, this.menuItems.length);
        const rowStep = cmg ? cmg.rowH : (this.menuRowH + 2);
        const startY = cmg ? cmg.topY : ((this.h - count * rowStep) >> 1);
        const row = Math.floor((ly - startY) / rowStep);
        if (row >= 0 && row < count) { this.menuSel = this.menuTop + row; this.inSoftLeft = true; }
        return;
      }
      if (this.bc === 4) {
        const offX = (this.cols << 5) < this.w ? ((this.w - (this.cols << 5)) >> 1) : -this.camX;
        const offY = (this.rows << 5) < this.h ? ((this.h - (this.rows << 5)) >> 1) : -this.camY;
        const bx = this.px + offX, by = this.py + offY;
        const dx = lx - bx, dy = ly - by;
        if (Math.hypot(dx, dy) < 18) { this.inFire = true; return; }
        const pulse = (prop) => { this[prop] = true; setTimeout(() => { this[prop] = false; }, 75); };
        if (Math.abs(dx) >= Math.abs(dy)) pulse(dx < 0 ? 'inLeft' : 'inRight');
        else pulse(dy < 0 ? 'inUp' : 'inDown');
      }
    }
  }

  return { create(canvas, pack, options) { return new Bobby3Instance(canvas, pack, options); } };
})();
