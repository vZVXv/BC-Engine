// Bobby Carrot 1 (FDG) — Faithful Web Engine Port from Bobby.java / a.java / b.java / c.java
// Supports all 50 original .blm levels, Custom JSON Levels, Cross-Part Visual Overrides & Mod Hooks
window.Bobby1Engine = (function () {
  const SAVE_KEY_OPTS = 'bobby1_rms_options';
  const SAVE_KEY_GAME = 'bobby1_rms_savegame';
  const SAVE_KEY_HIGH = 'bobby1_rms_highscore';

  const HELP_ICONS = [
    [19, 20, -1, -1],
    [46, 45, -1, -1],
    [44, -1, -1, -1],
    [34, 35, -1, -1],
    [30, 31, -1, -1],
    [40, 41, 42, 43],
    [38, 39, -1, -1],
    [24, 25, 26, 27],
    [28, 29, -1, -1],
    [22, 23, -1, -1]
  ];

  const HELP_TEXTS = [
    'Carrot:\nRun across carrots to pick them up. You need to collect all carrots to enable the exit-field.',
    'Easter Egg:\nRun across empty nests and Bobby will fill them up with little easter-eggs. You need to fill all of them, otherwise the exit will not become enabled. But be careful, as you will not be allowed to run across your inserted eggs.',
    'Exit:\nAfter collecting all carrots or placing all easter eggs into empty nests, the exit will be enabled. Proceed by running across.',
    'Key and Lock:\nIn order to pass a locked field, Bobby needs to have a key which fits to the locks colour.',
    'Trap:\nIf you happen to run across a trap, it will be activated. After that you should not pass the field again...',
    'Conveyor belt:\nOnce touched, Bobby will move automatically into the signaled direction. It can be left only through the sides or at the end. Note that you also cannot move into reverse direction.',
    'Conveyor switches:\nBy pressing these, all conveyor belts will change the moving direction. Nothing will happen if a button gets touched, when it was already pressed.',
    'Rotary stone:\nYou can move across these stones only from specific directions. You will note this by checking the borders of the field. Once leaving the stone, it will turn itself by 90 degrees clock-wise.',
    'Rotary stone:\nYou can move across these stones only from specific directions. You will note this by checking the borders of the field. Once leaving the stone, it will turn itself by 90 degrees clock-wise.',
    'Rotary switches:\nThese red switches turn around all rotary stones within the playfield by one step (90 degrees). At the same time, all other red switches in the playfield will toggle their status, depending on the previous configuration. Running across inactive switches will cause nothing.'
  ];

  const MANUAL_TEXT =
    'Step into the role of Bobby Carrot - the new star of cute, mind-cracking carrot action! ' +
    'Explore 50 cool levels and collect all carrots to win. But beware of the tricky traps which will block your way, giving no chance of return! ' +
    'And if you dare, then try the most difficult Easter-Egg mode. But don\'t worry - each level can be restarted as often as you like. ' +
    'The game will be saved automatically.\nEnjoy!\n\n' +
    'Controls:\nMove Bobby with WASD or Arrow keys.\nPress Space or 5 to overview the level.\nPress R to quickly restart the current level.\nUse Q/Enter for Left softkey and E/Esc for Right softkey.';

  const CREDITS_TEXT =
    'Bobby Carrot (c) FDG\nWeb: www.fdgsoft.de\n\nGraphics: Florian Freisleder\nMusic & SFX: Thomas Polaschek\nProgramming: Bernhard Prischl\n\nBC Engine v5.27 & Level Editor Edition';

  class Bobby1Instance {
    constructor(canvas, pack, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.ctx.imageSmoothingEnabled = false;
      this.pack = pack;
      this.gameId = pack.gameId || 'b1';
      this.onSoftkeysChange = options.onSoftkeysChange || (() => {});
      this.onExit = options.onExit || (() => {});
      this.onCustomComplete = options.onCustomComplete || null;
      this.customLevel = options.customLevel || null;
      this.startLevel = options.startLevel || null;
      this.replayMode = !!options.replayMode;

      this.renderScale = Math.max(1, Math.min(12, Math.round(options.renderScale || 1)));
      this.w = options.logicalW || Math.round((canvas.width || 256) / this.renderScale);
      this.h = options.logicalH || Math.round((canvas.height || 256) / this.renderScale);
      this.ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);
      this.speed = options.speed || 1.0;

      // Softkeys state
      this.leftCmd = null;
      this.rightCmd = null;

      // Input flags (exact match to a.java)
      this.inUp = false;
      this.inDown = false;
      this.inLeft = false;
      this.inRight = false;
      this.inFire = false;
      this.inSoftLeft = false;
      this.inSoftRight = false;

      // Game State Machine (bc = 0..15)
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

      // Audio
      this.soundOn = true;
      this.titleMusicPlaying = false;

      // Playfield grid
      this.cols = 16;
      this.rows = 16;
      this.grid = [];
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;
      this.camX = 0;
      this.camY = 0;
      this.maxCamX = 0;
      this.maxCamY = 0;

      // Bobby entity
      this.tileX = 0;
      this.tileY = 0;
      this.px = 0;
      this.py = 0;
      this.dir = 6;       // 0=L, 1=R, 2=U, 3=D, 4=idle, 5=death, 6=fade
      this.prevDir = 3;
      this.moveRem = 0;   // bA (0..16)
      this.frame = 9;     // bv
      this.animFwd = false;
      this.animSkip = false;
      this.idleTicks = 0;
      this.onConveyor = false;
      this.stepTriggered = false;
      this.endDelay = 0;  // E
      this.endAction = -1; // bB (0=restart, 1=quit)
      this.convFrame = 3;
      this.exitFrame = 0;
      this.tileAnimSkip = false;

      // Level & Mode state
      this.easterMode = false; // aV
      this.levelNum = 1;       // aJ
      this.carrotsLeft = 0;    // aN
      this.steps = 0;          // c
      this.totalSteps = 0;     // bT
      this.totalTimeMs = 0;    // aE
      this.totalTimePacked = 0; // bK
      this.levelTimePacked = 0; // L
      this.levelStartMs = 0;
      this.pausedAccumMs = 0;
      this.showHud = true;
      this.overviewMode = false;
      this.menuAllowed = true;
      this.showLevelBanner = false;
      this.clearedAny = false;

      // Keys & pending tile activations
      this.keys1 = 0; this.keys2 = 0; this.keys3 = 0;
      this.pendTrapX = -1; this.pendTrapY = -1;
      this.pendRotX = -1;  this.pendRotY = -1;
      this.pendEggX = -1;  this.pendEggY = -1;

      // Menus & text screens
      this.fontPx = 11;
      this.lineH = 14;
      this.visLines = Math.max(4, Math.floor((this.h - 20) / this.lineH));
      this.menuItems = [];
      this.menuSel = 0;
      this.menuTop = 0;
      this.modeAction = 0; // aj: 0=new, 1=top10, 2=times, 3=load
      this.textLines = [];
      this.textScroll = 0;
      this.helpIdx = 0;
      this.scoreScroll = 0;
      this.scoreRows = 20;
      this.scoreTick = 0;
      this.scoreFromMenu = true;
      this.clearedSub = 0;
      this.nameEntryDone = false;
      this.nameCursor = 0;
      this.nameGridX = 0;
      this.nameGridY = 0;
      this.nameBlink = 0;
      this.nameReturnBc = 7;
      this.rankIdx = 0;

      // Title screen wandering Bobby
      this.titleWait = -1;
      this.titleTargetX = 0;

      // Saves & Highscores
      this.saveNormal = { level: 0, timeMs: 0, steps: 0 };
      this.saveEgg = { level: 0, timeMs: 0, steps: 0 };
      this.playerName = 'PLAYER';
      this.bestTimesNormal = Array.from({ length: 30 }, () => ({ packed: 0, steps: 0, name: 'FDG   ' }));
      this.bestTimesEgg = Array.from({ length: 20 }, () => ({ packed: 0, steps: 0, name: 'FDG   ' }));
      this.top10Normal = Array.from({ length: 10 }, () => ({ level: 0, packed: 0, steps: 0, name: 'FDG   ' }));
      this.top10Egg = Array.from({ length: 10 }, () => ({ level: 0, packed: 0, steps: 0, name: 'FDG   ' }));

      // Assets
      this.img = {};
      this.bobbySprites = new Array(7).fill(null);
      this.convSprites = new Array(4).fill(null);
    }

    getImg(name) {
      return window.BobbyVault.getImageWithMods(this.pack, name);
    }

    getFile(name) {
      return window.BobbyVault.getFileWithMods(this.pack, name);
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
      this.visLines = Math.max(4, Math.floor((this.h - 20) / this.lineH));
      this.recalcCameraBounds();
      if (this.bc === 4 || this.bc === 5) this.updateCamera();
      if (this.bc === 2) {
        this.py = this.h - 10;
        this.px = Math.max(16, Math.min(this.w - 16, this.px || (this.w >> 1)));
      }
      this.render();
    }

    setSpeed(mult) {
      this.speed = Math.max(0.5, Math.min(3, mult || 1));
    }

    tr(text) {
      if (text == null) return text;
      return window.BobbyMods.emit('onTranslateText', this.gameId, this, String(text));
    }

    setSoftkeys(left, right) {
      left = left ? this.tr(left) : left;
      right = right ? this.tr(right) : right;
      if (this.leftCmd === left && this.rightCmd === right) return;
      this.leftCmd = left;
      this.rightCmd = right;
      this.onSoftkeysChange(left, right);
    }

    async start() {
      // Register audio files from JAR (with mod overrides)
      window.BobbyAudio.reset();
      for (const [normPath, data] of this.pack.files.entries()) {
        if (normPath.endsWith('.mid') || normPath.endsWith('.wav')) {
          const overridden = this.getFile(normPath) || data;
          await window.BobbyAudio.registerFile(normPath, overridden);
        }
      }

      this.loadAssets();
      this.loadOptions();
      this.loadSaveData();
      this.loadHighScores();
      window.BobbyMods.emit('onInit', this.gameId, this);

      if (this.customLevel) {
        this.bc = 4;
        this.startCustomLevel(this.customLevel);
      } else if (this.startLevel) {
        this.customLevel = null;
        this.easterMode = (this.startLevel.mode === 'egg');
        this.levelNum = Math.max(1, this.startLevel.level | 0);
        this.totalTimeMs = 0; this.totalSteps = 0; this.clearedAny = false;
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
        const stepMs = 25 / this.speed; // original Bobby.java schedules Timer at 25ms (40Hz)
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
      this.img.finish = this.getImg('tile_finish.png');
      this.img.arrowD = this.getImg('arrow_d.png');
      this.img.arrowU = this.getImg('arrow_u.png');
      this.img.arrowL = this.getImg('arrow_l.png');
      this.img.arrowR = this.getImg('arrow_r.png');
      this.img.numbers = this.getImg('numbers.png');
      this.img.hud = this.getImg('hud.png');
      this.img.tileset = this.getImg('tileset.png');

      this.bobbySprites[0] = this.getImg('bobby_left.png');
      this.bobbySprites[1] = this.getImg('bobby_right.png');
      this.bobbySprites[2] = this.getImg('bobby_up.png');
      this.bobbySprites[3] = this.getImg('bobby_down.png');
      this.bobbySprites[4] = this.getImg('bobby_idle.png');
      this.bobbySprites[5] = this.getImg('bobby_death.png');
      this.bobbySprites[6] = this.getImg('bobby_fade.png');

      this.convSprites[0] = this.getImg('tile_conveyor_left.png');
      this.convSprites[1] = this.getImg('tile_conveyor_right.png');
      this.convSprites[2] = this.getImg('tile_conveyor_up.png');
      this.convSprites[3] = this.getImg('tile_conveyor_down.png');
    }

    // ---- Persistence (localStorage) ----
    loadOptions() {
      try {
        const v = localStorage.getItem(SAVE_KEY_OPTS);
        if (v !== null) this.soundOn = v === '1';
      } catch (e) {}
    }
    saveOptions() {
      try { localStorage.setItem(SAVE_KEY_OPTS, this.soundOn ? '1' : '0'); } catch (e) {}
    }
    loadSaveData() {
      try {
        const raw = JSON.parse(localStorage.getItem(SAVE_KEY_GAME) || 'null');
        if (raw) {
          if (raw.normal) this.saveNormal = raw.normal;
          if (raw.egg) this.saveEgg = raw.egg;
        }
      } catch (e) {}
    }
    saveGameProgress(deltaLevel) {
      if (this.customLevel) return;
      const rec = { level: this.levelNum + deltaLevel, timeMs: this.totalTimeMs, steps: this.totalSteps };
      if (this.easterMode) this.saveEgg = rec;
      else this.saveNormal = rec;
      try {
        localStorage.setItem(SAVE_KEY_GAME, JSON.stringify({ normal: this.saveNormal, egg: this.saveEgg }));
      } catch (e) {}
    }
    clearModeSave() {
      if (this.customLevel) return;
      const zero = { level: 0, timeMs: 0, steps: 0 };
      if (this.easterMode) this.saveEgg = zero;
      else this.saveNormal = zero;
      try {
        localStorage.setItem(SAVE_KEY_GAME, JSON.stringify({ normal: this.saveNormal, egg: this.saveEgg }));
      } catch (e) {}
    }
    loadHighScores() {
      try {
        const raw = JSON.parse(localStorage.getItem(SAVE_KEY_HIGH) || 'null');
        if (raw) {
          if (raw.playerName) this.playerName = raw.playerName;
          if (Array.isArray(raw.bestTimesNormal)) this.bestTimesNormal = raw.bestTimesNormal;
          if (Array.isArray(raw.bestTimesEgg)) this.bestTimesEgg = raw.bestTimesEgg;
          if (Array.isArray(raw.top10Normal)) this.top10Normal = raw.top10Normal;
          if (Array.isArray(raw.top10Egg)) this.top10Egg = raw.top10Egg;
        }
      } catch (e) {}
    }
    saveHighScores() {
      try {
        localStorage.setItem(SAVE_KEY_HIGH, JSON.stringify({
          playerName: this.playerName,
          bestTimesNormal: this.bestTimesNormal,
          bestTimesEgg: this.bestTimesEgg,
          top10Normal: this.top10Normal,
          top10Egg: this.top10Egg
        }));
      } catch (e) {}
    }

    // ---- Level Loading (.blm original & .json custom) ----
    recalcCameraBounds() {
      this.maxCamX = Math.max(0, (this.cols << 4) - this.w);
      this.maxCamY = Math.max(0, (this.rows << 4) - this.h);
    }

    loadBlmLevel() {
      const prefix = this.easterMode ? 'egg' : 'normal';
      const num = this.levelNum < 10 ? '0' + this.levelNum : String(this.levelNum);
      const data = this.getFile(`${prefix}${num}.blm`);
      if (!data || data.length < 4 + 256) {
        throw new Error(`Файл уровня ${prefix}${num}.blm не найден в .jar`);
      }
      this.cols = Math.max(16, Math.ceil(this.w / 16));
      this.rows = Math.max(16, Math.ceil(this.h / 16));
      this.grid = Array.from({ length: this.rows }, () => new Int8Array(this.cols));
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;

      const offX = (this.cols - 16) >> 1;
      const offY = (this.rows - 16) >> 1;
      let ptr = 4;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          this.grid[offY + y][offX + x] = (data[ptr++] << 24) >> 24;
        }
      }
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, {
        custom: false, levelNum: this.levelNum, easterMode: this.easterMode, grid: this.grid
      });
    }

    startCustomLevel(lvl) {
      this.customLevel = lvl;
      this.easterMode = (lvl.mode === 'egg');
      this.levelNum = 1;
      this.totalTimeMs = 0;
      this.totalSteps = 0;
      this.clearedAny = false;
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
        for (let x = 0; x < w; x++) {
          row[x] = (lvl.tiles && lvl.tiles[y] && lvl.tiles[y][x] != null) ? (lvl.tiles[y][x] | 0) : 0;
        }
        return row;
      });
      this.visualOverrides = lvl.visualOverrides || null;
      this.tilesetSource = lvl.tilesetSource || this.gameId;
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, {
        custom: true, level: lvl, grid: this.grid
      });
    }

    scanLevelObjects() {
      this.carrotsLeft = 0;
      let foundStart = false;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const b = this.grid[y][x];
          if (b === 21) {
            this.tileX = x;
            this.tileY = y;
            this.px = (x << 4) + 8;
            this.py = (y << 4) + 8;
            foundStart = true;
          } else if (!this.easterMode && b === 19) {
            this.carrotsLeft++;
          } else if (this.easterMode && b === 45) {
            this.carrotsLeft++;
          }
        }
      }
      if (!foundStart) {
        this.tileX = 1; this.tileY = 1;
        this.px = 24; this.py = 24;
      }
    }

    resetAndLoadLevel() {
      this.steps = 0;
      this.carrotsLeft = 0;
      this.showHud = true;
      this.overviewMode = false;
      if (this.customLevel) this.loadCustomGrid(this.customLevel);
      else this.loadBlmLevel();
      this.scanLevelObjects();
      this.updateCamera();
      this.dir = 6; // fade-in
      this.animFwd = false;
      this.animSkip = false;
      this.frame = 9;
      this.moveRem = 0;
      this.onConveyor = false;
      this.stepTriggered = false;
      this.idleTicks = 0;
      this.endDelay = 16;
      this.endAction = -1;
      this.keys1 = 0; this.keys2 = 0; this.keys3 = 0;
      this.pendTrapX = -1; this.pendRotX = -1; this.pendEggX = -1;
      this.convFrame = 3;
      this.exitFrame = 0;
      this.tileAnimSkip = false;
      this.pausedAccumMs = 0;
      this.levelStartMs = performance.now();
      this.menuAllowed = true;
      this.showLevelBanner = true;
      this.setSoftkeys('Menu', null);
      if (window.BobbyReplays) {
        window.BobbyReplays.onLevelStart(this, {
          custom: !!this.customLevel,
          gameId: this.gameId,
          levelKey: `b1:${this.easterMode ? 'egg' : 'normal'}:${this.levelNum}`,
          levelLabel: `${this.easterMode ? 'Пасхальные яйца' : 'Сбор моркови'} · Ур. ${this.levelNum}`,
          startSpec: { mode: this.easterMode ? 'egg' : 'normal', level: this.levelNum }
        });
      }
    }

    // ---- Core Gameplay Mechanics (1-to-1 with a.java) ----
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

    rotateTile(b) {
      if (b === 23) return 22;
      if (b === 22) return 23;
      if (b === 28) return 29;
      if (b === 29) return 28;
      if (b < 24 || b > 27) return b;
      return b === 27 ? 24 : b + 1;
    }

    toggleAllRotary() {
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          this.grid[y][x] = this.rotateTile(this.grid[y][x]);
        }
      }
    }

    toggleAllConveyors() {
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const b = this.grid[y][x];
          if (b === 39) this.grid[y][x] = 38;
          else if (b === 38) this.grid[y][x] = 39;
          else if (b === 40) this.grid[y][x] = 41;
          else if (b === 41) this.grid[y][x] = 40;
          else if (b === 42) this.grid[y][x] = 43;
          else if (b === 43) this.grid[y][x] = 42;
        }
      }
    }

    canMove(dx, dy) {
      const nx = this.tileX + dx;
      const ny = this.tileY + dy;
      if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) return false;
      const b = this.grid[ny][nx];
      if (b < 18) return false;
      const cur = this.grid[this.tileY][this.tileX];

      // Entry rules for target rotary stone
      if (b === 28 && dx === 0) return false;
      if (b === 29 && dy === 0) return false;
      if (b === 24 && !(dx === -1 || dy === -1)) return false;
      if (b === 25 && !(dx === 1 || dy === -1)) return false;
      if (b === 26 && !(dx === 1 || dy === 1)) return false;
      if (b === 27 && !(dx === -1 || dy === 1)) return false;

      // Exit rules from current rotary stone
      if (cur === 28 && dx === 0) return false;
      if (cur === 29 && dy === 0) return false;
      if (cur === 24 && !(dx === 1 || dy === 1)) return false;
      if (cur === 25 && !(dx === -1 || dy === 1)) return false;
      if (cur === 26 && !(dx === -1 || dy === -1)) return false;
      if (cur === 27 && !(dx === 1 || dy === -1)) return false;

      // Cannot move against conveyor direction
      if (b === 40 && dx === 1) return false;
      if (b === 41 && dx === -1) return false;
      if (b === 42 && dy === 1) return false;
      if (b === 43 && dy === -1) return false;

      // Locked gates require matching key
      if (b === 33 && this.keys1 <= 0) return false;
      if (b === 35 && this.keys2 <= 0) return false;
      if (b === 37 && this.keys3 <= 0) return false;

      // Placed egg blocks movement
      if (b === 46) return false;
      return true;
    }

    tryStartMove() {
      const b = this.grid[this.tileY][this.tileX];
      const wasConv = this.onConveyor;
      this.onConveyor = true;

      if (b === 40 && this.canMove(-1, 0)) {
        if (wasConv && this.inUp && this.canMove(0, -1)) this.onConveyor = false;
        else if (wasConv && this.inDown && this.canMove(0, 1)) this.onConveyor = false;
        else { this.tileX--; this.dir = 0; }
      } else if (b === 41 && this.canMove(1, 0)) {
        if (wasConv && this.inUp && this.canMove(0, -1)) this.onConveyor = false;
        else if (wasConv && this.inDown && this.canMove(0, 1)) this.onConveyor = false;
        else { this.tileX++; this.dir = 1; }
      } else if (b === 42 && this.canMove(0, -1)) {
        if (wasConv && this.inLeft && this.canMove(-1, 0)) this.onConveyor = false;
        else if (wasConv && this.inRight && this.canMove(1, 0)) this.onConveyor = false;
        else { this.tileY--; this.dir = 2; }
      } else if (b === 43 && this.canMove(0, 1)) {
        if (wasConv && this.inLeft && this.canMove(-1, 0)) this.onConveyor = false;
        else if (wasConv && this.inRight && this.canMove(1, 0)) this.onConveyor = false;
        else { this.tileY++; this.dir = 3; }
      } else {
        this.onConveyor = false;
      }

      if (this.onConveyor) { this.moveRem = 16; return true; }
      if (this.overviewMode) return false;

      if (this.inLeft && this.canMove(-1, 0)) {
        if (this.dir !== 0) this.steps++;
        this.tileX--; this.dir = 0; this.moveRem = 16; return true;
      }
      if (this.inRight && this.canMove(1, 0)) {
        if (this.dir !== 1) this.steps++;
        this.tileX++; this.dir = 1; this.moveRem = 16; return true;
      }
      if (this.inUp && this.canMove(0, -1)) {
        if (this.dir !== 2) this.steps++;
        this.tileY--; this.dir = 2; this.moveRem = 16; return true;
      }
      if (this.inDown && this.canMove(0, 1)) {
        if (this.dir !== 3) this.steps++;
        this.tileY++; this.dir = 3; this.moveRem = 16; return true;
      }
      return false;
    }

    onArriveTile() {
      const b = this.grid[this.tileY][this.tileX];
      window.BobbyMods.emit('onTileStep', this.gameId, this, b, this.tileX, this.tileY);

      // Resolve delayed leave effects (egg nest, trap arming, rotary stone turn)
      if (this.pendEggX !== -1) {
        if (this.soundOn) { window.BobbyAudio.stopWav('lock.wav'); window.BobbyAudio.playWav('carrot.wav'); }
        this.carrotsLeft--;
        this.grid[this.pendEggY][this.pendEggX] = 46;
        this.pendEggX = -1;
      } else if (this.pendTrapX !== -1) {
        this.grid[this.pendTrapY][this.pendTrapX] = 31;
        this.pendTrapX = -1;
      } else if (this.pendRotX !== -1) {
        this.grid[this.pendRotY][this.pendRotX] = this.rotateTile(this.grid[this.pendRotY][this.pendRotX]);
        this.pendRotX = -1;
      }

      if (b === 22) { this.toggleAllRotary(); return; }
      if (b === 38) { this.toggleAllConveyors(); return; }
      if (b >= 32 && b <= 37) {
        let unlocked = false;
        if (b === 32) this.keys1++;
        else if (b === 34) this.keys2++;
        else if (b === 36) this.keys3++;
        else if (b === 33) { this.keys1--; unlocked = true; }
        else if (b === 35) { this.keys2--; unlocked = true; }
        else if (b === 37) { this.keys3--; unlocked = true; }
        if (unlocked && this.soundOn) {
          window.BobbyAudio.stopWav('carrot.wav');
          window.BobbyAudio.playWav('lock.wav');
        }
        this.grid[this.tileY][this.tileX] = 18;
        return;
      }
      if (b === 19) {
        if (this.soundOn) { window.BobbyAudio.stopWav('lock.wav'); window.BobbyAudio.playWav('carrot.wav'); }
        this.carrotsLeft--;
        this.grid[this.tileY][this.tileX] = 20;
        return;
      }
      if (b === 45) { this.pendEggX = this.tileX; this.pendEggY = this.tileY; return; }
      if (b === 30) { this.pendTrapX = this.tileX; this.pendTrapY = this.tileY; return; }
      if (b >= 24 && b <= 29) { this.pendRotX = this.tileX; this.pendRotY = this.tileY; return; }
      if (b === 31) {
        this.triggerDeath(0);
        return;
      }
      if (this.carrotsLeft === 0 && b === 44) {
        this.setSoftkeys(null, null);
        this.menuAllowed = false;
        this.showHud = false;
        this.commitElapsedTime();
        this.totalSteps += this.steps;
        this.clearedAny = true;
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
      this.dir = 5;
      this.endAction = afterAction; // 0 = restart level, 1 = quit to title/highscore
      this.frame = -1;
      if (this.soundOn) window.BobbyAudio.playMidi('death.mid', false);
    }

    commitElapsedTime() {
      const elapsed = Math.max(0, Math.floor((performance.now() - this.levelStartMs) + this.pausedAccumMs));
      this.levelElapsedMs = elapsed;
      this.levelTimePacked = this.packTime(elapsed);
      this.totalTimeMs += elapsed;
      this.totalTimePacked = this.packTime(this.totalTimeMs);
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
          if (this.moveRem !== 0 && !this.onConveyor) this.frame = (this.frame + 1) & 7;
          break;
        case 4:
          if (!this.animFwd) {
            if (--this.frame < 0) { this.frame = 1; this.animFwd = true; }
          } else {
            if (++this.frame >= 3) { this.frame = 1; this.animFwd = false; }
          }
          break;
        case 5:
          if (++this.frame >= 8) { this.frame = 7; this.endDelay = 32; }
          break;
        case 6:
          if (!this.animFwd) {
            if (--this.frame < 0) { this.dir = 3; this.frame = 3; }
          } else {
            if (++this.frame >= 9) this.enterClearedScreen();
          }
          break;
      }
      this.animSkip = true;
    }

    advanceTileAnim() {
      if (this.tileAnimSkip) { this.tileAnimSkip = false; return; }
      this.convFrame = (this.convFrame + 1) & 3;
      if (this.carrotsLeft === 0) this.exitFrame = (this.exitFrame + 1) & 3;
      this.tileAnimSkip = true;
    }

    // ---- State Transitions ----
    enterTitle(resetBobby) {
      this.customLevel = null;
      this.setSoftkeys('Menu', null);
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

    openMainMenu() {
      this.loadSaveData();
      this.menuItems = [];
      if (this.saveNormal.level > 0 || this.saveEgg.level > 0) this.menuItems.push('Load Game');
      this.menuItems.push('New Game', 'Top 10 Highscore', 'Top level times', this.soundOn ? 'Sound: on' : 'Sound: off', 'Manual', 'Credits', 'Quit Game');
      this.menuItems = window.BobbyMods.emit('onFilterMainMenu', this.gameId, this, this.menuItems);
      this.menuSel = 0; this.menuTop = 0;
      this.setSoftkeys('Select', 'Back');
      this.bc = 3;
    }

    openModeSelect(action) {
      this.modeAction = action;
      this.menuItems = ['Carrot Harvest', 'Easter Eggs'];
      this.menuSel = 0; this.menuTop = 0;
      this.setSoftkeys('Select', 'Back');
      this.bc = 11;
    }

    openPauseMenu() {
      if (this.bc === 4) this.pausedAccumMs += (performance.now() - this.levelStartMs);
      this.prevBc = this.bc;
      this.menuAllowed = false;
      this.menuItems = [
        this.bc === 4 ? 'Pause' : 'Continue',
        'Restart level',
        'Help',
        this.soundOn ? 'Sound: on' : 'Sound: off',
        this.customLevel ? 'Exit to Launcher' : 'Quit Game'
      ];
      this.menuItems = window.BobbyMods.emit('onFilterPauseMenu', this.gameId, this, this.menuItems);
      this.menuSel = 0; this.menuTop = 0;
      this.setSoftkeys('Select', 'Back');
      this.bc = 6;
    }

    enterClearedScreen() {
      const elapsedMs = this.levelElapsedMs || 0;
      if (this.replayMode) {
        if (window.BobbyReplays) window.BobbyReplays.onReplayFinished(this);
        this.clearedSub = 0; this.bc = 7; this.setSoftkeys(null, null);
        return;
      }
      if (window.BobbyReplays && !this.customLevel) {
        window.BobbyReplays.onLevelCleared(this, {
          custom: false,
          levelLabel: `${this.easterMode ? 'Пасхальные яйца' : 'Сбор моркови'} · Ур. ${this.levelNum}`,
          timeMs: elapsedMs,
          steps: this.steps
        });
      }
      if (window.BobbyProgress && !this.customLevel) window.BobbyProgress.markCompleted(`b1:${this.easterMode ? 'egg' : 'normal'}:${this.levelNum}`);
      window.BobbyMods.emit('onLevelCleared', this.gameId, this, {
        gameId: this.gameId,
        custom: !!this.customLevel,
        levelKey: this.customLevel
          ? `custom:${this.customLevel.id || this.customLevel.title || 'b1'}`
          : `b1:${this.easterMode ? 'egg' : 'normal'}:${this.levelNum}`,
        groupKey: this.customLevel ? 'custom' : (this.easterMode ? 'egg' : 'normal'),
        groupLabel: this.customLevel ? 'Свои уровни' : (this.easterMode ? 'Пасхальные яйца' : 'Сбор моркови'),
        levelNum: this.customLevel ? 0 : this.levelNum,
        levelLabel: this.customLevel
          ? (this.customLevel.title || 'Свой уровень')
          : `${this.easterMode ? 'Пасхальные яйца' : 'Сбор моркови'} · Ур. ${this.levelNum}`,
        timeMs: elapsedMs,
        steps: this.steps
      });
      if (this.customLevel) {
        this.clearedSub = 0;
        this.bc = 7;
        this.setSoftkeys('Continue', 'Back');
        if (this.onCustomComplete) {
          this.onCustomComplete({ time: this.formatPackedTime(this.levelTimePacked), steps: this.steps });
        }
        return;
      }
      const maxLv = this.easterMode ? 20 : 30;
      if (this.levelNum < maxLv) this.saveGameProgress(1);
      else this.clearModeSave();
      this.clearedSub = 0;
      this.bc = 7;
      this.setSoftkeys('Continue', null);
    }

    checkOverallHighscore() {
      const arr = this.easterMode ? this.top10Egg : this.top10Normal;
      const reached = this.levelNum - 1;
      let idx = 0;
      while (idx < 10 &&
        (reached < arr[idx].level ||
         (reached === arr[idx].level && (this.totalTimePacked > arr[idx].packed || (this.totalTimePacked === arr[idx].packed && this.totalSteps >= arr[idx].steps))))) {
        idx++;
      }
      if (!this.clearedAny || this.totalTimeMs === 0 || idx >= 10) {
        this.enterTitle(true);
        return;
      }
      const autoName = window.BobbyMods.emit('onAutoPlayerName', this.gameId, this, null);
      if (typeof autoName === 'string' && autoName.trim()) {
        this.playerName = autoName.trim().slice(0, 6).padEnd(6, ' ');
        for (let i = 9; i > idx; i--) arr[i] = arr[i - 1];
        arr[idx] = { level: reached, packed: this.totalTimePacked, steps: this.totalSteps, name: this.playerName };
        this.saveHighScores();
        this.enterTitle(true);
        return;
      }
      this.rankIdx = idx;
      this.nameEntryDone = false;
      this.setSoftkeys('Continue', null);
      this.bc = 9;
    }

    openNameEntry() {
      const autoName = window.BobbyMods.emit('onAutoPlayerName', this.gameId, this, null);
      if (typeof autoName === 'string' && autoName.trim()) {
        this.playerName = autoName.trim().slice(0, 6).padEnd(6, ' ');
        return;
      }
      this.nameReturnBc = this.bc;
      this.nameCursor = Math.min(6, this.playerName.trimEnd().length);
      this.nameGridX = 0;
      this.nameGridY = 0;
      this.nameBlink = 0;
      this.setSoftkeys('Continue', 'Erase');
      this.bc = 15;
    }

    wrapText(str, maxW) {
      str = this.tr(str);
      const ctx = this.ctx;
      ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
      const out = [];
      for (const para of String(str).split('\n')) {
        if (!para.trim()) { out.push(''); continue; }
        let line = '';
        for (const word of para.split(' ')) {
          const test = line ? line + ' ' + word : word;
          if (ctx.measureText(test).width > maxW && line) {
            out.push(line);
            line = word;
          } else {
            line = test;
          }
        }
        if (line) out.push(line);
      }
      return out;
    }

    openTextScreen(str) {
      this.textLines = this.wrapText(str, this.w - 22);
      this.textScroll = 0;
      this.setSoftkeys(null, 'Back');
      this.bc = 13;
    }

    openHelpScreen() {
      this.helpIdx = 0;
      this.textLines = this.wrapText(HELP_TEXTS[0], this.w - 22);
      this.textScroll = 0;
      this.setSoftkeys(null, 'Back');
      this.bc = 14;
    }

    openScores(fromMenu, perLevel) {
      this.scoreFromMenu = fromMenu;
      this.scoreScroll = 0;
      this.scoreTick = 0;
      this.scoreRows = perLevel ? ((this.easterMode ? 20 : 30) * 2) : 20;
      this.setSoftkeys(null, 'Back');
      this.bc = perLevel ? 8 : 10;
    }

    // ---- Tick (40Hz) ----
    tick(dtMs) {
      window.BobbyMods.emit('onTick', this.gameId, this, dtMs);
      switch (this.bc) {
        case 0:
          this.logoTimer -= dtMs;
          if (this.logoTimer <= 0 || this.inFire || this.inSoftLeft) {
            this.inFire = false; this.inSoftLeft = false;
            this.loadPct = 0;
            this.bc = 1;
          }
          break;
        case 1:
          if (!this.loadToggle) this.loadFrame = (this.loadFrame + 1) & 7;
          this.loadToggle = !this.loadToggle;
          this.loadPct += 8;
          if (this.loadPct >= 100) {
            this.loadPct = 100;
            this.enterTitle(true);
          }
          break;
        case 2: this.tickTitle(); break;
        case 3: this.tickMainMenu(); break;
        case 4: this.tickGameplay(); break;
        case 5:
          if (this.inSoftLeft) { this.inSoftLeft = false; this.openPauseMenu(); }
          break;
        case 6: this.tickPauseMenu(); break;
        case 7: this.tickCleared(); break;
        case 8: this.tickScoreList(true); break;
        case 9: this.tickNewHighscore(); break;
        case 10: this.tickScoreList(false); break;
        case 11: this.tickModeSelect(); break;
        case 12:
          if (this.inSoftLeft || this.inFire) {
            this.inSoftLeft = false; this.inFire = false;
            this.checkOverallHighscore();
          }
          break;
        case 13: this.tickTextScreen(); break;
        case 14: this.tickHelpScreen(); break;
        case 15: this.tickNameEntry(); break;
      }
    }

    tickTitle() {
      if (this.inSoftLeft || this.inFire) {
        this.inSoftLeft = false; this.inFire = false;
        this.openMainMenu();
        return;
      }
      this.advanceBobbyAnim();
      if (this.dir <= 4) {
        if (this.moveRem !== 0) {
          this.moveRem--;
          if (this.dir === 0) this.px--;
          else if (this.dir === 1) this.px++;
          return;
        }
        if (this.titleWait > 0) {
          this.titleWait--;
          if (this.dir !== 4 && ++this.idleTicks >= 64) {
            this.dir = 4; this.frame = 0; this.animFwd = true;
          }
          return;
        }
        if (this.titleWait === -1) {
          this.titleWait = (Math.floor(Math.random() * 6) + 1) << 5;
          this.frame = 3; this.dir = 3;
          return;
        }
        this.titleTargetX = Math.floor(Math.random() * Math.max(10, this.w - 20)) + 10;
        if (this.px < this.titleTargetX) { this.dir = 1; this.moveRem = this.titleTargetX - this.px; }
        else { this.dir = 0; this.moveRem = this.px - this.titleTargetX; }
        this.frame = 3; this.titleWait = -1; this.idleTicks = 0;
      }
    }

    pollMenuSelection() {
      if (this.inUp) {
        this.inUp = false;
        this.menuSel = this.menuSel > 0 ? this.menuSel - 1 : this.menuItems.length - 1;
      } else if (this.inDown) {
        this.inDown = false;
        this.menuSel = this.menuSel < this.menuItems.length - 1 ? this.menuSel + 1 : 0;
      } else if (this.inSoftLeft || this.inFire) {
        this.inSoftLeft = false; this.inFire = false;
        return this.menuSel;
      } else if (this.inSoftRight) {
        this.inSoftRight = false;
        return -1;
      }
      if (this.menuSel < this.menuTop) this.menuTop = this.menuSel;
      else if (this.menuSel >= this.menuTop + this.visLines) this.menuTop = this.menuSel - this.visLines + 1;
      return -2;
    }

    tickMainMenu() {
      const sel = this.pollMenuSelection();
      if (sel === -1) { this.enterTitle(false); return; }
      if (sel < 0) return;
      const item = this.menuItems[sel];
      if (item === 'Load Game') {
        if (this.saveNormal.level > 0 && this.saveEgg.level > 0) { this.openModeSelect(3); return; }
        this.easterMode = !(this.saveNormal.level > 0);
        const s = this.easterMode ? this.saveEgg : this.saveNormal;
        this.levelNum = s.level; this.totalTimeMs = s.timeMs; this.totalSteps = s.steps;
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.clearedAny = false;
        this.resetAndLoadLevel();
        this.bc = 4;
      } else if (item === 'New Game') {
        this.openModeSelect(0);
      } else if (item === 'Top 10 Highscore') {
        this.openModeSelect(1);
      } else if (item === 'Top level times') {
        this.openModeSelect(2);
      } else if (item.startsWith('Sound')) {
        this.soundOn = !this.soundOn;
        this.saveOptions();
        if (this.soundOn) { window.BobbyAudio.playMidi('title.mid', true); this.titleMusicPlaying = true; }
        else { window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false; }
        this.menuItems[sel] = this.soundOn ? 'Sound: on' : 'Sound: off';
      } else if (item === 'Manual') {
        this.openTextScreen(MANUAL_TEXT);
      } else if (item === 'Credits') {
        this.openTextScreen(CREDITS_TEXT);
      } else if (item === 'Quit Game') {
        this.stop();
        this.onExit();
      }
    }

    tickModeSelect() {
      const sel = this.pollMenuSelection();
      if (sel === -1) { this.openMainMenu(); return; }
      if (sel < 0) return;
      this.easterMode = (this.menuItems[sel] === 'Easter Eggs');
      if (this.modeAction === 0) {
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.clearedAny = false;
        this.levelNum = 1; this.totalTimeMs = 0; this.totalSteps = 0;
        this.resetAndLoadLevel();
        this.bc = 4;
      } else if (this.modeAction === 1) {
        this.openScores(true, false);
      } else if (this.modeAction === 2) {
        this.openScores(true, true);
      } else if (this.modeAction === 3) {
        const s = this.easterMode ? this.saveEgg : this.saveNormal;
        this.levelNum = s.level; this.totalTimeMs = s.timeMs; this.totalSteps = s.steps;
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.clearedAny = false;
        this.resetAndLoadLevel();
        this.bc = 4;
      }
    }

    tickPauseMenu() {
      const sel = this.pollMenuSelection();
      if (sel === -1) {
        this.setSoftkeys('Menu', null);
        this.menuAllowed = true;
        if (this.prevBc === 4) this.levelStartMs = performance.now();
        this.bc = this.prevBc;
        return;
      }
      if (sel < 0) return;
      const item = this.menuItems[sel];
      if (item === 'Pause' || item === 'Continue') {
        this.setSoftkeys('Menu', null);
        this.menuAllowed = true;
        if (this.prevBc === 4) { this.bc = 5; }
        else { this.levelStartMs = performance.now(); this.bc = 4; }
      } else if (item === 'Restart level') {
        if (this.prevBc === 4) this.levelStartMs = performance.now();
        this.triggerDeath(0);
        this.bc = 4;
      } else if (item === 'Help') {
        this.openHelpScreen();
      } else if (item.startsWith('Sound')) {
        this.soundOn = !this.soundOn;
        this.saveOptions();
        this.menuItems[sel] = this.soundOn ? 'Sound: on' : 'Sound: off';
      } else if (item === 'Quit Game' || item === 'Exit to Launcher') {
        if (this.customLevel) { this.stop(); this.onExit(); return; }
        if (this.prevBc === 4) this.levelStartMs = performance.now();
        this.triggerDeath(1);
        this.bc = 4;
      }
    }

    tickGameplay() {
      if (this.endDelay > 0) {
        this.advanceTileAnim();
        this.endDelay--;
        if (this.endDelay === 0) {
          if (this.endAction === 0) this.resetAndLoadLevel();
          else if (this.endAction === 1) this.checkOverallHighscore();
        }
        return;
      }
      if (!this.replayMode && this.menuAllowed && (this.inSoftLeft || this.inSoftRight)) {
        this.inSoftLeft = false; this.inSoftRight = false;
        this.openPauseMenu();
        return;
      }
      if (window.BobbyReplays && window.BobbyReplays.onGameplayTick(this)) return;
      if (this.dir <= 4 && this.moveRem === 0 && this.tryStartMove()) {
        this.stepTriggered = true;
        this.frame = 3;
      }
      this.advanceBobbyAnim();
      if (this.moveRem !== 0) {
        if (this.stepTriggered && this.moveRem === 8) {
          this.stepTriggered = false;
          this.onArriveTile();
        }
        this.idleTicks = 0;
        const moveDir = this.dir === 6 ? this.prevDir : this.dir;
        this.moveRem--;
        if (moveDir === 0) this.px--;
        else if (moveDir === 1) this.px++;
        else if (moveDir === 2) this.py--;
        else if (moveDir === 3) this.py++;
        this.updateCamera();
      } else if (this.dir < 4) {
        if (++this.idleTicks >= 160) {
          this.dir = 4; this.frame = 0; this.animFwd = true;
        }
      }

      // Overview camera mode
      if (this.overviewMode) {
        if (this.inLeft) this.camX = Math.max(0, this.camX - 4);
        else if (this.inRight) this.camX = Math.min(this.maxCamX, this.camX + 4);
        else if (this.inUp) this.camY = Math.max(0, this.camY - 4);
        else if (this.inDown) this.camY = Math.min(this.maxCamY, this.camY + 4);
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
        if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          this.resetAndLoadLevel();
          this.bc = 4;
        } else if (this.inSoftRight) {
          this.inSoftRight = false;
          this.stop();
          this.onExit();
        }
        return;
      }
      const bestArr = this.easterMode ? this.bestTimesEgg : this.bestTimesNormal;
      const maxLv = this.easterMode ? 20 : 30;
      const curBest = bestArr[this.levelNum - 1];

      if (this.clearedSub === 0) {
        if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          const isBetter = (curBest.packed === 0 || this.levelTimePacked < curBest.packed ||
            (this.levelTimePacked === curBest.packed && this.steps < curBest.steps));
          if (isBetter) {
            this.clearedSub = 1;
            this.nameEntryDone = false;
            this.setSoftkeys('Continue', null);
          } else {
            this.advanceNextLevel(maxLv);
          }
        }
      } else {
        if (this.nameEntryDone) {
          bestArr[this.levelNum - 1] = { packed: this.levelTimePacked, steps: this.steps, name: this.playerName.padEnd(6, ' ').slice(0, 6) };
          this.saveHighScores();
          this.advanceNextLevel(maxLv);
        } else if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          this.nameEntryDone = true;
          this.openNameEntry();
        }
      }
    }

    advanceNextLevel(maxLv) {
      this.levelNum++;
      if (this.levelNum <= maxLv) {
        this.resetAndLoadLevel();
        this.bc = 4;
      } else {
        this.setSoftkeys('Continue', null);
        if (this.soundOn) window.BobbyAudio.playMidi('end.mid', false);
        this.bc = 12;
      }
    }

    tickNewHighscore() {
      if (!this.nameEntryDone) {
        if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          this.nameEntryDone = true;
          this.openNameEntry();
        }
        return;
      }
      const arr = this.easterMode ? this.top10Egg : this.top10Normal;
      for (let i = 9; i > this.rankIdx; i--) arr[i] = arr[i - 1];
      arr[this.rankIdx] = {
        level: this.levelNum - 1,
        packed: this.totalTimePacked,
        steps: this.totalSteps,
        name: this.playerName.padEnd(6, ' ').slice(0, 6)
      };
      this.saveHighScores();
      this.openScores(false, false);
    }

    tickNameEntry() {
      const cols = Math.max(7, Math.floor((this.w - 16) / 14));
      if (this.inLeft) {
        this.inLeft = false;
        if (--this.nameGridX < 0) {
          this.nameGridX = cols - 1;
          if (--this.nameGridY < 0) { this.nameGridY = Math.floor(36 / cols); this.nameGridX = 36 - this.nameGridY * cols; }
        }
      } else if (this.inRight) {
        this.inRight = false;
        if (++this.nameGridX >= cols) { this.nameGridX = 0; this.nameGridY++; }
        if (this.nameGridY * cols + this.nameGridX >= 37) { this.nameGridY = 0; this.nameGridX = 0; }
      } else if (this.inDown) {
        this.inDown = false;
        this.nameGridY++;
        if (this.nameGridY * cols + this.nameGridX >= 37) this.nameGridY = 0;
      } else if (this.inUp) {
        this.inUp = false;
        if (--this.nameGridY < 0) {
          this.nameGridY = Math.floor(36 / cols);
          if (this.nameGridY * cols + this.nameGridX >= 37) this.nameGridY--;
        }
      } else if (this.inFire) {
        this.inFire = false;
        const idx = this.nameGridY * cols + this.nameGridX;
        const ch = idx < 26 ? String.fromCharCode(65 + idx) : idx === 26 ? ' ' : String.fromCharCode(48 + idx - 27);
        this.appendNameChar(ch);
      } else if (this.inSoftRight) {
        this.inSoftRight = false;
        this.backspaceNameChar();
      } else if (this.inSoftLeft) {
        this.inSoftLeft = false;
        this.bc = this.nameReturnBc;
        return;
      }
      this.nameBlink = (this.nameBlink + 1) & 7;
    }

    appendNameChar(ch) {
      const arr = this.playerName.padEnd(6, ' ').slice(0, 6).split('');
      if (this.nameCursor < 6) {
        arr[this.nameCursor] = ch;
        this.nameCursor++;
        this.playerName = arr.join('');
      }
    }

    backspaceNameChar() {
      const arr = this.playerName.padEnd(6, ' ').slice(0, 6).split('');
      if (this.nameCursor > 0) {
        this.nameCursor--;
        arr[this.nameCursor] = ' ';
        this.playerName = arr.join('');
      }
    }

    tickScoreList(perLevel) {
      if (this.inSoftRight) {
        this.inSoftRight = false;
        if (this.scoreFromMenu) this.openMainMenu();
        else this.enterTitle(true);
        return;
      }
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
      else if (this.inDown) { this.inDown = false; if (this.textScroll < this.textLines.length - (this.visLines - 1)) this.textScroll++; }
      else if (this.inRight) {
        this.inRight = false;
        if (this.helpIdx < 9) { this.helpIdx++; this.textLines = this.wrapText(HELP_TEXTS[this.helpIdx], this.w - 22); this.textScroll = 0; }
      } else if (this.inLeft) {
        this.inLeft = false;
        if (this.helpIdx > 0) { this.helpIdx--; this.textLines = this.wrapText(HELP_TEXTS[this.helpIdx], this.w - 22); this.textScroll = 0; }
      }
    }

    // ---- Rendering ----
    drawTileAt(ctx, tileId, dx, dy, gx, gy) {
      // Check cross-part visual override first (for custom JSON levels mixing parts!)
      if (this.visualOverrides && gx !== undefined) {
        const ov = this.visualOverrides[`${gy},${gx}`];
        if (ov && ov.source) {
          const srcPack = window.BobbyVault.getPack(ov.source);
          if (srcPack && srcPack.tilesetImg) {
            const cols = srcPack.tileCols || 8;
            const r = Math.floor(ov.tileId / cols);
            const c = ov.tileId % cols;
            const ts = srcPack.tileSize || 16; ctx.drawImage(srcPack.tilesetImg, c * ts, r * ts, ts, ts, dx, dy, 16, 16);
            return;
          }
        }
      }

      if (tileId === 44 && this.carrotsLeft === 0 && this.img.finish) {
        ctx.drawImage(this.img.finish, this.exitFrame << 4, 0, 16, 16, dx, dy, 16, 16);
        return;
      }
      if (tileId >= 40 && tileId <= 43 && this.convSprites[tileId - 40]) {
        ctx.drawImage(this.convSprites[tileId - 40], this.convFrame << 4, 0, 16, 16, dx, dy, 16, 16);
        return;
      }
      // Base tileset (supports selecting tileset from any loaded part!)
      let tsImg = this.img.tileset;
      let tsCols = 8;
      if (this.tilesetSource && this.tilesetSource !== this.gameId) {
        const altPack = window.BobbyVault.getPack(this.tilesetSource);
        if (altPack && altPack.tilesetImg) {
          tsImg = altPack.tilesetImg;
          tsCols = altPack.tileCols || 8;
        }
      }
      if (tsImg) {
        const row = Math.floor(tileId / tsCols);
        const col = tileId - row * tsCols;
        ctx.drawImage(tsImg, col << 4, row << 4, 16, 16, dx, dy, 16, 16);
      } else {
        ctx.fillStyle = tileId < 18 ? '#2f5e2e' : '#73b84b';
        ctx.fillRect(dx, dy, 16, 16);
      }
    }

    drawPlayfield(ctx) {
      ctx.fillStyle = '#182414';
      ctx.fillRect(0, 0, this.w, this.h);
      const startCol = Math.max(0, this.camX >> 4);
      const endCol = Math.min(this.cols - 1, ((this.camX + this.w) >> 4) + 1);
      const startRow = Math.max(0, this.camY >> 4);
      const endRow = Math.min(this.rows - 1, ((this.camY + this.h) >> 4) + 1);
      const offX = (this.cols << 4) < this.w ? ((this.w - (this.cols << 4)) >> 1) : -this.camX;
      const offY = (this.rows << 4) < this.h ? ((this.h - (this.rows << 4)) >> 1) : -this.camY;

      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          this.drawTileAt(ctx, this.grid[y][x], (x << 4) + offX, (y << 4) + offY, x, y);
        }
      }
    }

    drawBobby(ctx) {
      const sp = this.bobbySprites[this.dir];
      if (!sp) return;
      const offX = (this.cols << 4) < this.w && this.bc >= 4 ? ((this.w - (this.cols << 4)) >> 1) : -this.camX;
      const offY = (this.rows << 4) < this.h && this.bc >= 4 ? ((this.h - (this.rows << 4)) >> 1) : -this.camY;
      const f = Math.max(0, this.frame);
      if (this.dir !== 5) {
        ctx.drawImage(sp, f * 18, 0, 18, 25, (this.px - 9) + offX, (this.py - 17) + offY, 18, 25);
      } else {
        ctx.drawImage(sp, f * 22, 0, 22, 27, (this.px - 11) + offX, (this.py - 19) + offY, 22, 27);
      }
    }

    drawNumber(ctx, x, y, val, digits) {
      if (!this.img.numbers) return;
      let mod = 10, div = 1, cx = x + 6 * (digits - 1);
      for (let i = 0; i < digits; i++) {
        const d = Math.floor((val % mod) / div);
        ctx.drawImage(this.img.numbers, d * 5, 0, 5, 8, cx, y, 5, 8);
        cx -= 6; div = mod; mod *= 10;
      }
    }

    drawHud(ctx) {
      const elapsed = this.bc === 4 ? Math.max(0, (performance.now() - this.levelStartMs) + this.pausedAccumMs) : this.pausedAccumMs;
      const mins = Math.floor(elapsed / 60000);
      const secs = Math.floor((elapsed % 60000) / 1000);
      this.drawNumber(ctx, 2, 2, mins, 2);
      this.drawNumber(ctx, 20, 2, secs, 2);
      if ((this.bc !== 4 || secs % 2 === 0) && this.img.numbers) {
        ctx.drawImage(this.img.numbers, 50, 0, 5, 8, 14, 2, 5, 8);
      }
      if (this.img.hud) {
        let iconX;
        if (this.easterMode) {
          iconX = this.w - 19;
          ctx.drawImage(this.img.hud, 23, 0, 17, 22, iconX, 2, 17, 22);
        } else {
          iconX = this.w - 25;
          ctx.drawImage(this.img.hud, 0, 0, 23, 22, iconX, 2, 23, 22);
        }
        this.drawNumber(ctx, iconX - 14, 10, this.carrotsLeft, 2);

        if (this.overviewMode) {
          ctx.drawImage(this.img.hud, 40, 0, 21, 19, (this.w - 21) >> 1, 2, 21, 19);
        }
        let kx = this.w - 13;
        const ky = 26;
        if (this.keys1 > 0) { ctx.drawImage(this.img.hud, 61, 0, 11, 18, kx, ky, 11, 18); kx -= 13; }
        if (this.keys2 > 0) { ctx.drawImage(this.img.hud, 72, 0, 11, 18, kx, ky, 11, 18); kx -= 13; }
        if (this.keys3 > 0) { ctx.drawImage(this.img.hud, 83, 0, 11, 18, kx, ky, 11, 18); }
      }
      window.BobbyMods.emit('onHudDraw', this.gameId, this, ctx);
    }

    drawBlend(ctx) {
      if (window.BobbyMods.emit('onDrawBlend', this.gameId, this, ctx)) return;
      if (this.img.blend) {
        for (let y = 0; y < this.h; y += 32) {
          for (let x = 0; x < this.w; x += 32) ctx.drawImage(this.img.blend, x, y);
        }
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, 0, this.w, this.h);
      }
    }

    drawOrangeFrame(ctx) {
      const cols = ['#402000', '#9f5000', '#ff8000', '#9f5000', '#402000'];
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = cols[i];
        ctx.lineWidth = 1;
        ctx.strokeRect(i + 0.5, i + 0.5, this.w - 1 - i * 2, this.h - 1 - i * 2);
      }
    }

    drawMenu(ctx) {
      if (window.BobbyMods.emit('onDrawMenu', this.gameId, this, ctx)) return;
      ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const count = Math.min(this.visLines, this.menuItems.length);
      let y = (this.h - count * this.lineH) >> 1;
      for (let i = 0; i < count; i++) {
        const idx = this.menuTop + i;
        if (idx === this.menuSel) {
          ctx.fillStyle = '#fe8a00';
          ctx.fillRect(2, y - 1, this.w - 4, this.lineH);
          ctx.strokeStyle = '#ffb854';
          ctx.strokeRect(2.5, y - 0.5, this.w - 5, this.lineH - 1);
          ctx.fillStyle = '#000000';
        } else {
          ctx.fillStyle = '#000000';
          ctx.fillText(this.tr(this.menuItems[idx]), (this.w >> 1) + 1, y + 2);
          ctx.fillStyle = '#ffffff';
        }
        ctx.fillText(this.tr(this.menuItems[idx]), this.w >> 1, y + 1);
        y += this.lineH;
      }
      if (this.menuTop > 0 && this.img.arrowU) ctx.drawImage(this.img.arrowU, (this.w - this.img.arrowU.width) >> 1, 2);
      if (this.menuTop + count < this.menuItems.length && this.img.arrowD) ctx.drawImage(this.img.arrowD, (this.w - this.img.arrowD.width) >> 1, this.h - this.img.arrowD.height - 2);
    }

    drawShadowText(ctx, text, x, y, color = '#ffffff') {
      text = this.tr(text);
      ctx.font = `bold ${this.fontPx + 1}px Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000000';
      ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }

    render() {
      const ctx = this.ctx;
      const rs = this.renderScale || 1;
      ctx.setTransform(rs, 0, 0, rs, 0, 0);
      ctx.imageSmoothingEnabled = false;
      window.BobbyMods.emit('onBeforeDraw', this.gameId, this, ctx);

      switch (this.bc) {
        case 0:
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, this.w, this.h);
          break;
        case 1: {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, this.w, this.h);
          const barW = Math.floor(((this.w - 18) * this.loadPct) / 100);
          const y0 = (this.h - 25) >> 1;
          ctx.fillStyle = '#ffb854'; ctx.fillRect(0, y0 + 17, barW, 1);
          ctx.fillStyle = '#fe8a00'; ctx.fillRect(0, y0 + 18, barW, 6);
          ctx.fillStyle = '#b76200'; ctx.fillRect(0, y0 + 24, barW, 1);
          this.drawShadowText(ctx, 'Loading...', this.w >> 1, y0 - 8, '#fe8a00');
          if (this.bobbySprites[1]) ctx.drawImage(this.bobbySprites[1], this.loadFrame * 18, 0, 18, 25, barW, y0, 18, 25);
          break;
        }
        case 2:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.title) window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { fullscreen: true, alignBottom: true });
          if (!window.BobbyMods.emit('onDrawTitleOverlay', this.gameId, this, ctx)) this.drawBobby(ctx);
          break;
        case 3:
        case 11:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.title) window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { fullscreen: true, alignBottom: true });
          this.drawBlend(ctx);
          this.drawMenu(ctx);
          break;
        case 4:
        case 5:
          this.drawPlayfield(ctx);
          this.drawBobby(ctx);
          if (this.showHud) this.drawHud(ctx);
          if (this.bc === 5) this.drawShadowText(ctx, 'Paused', this.w >> 1, this.h >> 1);
          else if (this.showLevelBanner) {
            const label = this.customLevel ? (this.customLevel.title || 'Custom Level') : `Level ${this.levelNum}`;
            this.drawShadowText(ctx, label, this.w >> 1, this.h >> 1);
            if (performance.now() - this.levelStartMs > 2200) this.showLevelBanner = false;
          }
          break;
        case 6:
          this.drawPlayfield(ctx);
          this.drawBlend(ctx);
          this.drawMenu(ctx);
          break;
        case 7:
          if (this.clearedSub === 0) {
            this.drawPlayfield(ctx);
            const y0 = (this.h - 72) >> 1;
            if (this.img.cleared) ctx.drawImage(this.img.cleared, (this.w - this.img.cleared.width) >> 1, y0);
            this.drawShadowText(ctx, 'Time: ' + this.formatPackedTime(this.levelTimePacked), this.w >> 1, y0 + 48);
            this.drawShadowText(ctx, 'Steps: ' + this.steps, this.w >> 1, y0 + 66);
          } else {
            ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
            this.drawShadowText(ctx, 'New Best Time!', this.w >> 1, (this.h >> 1) - 14, '#fe8a00');
            this.drawShadowText(ctx, 'Time: ' + this.formatPackedTime(this.levelTimePacked), this.w >> 1, (this.h >> 1) + 12, '#fe8a00');
          }
          break;
        case 8:
        case 10: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          const perLevel = (this.bc === 8);
          const list = perLevel ? (this.easterMode ? this.bestTimesEgg : this.bestTimesNormal)
                                : (this.easterMode ? this.top10Egg : this.top10Normal);
          ctx.font = `bold ${this.fontPx}px monospace`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillStyle = '#fe8a00';
          const count = Math.min(this.visLines, this.scoreRows);
          let y = (this.h - count * this.lineH) >> 1;
          for (let i = 0; i < count; i++) {
            const row = this.scoreScroll + i;
            const idx = row >> 1;
            const rec = list[idx] || { level: 0, packed: 0, steps: 0, name: 'FDG   ' };
            if ((row & 1) === 0) {
              const num = perLevel ? (idx + 1) : rec.level;
              const numStr = num < 10 ? '0' + num : String(num);
              const tStr = rec.packed ? this.formatPackedTime(rec.packed) : '00:00:00';
              const nm = rec.packed ? (rec.name || 'FDG   ') : 'FDG   ';
              ctx.fillText(`${numStr} ${tStr} ${nm}`, 12, y);
            } else {
              ctx.fillText(`   ${this.tr('Steps: ')}${rec.packed ? rec.steps : 0}`, 12, y);
            }
            y += this.lineH;
          }
          this.drawOrangeFrame(ctx);
          break;
        }
        case 9:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawShadowText(ctx, 'New Highscore!', this.w >> 1, (this.h >> 1) - 20, '#fe8a00');
          this.drawShadowText(ctx, 'Time: ' + this.formatPackedTime(this.totalTimePacked), this.w >> 1, this.h >> 1, '#fe8a00');
          this.drawShadowText(ctx, 'Steps: ' + this.totalSteps, this.w >> 1, (this.h >> 1) + 20, '#fe8a00');
          break;
        case 12:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.end) ctx.drawImage(this.img.end, (this.w - this.img.end.width) >> 1, this.h - this.img.end.height);
          break;
        case 13:
        case 14: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawOrangeFrame(ctx);
          let topY = 14;
          if (this.bc === 14) {
            const icons = HELP_ICONS[this.helpIdx].filter((v) => v !== -1);
            let ix = (this.w - icons.length * 18) >> 1;
            for (const tid of icons) { this.drawTileAt(ctx, tid, ix, 8); ix += 18; }
            if (this.helpIdx > 0 && this.img.arrowL) ctx.drawImage(this.img.arrowL, 8, 12);
            if (this.helpIdx < 9 && this.img.arrowR) ctx.drawImage(this.img.arrowR, this.w - 8 - this.img.arrowR.width, 12);
            topY = 32;
          }
          ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillStyle = '#ffffff';
          const maxL = this.bc === 14 ? this.visLines - 1 : this.visLines;
          for (let i = 0; i < maxL && this.textScroll + i < this.textLines.length; i++) {
            ctx.fillText(this.textLines[this.textScroll + i], 9, topY + i * this.lineH);
          }
          if (this.textScroll > 0 && this.img.arrowU) ctx.drawImage(this.img.arrowU, (this.w - this.img.arrowU.width) >> 1, topY - 8);
          if (this.textScroll + maxL < this.textLines.length && this.img.arrowD) ctx.drawImage(this.img.arrowD, (this.w - this.img.arrowD.width) >> 1, this.h - 12);
          break;
        }
        case 15: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawOrangeFrame(ctx);
          const cols = Math.max(7, Math.floor((this.w - 16) / 14));
          const cellW = 14, cellH = 16;
          const ox = (this.w - cols * cellW) >> 1;
          const oy = 56;
          this.drawShadowText(ctx, 'Name: ' + this.playerName.padEnd(6, '_'), this.w >> 1, 24, '#fe8a00');
          ctx.font = `bold ${this.fontPx}px monospace`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          for (let idx = 0; idx < 37; idx++) {
            const cx = idx % cols, cy = Math.floor(idx / cols);
            const ch = idx < 26 ? String.fromCharCode(65 + idx) : idx === 26 ? '_' : String.fromCharCode(48 + idx - 27);
            const isSel = (cx === this.nameGridX && cy === this.nameGridY);
            ctx.fillStyle = isSel ? (this.nameBlink < 4 ? '#ffffff' : '#b76200') : '#fe8a00';
            ctx.fillText(ch, ox + cx * cellW + 7, oy + cy * cellH);
          }
          this.drawShadowText(ctx, 'Type on keyboard or Enter', this.w >> 1, this.h - 18, '#aaaaaa');
          break;
        }
      }

      window.BobbyMods.emit('onAfterDraw', this.gameId, this, ctx);
    }

    // ---- External Controls API ----
    triggerSoftLeft() { window.MidiSynth.ensureContext(); this.inSoftLeft = true; }
    triggerSoftRight() { window.MidiSynth.ensureContext(); this.inSoftRight = true; }
    quickRestart() {
      if (this.bc === 4 && this.dir < 5) { this.triggerDeath(0); }
    }

    handleKeyDown(e) {
      window.MidiSynth.ensureContext();
      if (this.bc === 15) {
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
      if (this.bc === 2 || this.bc === 7 || this.bc === 9 || this.bc === 12) {
        this.inSoftLeft = true;
        return;
      }
      if (this.bc === 3 || this.bc === 6 || this.bc === 11) {
        const cmg = window.BobbyStdCamMod && window.BobbyStdCamMod.getMenuGeometry(this);
        const count = cmg ? cmg.count : Math.min(this.visLines, this.menuItems.length);
        const rowH = cmg ? cmg.rowH : this.lineH;
        const startY = cmg ? cmg.topY : ((this.h - count * this.lineH) >> 1);
        const row = Math.floor((ly - startY) / rowH);
        if (row >= 0 && row < count) {
          this.menuSel = this.menuTop + row;
          this.inSoftLeft = true;
        }
        return;
      }
      if (this.bc === 4) {
        // Click relative to Bobby -> 1-step pulse in clicked cardinal direction!
        const offX = (this.cols << 4) < this.w ? ((this.w - (this.cols << 4)) >> 1) : -this.camX;
        const offY = (this.rows << 4) < this.h ? ((this.h - (this.rows << 4)) >> 1) : -this.camY;
        const bx = this.px + offX, by = this.py + offY;
        const dx = lx - bx, dy = ly - by;
        if (Math.hypot(dx, dy) < 10) { this.inFire = true; return; }
        const pulse = (prop) => { this[prop] = true; setTimeout(() => { this[prop] = false; }, 65); };
        if (Math.abs(dx) >= Math.abs(dy)) pulse(dx < 0 ? 'inLeft' : 'inRight');
        else pulse(dy < 0 ? 'inUp' : 'inDown');
      }
    }
  }

  return {
    create(canvas, pack, options) {
      return new Bobby1Instance(canvas, pack, options);
    }
  };
})();
