// Bobby Carrot 2: Winterland (FDG) — Faithful Web Engine Port from Bobby_2.java / a_3.java / b_3.java / c_3.java
// Features: 30 levels (01..30.blm), Slippery Ice, Laser Crystals, Rotating Mirrors, Melting Ice-Blocks, Snowflakes & Twinkles, JSON Levels & Mod Hooks
window.Bobby2Engine = (function () {
  const SAVE_KEY_OPTS = 'bobby2_rms_options';
  const SAVE_KEY_GAME = 'bobby2_rms_savegame';
  const SAVE_KEY_HIGH = 'bobby2_rms_highscore';

  const HELP_ICONS = [
    [19, -1, -1, -1],
    [44, -1, -1, -1],
    [49, 50, 51, 52],
    [45, 46, 47, 48],
    [59, -1, -1, -1],
    [34, 35, -1, -1],
    [30, 31, -1, -1],
    [38, -1, -1, -1],
    [24, 25, 26, 27],
    [28, 29, -1, -1],
    [22, 23, -1, -1]
  ];

  const HELP_TEXTS = [
    'Energy star:\nAll energy stars need to be collected to enable the exit field and reach a new level.',
    'Exit field:\nWarp to the next level. Can only be used if all energy stars are collected.',
    'Magic crystal:\nFires a hot laser beam as long as Bobby stays on the object. It is able to melt away ice-blocks. The laser has infinite energy but will be deactivated as soon as Bobby leaves the object.',
    'Mirror:\nReflects laser beam. Mirrors can be rotated 90 degrees by simply walking across.',
    'Ice-block:\nBlocks the path. Can only be destroyed with a hot laser beam.',
    'Key and Lock:\nIn order to pass a locked field, Bobby needs to have a key which fits to the locks colour.',
    'Trap:\nIf you happen to run across a trap, it will be activated. After that you should not pass the field again...',
    'Ice:\nYes - this is slippery. Once Bobby steps on ice he will slip towards the end of the layer.',
    'Rotary stone:\nYou can move across these stones only from specific directions. You will note this by checking the borders of the field. Once leaving the stone, it will turn itself by 90 degrees clock-wise.',
    'Rotary stone:\nYou can move across these stones only from specific directions. You will note this by checking the borders of the field. Once leaving the stone, it will turn itself by 90 degrees clock-wise.',
    'Rotary switches:\nThese red switches turn around all rotary stones within the playfield by one step (90 degrees). At the same time, all other red switches in the playfield will toggle their status, depending on the previous configuration. Running across inactive switches will cause nothing.'
  ];

  const MANUAL_TEXT =
    "Bobby Carrot is back with an all new winter mission!\n" +
    "And this time it seems just impossible to complete. 'Coco Nut' the lovely red squirrel has been kidnapped by an evil snow-princess!\n" +
    "Help Bobby to pass through 30 freezing cold puzzle levels and save his best friend, who is captured in a magic cage.\n\n" +
    "To achieve this, Bobby has to collect all energy stars in each level, which will keep the heart and body warm. This is necessary to survive in the cold 'Winterland', and to open the magic cage.\n" +
    "Will you make it?\n\n" +
    "Controls:\nMove Bobby with WASD or Arrow keys.\nPress Space or 5 for level overview.\nPress R to quickly restart the level.\nUse Q/Enter for Left softkey and E/Esc for Right softkey.";

  const CREDITS_TEXT =
    "Bobby Carrot 2: Winterland v1.0.0 (c) FDG\nWeb: www.fdgsoft.de, Email: support@fdgsoft.de\n\nGraphics: www.shinen.com\nMusic & SFX: Thomas Polaschek\nProgramming: Bernhard Prischl\n\nBC Engine v5.27 Edition";

  class Bobby2Instance {
    constructor(canvas, pack, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.ctx.imageSmoothingEnabled = false;
      this.pack = pack;
      this.gameId = pack.gameId || 'b2';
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

      // State Machine (bP = 0..16)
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

      this.soundOn = true;
      this.titleMusicPlaying = false;

      // Grid & Laser Layer
      this.cols = 16;
      this.rows = 16;
      this.grid = [];
      this.laserGrid = []; // aG
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;
      this.camX = 0;
      this.camY = 0;
      this.prevCamY = 0;
      this.maxCamX = 0;
      this.maxCamY = 0;

      // Snowflakes & Twinkles
      this.flakeX = new Array(5).fill(0);
      this.flakeY = new Array(5).fill(0);
      this.crystals = []; // { x, y } pixel positions of 49..52
      this.twinkleX = -1;
      this.twinkleY = -1;
      this.twinkleFrame = 0;
      this.twinkleTick = 0;
      this.twinkleUp = true;

      // Bobby entity
      this.tileX = 0;
      this.tileY = 0;
      this.px = 0;
      this.py = 0;
      this.dir = 6;
      this.prevDir = 3;
      this.moveRem = 0;
      this.frame = 9;
      this.animFwd = false;
      this.animSkip = false;
      this.idleTicks = 0;
      this.slidingIce = false; // aD
      this.stepTriggered = false;
      this.endDelay = 0;
      this.endAction = -1;
      this.exitFrame = 0;
      this.tileAnimSkip = false;

      // Level state
      this.levelNum = 1;
      this.starsLeft = 0;
      this.steps = 0;
      this.totalSteps = 0;
      this.totalTimeMs = 0;
      this.totalTimePacked = 0;
      this.levelTimePacked = 0;
      this.levelStartMs = 0;
      this.pausedAccumMs = 0;
      this.showHud = true;
      this.overviewMode = false;
      this.menuAllowed = true;
      this.showLevelBanner = false;
      this.clearedAny = false;

      // Keys, Pending tile effects, Active crystal & Melting Ice-block
      this.keys1 = 0; this.keys2 = 0; this.keys3 = 0;
      this.pendTrapX = -1; this.pendTrapY = -1;
      this.pendRotX = -1;  this.pendRotY = -1;
      this.crystalX = -1;  this.crystalY = -1; // ap, bt
      this.meltX = -1;     this.meltY = -1;    // aN, cr
      this.meltTick = 0;   // U

      // Menus & Text
      this.fontPx = 11;
      this.lineH = 14;
      this.visLines = Math.max(4, Math.floor((this.h - 20) / this.lineH));
      this.menuItems = [];
      this.menuSel = 0;
      this.menuTop = 0;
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

      // Title wandering Bobby
      this.titleWait = -1;
      this.titleTargetX = 0;

      // Saves & Highscores
      this.saveData = { level: 0, timeMs: 0, steps: 0 };
      this.playerName = 'PLAYER';
      this.bestTimes = Array.from({ length: 30 }, () => ({ packed: 0, steps: 0, name: 'FDG   ' }));
      this.top10 = Array.from({ length: 10 }, () => ({ level: 0, packed: 0, steps: 0, name: 'FDG   ' }));

      this.img = {};
      this.bobbySprites = new Array(7).fill(null);
    }

    getImg(name) { return window.BobbyVault.getImageWithMods(this.pack, name); }
    getFile(name) { return window.BobbyVault.getFileWithMods(this.pack, name); }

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

    setSpeed(mult) { this.speed = Math.max(0.5, Math.min(3, mult || 1)); }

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
      for (let i = 0; i < 5; i++) {
        this.flakeX[i] = Math.floor(Math.random() * this.w);
        this.flakeY[i] = Math.floor(Math.random() * this.h);
      }
      window.BobbyMods.emit('onInit', this.gameId, this);

      if (this.customLevel) {
        this.bc = 4;
        this.startCustomLevel(this.customLevel);
      } else if (this.startLevel) {
        this.customLevel = null;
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
        const stepMs = 25 / this.speed;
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
      this.img.twinkle = this.getImg('twinkle.png');
      this.img.flake = this.getImg('flake.png');

      this.bobbySprites[0] = this.getImg('bobby_left.png');
      this.bobbySprites[1] = this.getImg('bobby_right.png');
      this.bobbySprites[2] = this.getImg('bobby_up.png');
      this.bobbySprites[3] = this.getImg('bobby_down.png');
      this.bobbySprites[4] = this.getImg('bobby_idle.png');
      this.bobbySprites[5] = this.getImg('bobby_death.png');
      this.bobbySprites[6] = this.getImg('bobby_fade.png');
    }

    // ---- Persistence ----
    loadOptions() {
      try { const v = localStorage.getItem(SAVE_KEY_OPTS); if (v !== null) this.soundOn = v === '1'; } catch (e) {}
    }
    saveOptions() {
      try { localStorage.setItem(SAVE_KEY_OPTS, this.soundOn ? '1' : '0'); } catch (e) {}
    }
    loadSaveData() {
      try {
        const raw = JSON.parse(localStorage.getItem(SAVE_KEY_GAME) || 'null');
        if (raw) this.saveData = raw;
      } catch (e) {}
    }
    saveGameProgress(deltaLevel) {
      if (this.customLevel) return;
      this.saveData = { level: this.levelNum + deltaLevel, timeMs: this.totalTimeMs, steps: this.totalSteps };
      try { localStorage.setItem(SAVE_KEY_GAME, JSON.stringify(this.saveData)); } catch (e) {}
    }
    clearSave() {
      if (this.customLevel) return;
      this.saveData = { level: 0, timeMs: 0, steps: 0 };
      try { localStorage.setItem(SAVE_KEY_GAME, JSON.stringify(this.saveData)); } catch (e) {}
    }
    loadHighScores() {
      try {
        const raw = JSON.parse(localStorage.getItem(SAVE_KEY_HIGH) || 'null');
        if (raw) {
          if (raw.playerName) this.playerName = raw.playerName;
          if (Array.isArray(raw.bestTimes)) this.bestTimes = raw.bestTimes;
          if (Array.isArray(raw.top10)) this.top10 = raw.top10;
        }
      } catch (e) {}
    }
    saveHighScores() {
      try {
        localStorage.setItem(SAVE_KEY_HIGH, JSON.stringify({
          playerName: this.playerName, bestTimes: this.bestTimes, top10: this.top10
        }));
      } catch (e) {}
    }

    // ---- Level Loading ----
    recalcCameraBounds() {
      this.maxCamX = Math.max(0, (this.cols << 4) - this.w);
      this.maxCamY = Math.max(0, (this.rows << 4) - this.h);
    }

    clearLaserGrid() {
      for (let y = 0; y < this.rows; y++) this.laserGrid[y].fill(0);
    }

    loadBlmLevel() {
      const num = this.levelNum < 10 ? '0' + this.levelNum : String(this.levelNum);
      const data = this.getFile(`${num}.blm`);
      if (!data || data.length < 4 + 256) {
        throw new Error(`Файл уровня ${num}.blm не найден в .jar Bobby Carrot 2`);
      }
      this.cols = Math.max(16, Math.ceil(this.w / 16));
      this.rows = Math.max(16, Math.ceil(this.h / 16));
      this.grid = Array.from({ length: this.rows }, () => new Int8Array(this.cols));
      this.laserGrid = Array.from({ length: this.rows }, () => new Uint8Array(this.cols));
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
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, { custom: false, levelNum: this.levelNum, grid: this.grid });
    }

    startCustomLevel(lvl) {
      this.customLevel = lvl;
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
        for (let x = 0; x < w; x++) row[x] = (lvl.tiles && lvl.tiles[y] && lvl.tiles[y][x] != null) ? (lvl.tiles[y][x] | 0) : 0;
        return row;
      });
      this.laserGrid = Array.from({ length: h }, () => new Uint8Array(w));
      this.visualOverrides = lvl.visualOverrides || null;
      this.tilesetSource = lvl.tilesetSource || this.gameId;
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, { custom: true, level: lvl, grid: this.grid });
    }

    scanLevelObjects() {
      this.starsLeft = 0;
      this.crystals = [];
      let foundStart = false;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const b = this.grid[y][x];
          if (b === 21) {
            this.tileX = x; this.tileY = y;
            this.px = (x << 4) + 8; this.py = (y << 4) + 8;
            foundStart = true;
          } else if (b === 19) {
            this.starsLeft++;
          } else if (b >= 49 && b <= 52) {
            this.crystals.push({ x: x << 4, y: y << 4 });
          }
        }
      }
      if (!foundStart) { this.tileX = 1; this.tileY = 1; this.px = 24; this.py = 24; }
    }

    resetAndLoadLevel() {
      this.steps = 0;
      this.starsLeft = 0;
      this.showHud = true;
      this.overviewMode = false;
      if (this.customLevel) this.loadCustomGrid(this.customLevel);
      else this.loadBlmLevel();
      this.scanLevelObjects();
      this.updateCamera();
      this.prevCamY = this.camY;
      this.dir = 6;
      this.animFwd = false;
      this.animSkip = false;
      this.frame = 9;
      this.moveRem = 0;
      this.slidingIce = false;
      this.stepTriggered = false;
      this.idleTicks = 0;
      this.endDelay = 16;
      this.endAction = -1;
      this.keys1 = 0; this.keys2 = 0; this.keys3 = 0;
      this.pendTrapX = -1; this.pendRotX = -1;
      this.crystalX = -1; this.crystalY = -1;
      this.meltX = -1; this.meltY = -1; this.meltTick = 0;
      this.twinkleX = -1;
      this.exitFrame = 0;
      this.tileAnimSkip = false;
      if (this.soundOn) window.BobbyAudio.playMidi('ingame.mid', true);
      this.pausedAccumMs = 0;
      this.levelStartMs = performance.now();
      this.menuAllowed = true;
      this.showLevelBanner = true;
      this.setSoftkeys('Menu', null);
      if (window.BobbyReplays) {
        window.BobbyReplays.onLevelStart(this, {
          custom: !!this.customLevel,
          gameId: this.gameId,
          levelKey: `b2:winter:${this.levelNum}`,
          levelLabel: `Зимняя страна · Ур. ${this.levelNum}`,
          startSpec: { level: this.levelNum }
        });
      }
    }

    // ---- Core Winterland Mechanics (1-to-1 with a_3.java) ----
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

    rotateTile(b, fromSwitch) {
      if (b === 23) return 22;
      if (b === 22) return 23;
      if (b === 28) return 29;
      if (b === 29) return 28;
      if (b >= 24 && b <= 27) return b === 27 ? 24 : b + 1;
      if (!fromSwitch && b >= 45 && b <= 48) return b === 48 ? 45 : b + 1;
      return b;
    }

    toggleAllRotary() {
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          this.grid[y][x] = this.rotateTile(this.grid[y][x], true);
        }
      }
    }

    // Exact laser raycaster from a_3.java ah()
    traceLaser() {
      if (this.crystalX === -1) return;
      let dir = this.grid[this.crystalY][this.crystalX] - 49; // 0=L, 1=U, 2=R, 3=D
      this.clearLaserGrid();
      let x = this.crystalX;
      let y = this.crystalY;

      for (let guard = 0; guard < 512; guard++) {
        let dx = 0, dy = 0;
        if (dir === 0) dx = -1;
        else if (dir === 1) dy = -1;
        else if (dir === 2) dx = 1;
        else dy = 1;

        x += dx; y += dy;
        if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return;
        const b = this.grid[y][x];

        // Hits ice-block (59..62) -> start melting animation!
        if (b >= 59 && b <= 62) {
          this.meltX = x;
          this.meltY = y;
          this.meltTick = 0;
          const bx = x << 4, by = y << 4;
          if (bx < this.camX || bx + 15 > this.camX + this.w || by < this.camY || by + 15 > this.camY + this.h) {
            this.camX = Math.max(0, Math.min(this.maxCamX, bx - (this.w >> 1)));
            this.camY = Math.max(0, Math.min(this.maxCamY, by - (this.h >> 1)));
          }
          return;
        }

        let mask;
        if (b === 45) {
          mask = 16;
          if (dir === 0) dir = 3;
          else if (dir === 1) dir = 2;
          else return;
        } else if (b === 46) {
          mask = 32;
          if (dir === 2) dir = 3;
          else if (dir === 1) dir = 0;
          else return;
        } else if (b === 47) {
          mask = 4;
          if (dir === 2) dir = 1;
          else if (dir === 3) dir = 0;
          else return;
        } else if (b === 48) {
          mask = 8;
          if (dir === 0) dir = 1;
          else if (dir === 3) dir = 2;
          else return;
        } else {
          mask = (dx !== 0) ? 1 : 2;
        }

        if ((this.laserGrid[y][x] & mask) !== 0) return;
        this.laserGrid[y][x] |= mask;
      }
    }

    canMove(dx, dy) {
      const nx = this.tileX + dx;
      const ny = this.tileY + dy;
      if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) return false;
      const b = this.grid[ny][nx];
      if (b < 18 || b >= 59) return b === 63;
      const cur = this.grid[this.tileY][this.tileX];

      if (b === 28 && dx === 0) return false;
      if (b === 29 && dy === 0) return false;
      if (b === 24 && !(dx === -1 || dy === -1)) return false;
      if (b === 25 && !(dx === 1 || dy === -1)) return false;
      if (b === 26 && !(dx === 1 || dy === 1)) return false;
      if (b === 27 && !(dx === -1 || dy === 1)) return false;

      if (cur === 28 && dx === 0) return false;
      if (cur === 29 && dy === 0) return false;
      if (cur === 24 && !(dx === 1 || dy === 1)) return false;
      if (cur === 25 && !(dx === -1 || dy === 1)) return false;
      if (cur === 26 && !(dx === -1 || dy === -1)) return false;
      if (cur === 27 && !(dx === 1 || dy === -1)) return false;

      if (b === 33 && this.keys1 <= 0) return false;
      if (b === 35 && this.keys2 <= 0) return false;
      if (b === 37 && this.keys3 <= 0) return false;

      if (b === 38) this.slidingIce = true;
      return true;
    }

    tryStartMove() {
      const cur = this.grid[this.tileY][this.tileX];
      this.slidingIce = false;

      // Auto-slide on slippery ice (tile 38)
      if (this.dir < 4 && cur === 38) {
        let dx = 0, dy = 0;
        if (this.dir === 0) dx = -1;
        else if (this.dir === 1) dx = 1;
        else if (this.dir === 2) dy = -1;
        else dy = 1;
        if (this.canMove(dx, dy)) {
          this.tileX += dx;
          this.tileY += dy;
          this.slidingIce = true;
        }
      }
      if (this.slidingIce) { this.moveRem = 16; return true; }
      if (this.meltX !== -1 || this.overviewMode) return false;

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

      if (this.pendTrapX !== -1) {
        this.grid[this.pendTrapY][this.pendTrapX] = 31;
        this.pendTrapX = -1;
      } else if (this.pendRotX !== -1) {
        this.grid[this.pendRotY][this.pendRotX] = this.rotateTile(this.grid[this.pendRotY][this.pendRotX], false);
        this.pendRotX = -1;
      }
      if (this.crystalX !== -1) {
        this.crystalX = -1;
        this.clearLaserGrid();
      }

      if (b === 22) { this.toggleAllRotary(); return; }
      if (b >= 32 && b <= 37) {
        if (b === 32) this.keys1++;
        else if (b === 34) this.keys2++;
        else if (b === 36) this.keys3++;
        else if (b === 33) this.keys1--;
        else if (b === 35) this.keys2--;
        else if (b === 37) this.keys3--;
        this.grid[this.tileY][this.tileX] = 18;
        return;
      }
      if (b === 19) {
        this.starsLeft--;
        this.grid[this.tileY][this.tileX] = 20;
        return;
      }
      if (b === 30) { this.pendTrapX = this.tileX; this.pendTrapY = this.tileY; return; }
      if (b >= 24 && b <= 29) { this.pendRotX = this.tileX; this.pendRotY = this.tileY; return; }
      if (b >= 49 && b <= 52) {
        this.crystalX = this.tileX;
        this.crystalY = this.tileY;
        this.traceLaser();
        return;
      }
      if (b >= 45 && b <= 48) { this.pendRotX = this.tileX; this.pendRotY = this.tileY; return; }
      if (b === 31) { this.triggerDeath(0); return; }
      if (this.starsLeft === 0 && b === 44) {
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
      this.endAction = afterAction;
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
          if (this.moveRem !== 0 && !this.slidingIce) this.frame = (this.frame + 1) & 7;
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
          else { if (++this.frame >= 9) this.enterClearedScreen(); }
          break;
      }
      this.animSkip = true;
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
      if (this.saveData.level > 0) this.menuItems.push('Continue');
      this.menuItems.push('Start Game', 'Top 10 Highscore', 'Top level times', this.soundOn ? 'Sound: on' : 'Sound: off', 'Help', 'About', 'Exit');
      this.menuItems = window.BobbyMods.emit('onFilterMainMenu', this.gameId, this, this.menuItems);
      this.menuSel = 0; this.menuTop = 0;
      this.setSoftkeys('Select', 'Back');
      this.bc = 3;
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
        this.customLevel ? 'Exit to Launcher' : 'Exit'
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
          levelLabel: `Зимняя страна · Ур. ${this.levelNum}`,
          timeMs: elapsedMs,
          steps: this.steps
        });
      }
      if (window.BobbyProgress && !this.customLevel) window.BobbyProgress.markCompleted(`b2:winter:${this.levelNum}`);
      window.BobbyMods.emit('onLevelCleared', this.gameId, this, {
        gameId: this.gameId,
        custom: !!this.customLevel,
        levelKey: this.customLevel
          ? `custom:${this.customLevel.id || this.customLevel.title || 'b2'}`
          : `b2:winter:${this.levelNum}`,
        groupKey: this.customLevel ? 'custom' : 'winter',
        groupLabel: this.customLevel ? 'Свои уровни' : 'Зимняя страна',
        levelNum: this.customLevel ? 0 : this.levelNum,
        levelLabel: this.customLevel
          ? (this.customLevel.title || 'Свой уровень')
          : `Зимняя страна · Ур. ${this.levelNum}`,
        timeMs: elapsedMs,
        steps: this.steps
      });
      if (this.customLevel) {
        this.clearedSub = 0;
        this.bc = 7;
        this.setSoftkeys('Continue', 'Back');
        if (this.onCustomComplete) this.onCustomComplete({ time: this.formatPackedTime(this.levelTimePacked), steps: this.steps });
        return;
      }
      if (this.levelNum < 30) this.saveGameProgress(1);
      else this.clearSave();
      this.clearedSub = 0;
      this.bc = 7;
      this.setSoftkeys('Continue', null);
    }

    checkOverallHighscore() {
      const reached = this.levelNum - 1;
      let idx = 0;
      while (idx < 10 &&
        (reached < this.top10[idx].level ||
         (reached === this.top10[idx].level && (this.totalTimePacked > this.top10[idx].packed || (this.totalTimePacked === this.top10[idx].packed && this.totalSteps >= this.top10[idx].steps))))) {
        idx++;
      }
      if (!this.clearedAny || this.totalTimeMs === 0 || idx >= 10) {
        this.enterTitle(true);
        return;
      }
      const autoName = window.BobbyMods.emit('onAutoPlayerName', this.gameId, this, null);
      if (typeof autoName === 'string' && autoName.trim()) {
        this.playerName = autoName.trim().slice(0, 6).padEnd(6, ' ');
        for (let i = 9; i > idx; i--) this.top10[i] = this.top10[i - 1];
        this.top10[idx] = { level: reached, packed: this.totalTimePacked, steps: this.totalSteps, name: this.playerName };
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
      this.nameGridX = 0; this.nameGridY = 0; this.nameBlink = 0;
      this.setSoftkeys('Continue', 'Erase');
      this.bc = 16;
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
          if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; }
          else line = test;
        }
        if (line) out.push(line);
      }
      return out;
    }

    openTextScreen(str) {
      this.textLines = this.wrapText(str, this.w - 22);
      this.textScroll = 0;
      this.setSoftkeys(null, 'Back');
      this.bc = 12;
    }

    openHelpScreen() {
      this.helpIdx = 0;
      this.textLines = this.wrapText(HELP_TEXTS[0], this.w - 22);
      this.textScroll = 0;
      this.setSoftkeys(null, 'Back');
      this.bc = 13;
    }

    openScores(fromMenu, perLevel) {
      this.scoreFromMenu = fromMenu;
      this.scoreScroll = 0;
      this.scoreTick = 0;
      this.scoreRows = perLevel ? 60 : 20;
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
            this.loadPct = 0; this.bc = 1;
          }
          break;
        case 1:
          if (!this.loadToggle) this.loadFrame = (this.loadFrame + 1) & 7;
          this.loadToggle = !this.loadToggle;
          this.loadPct += 8;
          if (this.loadPct >= 100) { this.loadPct = 100; this.enterTitle(true); }
          break;
        case 2: this.tickTitle(); break;
        case 3: this.tickMainMenu(); break;
        case 4: this.tickGameplay(); break;
        case 5: if (this.inSoftLeft) { this.inSoftLeft = false; this.openPauseMenu(); } break;
        case 6: this.tickPauseMenu(); break;
        case 7: this.tickCleared(); break;
        case 8: this.tickScoreList(); break;
        case 9: this.tickNewHighscore(); break;
        case 10: this.tickScoreList(); break;
        case 11:
          if (this.inSoftLeft || this.inFire) {
            this.inSoftLeft = false; this.inFire = false;
            this.checkOverallHighscore();
          }
          break;
        case 12: this.tickTextScreen(); break;
        case 13: this.tickHelpScreen(); break;
        case 14: case 15: this.tickConfirmExit(); break;
        case 16: this.tickNameEntry(); break;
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
          if (this.dir === 0) this.px--; else if (this.dir === 1) this.px++;
          return;
        }
        if (this.titleWait > 0) {
          this.titleWait--;
          if (this.dir !== 4 && ++this.idleTicks >= 64) { this.dir = 4; this.frame = 0; this.animFwd = true; }
          return;
        }
        if (this.titleWait === -1) {
          this.titleWait = (Math.floor(Math.random() * 6) + 1) << 5;
          this.frame = 3; this.dir = 3; return;
        }
        this.titleTargetX = Math.floor(Math.random() * Math.max(10, this.w - 20)) + 10;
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
      else if (this.menuSel >= this.menuTop + this.visLines) this.menuTop = this.menuSel - this.visLines + 1;
      return -2;
    }

    tickMainMenu() {
      const sel = this.pollMenuSelection();
      if (sel === -1) { this.enterTitle(false); return; }
      if (sel < 0) return;
      const item = this.menuItems[sel];
      if (item === 'Continue') {
        this.levelNum = this.saveData.level; this.totalTimeMs = this.saveData.timeMs; this.totalSteps = this.saveData.steps;
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.clearedAny = false;
        this.resetAndLoadLevel();
        this.bc = 4;
      } else if (item === 'Start Game') {
        window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false;
        this.clearedAny = false;
        this.levelNum = 1; this.totalTimeMs = 0; this.totalSteps = 0;
        this.resetAndLoadLevel();
        this.bc = 4;
      } else if (item === 'Top 10 Highscore') {
        this.openScores(true, false);
      } else if (item === 'Top level times') {
        this.openScores(true, true);
      } else if (item.startsWith('Sound')) {
        this.soundOn = !this.soundOn;
        this.saveOptions();
        if (this.soundOn) { window.BobbyAudio.playMidi('title.mid', true); this.titleMusicPlaying = true; }
        else { window.BobbyAudio.stopMidi(); this.titleMusicPlaying = false; }
        this.menuItems[sel] = this.soundOn ? 'Sound: on' : 'Sound: off';
      } else if (item === 'Help') {
        this.openTextScreen(MANUAL_TEXT);
      } else if (item === 'About') {
        this.openTextScreen(CREDITS_TEXT);
      } else if (item === 'Exit') {
        this.setSoftkeys('Yes', 'No');
        this.bc = 15;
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
        if (this.prevBc === 4) this.bc = 5;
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
        if (this.soundOn) window.BobbyAudio.playMidi('ingame.mid', true);
        else window.BobbyAudio.stopMidi();
        this.menuItems[sel] = this.soundOn ? 'Sound: on' : 'Sound: off';
      } else if (item === 'Exit' || item === 'Exit to Launcher') {
        if (this.customLevel) { this.stop(); this.onExit(); return; }
        this.setSoftkeys('Yes', 'No');
        this.bc = 14;
      }
    }

    tickConfirmExit() {
      if (this.inSoftLeft || this.inFire) {
        this.inSoftLeft = false; this.inFire = false;
        if (this.bc === 15) { this.stop(); this.onExit(); return; }
        if (this.prevBc === 4) this.levelStartMs = performance.now();
        this.triggerDeath(1);
        this.bc = 4;
      } else if (this.inSoftRight) {
        this.inSoftRight = false;
        this.setSoftkeys('Select', 'Back');
        this.bc = (this.bc === 14) ? 6 : 3;
      }
    }

    tickGameplay() {
      // Falling snowflakes
      let fallDy = 1;
      if (this.prevCamY < this.camY) fallDy = 0;
      else if (this.prevCamY > this.camY) fallDy = 2;
      for (let i = 0; i < 5; i++) {
        if (this.flakeY[i] > this.h) {
          this.flakeX[i] = Math.floor(Math.random() * this.w);
          this.flakeY[i] = -Math.floor(Math.random() * 10);
        }
        this.flakeX[i] += Math.floor(Math.random() * 3) - 1;
        this.flakeY[i] += fallDy;
      }
      this.prevCamY = this.camY;

      // Sparkling crystal twinkle
      if (this.twinkleX !== -1) {
        if (++this.twinkleTick >= 2) {
          this.twinkleTick = 0;
          if (this.twinkleUp) { if (++this.twinkleFrame > 4) { this.twinkleFrame = 3; this.twinkleUp = false; } }
          else { if (--this.twinkleFrame < 0) this.twinkleX = -1; }
        }
      } else if (this.crystals.length > 0 && Math.floor(Math.random() * 60) === 0) {
        const cr = this.crystals[Math.floor(Math.random() * this.crystals.length)];
        this.twinkleX = cr.x + 2;
        this.twinkleY = cr.y + 2;
        this.twinkleFrame = 0; this.twinkleTick = 0; this.twinkleUp = true;
      }

      // Melting ice-block progression (59 -> 60 -> 61 -> 62 -> 63)
      if (this.crystalX !== -1 && this.meltX !== -1) {
        if (++this.meltTick > 10) {
          this.meltTick = 0;
          let nb = this.grid[this.meltY][this.meltX] + 1;
          if (nb > 62) nb = 63;
          this.grid[this.meltY][this.meltX] = nb;
          if (nb === 63) {
            this.meltX = -1;
            this.traceLaser();
          }
          if (this.meltX === -1) this.updateCamera();
        }
      }

      if (this.endDelay > 0) {
        this.advanceExitAnim();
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

      if (this.dir <= 4 && this.moveRem === 0) {
        if (this.tryStartMove()) {
          this.stepTriggered = true;
          this.frame = this.slidingIce ? 1 : 3;
        } else if (this.idleTicks === 0) {
          this.frame = 3;
        }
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
        if (this.meltX === -1) this.updateCamera();
      } else if (this.dir < 4) {
        if (++this.idleTicks >= 160) { this.dir = 4; this.frame = 0; this.animFwd = true; }
      }

      if (this.meltX === -1) {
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
      }
      this.advanceExitAnim();
    }

    advanceExitAnim() {
      if (this.tileAnimSkip) { this.tileAnimSkip = false; return; }
      if (this.starsLeft === 0) this.exitFrame = (this.exitFrame + 1) & 3;
      this.tileAnimSkip = true;
    }

    tickCleared() {
      if (this.customLevel) {
        if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; this.resetAndLoadLevel(); this.bc = 4; }
        else if (this.inSoftRight) { this.inSoftRight = false; this.stop(); this.onExit(); }
        return;
      }
      const curBest = this.bestTimes[this.levelNum - 1];
      if (this.clearedSub === 0) {
        if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          const isBetter = (curBest.packed === 0 || this.levelTimePacked < curBest.packed ||
            (this.levelTimePacked === curBest.packed && this.steps < curBest.steps));
          if (isBetter) { this.clearedSub = 1; this.nameEntryDone = false; this.setSoftkeys('Continue', null); }
          else this.advanceNextLevel();
        }
      } else {
        if (this.nameEntryDone) {
          this.bestTimes[this.levelNum - 1] = { packed: this.levelTimePacked, steps: this.steps, name: this.playerName.padEnd(6, ' ').slice(0, 6) };
          this.saveHighScores();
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
      if (this.levelNum <= 30) { this.resetAndLoadLevel(); this.bc = 4; }
      else {
        this.setSoftkeys('Continue', null);
        if (this.soundOn) window.BobbyAudio.playMidi('end.mid', false);
        this.bc = 11;
      }
    }

    tickNewHighscore() {
      if (!this.nameEntryDone) {
        if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; this.nameEntryDone = true; this.openNameEntry(); }
        return;
      }
      for (let i = 9; i > this.rankIdx; i--) this.top10[i] = this.top10[i - 1];
      this.top10[this.rankIdx] = { level: this.levelNum - 1, packed: this.totalTimePacked, steps: this.totalSteps, name: this.playerName.padEnd(6, ' ').slice(0, 6) };
      this.saveHighScores();
      this.openScores(false, false);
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
      if (this.inSoftRight) { this.inSoftRight = false; if (this.scoreFromMenu) this.openMainMenu(); else this.enterTitle(true); return; }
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
      else if (this.inRight) { this.inRight = false; if (this.helpIdx < 10) { this.helpIdx++; this.textLines = this.wrapText(HELP_TEXTS[this.helpIdx], this.w - 22); this.textScroll = 0; } }
      else if (this.inLeft) { this.inLeft = false; if (this.helpIdx > 0) { this.helpIdx--; this.textLines = this.wrapText(HELP_TEXTS[this.helpIdx], this.w - 22); this.textScroll = 0; } }
    }

    // ---- Rendering ----
    drawTileAt(ctx, tileId, laserMask, dx, dy, gx, gy) {
      if (this.visualOverrides && gx !== undefined) {
        const ov = this.visualOverrides[`${gy},${gx}`];
        if (ov && ov.source) {
          const srcPack = window.BobbyVault.getPack(ov.source);
          if (srcPack && srcPack.tilesetImg) {
            const cols = srcPack.tileCols || 8;
            const ts = srcPack.tileSize || 16; ctx.drawImage(srcPack.tilesetImg, (ov.tileId % cols) * ts, Math.floor(ov.tileId / cols) * ts, ts, ts, dx, dy, 16, 16);
            return;
          }
        }
      }

      if (tileId === 44 && this.starsLeft === 0 && this.img.finish) {
        ctx.drawImage(this.img.finish, this.exitFrame << 4, 0, 16, 16, dx, dy, 16, 16);
      } else if (this.img.tileset) {
        const row = tileId >> 3;
        const col = tileId - (row << 3);
        ctx.drawImage(this.img.tileset, col << 4, row << 4, 16, 16, dx, dy, 16, 16);
      } else {
        ctx.fillStyle = tileId < 18 ? '#1e3a5f' : '#cbd5e1';
        ctx.fillRect(dx, dy, 16, 16);
      }

      // Draw laser beam overlay (tiles 53..58) on top!
      if (laserMask && this.img.tileset) {
        let bit = 1;
        for (let i = 0; i < 6; i++) {
          if ((laserMask & bit) === bit) {
            const lid = 53 + i;
            const lr = lid >> 3;
            const lc = lid - (lr << 3);
            ctx.drawImage(this.img.tileset, lc << 4, lr << 4, 16, 16, dx, dy, 16, 16);
          }
          bit <<= 1;
        }
      }
    }

    drawPlayfield(ctx) {
      ctx.fillStyle = '#0c1b2e';
      ctx.fillRect(0, 0, this.w, this.h);
      const startCol = Math.max(0, this.camX >> 4);
      const endCol = Math.min(this.cols - 1, ((this.camX + this.w) >> 4) + 1);
      const startRow = Math.max(0, this.camY >> 4);
      const endRow = Math.min(this.rows - 1, ((this.camY + this.h) >> 4) + 1);
      const offX = (this.cols << 4) < this.w ? ((this.w - (this.cols << 4)) >> 1) : -this.camX;
      const offY = (this.rows << 4) < this.h ? ((this.h - (this.rows << 4)) >> 1) : -this.camY;

      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          this.drawTileAt(ctx, this.grid[y][x], this.laserGrid[y][x], (x << 4) + offX, (y << 4) + offY, x, y);
        }
      }
      if (this.twinkleX !== -1 && this.img.twinkle) {
        ctx.drawImage(this.img.twinkle, this.twinkleFrame << 3, 0, 8, 8, this.twinkleX + offX, this.twinkleY + offY, 8, 8);
      }
    }

    drawBobby(ctx) {
      const sp = this.bobbySprites[this.dir];
      if (!sp) return;
      const offX = (this.cols << 4) < this.w && this.bc >= 4 ? ((this.w - (this.cols << 4)) >> 1) : -this.camX;
      const offY = (this.rows << 4) < this.h && this.bc >= 4 ? ((this.h - (this.rows << 4)) >> 1) : -this.camY;
      const f = Math.max(0, this.frame);
      if (this.dir !== 5) ctx.drawImage(sp, f * 18, 0, 18, 25, (this.px - 9) + offX, (this.py - 17) + offY, 18, 25);
      else ctx.drawImage(sp, f * 22, 0, 22, 27, (this.px - 11) + offX, (this.py - 19) + offY, 22, 27);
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
        const iconX = this.w - 18;
        ctx.drawImage(this.img.hud, 0, 0, 16, 16, iconX, 2, 16, 16);
        this.drawNumber(ctx, iconX - 14, 7, this.starsLeft, 2);
        if (this.overviewMode) ctx.drawImage(this.img.hud, 16, 0, 21, 19, (this.w - 21) >> 1, 2, 21, 19);
        let kx = this.w - 13, ky = 20;
        if (this.keys1 > 0) { ctx.drawImage(this.img.hud, 37, 0, 11, 18, kx, ky, 11, 18); kx -= 13; }
        if (this.keys2 > 0) { ctx.drawImage(this.img.hud, 48, 0, 11, 18, kx, ky, 11, 18); kx -= 13; }
        if (this.keys3 > 0) { ctx.drawImage(this.img.hud, 59, 0, 11, 18, kx, ky, 11, 18); }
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

    drawWinterFrame(ctx) {
      const cols = ['#0d5399', '#4887c6', '#82baf3', '#4887c6', '#0d5399'];
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = cols[i]; ctx.lineWidth = 1;
        ctx.strokeRect(i + 0.5, i + 0.5, this.w - 1 - i * 2, this.h - 1 - i * 2);
      }
    }

    drawMenu(ctx) {
      if (window.BobbyMods.emit('onDrawMenu', this.gameId, this, ctx)) return;
      ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const count = Math.min(this.visLines, this.menuItems.length);
      let y = (this.h - count * this.lineH) >> 1;
      for (let i = 0; i < count; i++) {
        const idx = this.menuTop + i;
        if (idx === this.menuSel) {
          ctx.fillStyle = '#529ae1';
          ctx.fillRect(2, y - 1, this.w - 4, this.lineH);
          ctx.strokeStyle = '#82b9f3';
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
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000000'; ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = color; ctx.fillText(text, x, y);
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
          const barW = Math.floor(((this.w - 18) * this.loadPct) / 100);
          const y0 = (this.h - 25) >> 1;
          ctx.fillStyle = '#82b9f3'; ctx.fillRect(0, y0 + 17, barW, 1);
          ctx.fillStyle = '#529ae1'; ctx.fillRect(0, y0 + 18, barW, 6);
          ctx.fillStyle = '#0d5399'; ctx.fillRect(0, y0 + 24, barW, 1);
          this.drawShadowText(ctx, 'Loading...', this.w >> 1, y0 - 8, '#529ae1');
          if (this.bobbySprites[1]) ctx.drawImage(this.bobbySprites[1], this.loadFrame * 18, 0, 18, 25, barW, y0, 18, 25);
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
        case 5:
          this.drawPlayfield(ctx);
          this.drawBobby(ctx);
          if (this.img.flake) {
            for (let i = 0; i < 5; i++) ctx.drawImage(this.img.flake, this.flakeX[i], this.flakeY[i]);
          }
          if (this.showHud) this.drawHud(ctx);
          if (this.bc === 5) this.drawShadowText(ctx, 'Paused', this.w >> 1, this.h >> 1);
          else if (this.showLevelBanner) {
            const label = this.customLevel ? (this.customLevel.title || 'Custom Level') : `Level ${this.levelNum}`;
            this.drawShadowText(ctx, label, this.w >> 1, this.h >> 1);
            if (performance.now() - this.levelStartMs > 2200) this.showLevelBanner = false;
          }
          break;
        case 6:
          this.drawPlayfield(ctx); this.drawBlend(ctx); this.drawMenu(ctx);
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
            this.drawShadowText(ctx, 'New Best Time!', this.w >> 1, (this.h >> 1) - 14, '#529ae1');
            this.drawShadowText(ctx, 'Time: ' + this.formatPackedTime(this.levelTimePacked), this.w >> 1, (this.h >> 1) + 12, '#529ae1');
          }
          break;
        case 8:
        case 10: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          const perLevel = (this.bc === 8);
          const list = perLevel ? this.bestTimes : this.top10;
          ctx.font = `bold ${this.fontPx}px monospace`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#529ae1';
          const count = Math.min(this.visLines, this.scoreRows);
          let y = (this.h - count * this.lineH) >> 1;
          for (let i = 0; i < count; i++) {
            const row = this.scoreScroll + i, idx = row >> 1;
            const rec = list[idx] || { level: 0, packed: 0, steps: 0, name: 'FDG   ' };
            if ((row & 1) === 0) {
              const num = perLevel ? (idx + 1) : rec.level;
              ctx.fillText(`${num < 10 ? '0' + num : num} ${rec.packed ? this.formatPackedTime(rec.packed) : '00:00:00'} ${rec.packed ? (rec.name || 'FDG   ') : 'FDG   '}`, 12, y);
            } else {
              ctx.fillText(`   ${this.tr('Steps: ')}${rec.packed ? rec.steps : 0}`, 12, y);
            }
            y += this.lineH;
          }
          this.drawWinterFrame(ctx);
          break;
        }
        case 9:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawShadowText(ctx, 'New Highscore!', this.w >> 1, (this.h >> 1) - 20, '#529ae1');
          this.drawShadowText(ctx, 'Time: ' + this.formatPackedTime(this.totalTimePacked), this.w >> 1, this.h >> 1, '#529ae1');
          this.drawShadowText(ctx, 'Steps: ' + this.totalSteps, this.w >> 1, (this.h >> 1) + 20, '#529ae1');
          break;
        case 11:
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.end) ctx.drawImage(this.img.end, (this.w - this.img.end.width) >> 1, this.h - this.img.end.height);
          break;
        case 12:
        case 13: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawWinterFrame(ctx);
          let topY = 14;
          if (this.bc === 13) {
            const icons = HELP_ICONS[this.helpIdx].filter((v) => v !== -1);
            let ix = (this.w - icons.length * 18) >> 1;
            for (const tid of icons) { this.drawTileAt(ctx, tid, 0, ix, 8); ix += 18; }
            if (this.helpIdx > 0 && this.img.arrowL) ctx.drawImage(this.img.arrowL, 8, 12);
            if (this.helpIdx < 10 && this.img.arrowR) ctx.drawImage(this.img.arrowR, this.w - 8 - this.img.arrowR.width, 12);
            topY = 32;
          }
          ctx.font = `bold ${this.fontPx}px Tahoma, Arial, sans-serif`;
          ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#ffffff';
          const maxL = this.bc === 13 ? this.visLines - 1 : this.visLines;
          for (let i = 0; i < maxL && this.textScroll + i < this.textLines.length; i++) {
            ctx.fillText(this.textLines[this.textScroll + i], 9, topY + i * this.lineH);
          }
          if (this.textScroll > 0 && this.img.arrowU) ctx.drawImage(this.img.arrowU, (this.w - this.img.arrowU.width) >> 1, topY - 8);
          if (this.textScroll + maxL < this.textLines.length && this.img.arrowD) ctx.drawImage(this.img.arrowD, (this.w - this.img.arrowD.width) >> 1, this.h - 12);
          break;
        }
        case 14:
        case 15:
          if (this.bc === 14) this.drawPlayfield(ctx);
          else { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h); if (this.img.title) window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { fullscreen: true }); }
          this.drawBlend(ctx);
          this.drawShadowText(ctx, 'Are you sure you', this.w >> 1, (this.h >> 1) - 10);
          this.drawShadowText(ctx, this.bc === 14 ? 'want to exit?' : 'want to quit?', this.w >> 1, (this.h >> 1) + 10);
          break;
        case 16: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawWinterFrame(ctx);
          const cols = Math.max(7, Math.floor((this.w - 16) / 14));
          const ox = (this.w - cols * 14) >> 1, oy = 56;
          this.drawShadowText(ctx, 'Name: ' + this.playerName.padEnd(6, '_'), this.w >> 1, 24, '#529ae1');
          ctx.font = `bold ${this.fontPx}px monospace`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          for (let idx = 0; idx < 37; idx++) {
            const cx = idx % cols, cy = Math.floor(idx / cols);
            const ch = idx < 26 ? String.fromCharCode(65 + idx) : idx === 26 ? '_' : String.fromCharCode(48 + idx - 27);
            ctx.fillStyle = (cx === this.nameGridX && cy === this.nameGridY) ? (this.nameBlink < 4 ? '#ffffff' : '#0d5399') : '#529ae1';
            ctx.fillText(ch, ox + cx * 14 + 7, oy + cy * 16);
          }
          this.drawShadowText(ctx, 'Type on keyboard or Enter', this.w >> 1, this.h - 18, '#aaaaaa');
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
      if (this.bc === 16) {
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
      if (this.bc === 2 || this.bc === 7 || this.bc === 9 || this.bc === 11 || this.bc === 14 || this.bc === 15) {
        this.inSoftLeft = true; return;
      }
      if (this.bc === 3 || this.bc === 6) {
        const cmg = window.BobbyStdCamMod && window.BobbyStdCamMod.getMenuGeometry(this);
        const count = cmg ? cmg.count : Math.min(this.visLines, this.menuItems.length);
        const rowH = cmg ? cmg.rowH : this.lineH;
        const startY = cmg ? cmg.topY : ((this.h - count * this.lineH) >> 1);
        const row = Math.floor((ly - startY) / rowH);
        if (row >= 0 && row < count) { this.menuSel = this.menuTop + row; this.inSoftLeft = true; }
        return;
      }
      if (this.bc === 4) {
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

  return { create(canvas, pack, options) { return new Bobby2Instance(canvas, pack, options); } };
})();
