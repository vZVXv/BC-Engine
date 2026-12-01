// Bobby Carrot 4: Flower Power (FDG) — Faithful Web Engine Port from Bobby_4.java / a_4.java
// Features: 24x24 Tileset (ts.png), 5 Main Episodes + 2 Bonus Episodes (00..06.dat), Shop & Minigame (99.dat),
// Flower Planting & Blooming, Lawnmower + Grass Cutting + Turbo Crate Smashing, Rafts, River Currents,
// Color Gates & Switches, Seed Radar, Turbo Shoes, Alt Music, Butterfly, Checkered Wipes, Custom JSON & Mod Hooks
window.Bobby4Engine = (function () {
  const SAVE_KEY = 'bobby4_rms_data';
  const UPGRADE_COSTS = [10, 20, 50, 20, 15]; // radar, music2, turboShoes, bonusEp, puzzlePiece
  const CHEAT_SEQ = [49, 51, 55, 57]; // 1-3-7-9
  const EASE_CURVE = [0, 0, 1, 3, 5, 8, 12, 17, 23, 31, 41, 53, 70, 91, 118, 153, 198, 256, 256];
  const PUZZLE_MAP = [0, 1, 2, -1, 6, 3, 5, 4, -2];
  const HELP_STR_IDS = [48, 47, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62];
  const HELP_ICONS = [
    [], [], [86], [12], [95], [78], [70], [74, 75, 76, 77], [40],
    [21, 22, 23, 80], [64, 65], [42, 43, 44, 46], [66, 67], [103], [33, 34, 35, 36], [68, 69]
  ];

  const FALLBACK_STRINGS = [
    'EPISODE 1', 'EPISODE 2', 'EPISODE 3', 'EPISODE 4', 'EPISODE 5', 'BONUS 1', 'BONUS 2',
    'NEW GAME', 'CONTINUE', 'ON', 'OFF', 'SOUND: ', 'LANGUAGE', 'HELP', 'ABOUT',
    'EXIT LEVEL', 'QUIT GAME', 'SHOP', 'GALLERY', 'LEAVE SHOP', 'LEAVE GAME', 'RESTART',
    'MENU', 'BACK', 'OK', 'CONTINUE', 'YES', 'NO', 'PAUSED', 'LOADING...',
    'LEVEL ', 'CLEARED!', 'TIME: ', 'STEPS: ', 'COINS: ', 'TOTAL: ', '/',
    'STORY', 'CONTROLS', 'ERROR!', 'BOBBY CARROT 4: FLOWER POWER#(C) FDG#BC ENGINE V5.24',
    'EPISODE COMPLETE!', 'PRESS ANY KEY', 'EXIT LEVEL?', 'QUIT GAME?', 'PLAY BONUS GAME?',
    'ENABLE SOUND?', 'USE WASD OR ARROWS TO MOVE.#SPACE FOR OVERVIEW.#R FOR RESTART.',
    'PLANT FLOWERS ON ALL BEDS TO OPEN THE EXIT!',
    'FLOWER BED: STEP ACROSS TO PLANT A FLOWER.',
    'HIDDEN BED: MOW TALL GRASS TO REVEAL IT.',
    'EXIT: STEP HERE AFTER PLANTING ALL FLOWERS.',
    'MOWER KEY: NEEDED TO DRIVE THE LAWNMOWER.',
    'PARKING: PARK THE LAWNMOWER HERE TO DISMOUNT.',
    'TURBO PAD: BOOSTS SPEED AND SMASHES CRATES!',
    'CRATE: SMASH WITH TURBO LAWNMOWER!',
    'GATES & SWITCHES: TOGGLE COLORED GATES.',
    'TRAP: ARMS AFTER YOU LEAVE IT.',
    'ROTARY STONE: TURNS 90 DEGREES AFTER CROSSING.',
    'ROTARY SWITCH: TURNS ALL ROTARY STONES.',
    'RAFT: GLIDES ACROSS WATER.',
    'CURRENT: PUSHES RAFTS IN ARROW DIRECTION.',
    'CURRENT SWITCH: REVERSES WATER CURRENTS.',
    'PRESS ANY KEY', 'EPISODE LOCKED!',
    'COIN RADAR ', 'ALT MUSIC ', 'TURBO SHOES ', 'BONUS EPISODE ', 'PUZZLE PIECE ',
    '10 COINS#', '20 COINS#', '50 COINS#', '20 COINS#', '15 COINS#',
    'NOT ENOUGH COINS!', 'BUY THIS ITEM?', 'COINS: ', '#', 'MINIGAME',
    'PLAY FOR 3 COINS? YOU HAVE ', '#', 'PLAY AGAIN? YOU HAVE ', '#',
    'CHOOSE A BOX!', 'NEED 3 COINS!', 'EMPTY!', 'YOU WON 3 COINS!', 'YOU LOST 3 COINS!'
  ];

  function readDatStrings(uint8) {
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
    } catch (e) { return null; }
  }

  function fontGlyphInfo(ch) {
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) return { idx: code - 48, accent: -1 };
    if (code >= 65 && code <= 90) return { idx: 10 + (code - 65), accent: -1 };
    switch (ch) {
      case '.': return { idx: 36, accent: -1 };
      case ',': return { idx: 37, accent: -1 };
      case '-': return { idx: 38, accent: -1 };
      case ':': return { idx: 39, accent: -1 };
      case '!': return { idx: 40, accent: -1 };
      case '?': return { idx: 41, accent: -1 };
      case '*': return { idx: 42, accent: -1 };
      case "'": return { idx: 43, accent: -1 };
      case '\u00a9': return { idx: 44, accent: -1 };
      case '@': return { idx: 45, accent: -1 };
      case '\u00c0': return { idx: 46, accent: 0 };
      case '\u00c1': return { idx: 46, accent: 4 };
      case '\u00c2': return { idx: 46, accent: 2 };
      case '\u00c3': return { idx: 46, accent: 3 };
      case '\u00c4': return { idx: 46, accent: 1 };
      case '\u00c7': return { idx: 12, accent: 5 };
      case '\u00c8': return { idx: 47, accent: 0 };
      case '\u00c9': return { idx: 47, accent: 4 };
      case '\u00ca': return { idx: 47, accent: 2 };
      case '\u00cb': return { idx: 47, accent: 1 };
      case '\u00cc': return { idx: 48, accent: 0 };
      case '\u00cd': return { idx: 48, accent: 4 };
      case '\u00ce': return { idx: 48, accent: 2 };
      case '\u00cf': return { idx: 48, accent: 1 };
      case '\u00d1': return { idx: 51, accent: 3 };
      case '\u00d2': return { idx: 49, accent: 0 };
      case '\u00d3': return { idx: 49, accent: 4 };
      case '\u00d4': return { idx: 49, accent: 2 };
      case '\u00d5': return { idx: 49, accent: 3 };
      case '\u00d6': return { idx: 49, accent: 1 };
      case '\u00d9': return { idx: 50, accent: 0 };
      case '\u00da': return { idx: 50, accent: 4 };
      case '\u00db': return { idx: 50, accent: 2 };
      case '\u00dc': return { idx: 50, accent: 1 };
      default: return null;
    }
  }

  class Bobby4Instance {
    constructor(canvas, pack, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.ctx.imageSmoothingEnabled = false;
      this.pack = pack;
      this.gameId = pack.gameId || 'b4';
      this.onSoftkeysChange = options.onSoftkeysChange || (() => {});
      this.onExit = options.onExit || (() => {});
      this.onCustomComplete = options.onCustomComplete || null;
      this.customLevel = options.customLevel || null;
      this.startLevel = options.startLevel || null;
      this.replayMode = !!options.replayMode;

      this.renderScale = Math.max(1, Math.min(12, Math.round(options.renderScale || 1)));
      this.w = options.logicalW || Math.round((canvas.width || 384) / this.renderScale);
      this.h = options.logicalH || Math.round((canvas.height || 384) / this.renderScale);
      this.ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);
      this.viewH = this.h - 15; // k (leaves bottom softkey bar)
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
      this.anyKey = false;

      // Cheat (1-3-7-9, then *#)
      this.cheatPos = 0;
      this.cheatUnlocked = false;
      this.cheatEnabled = false;
      this.cheatStar = false;

      // State Machine (l = 0..12)
      this.state = 11;
      this.running = false;
      this.rafId = 0;
      this.lastTs = 0;
      this.accum = 0;
      this.logoPhase = -1;
      this.logoBright = 0;
      this.logoHold = 0;

      // Wipe transition
      this.wipeMode = 0; // 0=none, 1=open, 2=close
      this.wipeVal = 0;
      this.wipeStepToggle = true;

      // Persistent Save
      this.soundOn = true;
      this.langCode = 'EN';
      this.availLangs = [];
      this.strings = FALLBACK_STRINGS.slice();
      this.epLevel = [0, -1, -1, -1, -1, 0, 0]; // o[0..6]
      this.epCleared = [false, false, false, false, false, false, false]; // p[0..6]
      this.ownRadar = false;  this.useRadar = false;
      this.ownShoes = false;  this.useShoes = false;
      this.ownMusic2 = false; this.useMusic2 = false;
      this.coins = 0;         // x
      this.collectedCoins = {}; // lvKey -> ['x,y', ...]
      this.runCollectedCoins = [];
      this.boughtBonusEps = 0; // y
      this.boughtPuzzles = 0;  // z

      // Grid & Overlays (24x24 tiles!)
      this.cols = 16;
      this.rows = 16;
      this.grid = [];     // by
      this.overlays = []; // bz (1=stone, 2=golden seed, 3=mower)
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;

      // Smooth Camera
      this.camX = 0; this.camY = 0;
      this.tgtCamX = 0; this.tgtCamY = 0;
      this.velCamX = 0; this.velCamY = 0;
      this.decCamX = 0; this.decCamY = 0;
      this.maxCamX = 0; this.maxCamY = 0;
      this.camSnap = false;
      this.shakeTicks = 0;

      // Dynamic Entities
      this.rafts = [];     // { x, y, dir, rem }
      this.bloomers = [];  // { x, y, timer }

      // Bobby Entity
      this.tileX = 0; this.tileY = 0;
      this.px = 0; this.py = 0;
      this.dir = 6; this.prevDir = 3;
      this.moveRem = 0;
      this.frame = 9;
      this.animFwd = false;
      this.animSkip = false;
      this.idleTicks = 0;
      this.oddTick = false;
      this.stepTriggered = false;
      this.hasMowerKey = false; // aw
      this.onMower = false;     // az
      this.mowerAction = 0;     // ar: 1=board, 2=dismount
      this.cuttingGrass = false; // aA
      this.fastShoes = false;    // aB
      this.turboLeft = 0;        // ap
      this.mowAnim = 0;          // ai
      this.mowerWarn = 0;        // af
      this.mowerWarnTick = 0;    // ag
      this.pushRaft = false;     // ax
      this.raftIdx = -1;         // ae
      this.onRaftVisual = false; // ay
      this.pendTrapX = -1; this.pendTrapY = -1;
      this.pendRotX = -1;  this.pendRotY = -1;
      this.pendFlwX = -1;  this.pendFlwY = -1;

      // Ambient Butterfly & Radar Sparkle
      this.bfX = 0; this.bfY = 0;
      this.bfTgtX = 0; this.bfTgtY = 0;
      this.bfFrame = 0; this.bfUp = true;
      this.radarX = -1; this.radarY = -1; this.radarTimer = 0;

      // Level & Episode State
      this.epIdx = 0;      // bb (0..6, or 99 for shop/minigame)
      this.levelNum = 1;   // ba
      this.retEp = 0; this.retLv = 1;
      this.flowersLeft = 0; // bB
      this.steps = 0;       // be
      this.seedsGot = 0;
      this.runCollectedCoins = [];    // bf
      this.seedsTotal = 0;  // bg
      this.levelStartMs = 0;
      this.pausedAccumMs = 0;
      this.timerPaused = true;
      this.exitFrame = 0;
      this.tideFrame = 0;
      this.animCnt = 0;
      this.gambleArmed = false; // S
      this.gamblePlayed = false; // T

      // UI / Menus / Dialogs
      this.menuOpen = false;  // ck
      this.menuBtnShow = false; // cl
      this.paused = false;    // ci
      this.overview = false;  // cj
      this.menuKind = 0;      // co (0=main, 1=ingame, 2=lang, 3=episodes)
      this.menuSub = -1;      // ct
      this.menuItems = [];
      this.menuCodes = [];
      this.menuSel = 0;
      this.menuTop = 0;
      this.visMenuRows = 6;
      this.menuBoxW = 160;
      this.menuTopY = 40;
      this.bannerTicks = 0;
      this.bannerText = '';
      this.bannerPos = 1;
      this.easePhase = 0; // cf (0=idle, 1=in, 2=out)
      this.easeStep = 0;
      this.easeCb = -1;
      this.titleBlink = 0; this.titleShowPress = true;

      // Dialog / Text / Help / Cleared / End Puzzle
      this.dlgAction = -1;
      this.dlgText = '';
      this.dlgLeft = null;
      this.dlgRight = null;
      this.dlgScroll = 0;
      this.dlgLines = [];
      this.confirmKind = 0;
      this.textReturnState = 4;
      this.textReturnMenu = false;
      this.helpIdx = 0;
      this.clearedLines = [];
      this.endKind = 0;
      this.endBlinkPiece = 99;
      this.endBlinkTicks = 0;
      this.endBlinkOn = true;

      this.img = {};
      this.bobbySprites = new Array(8).fill(null);
      this.currentMidi = null;
    }

    getImg(name) { return window.BobbyVault.getImageWithMods(this.pack, name); }
    getFile(name) { return window.BobbyVault.getFileWithMods(this.pack, name); }
    str(idx) {
      const base = (this.strings && this.strings[idx] != null) ? this.strings[idx] : (FALLBACK_STRINGS[idx] || '');
      return window.BobbyMods.emit('onTranslateString', this.gameId, this, base, idx);
    }

    discoverLanguages() {
      const candidates = [
        { code: 'DE', label: 'DEUTSCH', flag: 0 },
        { code: 'EN', label: 'ENGLISH', flag: 1 },
        { code: 'FR', label: 'FRANCAIS', flag: 2 },
        { code: 'IT', label: 'ITALIANO', flag: 3 },
        { code: 'SP', label: 'ESPANOL', flag: 4 },
        { code: 'PG', label: 'PORTUGUES', flag: 5 }
      ];
      this.availLangs = candidates.filter((c) => !!this.getFile(`${c.code}.dat`));
      if (this.availLangs.length === 0) this.availLangs = [candidates[1]];
      if (!this.availLangs.some((c) => c.code === this.langCode)) {
        this.langCode = this.availLangs[0].code;
      }
    }

    loadLanguage(code) {
      const data = this.getFile(`${code}.dat`) || this.getFile('EN.dat');
      const parsed = readDatStrings(data);
      this.strings = parsed ? parsed : FALLBACK_STRINGS.slice();
    }

    playTrack(name, loop) {
      if (!this.soundOn) return;
      if (loop && this.currentMidi === name && window.BobbyAudio.isMidiPlaying()) return;
      this.currentMidi = loop ? name : null;
      window.BobbyAudio.playMidi(name, loop);
    }

    stopTrack() {
      this.currentMidi = null;
      window.BobbyAudio.stopMidi();
    }

    setResolution(w, h, renderScale) {
      this.w = Math.max(176, w | 0);
      this.h = Math.max(176, h | 0);
      this.viewH = this.h - 15;
      if (renderScale != null) this.renderScale = Math.max(1, Math.min(12, Math.round(renderScale)));
      const rs = this.renderScale || 1;
      this.canvas.width = this.w * rs;
      this.canvas.height = this.h * rs;
      this.ctx.setTransform(rs, 0, 0, rs, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      this.visMenuRows = Math.max(4, Math.floor((this.viewH - 20) / 19));
      if (this.menuOpen && this.menuItems) {
        this.menuTopY = (this.viewH - Math.min(this.visMenuRows, this.menuItems.length) * 19) >> 1;
      }
      this.recalcCameraBounds();
      if (this.state === 1) { this.updateCameraTarget(); this.camX = this.tgtCamX; this.camY = this.tgtCamY; }
      this.render();
    }

    setSpeed(mult) { this.speed = Math.max(0.5, Math.min(3, mult || 1)); }

    setSoftkeys(left, right) {
      if (this.leftCmd === left && this.rightCmd === right) return;
      this.leftCmd = left; this.rightCmd = right;
      this.onSoftkeysChange(left, right);
    }

    async start() {
      window.BobbyAudio.reset();
      for (const [normPath, data] of this.pack.files.entries()) {
        if (normPath.endsWith('.mid') || normPath.endsWith('.wav')) {
          await window.BobbyAudio.registerFile(normPath, this.getFile(normPath) || data);
        }
      }

      this.loadAssets();
      this.discoverLanguages();
      this.loadPersistentData();
      this.loadLanguage(this.langCode);
      this.visMenuRows = Math.max(4, Math.floor((this.viewH - 20) / 19));
      window.BobbyMods.emit('onInit', this.gameId, this);

      if (this.customLevel) {
        this.startCustomLevel(this.customLevel);
      } else if (this.startLevel) {
        this.customLevel = null;
        this.epIdx = (this.startLevel.epIdx != null) ? (this.startLevel.epIdx | 0) : 0;
        this.levelNum = Math.max(1, this.startLevel.level | 0);
        this.initPlayLevel();
        this.state = 1;
        this.menuBtnShow = true;
      } else {
        this.enterTitle();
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
        const stepMs = 31 / this.speed;
        this.accum += dt;
        let n = 0;
        while (this.accum >= stepMs && n < 4) {
          this.accum -= stepMs; n++;
          this.tick();
        }
        this.render();
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      this.stopTrack();
    }

    loadAssets() {
      this.img.font = this.getImg('font.png');
      this.img.title = this.getImg('title.png');
      this.img.end = this.getImg('end.png');
      this.img.numbers = this.getImg('numbers.png');
      this.img.arrows = this.getImg('arrows.png');
      this.img.misc = this.getImg('misc.png');
      this.img.ts = this.getImg('ts.png') || this.getImg('tileset.png');
      this.img.ta = this.getImg('ta.png');
      this.img.mow = this.getImg('mow.png');
      this.img.hud = this.getImg('hud.png');
      this.img.bf = this.getImg('bf.png');
      for (let i = 0; i < 8; i++) this.bobbySprites[i] = this.getImg(`b${i}.png`);
    }

    // ---- Persistence ----
    loadPersistentData() {
      try {
        const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
        if (!raw) return;
        if (typeof raw.soundOn === 'boolean') this.soundOn = raw.soundOn;
        if (raw.langCode) this.langCode = raw.langCode;
        if (Array.isArray(raw.epLevel)) this.epLevel = raw.epLevel;
        if (Array.isArray(raw.epCleared)) this.epCleared = raw.epCleared;
        this.ownRadar = !!raw.ownRadar; this.useRadar = !!raw.useRadar;
        this.ownShoes = !!raw.ownShoes; this.useShoes = !!raw.useShoes;
        this.ownMusic2 = !!raw.ownMusic2; this.useMusic2 = !!raw.useMusic2;
        this.coins = raw.coins | 0;
        this.boughtBonusEps = raw.boughtBonusEps | 0;
        this.boughtPuzzles = raw.boughtPuzzles | 0;
        if (raw.collectedCoins && typeof raw.collectedCoins === 'object') this.collectedCoins = raw.collectedCoins;
      } catch (e) {}
    }

    savePersistentData() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({
          soundOn: this.soundOn, langCode: this.langCode,
          epLevel: this.epLevel, epCleared: this.epCleared,
          ownRadar: this.ownRadar, useRadar: this.useRadar,
          ownShoes: this.ownShoes, useShoes: this.useShoes,
          ownMusic2: this.ownMusic2, useMusic2: this.useMusic2,
          coins: this.coins, boughtBonusEps: this.boughtBonusEps, boughtPuzzles: this.boughtPuzzles,
          collectedCoins: this.collectedCoins
        }));
      } catch (e) {}
    }

    // ---- Level Loading (Variable-Size .dat + Custom JSON) ----
    recalcCameraBounds() {
      this.maxCamX = Math.max(0, this.cols * 24 - this.w);
      this.maxCamY = Math.max(0, this.rows * 24 - this.h);
    }

    loadDatLevel(ep, lvlNum) {
      const fname = (ep < 10 ? '0' : '') + ep + '.dat';
      const data = this.getFile(fname);
      if (!data) throw new Error(`Файл ${fname} не найден в .jar Bobby Carrot 4`);
      const parsedList = window.BobbyVault.parseBc4DatFile(data);
      const lv = parsedList[lvlNum - 1];
      if (!lv) throw new Error(`Уровень ${lvlNum} не найден в ${fname}`);

      this.cols = lv.width;
      this.rows = lv.height;
      this.grid = Array.from({ length: this.rows }, (_, y) => Int8Array.from(lv.tiles[y]));
      this.overlays = Array.from({ length: this.rows }, () => new Int8Array(this.cols));
      this.seedsTotal = 0;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const tid = this.grid[y][x];
          if (tid === 100) { this.grid[y][x] = 96; this.overlays[y][x] = 3; }
          else if (tid === 101) { this.grid[y][x] = 96; this.overlays[y][x] = 2; this.seedsTotal++; }
          else if (tid === 102) { this.grid[y][x] = 96; this.overlays[y][x] = 1; }
        }
      }
      const lvKey = (!this.replayMode && ep !== 99) ? `${ep}-${lvlNum}` : null;
      const prevSet = new Set((lvKey && Array.isArray(this.collectedCoins[lvKey])) ? this.collectedCoins[lvKey] : []);
      for (const [k, ot] of Object.entries(lv.overlays || {})) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy >= 0 && oy < this.rows && ox >= 0 && ox < this.cols) {
          if (ot === 2) {
            this.seedsTotal++;
            if (!prevSet.has(`${ox},${oy}`)) this.overlays[oy][ox] = 2;
          } else {
            this.overlays[oy][ox] = ot;
          }
        }
      }
      if (prevSet.size > 0) {
        for (let y = 0; y < this.rows; y++) {
          for (let x = 0; x < this.cols; x++) {
            if (this.overlays[y][x] === 2 && prevSet.has(`${x},${y}`)) this.overlays[y][x] = 0;
          }
        }
      }
      this.rafts = (lv.rafts || []).map((r) => ({ x: r.x * 24, y: r.y * 24, dir: 4, rem: 0 }));
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, { custom: false, ep, lvlNum, grid: this.grid });
    }

    startCustomLevel(lvl) {
      this.customLevel = lvl;
      this.epIdx = 0;
      this.levelNum = 1;
      this.initPlayLevel();
      this.state = 1;
      this.menuBtnShow = true;
    }

    loadCustomGrid(lvl) {
      const w = Math.max(8, Math.min(48, lvl.width || (lvl.tiles && lvl.tiles[0] ? lvl.tiles[0].length : 16)));
      const h = Math.max(8, Math.min(48, lvl.height || (lvl.tiles ? lvl.tiles.length : 16)));
      this.cols = w; this.rows = h;
      this.grid = Array.from({ length: h }, () => new Int8Array(w));
      this.overlays = Array.from({ length: h }, () => new Int8Array(w));
      this.rafts = Array.isArray(lvl.rafts) ? lvl.rafts.map((r) => ({ x: r.x * 24, y: r.y * 24, dir: 4, rem: 0 })) : [];
      this.seedsTotal = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let tid = (lvl.tiles && lvl.tiles[y] && lvl.tiles[y][x] != null) ? (lvl.tiles[y][x] | 0) : 0;
          // Editor convenience tiles 100..103 convert seamlessly to BC4 objects!
          if (tid === 100) { this.grid[y][x] = 96; this.overlays[y][x] = 3; }
          else if (tid === 101) { this.grid[y][x] = 96; this.overlays[y][x] = 2; this.seedsTotal++; }
          else if (tid === 102) { this.grid[y][x] = 96; this.overlays[y][x] = 1; }
          else if (tid === 103) { this.grid[y][x] = 32; this.rafts.push({ x: x * 24, y: y * 24, dir: 4, rem: 0 }); }
          else this.grid[y][x] = tid;
        }
      }
      if (lvl.overlays) {
        for (const [k, ot] of Object.entries(lvl.overlays)) {
          const [oy, ox] = k.split(',').map(Number);
          if (oy >= 0 && oy < h && ox >= 0 && ox < w) {
            this.overlays[oy][ox] = ot;
            if (ot === 2) this.seedsTotal++;
          }
        }
      }
      this.visualOverrides = lvl.visualOverrides || null;
      this.tilesetSource = lvl.tilesetSource || this.gameId;
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, { custom: true, level: lvl, grid: this.grid });
    }

    scanLevelObjects() {
      const shopStock = this.epIdx === 99
        ? [this.ownRadar ? 0 : 1, this.ownMusic2 ? 0 : 1, this.ownShoes ? 0 : 1, Math.max(0, 2 - this.boughtBonusEps), Math.max(0, 2 - this.boughtPuzzles)]
        : [0, 0, 0, 0, 0];

      this.flowersLeft = 0;
      this.bloomers = [];
      let foundStart = false;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const b = this.grid[y][x];
          if (b === 94) {
            this.tileX = x; this.tileY = y;
            this.px = x * 24; this.py = y * 24;
            foundStart = true;
          } else if (b === 86 || b === 12) {
            this.flowersLeft++;
          } else if (this.epIdx === 99 && b >= 88 && b <= 92) {
            const si = b - 88;
            if (shopStock[si] > 0) shopStock[si]--;
            else this.grid[y][x] = 93; // already bought!
          }
        }
      }
      if (!foundStart) { this.tileX = 1; this.tileY = 1; this.px = 24; this.py = 24; }
    }

    initPlayLevel() {
      this.cheatUnlocked = false;
      this.startWipe(true);
      if (this.customLevel) this.loadCustomGrid(this.customLevel);
      else this.loadDatLevel(this.epIdx, this.levelNum);
      this.scanLevelObjects();

      const mapPxW = this.cols * 24, mapPxH = this.rows * 24;
      this.bfTgtX = Math.random() < 0.5 ? -16 : mapPxW;
      this.bfTgtY = Math.floor(Math.random() * Math.max(1, mapPxH - 16));
      this.bfX = this.bfTgtX << 4;
      this.bfY = this.bfTgtY << 4;
      this.radarX = -1;

      this.steps = 0;
      this.seedsGot = 0;
      this.runCollectedCoins = [];
      this.timerPaused = true;
      this.pausedAccumMs = 0;
      this.exitFrame = 0; this.tideFrame = 0; this.animCnt = 0;
      this.paused = false;
      this.moveRem = 0;
      this.dir = 6; this.animFwd = false; this.animSkip = false; this.frame = 9;
      this.stepTriggered = false;
      this.pushRaft = false; this.raftIdx = -1; this.onRaftVisual = false;
      this.hasMowerKey = false; this.onMower = false; this.mowerAction = 0;
      this.cuttingGrass = false; this.fastShoes = false; this.turboLeft = 0;
      this.shakeTicks = 0; this.mowerWarn = 0; this.idleTicks = 0;
      this.pendTrapX = -1; this.pendRotX = -1; this.pendFlwX = -1;
      this.overview = false; this.camSnap = false;
      this.updateCameraTarget();
      this.camX = this.tgtCamX; this.camY = this.tgtCamY;

      const label = this.customLevel ? (this.customLevel.title || 'CUSTOM LEVEL')
        : (this.epIdx !== 99 ? `${this.str(30)}${this.epIdx + 1}-${this.levelNum}` : this.str(this.levelNum === 1 ? 17 : 79));
      this.bannerTicks = 75; this.bannerText = label; this.bannerPos = 1;

      if (this.epIdx !== 99) this.playTrack(this.useMusic2 ? 'ingame2.mid' : 'ingame1.mid', true);
      else this.playTrack('end.mid', true);

      this.oddTick = false;
      this.menuBtnShow = true;
      this.setSoftkeys(this.str(22), null);
      if (window.BobbyReplays && this.epIdx !== 99) {
        const epLbl = this.epIdx < 5 ? `Эпизод ${this.epIdx + 1}` : `Бонус ${this.epIdx - 4}`;
        window.BobbyReplays.onLevelStart(this, {
          custom: !!this.customLevel,
          gameId: this.gameId,
          levelKey: `b4:ep${this.epIdx + 1}:${this.levelNum}`,
          levelLabel: `${epLbl} · Ур. ${this.levelNum}`,
          startSpec: { epIdx: this.epIdx, level: this.levelNum }
        });
      }
    }

    // ---- Camera & Wipe ----
    startWipe(opening) { this.wipeVal = 0; this.wipeMode = opening ? 1 : 2; this.wipeStepToggle = true; }

    updateCameraTarget() {
      this.tgtCamX = Math.max(0, Math.min(this.maxCamX, (this.px + 12) - (this.w >> 1)));
      this.tgtCamY = Math.max(0, Math.min(this.maxCamY, (this.py + 12) - (this.h >> 1)));
    }

    stepSmoothCamera() {
      const dx = this.tgtCamX - this.camX, dy = this.tgtCamY - this.camY;
      const adx = Math.abs(dx), ady = Math.abs(dy);
      const maxV = (this.camSnap || this.overview) ? 12 : 4;
      if (adx === 0) { this.velCamX = 0; this.decCamX = 0; }
      else if (adx > this.decCamX + this.velCamX) { if (this.velCamX < maxV) { this.velCamX++; this.decCamX += this.velCamX; } }
      else if (adx < this.decCamX + this.velCamX && this.velCamX > 1) { this.decCamX -= this.velCamX; this.velCamX--; }
      if (ady === 0) { this.velCamY = 0; this.decCamY = 0; }
      else if (ady > this.decCamY + this.velCamY) { if (this.velCamY < maxV) { this.velCamY++; this.decCamY += this.velCamY; } }
      else if (ady < this.decCamY + this.velCamY && this.velCamY > 1) { this.decCamY -= this.velCamY; this.velCamY--; }

      const sx = Math.min(adx, this.velCamX), sy = Math.min(ady, this.velCamY);
      this.camX += dx >= 0 ? sx : -sx;
      this.camY += dy >= 0 ? sy : -sy;
      if (this.camSnap && this.camX === this.tgtCamX && this.camY === this.tgtCamY) this.camSnap = false;
    }

    // ---- Mechanics (1-to-1 with a_4.java) ----
    overlap24(x1, y1, x2, y2) { return (y1 + 23) >= y2 && y1 <= (y2 + 23) && (x1 + 23) >= x2 && x1 <= (x2 + 23); }

    raftBlocked(px, py, selfIdx, dir) {
      for (let i = 0; i < this.rafts.length; i++) {
        if (i === selfIdx) continue;
        const r = this.rafts[i];
        if (selfIdx === -1) {
          let rx = r.x, ry = r.y;
          if (r.dir === 0) rx -= r.rem; else if (r.dir === 1) rx += r.rem;
          else if (r.dir === 2) ry -= r.rem; else if (r.dir === 3) ry += r.rem;
          if (this.overlap24(px, py, rx, ry)) return true;
        } else if (r.dir !== dir && this.overlap24(px, py, r.x, r.y)) return true;
      }
      return false;
    }

    canRaftEnter(tx, ty, dir) {
      if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return false;
      const b = this.grid[ty][tx];
      if (b < 32 || b > 36) return false;
      if (b === 33 && dir === 2) return false;
      if (b === 34 && dir === 3) return false;
      if (b === 35 && dir === 0) return false;
      if (b === 36 && dir === 1) return false;
      return true;
    }

    findIdleRaft(tx, ty) {
      const rx = tx * 24, ry = ty * 24;
      for (let i = 0; i < this.rafts.length; i++) {
        const r = this.rafts[i];
        if (r.dir === 4 && r.x === rx && r.y === ry) { this.pushRaft = true; this.raftIdx = i; return true; }
      }
      return false;
    }

    tickRafts() {
      const step = this.oddTick ? 1 : 2;
      for (let i = 0; i < this.rafts.length; i++) {
        const r = this.rafts[i];
        if (r.rem > 0) {
          let dx = 0, dy = 0;
          if (r.dir === 0) dx = -step; else if (r.dir === 1) dx = step;
          else if (r.dir === 2) dy = -step; else if (r.dir === 3) dy = step;
          r.x += dx; r.y += dy;
          if (this.raftIdx === i) {
            this.px += dx; this.py += dy;
            this.tileX = Math.floor(this.px / 24);
            this.tileY = Math.floor(this.py / 24);
          }
          r.rem -= step;
        }
        if (r.rem <= 0) {
          const tx = Math.floor(r.x / 24), ty = Math.floor(r.y / 24);
          const b = this.grid[ty][tx];
          r.rem = 0;
          if (b === 36) { if (this.canRaftEnter(tx - 1, ty, 0) && !this.raftBlocked(r.x - 24, r.y, i, 0)) { r.dir = 0; r.rem = 24; } }
          else if (b === 35) { if (this.canRaftEnter(tx + 1, ty, 1) && !this.raftBlocked(r.x + 24, r.y, i, 1)) { r.dir = 1; r.rem = 24; } }
          else if (b === 34) { if (this.canRaftEnter(tx, ty - 1, 2) && !this.raftBlocked(r.x, r.y - 24, i, 2)) { r.dir = 2; r.rem = 24; } }
          else if (b === 33) { if (this.canRaftEnter(tx, ty + 1, 3) && !this.raftBlocked(r.x, r.y + 24, i, 3)) { r.dir = 3; r.rem = 24; } }
          else {
            if (r.dir === 0 && this.canRaftEnter(tx - 1, ty, 0) && !this.raftBlocked(r.x - 24, r.y, i, 0)) r.rem = 24;
            else if (r.dir === 1 && this.canRaftEnter(tx + 1, ty, 1) && !this.raftBlocked(r.x + 24, r.y, i, 1)) r.rem = 24;
            else if (r.dir === 2 && this.canRaftEnter(tx, ty - 1, 2) && !this.raftBlocked(r.x, r.y - 24, i, 2)) r.rem = 24;
            else if (r.dir === 3 && this.canRaftEnter(tx, ty + 1, 3) && !this.raftBlocked(r.x, r.y + 24, i, 3)) r.rem = 24;
          }
          if (r.rem === 0) r.dir = 4;
        }
      }
    }

    tickBloomers() {
      for (let i = 0; i < this.bloomers.length; i++) {
        const fl = this.bloomers[i];
        if (this.tileX === fl.x && this.tileY === fl.y) { fl.timer = 64; continue; }
        if (fl.timer > 0) { fl.timer--; continue; }
        const cur = this.grid[fl.y][fl.x];
        const next = (cur === 41) ? 30 : (cur + 1);
        this.grid[fl.y][fl.x] = next;
        fl.timer = 8;
        if (next >= 31) {
          this.bloomers.splice(i, 1);
          i--;
        }
      }
    }

    toggleRotary() {
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const b = this.grid[y][x];
          if (b === 67) this.grid[y][x] = 66;
          else if (b === 66) this.grid[y][x] = 67;
          else if (b === 46) this.grid[y][x] = 47;
          else if (b === 47) this.grid[y][x] = 46;
          else if (b >= 42 && b <= 45) this.grid[y][x] = (b === 45 ? 42 : b + 1);
        }
      }
    }

    togglePairGroup(kind) {
      const [a, b, c, d, swOff, swOn] = kind === 0 ? [77, 75, 76, 74, 73, 72] : [36, 34, 35, 33, 69, 68];
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const v = this.grid[y][x];
          if (v === swOn) this.grid[y][x] = swOff;
          else if (v === swOff) this.grid[y][x] = swOn;
          else if (v === d) this.grid[y][x] = b;
          else if (v === b) this.grid[y][x] = d;
          else if (v === c) this.grid[y][x] = a;
          else if (v === a) this.grid[y][x] = c;
        }
      }
    }

    toggleColorGate(idx) {
      const [gClosed, gOpen, swA, swB] = idx === 0 ? [21, 61, 80, 81] : (idx === 1 ? [22, 62, 82, 83] : [23, 63, 84, 85]);
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const v = this.grid[y][x];
          if (v === gClosed) this.grid[y][x] = gOpen;
          else if (v === gOpen) this.grid[y][x] = gClosed;
          else if (v === swA) this.grid[y][x] = swB;
          else if (v === swB) this.grid[y][x] = swA;
        }
      }
    }

    canMove(dx, dy, isTurboCheck) {
      const nx = this.tileX + dx, ny = this.tileY + dy;
      if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) return false;
      if (this.overlays[ny][nx] === 1) return false; // stone blocker

      const cur = this.grid[this.tileY][this.tileX];
      const tgt = this.grid[ny][nx];

      // Rotary exit constraints
      if (cur >= 42 && cur <= 47) {
        if (cur === 46 && dx === 0) return false;
        if (cur === 47 && dy === 0) return false;
        if (cur === 42 && !(dx === 1 || dy === 1)) return false;
        if (cur === 43 && !(dx === -1 || dy === 1)) return false;
        if (cur === 44 && !(dx === -1 || dy === -1)) return false;
        if (cur === 45 && !(dx === 1 || dy === -1)) return false;
      }

      if (!this.onMower && (this.overlays[ny][nx] === 3 || tgt === 100)) {
        if (!this.hasMowerKey) {
          this.mowerWarn = 4;
          return false;
        }
        if (tgt === 100) { this.grid[ny][nx] = 96; this.overlays[ny][nx] = 3; }
        return true;
      }

      if (!this.onMower && this.findIdleRaft(nx, ny)) return true;

      if (tgt < 41 || tgt > 98) {
        if (tgt === 1 || tgt === 12) {
          if (!this.onMower) return false;
          this.cuttingGrass = true;
        } else if (tgt === 40) {
          if (!this.onMower) return false;
          if (this.turboLeft <= 0 && !isTurboCheck) return false;
        } else if (tgt === 37) {
          if (this.levelNum === 1) {
            this.openDialog(-1, `${this.str(77)}${this.coins}${this.str(78)}`, this.str(24), null);
          } else if (this.gambleArmed) {
            this.openDialog(-1, this.str(84), this.str(24), null);
          } else if (this.coins >= 3) {
            this.openDialog(5, `${this.str(this.gamblePlayed ? 82 : 80)}${this.coins}${this.str(this.gamblePlayed ? 83 : 81)}`, this.str(26), this.str(27));
          } else {
            this.openDialog(-1, this.str(85), this.str(24), null);
          }
          return false;
        } else if (tgt === 38 || tgt === 39) {
          if (tgt === 38 && this.gambleArmed) {
            this.gambleArmed = false; this.gamblePlayed = true;
            this.grid[ny][nx] = 39;
            const roll = Math.floor(Math.random() * 3);
            if (roll === 1) this.coins += 3;
            else if (roll === 2) this.coins = Math.max(0, this.coins - 3);
            this.savePersistentData();
            this.openDialog(-1, this.str(86 + roll), this.str(24), null);
          } else if (this.coins >= 3) {
            this.openDialog(5, `${this.str(this.gamblePlayed ? 82 : 80)}${this.coins}${this.str(this.gamblePlayed ? 83 : 81)}`, this.str(26), this.str(27));
          } else {
            this.openDialog(-1, this.str(85), this.str(24), null);
          }
          return false;
        } else {
          return false;
        }
      }

      if (tgt >= 42 && tgt <= 47) {
        if (this.onMower) return false;
        if (tgt === 46) return dx !== 0;
        if (tgt === 47) return dy !== 0;
        if (tgt === 42) return dx === -1 || dy === -1;
        if (tgt === 43) return dx === 1 || dy === -1;
        if (tgt === 44) return dx === 1 || dy === 1;
        if (tgt === 45) return dx === -1 || dy === 1;
        return false;
      }
      if (this.onMower && (tgt === 71 || tgt === 79 || tgt === 87)) return false;
      return true;
    }

    tryStartMove() {
      const cur = this.grid[this.tileY][this.tileX];
      if (cur === 77 && this.canMove(-1, 0, true)) { this.dir = 0; this.turboLeft = 3; }
      else if (cur === 76 && this.canMove(1, 0, true)) { this.dir = 1; this.turboLeft = 3; }
      else if (cur === 75 && this.canMove(0, -1, true)) { this.dir = 2; this.turboLeft = 3; }
      else if (cur === 74 && this.canMove(0, 1, true)) { this.dir = 3; this.turboLeft = 3; }

      if (this.turboLeft > 0) {
        let extend = false, blocked = false;
        if (this.dir === 0) { if (this.canMove(-1, 0, false)) { this.tileX--; extend = !this.overview && this.inLeft; } else blocked = true; }
        else if (this.dir === 1) { if (this.canMove(1, 0, false)) { this.tileX++; extend = !this.overview && this.inRight; } else blocked = true; }
        else if (this.dir === 2) { if (this.canMove(0, -1, false)) { this.tileY--; extend = !this.overview && this.inUp; } else blocked = true; }
        else if (this.dir === 3) { if (this.canMove(0, 1, false)) { this.tileY++; extend = !this.overview && this.inDown; } else blocked = true; }

        if (!blocked) {
          if (this.onMower && this.grid[this.tileY][this.tileX] === 40) {
            this.grid[this.tileY][this.tileX] = 98;
            this.shakeTicks = 8;
          }
          this.turboLeft = extend ? 3 : (this.turboLeft - 1);
          this.moveRem = 24;
          return true;
        }
        this.turboLeft = 0;
        this.shakeTicks = 8;
      }

      if (this.overview) return false;
      const tryDir = (d, dx, dy) => {
        if (!this.canMove(dx, dy, false)) return false;
        if (this.dir !== d) this.steps++;
        this.tileX += dx; this.tileY += dy; this.dir = d; this.moveRem = 24;
        if (!this.onMower && this.useShoes) this.fastShoes = true;
        return true;
      };
      if (this.inLeft) return tryDir(0, -1, 0);
      if (this.inRight) return tryDir(1, 1, 0);
      if (this.inUp) return tryDir(2, 0, -1);
      if (this.inDown) return tryDir(3, 0, 1);
      return false;
    }

    onArriveTile() {
      const b = this.grid[this.tileY][this.tileX];
      window.BobbyMods.emit('onTileStep', this.gameId, this, b, this.tileX, this.tileY);

      if (this.pendTrapX !== -1) { this.grid[this.pendTrapY][this.pendTrapX] = 65; this.pendTrapX = -1; }
      else if (this.pendRotX !== -1) {
        const rb = this.grid[this.pendRotY][this.pendRotX];
        this.grid[this.pendRotY][this.pendRotX] = rb === 46 ? 47 : (rb === 47 ? 46 : (rb === 45 ? 42 : rb + 1));
        this.pendRotX = -1;
      } else if (this.pendFlwX !== -1) {
        this.flowersLeft--;
        this.bloomers.push({ x: this.pendFlwX, y: this.pendFlwY, timer: 64 });
        this.grid[this.pendFlwY][this.pendFlwX] = 41;
        this.pendFlwX = -1;
      }

      if (!this.onMower) {
        const ov = this.overlays[this.tileY][this.tileX];
        if (ov === 2) { this.overlays[this.tileY][this.tileX] = 0; this.seedsGot++; this.runCollectedCoins.push(`${this.tileX},${this.tileY}`); }
        else if (ov === 3) { this.mowerAction = 1; }
      }

      if (b === 66) { this.toggleRotary(); return; }
      if (b === 72) { this.togglePairGroup(0); return; }
      if (b === 80 || b === 81) { this.toggleColorGate(0); return; }
      if (b === 82 || b === 83) { this.toggleColorGate(1); return; }
      if (b === 84 || b === 85) { this.toggleColorGate(2); return; }
      if (b === 68) { this.togglePairGroup(1); return; }
      if (!this.onMower && b === 78) { this.mowerWarn = 0; this.hasMowerKey = true; this.grid[this.tileY][this.tileX] = 96; return; }
      if (!this.onMower && (b === 86 || b === 12)) { this.pendFlwX = this.tileX; this.pendFlwY = this.tileY; return; }
      if (b === 64) { this.pendTrapX = this.tileX; this.pendTrapY = this.tileY; return; }
      if (!this.onMower && b >= 42 && b <= 47) { this.pendRotX = this.tileX; this.pendRotY = this.tileY; return; }
      if (!this.onMower && b === 65) {
        this.menuBtnShow = false;
        this.pauseTimer();
        this.moveRem = 0; this.dir = 5; this.frame = 0;
        if (this.overview) { this.overview = false; this.updateCameraTarget(); }
        this.playTrack('death.mid', false);
        this.anyKey = false;
        return;
      }
      if (!this.onMower && this.flowersLeft === 0 && b === 95) {
        this.menuBtnShow = false;
        this.pauseTimer();
        this.prevDir = this.dir; this.dir = 6; this.frame = 0; this.animFwd = true;
        return;
      }
      if (this.onMower && b === 70) { this.mowerAction = 2; return; }
      if (b >= 88 && b <= 92) {
        const si = b - 88;
        const canBuy = this.coins >= UPGRADE_COSTS[si];
        this.openDialog(
          canBuy ? si : -1,
          `${this.str(65 + si)}${this.str(70 + si)}${this.str(canBuy ? 76 : 75)}`,
          canBuy ? this.str(26) : this.str(24),
          canBuy ? this.str(27) : null
        );
      }
    }

    pauseTimer() {
      if (!this.timerPaused) {
        this.pausedAccumMs += (performance.now() - this.levelStartMs);
        this.timerPaused = true;
      }
    }
    resumeTimer() {
      this.levelStartMs = performance.now();
      this.timerPaused = false;
    }

    // ---- Menus & Transitions ----
    enterTitle() {
      this.customLevel = null;
      this.onMower = false;
      this.cuttingGrass = false;
      this.wipeMode = 0;
      this.state = 4;
      this.menuOpen = false;
      this.menuBtnShow = false;
      this.titleBlink = 0; this.titleShowPress = true;
      this.anyKey = false;
      this.playTrack('title.mid', true);
      this.setSoftkeys(this.str(22), null);
    }

    hasUnlockedPuzzlePiece(code) {
      if (!this.endBlinkOn && code === this.endBlinkPiece) return false;
      if (code >= 0) return !!this.epCleared[code];
      return this.boughtPuzzles >= (-code);
    }

    openMenu(kind, sub) {
      this.menuKind = kind;
      this.menuSub = sub;
      if (!this.menuOpen) {
        if (!this.paused) this.pauseTimer();
        this.menuBtnShow = false;
        this.menuOpen = true;
      }
      this.menuItems = [];
      this.menuCodes = [];
      this.menuSel = 0; this.menuTop = 0;

      if (kind === 0) {
        const hasCont = this.epLevel.some((lv, idx) => lv > 0 && lv <= (idx < 5 ? 10 : 5));
        if (hasCont) { this.menuItems.push(this.str(8)); this.menuCodes.push(1); }
        this.menuItems.push(this.str(7)); this.menuCodes.push(0);
        this.menuItems.push(this.str(17)); this.menuCodes.push(20);
        this.endBlinkOn = true; this.endBlinkPiece = 99;
        if (PUZZLE_MAP.some((c) => this.hasUnlockedPuzzlePiece(c))) {
          this.menuItems.push(this.str(18)); this.menuCodes.push(5);
        }
        this.menuItems.push(this.str(13)); this.menuCodes.push(10);
        this.menuItems.push(this.str(11) + this.str(this.soundOn ? 9 : 10)); this.menuCodes.push(11);
        if (this.availLangs.length > 1) { this.menuItems.push(this.str(12)); this.menuCodes.push(12); }
        this.menuItems.push(this.str(14)); this.menuCodes.push(3);
        this.menuItems.push(this.str(16)); this.menuCodes.push(4);
      } else if (kind === 1) {
        if (this.epIdx !== 99) {
          if (this.cheatEnabled) { this.menuItems.push('SKIP LEVEL!'); this.menuCodes.push(99); }
          if (this.ownShoes) { this.menuItems.push(this.str(67) + this.str(this.useShoes ? 9 : 10)); this.menuCodes.push(30); }
          if (this.ownRadar) { this.menuItems.push(this.str(65) + this.str(this.useRadar ? 9 : 10)); this.menuCodes.push(31); }
          if (this.ownMusic2) { this.menuItems.push(this.str(66) + this.str(this.useMusic2 ? 9 : 10)); this.menuCodes.push(32); }
          this.menuItems.push(this.str(21)); this.menuCodes.push(6);
          this.menuItems.push(this.str(13)); this.menuCodes.push(10);
        }
        this.menuItems.push(this.str(11) + this.str(this.soundOn ? 9 : 10)); this.menuCodes.push(11);
        this.menuItems.push(this.customLevel ? 'EXIT TO LAUNCHER' : this.str(this.epIdx !== 99 ? 15 : (this.levelNum === 1 ? 19 : 20)));
        this.menuCodes.push(8);
      } else if (kind === 2) {
        for (let i = 0; i < this.availLangs.length; i++) {
          this.menuItems.push(this.availLangs[i].label);
          this.menuCodes.push(i);
          if (this.availLangs[i].code === this.langCode) this.menuSel = i;
        }
      } else if (kind === 3) {
        for (let i = 0; i < 7; i++) {
          const maxLv = i < 5 ? 10 : 5;
          if (sub === 0) {
            if (i < 5 || this.boughtBonusEps > i - 5) { this.menuItems.push(this.str(i)); this.menuCodes.push(i); }
          } else if (sub === 1 && this.epLevel[i] > 0 && this.epLevel[i] <= maxLv) {
            this.menuItems.push(this.str(i)); this.menuCodes.push(i);
          }
        }
      }

      const filtered = window.BobbyMods.emit('onFilterMenuPairs', this.gameId, this, { kind, sub, items: this.menuItems, codes: this.menuCodes });
      if (filtered && Array.isArray(filtered.items) && Array.isArray(filtered.codes)) {
        this.menuItems = filtered.items;
        this.menuCodes = filtered.codes;
        if (this.menuSel >= this.menuItems.length) this.menuSel = Math.max(0, this.menuItems.length - 1);
      }
      const maxChars = Math.max(...this.menuItems.map((s) => s.length), 10);
      this.menuBoxW = Math.min(this.w - 16, Math.max(Math.min(240, Math.floor((this.w * 2) / 3)), (maxChars + 1) * 7 + (kind === 3 ? 54 : 18)));
      this.menuTopY = (this.viewH - Math.min(this.visMenuRows, this.menuItems.length) * 19) >> 1;
      this.startEase(true, -1);
      this.setSoftkeys(this.str(24), this.state !== 12 ? this.str(23) : null);
    }

    closeMenu() {
      this.menuOpen = false;
      if (this.state === 1) {
        this.menuBtnShow = true;
        this.setSoftkeys(this.str(22), null);
        if (!this.paused) this.resumeTimer();
      } else {
        this.setSoftkeys(this.str(22), null);
      }
    }

    startEase(opening, cbCode) { this.easePhase = opening ? 1 : 2; this.easeStep = 10; this.easeCb = cbCode; }
    easeOffset(span) {
      if (this.easePhase === 0) return 0;
      const idx = Math.min(18, Math.max(0, Math.round(this.easeStep * 1.8)));
      return this.easePhase === 1 ? ((EASE_CURVE[idx] * span) >> 8) : ((EASE_CURVE[18 - idx] * span) >> 8);
    }

    openDialog(action, text, leftLbl, rightLbl) {
      this.dlgAction = action;
      this.dlgText = text;
      this.dlgLeft = leftLbl;
      this.dlgRight = rightLbl;
      this.dlgScroll = 0;
      this.dlgLines = this.wrapBitmapText(text, this.w - 36);
      this.state = 2;
      this.startEase(true, -1);
      this.setSoftkeys(leftLbl, rightLbl);
    }

    openConfirm(kind) {
      this.confirmKind = kind;
      this.menuOpen = false;
      const ids = [43, 44, 64, 45, 46];
      this.dlgText = this.str(ids[kind]);
      this.dlgLines = this.wrapBitmapText(this.dlgText, this.w - 28);
      this.dlgScroll = 0;
      this.state = 10;
      this.startEase(true, -1);
      if (kind === 2) this.setSoftkeys(this.str(24), null);
      else this.setSoftkeys(this.str(26), this.str(27));
    }

    openTextBox(str, topPad = 0) {
      this.textReturnState = this.state;
      this.textReturnMenu = this.menuOpen;
      this.menuOpen = false;
      this.dlgText = str;
      this.dlgScroll = 0;
      this.dlgLines = this.wrapBitmapText(str, this.w - 24);
      this.state = topPad > 0 ? 9 : 5;
      this.startEase(true, -1);
      this.setSoftkeys(null, this.str(23));
    }

    openHelp() {
      this.helpIdx = 0;
      this.openTextBox(this.str(HELP_STR_IDS[0]), 36);
    }

    commitLevelCoins() {
      if (this.customLevel || this.epIdx === 99) {
        return { delta: 0, totalOnLevel: this.seedsGot };
      }
      const lvKey = `${this.epIdx}-${this.levelNum}`;
      const list = Array.isArray(this.collectedCoins[lvKey]) ? this.collectedCoins[lvKey] : [];
      const set = new Set(list);
      let delta = 0;
      for (const coord of this.runCollectedCoins) {
        if (!set.has(coord)) {
          set.add(coord);
          delta++;
        }
      }
      this.runCollectedCoins = [];
      if (delta > 0) {
        this.collectedCoins[lvKey] = Array.from(set);
        this.coins += delta;
        this.savePersistentData();
      }
      return { delta, totalOnLevel: Math.min(this.seedsTotal, set.size) };
    }

    enterClearedScreen() {
      if (this.replayMode) {
        if (window.BobbyReplays) window.BobbyReplays.onReplayFinished(this);
        this.playTrack('cleared.mid', false);
        this.bannerTicks = 0; this.startWipe(false); this.menuBtnShow = false;
        const secsTotal = Math.floor(this.pausedAccumMs / 1000);
        const mm = String(Math.floor(secsTotal / 60)).padStart(2, '0');
        const ss = String(secsTotal % 60).padStart(2, '0');
        this.clearedLines = [this.str(31), '', `${this.str(32)}${mm}:${ss}`, `${this.str(33)}${this.steps}`];
        this.state = 7; this.setSoftkeys(null, null);
        return;
      }
      const coinRes = this.commitLevelCoins();
      if (window.BobbyReplays && !this.customLevel && this.epIdx !== 99) {
        const epLbl = this.epIdx < 5 ? `Эпизод ${this.epIdx + 1}` : `Бонус ${this.epIdx - 4}`;
        window.BobbyReplays.onLevelCleared(this, {
          custom: false,
          levelLabel: `${epLbl} · Ур. ${this.levelNum}`,
          timeMs: Math.max(0, Math.round(this.pausedAccumMs)),
          steps: this.steps
        });
      }
      this.playTrack('cleared.mid', false);
      this.bannerTicks = 0;
      this.startWipe(false);
      this.menuBtnShow = false;
      const secsTotal = Math.floor(this.pausedAccumMs / 1000);
      const mm = String(Math.floor(secsTotal / 60)).padStart(2, '0');
      const ss = String(secsTotal % 60).padStart(2, '0');
      this.clearedLines = [
        this.str(31), '',
        `${this.str(32)}${mm}:${ss}`,
        `${this.str(33)}${this.steps}`,
        `${this.str(34)}${coinRes.totalOnLevel}/${this.seedsTotal}`,
        `${this.str(35)}${this.coins}`
      ];
      this.state = 7;
      this.setSoftkeys(this.str(25), this.customLevel ? this.str(23) : null);
      const epLabel = this.epIdx < 5 ? `Эпизод ${this.epIdx + 1}` : `Бонус ${this.epIdx - 4}`;
      if (window.BobbyProgress && !this.customLevel) window.BobbyProgress.markCompleted(`b4:ep${this.epIdx + 1}:${this.levelNum}`);
      window.BobbyMods.emit('onLevelCleared', this.gameId, this, {
        gameId: this.gameId,
        custom: !!this.customLevel,
        levelKey: this.customLevel
          ? `custom:${this.customLevel.id || this.customLevel.title || 'b4'}`
          : `b4:ep${this.epIdx + 1}:${this.levelNum}`,
        groupKey: this.customLevel ? 'custom' : `ep${this.epIdx + 1}`,
        groupLabel: this.customLevel ? 'Свои уровни' : epLabel,
        levelNum: this.customLevel ? 0 : this.levelNum,
        levelLabel: this.customLevel
          ? (this.customLevel.title || 'Свой уровень')
          : `${epLabel} · Ур. ${this.levelNum}`,
        timeMs: Math.max(0, Math.round(this.pausedAccumMs)),
        steps: this.steps,
        coins: coinRes.totalOnLevel,
        coinsTotal: this.seedsTotal
      });
      if (this.customLevel && this.onCustomComplete) {
        this.onCustomComplete({ time: `${mm}:${ss}`, steps: this.steps });
      }
    }

    openEndPuzzle(kind, blinkPiece) {
      this.menuBtnShow = false;
      this.endKind = kind;
      this.endBlinkPiece = blinkPiece;
      this.endBlinkTicks = 68;
      this.endBlinkOn = false;
      this.playTrack('end.mid', true);
      this.anyKey = false;
      this.state = 8;
      this.setSoftkeys(this.str(25), this.str(23));
    }

    // ---- Tick ----
    tick() {
      window.BobbyMods.emit('onTick', this.gameId, this, 31);
      if (this.wipeMode > 0) {
        this.wipeVal += this.wipeStepToggle ? 1 : 2;
        this.wipeStepToggle = !this.wipeStepToggle;
        if (this.wipeVal >= 42) this.wipeMode = 0;
      }

      if (this.menuOpen) { this.tickMenu(); return; }

      switch (this.state) {
        case 11:
          if (this.logoPhase === -1) {
            this.logoBright += 12;
            if (this.logoBright >= 255) { this.logoBright = 255; this.logoPhase = -2; this.logoHold = 0; }
          } else if (this.logoPhase === -2) {
            if (++this.logoHold >= 24 || this.anyKey) this.logoPhase = -3;
          } else {
            this.logoBright -= 12;
            if (this.logoBright <= 0) {
              this.logoBright = 0;
              this.enterTitle();
            }
          }
          break;
        case 4: this.tickTitle(); break;
        case 1: this.tickGameplay(); break;
        case 2: this.tickDialog(); break;
        case 5: this.tickTextBox(false); break;
        case 7: this.tickCleared(); break;
        case 8: this.tickEndPuzzle(); break;
        case 9: this.tickTextBox(true); break;
        case 10: this.tickConfirm(); break;
      }
    }

    tickTitle() {
      if (this.wipeMode === 0 && (this.anyKey || this.inSoftLeft || this.inFire)) {
        this.anyKey = false; this.inSoftLeft = false; this.inFire = false;
        this.openMenu(0, -1);
        return;
      }
      if (++this.titleBlink >= 20) { this.titleBlink = 0; this.titleShowPress = !this.titleShowPress; }
    }

    tickMenu() {
      if (this.easePhase !== 0) {
        if (--this.easeStep <= 0) {
          this.easeStep = 0;
          if (this.easePhase === 2) {
            this.easePhase = 0;
            if (this.easeCb === 0) this.execMenuAction();
            else if (this.easeCb === 1) this.execMenuBack();
          } else this.easePhase = 0;
        }
        return;
      }
      if (this.inUp) {
        this.inUp = false;
        this.menuSel = this.menuSel > 0 ? this.menuSel - 1 : this.menuItems.length - 1;
      } else if (this.inDown) {
        this.inDown = false;
        this.menuSel = this.menuSel < this.menuItems.length - 1 ? this.menuSel + 1 : 0;
      } else if (this.inSoftLeft || this.inFire) {
        this.inSoftLeft = false; this.inFire = false;
        const code = this.menuCodes[this.menuSel];
        if (this.menuKind !== 2 && (code === 11 || code === 30 || code === 31 || code === 32)) {
          this.execMenuAction();
        } else {
          this.startEase(false, 0);
        }
        return;
      } else if (this.inSoftRight) {
        this.inSoftRight = false;
        if (this.state !== 12) this.startEase(false, 1);
        return;
      }
      if (this.menuSel < this.menuTop) this.menuTop = this.menuSel;
      else if (this.menuSel >= this.menuTop + this.visMenuRows) this.menuTop = this.menuSel - this.visMenuRows + 1;
    }

    execMenuAction() {
      const code = this.menuCodes[this.menuSel];
      if (this.menuKind === 0 || this.menuKind === 1) {
        if (code === 0 || code === 1) { this.openMenu(3, code); return; }
        if (code === 3) { this.openTextBox(this.str(40), 0); return; }
        if (code === 4) { this.openConfirm(1); return; }
        if (code === 5) { this.menuOpen = false; this.openEndPuzzle(1, 99); return; }
        if (code === 6) { this.initPlayLevel(); this.state = 1; this.closeMenu(); return; }
        if (code === 8) {
          if (this.customLevel) { this.stop(); this.onExit(); return; }
          if (this.epIdx !== 99) { this.openConfirm(0); return; }
          this.closeMenu();
          if (this.levelNum === 1) this.enterTitle();
          else { this.epIdx = this.retEp; this.levelNum = this.retLv; this.advanceOrFinishEpisode(); }
          return;
        }
        if (code === 10) { this.openHelp(); return; }
        if (code === 11) {
          this.soundOn = !this.soundOn;
          this.savePersistentData();
          if (!this.soundOn) this.stopTrack();
          else if (this.state === 4) this.playTrack('title.mid', true);
          else if (this.epIdx === 99) this.playTrack('end.mid', true);
          else this.playTrack(this.onMower ? 'mow.mid' : (this.useMusic2 ? 'ingame2.mid' : 'ingame1.mid'), true);
          this.menuItems[this.menuSel] = this.str(11) + this.str(this.soundOn ? 9 : 10);
          return;
        }
        if (code === 12) { this.openMenu(2, -1); return; }
        if (code === 20) {
          this.epIdx = 99; this.levelNum = 1;
          this.initPlayLevel(); this.state = 1; this.closeMenu(); return;
        }
        if (code === 30) { this.useShoes = !this.useShoes; this.savePersistentData(); this.menuItems[this.menuSel] = this.str(67) + this.str(this.useShoes ? 9 : 10); return; }
        if (code === 31) { this.useRadar = !this.useRadar; this.savePersistentData(); this.menuItems[this.menuSel] = this.str(65) + this.str(this.useRadar ? 9 : 10); return; }
        if (code === 32) {
          this.useMusic2 = !this.useMusic2; this.savePersistentData();
          this.menuItems[this.menuSel] = this.str(66) + this.str(this.useMusic2 ? 9 : 10);
          if (this.soundOn && !this.onMower) this.playTrack(this.useMusic2 ? 'ingame2.mid' : 'ingame1.mid', true);
          return;
        }
        if (code === 99) { this.closeMenu(); this.flowersLeft = 0; this.enterClearedScreen(); return; }
      } else if (this.menuKind === 2) {
        const chosen = this.availLangs[code];
        if (chosen && chosen.code !== this.langCode) {
          this.langCode = chosen.code;
          this.loadLanguage(this.langCode);
          this.savePersistentData();
        }
        this.openMenu(0, -1);
      } else if (this.menuKind === 3) {
        if (this.menuSub === 0) {
          if (this.epLevel[code] < 0) { this.openConfirm(2); return; }
          this.epIdx = code; this.levelNum = 1;
          this.initPlayLevel(); this.state = 1; this.closeMenu();
        } else {
          this.epIdx = code; this.levelNum = this.epLevel[code];
          this.initPlayLevel(); this.state = 1; this.closeMenu();
        }
      }
    }

    execMenuBack() {
      if (this.menuKind === 2 || this.menuKind === 3) this.openMenu(0, -1);
      else this.closeMenu();
    }

    tickGameplay() {
      if (!this.replayMode && this.menuBtnShow && (this.inSoftLeft || this.inSoftRight) && this.wipeMode === 0) {
        this.inSoftLeft = false; this.inSoftRight = false;
        this.openMenu(1, -1);
        return;
      }
      if (this.paused) {
        if (this.anyKey) { this.anyKey = false; this.paused = false; this.resumeTimer(); }
        return;
      }
      if (window.BobbyReplays && window.BobbyReplays.onGameplayTick(this)) return;
      if (this.bannerTicks > 0) this.bannerTicks--;
      if (!this.camSnap && this.dir !== 5 && this.inFire) {
        this.inFire = false;
        this.overview = !this.overview;
        if (!this.overview) { this.updateCameraTarget(); this.camSnap = true; }
      }

      this.oddTick = !this.oddTick;
      if (this.mowerWarn > 0) {
        this.mowerWarnTick = (this.mowerWarnTick + 1) & 7;
        if (this.mowerWarnTick === 0) this.mowerWarn--;
      }

      // Secret cheat prompt in Shop (99, 1) after 1-3-7-9
      if (this.epIdx === 99 && this.levelNum === 1 && !this.cheatEnabled && this.cheatUnlocked) {
        this.cheatUnlocked = false;
        this.openDialog(6, window.BobbyMods.emit('onTranslateText', this.gameId, this, 'ENABLE CHEAT MODE?'), this.str(26), this.str(27));
        return;
      }

      // Step Bobby
      if (this.dir <= 4 && this.moveRem === 0) {
        if (this.pushRaft && this.raftIdx >= 0) {
          this.pushRaft = false;
          this.turboLeft = 0;
          const r = this.rafts[this.raftIdx];
          const tx = Math.floor(r.x / 24), ty = Math.floor(r.y / 24);
          const b = this.grid[ty][tx];
          let ok = true;
          if (b === 33 && this.dir === 2) ok = false;
          else if (b === 34 && this.dir === 3) ok = false;
          else if (b === 35 && this.dir === 0) ok = false;
          else if (b === 36 && this.dir === 1) ok = false;
          if (ok) {
            let canSlide = false;
            if (this.dir === 0 && this.canRaftEnter(tx - 1, ty, 0) && !this.raftBlocked(r.x - 24, r.y, this.raftIdx, 0)) canSlide = true;
            else if (this.dir === 1 && this.canRaftEnter(tx + 1, ty, 1) && !this.raftBlocked(r.x + 24, r.y, this.raftIdx, 1)) canSlide = true;
            else if (this.dir === 2 && this.canRaftEnter(tx, ty - 1, 2) && !this.raftBlocked(r.x, r.y - 24, this.raftIdx, 2)) canSlide = true;
            else if (this.dir === 3 && this.canRaftEnter(tx, ty + 1, 3) && !this.raftBlocked(r.x, r.y + 24, this.raftIdx, 3)) canSlide = true;
            if (canSlide) { r.rem = 24; r.dir = this.dir; }
          }
        }
        if (this.raftIdx === -1 || (this.rafts[this.raftIdx] && this.rafts[this.raftIdx].dir === 4)) {
          if (this.tryStartMove()) {
            if (!this.pushRaft) this.raftIdx = -1;
            this.stepTriggered = true;
            if (!this.onMower) this.frame = 3;
          } else if (this.idleTicks === 0 && !this.onMower) {
            this.frame = 3;
          }
        }
      }

      // Animation
      if (!this.animSkip || this.turboLeft > 0) {
        this.mowAnim = (this.mowAnim + 1) % 12;
        if (this.onMower) {
          this.frame = (this.frame + 1) & 1;
        } else {
          switch (this.dir) {
            case 0: case 1: case 2: case 3:
              if (this.moveRem !== 0) this.frame = (this.frame + 1) & 7;
              break;
            case 4:
              if (!this.animFwd) { if (--this.frame < 0) { this.frame = 1; this.animFwd = true; } }
              else { if (++this.frame >= 3) { this.frame = 1; this.animFwd = false; } }
              break;
            case 5:
              if (this.frame < 7) this.frame++;
              break;
            case 6:
              if (!this.animFwd) {
                if (--this.frame < 0) { this.dir = 3; this.frame = 3; this.resumeTimer(); }
              } else if (++this.frame >= 10) {
                if (this.epIdx !== 99) { this.enterClearedScreen(); return; }
                if (this.levelNum === 1) { this.enterTitle(); return; }
                this.epIdx = this.retEp; this.levelNum = this.retLv;
                this.advanceOrFinishEpisode();
                return;
              }
              break;
          }
        }
        this.animSkip = true;
      } else {
        this.animSkip = false;
      }

      // Death retry on any key
      if (this.dir === 5 && this.anyKey) {
        this.anyKey = false; this.inFire = false; this.inSoftLeft = false; this.inSoftRight = false;
        this.initPlayLevel();
        return;
      }

      // Pixel movement
      if (this.moveRem > 0) {
        if (this.stepTriggered && this.moveRem <= 12) {
          this.stepTriggered = false;
          this.onArriveTile();
          this.onRaftVisual = (this.raftIdx !== -1);
        }
        this.idleTicks = 0;
        const step = (this.turboLeft > 0 || this.fastShoes) ? 3 : (this.oddTick ? 1 : 2);
        const realStep = Math.min(step, this.moveRem);
        this.moveRem -= realStep;
        const md = this.dir === 6 ? this.prevDir : this.dir;
        if (md === 0) this.px -= realStep;
        else if (md === 1) this.px += realStep;
        else if (md === 2) this.py -= realStep;
        else if (md === 3) this.py += realStep;

        if (this.moveRem === 0) {
          this.fastShoes = false;
          if (this.cuttingGrass) {
            this.cuttingGrass = false;
            this.grid[this.tileY][this.tileX] = (this.grid[this.tileY][this.tileX] === 1) ? 96 : 86;
          }
          if (this.mowerAction === 1) {
            this.mowerAction = 0;
            this.overlays[this.tileY][this.tileX] = 0;
            this.turboLeft = 0; this.onMower = true; this.frame = 0;
            this.playTrack('mow.mid', true);
          } else if (this.mowerAction === 2) {
            this.mowerAction = 0;
            this.onMower = false; this.turboLeft = 0;
            this.overlays[this.tileY][this.tileX] = 3;
            const cands = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            let stepped = false;
            for (const [cdx, cdy] of cands) {
              const cx = this.tileX + cdx, cy = this.tileY + cdy;
              if (cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows && this.overlays[cy][cx] !== 1) {
                const ct = this.grid[cy][cx];
                if (ct >= 41 && ct <= 98 && ct !== 65) {
                  this.tileX = cx; this.tileY = cy;
                  this.px = cx * 24; this.py = cy * 24;
                  stepped = true;
                  break;
                }
              }
            }
            if (!stepped) { this.tileX = Math.min(this.cols - 1, this.tileX + 1); this.px = this.tileX * 24; }
            this.playTrack(this.useMusic2 ? 'ingame2.mid' : 'ingame1.mid', true);
            this.inLeft = this.inRight = this.inUp = this.inDown = false;
          }
        }
      } else if (!this.onMower && this.dir < 4) {
        if (++this.idleTicks >= 160) { this.dir = 4; this.frame = 0; this.animFwd = true; }
      }

      if (!this.overview) this.updateCameraTarget();
      this.tickRafts();
      this.tickBloomers();

      // Tile animations
      if (++this.animCnt >= 4) {
        this.animCnt = 0;
        if (this.flowersLeft === 0) this.exitFrame = (this.exitFrame + 1) & 3;
        this.tideFrame = (this.tideFrame + 1) % 3;
      }

      // Butterfly
      if (this.bfUp) { if (++this.bfFrame >= 8) { this.bfFrame = 8; this.bfUp = false; } }
      else { if (--this.bfFrame <= 0) { this.bfFrame = 0; this.bfUp = true; } }
      const bfx = this.bfX >> 4, bfy = this.bfY >> 4;
      if (Math.abs(bfx - this.bfTgtX) < 3) this.bfTgtX = Math.floor(Math.random() * Math.max(1, this.cols * 24 - 16));
      if (Math.abs(bfy - this.bfTgtY) < 3) this.bfTgtY = Math.floor(Math.random() * Math.max(1, this.rows * 24 - 16));
      this.bfX += (bfx < this.bfTgtX ? 1 : -1) * Math.floor(Math.random() * 24);
      this.bfY += (bfy < this.bfTgtY ? 1 : -1) * Math.floor(Math.random() * 12);

      // Seed Radar sparkle
      if (this.useRadar) {
        if (this.radarX !== -1) {
          if (--this.radarTimer <= 0) this.radarX = -1;
        } else {
          const rx = Math.floor((this.camX + Math.random() * this.w) / 24);
          const ry = Math.floor((this.camY + Math.random() * this.h) / 24);
          if (ry >= 0 && ry < this.rows && rx >= 0 && rx < this.cols && this.overlays[ry][rx] === 2 && (this.grid[ry][rx] === 1 || this.grid[ry][rx] === 12)) {
            this.radarX = rx * 24; this.radarY = ry * 24; this.radarTimer = 32;
          }
        }
      } else this.radarX = -1;

      // Overview scroll & shake
      if (this.overview) {
        if (this.inLeft) this.tgtCamX -= 12; else if (this.inRight) this.tgtCamX += 12;
        else if (this.inUp) this.tgtCamY -= 12; else if (this.inDown) this.tgtCamY += 12;
        this.tgtCamX = Math.max(0, Math.min(this.maxCamX, this.tgtCamX));
        this.tgtCamY = Math.max(0, Math.min(this.maxCamY, this.tgtCamY));
      }
      if (this.shakeTicks > 0) this.shakeTicks--;
      this.stepSmoothCamera();
    }

    tickDialog() {
      if (this.easePhase !== 0) {
        if (--this.easeStep <= 0) {
          this.easeStep = 0;
          if (this.easePhase === 2) {
            this.easePhase = 0;
            this.resolveDialog(this.easeCb === 0);
          } else this.easePhase = 0;
        }
        return;
      }
      if (this.inUp) { this.inUp = false; this.dlgScroll = Math.max(0, this.dlgScroll - 2); }
      else if (this.inDown) { this.inDown = false; this.dlgScroll = Math.min(Math.max(0, this.dlgLines.length - 6), this.dlgScroll + 2); }
      else if (this.dlgLeft && (this.inSoftLeft || this.inFire)) { this.inSoftLeft = false; this.inFire = false; this.startEase(false, 0); }
      else if (this.dlgRight && this.inSoftRight) { this.inSoftRight = false; this.startEase(false, 1); }
    }

    resolveDialog(yes) {
      this.state = 1;
      this.setSoftkeys(this.str(22), null);
      if (!yes || this.dlgAction === -1) return;
      if (this.dlgAction <= 4) {
        this.coins -= UPGRADE_COSTS[this.dlgAction];
        this.grid[this.tileY][this.tileX] = 93;
        if (this.dlgAction === 0) { this.ownRadar = true; this.useRadar = true; }
        else if (this.dlgAction === 1) { this.ownMusic2 = true; this.useMusic2 = true; }
        else if (this.dlgAction === 2) { this.ownShoes = true; this.useShoes = true; }
        else if (this.dlgAction === 3) { this.boughtBonusEps++; }
        else if (this.dlgAction === 4) {
          this.boughtPuzzles++;
          this.savePersistentData();
          this.openEndPuzzle(2, -this.boughtPuzzles);
          return;
        }
        this.savePersistentData();
      } else if (this.dlgAction === 5) {
        this.gambleArmed = true;
        for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.grid[y][x] === 39) this.grid[y][x] = 38;
      } else if (this.dlgAction === 6) {
        this.cheatEnabled = true;
      }
    }

    tickConfirm() {
      if (this.easePhase !== 0) {
        if (--this.easeStep <= 0) {
          this.easeStep = 0;
          if (this.easePhase === 2) {
            this.easePhase = 0;
            const yes = (this.easeCb === 0);
            if (this.confirmKind === 0) { if (yes) this.enterTitle(); else { this.state = 1; this.openMenu(1, -1); } }
            else if (this.confirmKind === 1) { if (yes) { this.stop(); this.onExit(); } else { this.state = 4; this.openMenu(0, -1); } }
            else if (this.confirmKind === 2) { this.state = 4; this.openMenu(3, 0); }
            else if (this.confirmKind === 3) {
              if (yes) {
                this.retEp = this.epIdx; this.retLv = this.levelNum;
                this.gambleArmed = false; this.gamblePlayed = false;
                this.epIdx = 99; this.levelNum = 2;
                this.initPlayLevel(); this.state = 1;
              } else { this.advanceOrFinishEpisode(); }
            }
          } else this.easePhase = 0;
        }
        return;
      }
      if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; this.startEase(false, 0); }
      else if (this.inSoftRight && this.confirmKind !== 2) { this.inSoftRight = false; this.startEase(false, 1); }
    }

    tickTextBox(isHelp) {
      if (this.easePhase !== 0) {
        if (--this.easeStep <= 0) {
          this.easeStep = 0;
          if (this.easePhase === 2) {
            this.easePhase = 0;
            this.state = this.textReturnState;
            this.menuOpen = this.textReturnMenu;
            this.setSoftkeys(this.menuOpen ? this.str(24) : this.str(22), this.menuOpen ? this.str(23) : null);
          } else this.easePhase = 0;
        }
        return;
      }
      if (isHelp) {
        if (this.inRight) { this.inRight = false; this.helpIdx = (this.helpIdx + 1) % HELP_STR_IDS.length; this.dlgScroll = 0; this.dlgLines = this.wrapBitmapText(this.str(HELP_STR_IDS[this.helpIdx]), this.w - 24); }
        else if (this.inLeft) { this.inLeft = false; this.helpIdx = (this.helpIdx - 1 + HELP_STR_IDS.length) % HELP_STR_IDS.length; this.dlgScroll = 0; this.dlgLines = this.wrapBitmapText(this.str(HELP_STR_IDS[this.helpIdx]), this.w - 24); }
      }
      if (this.inUp) { this.inUp = false; this.dlgScroll = Math.max(0, this.dlgScroll - 2); }
      else if (this.inDown) { this.inDown = false; this.dlgScroll = Math.min(Math.max(0, this.dlgLines.length - 6), this.dlgScroll + 2); }
      else if (this.inSoftLeft || this.inSoftRight || this.inFire) {
        this.inSoftLeft = false; this.inSoftRight = false; this.inFire = false;
        this.startEase(false, 0);
      }
    }

    tickCleared() {
      if (this.customLevel) {
        if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; this.initPlayLevel(); this.state = 1; }
        else if (this.inSoftRight) { this.inSoftRight = false; this.stop(); this.onExit(); }
        return;
      }
      if (!this.inSoftLeft && !this.inFire) return;
      this.inSoftLeft = false; this.inFire = false;
      this.levelNum++;
      const maxLv = this.epIdx < 5 ? 10 : 5;
      this.epLevel[this.epIdx] = this.levelNum;
      if (this.levelNum > maxLv) {
        this.epCleared[this.epIdx] = true;
        if (this.epIdx + 1 < 5 && this.epLevel[this.epIdx + 1] < 0) this.epLevel[this.epIdx + 1] = 0;
      }
      this.savePersistentData();
      if ((this.levelNum - 1) % 5 === 0 && this.coins >= 3 && this.getFile('99.dat')) {
        this.openConfirm(3);
      } else {
        this.advanceOrFinishEpisode();
      }
    }

    advanceOrFinishEpisode() {
      const maxLv = this.epIdx < 5 ? 10 : 5;
      if (this.levelNum > maxLv) {
        this.openEndPuzzle(0, this.epIdx);
      } else {
        this.initPlayLevel();
        this.state = 1;
      }
    }

    tickEndPuzzle() {
      if (this.endBlinkTicks > 0) {
        this.endBlinkTicks--;
        if (this.endBlinkTicks % 4 === 0) this.endBlinkOn = !this.endBlinkOn;
      }
      if (this.anyKey || this.inSoftLeft || this.inSoftRight || this.inFire) {
        this.anyKey = false; this.inSoftLeft = false; this.inSoftRight = false; this.inFire = false;
        if (this.endKind === 2) { this.state = 1; this.menuBtnShow = true; this.setSoftkeys(this.str(22), null); }
        else this.enterTitle();
      }
    }

    // ---- Rendering (24x24 Tiles + Bitmap Font + Orange Boxes!) ----
    wrapBitmapText(str, maxW) {
      const maxCols = Math.max(12, Math.floor(maxW / 7));
      const out = [];
      for (const para of String(str || '').split('#')) {
        if (!para.trim()) { out.push(''); continue; }
        let line = '';
        for (const word of para.split(' ')) {
          const test = line ? line + ' ' + word : word;
          if (test.length > maxCols && line) { out.push(line); line = word; }
          else line = test;
        }
        if (line) out.push(line);
      }
      return out;
    }

    drawBitmapString(ctx, text, x, y, centered) {
      const s = String(text || '');
      if (!this.img.font) {
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = centered ? 'center' : 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(s, x, y);
        return;
      }
      // If text contains Cyrillic or non-bitmap chars, render cleanly with system font
      for (let i = 0; i < s.length; i++) {
        if (s.charCodeAt(i) > 255) {
          ctx.font = 'bold 11px Tahoma, Arial, sans-serif';
          ctx.textAlign = centered ? 'center' : 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = '#000000';
          ctx.fillText(s, x + 1, y + 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(s, x, y);
          return;
        }
      }
      let cx = centered ? Math.round(x - ((s.length * 7 - 1) / 2)) : Math.round(x);
      const cy = Math.round(y);
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch !== ' ') {
          const g = fontGlyphInfo(ch.toUpperCase());
          if (g) {
            ctx.drawImage(this.img.font, (g.idx % 18) * 6, Math.floor(g.idx / 18) * 9, 6, 9, cx, cy, 6, 9);
            if (g.accent !== -1) {
              ctx.drawImage(this.img.font, 96 + (g.accent % 2) * 6, 18 + Math.floor(g.accent / 2) * 2, 6, 2, cx, cy + (g.accent === 5 ? 9 : -2), 6, 2);
            }
          }
        }
        cx += 7;
      }
    }

    drawBox(ctx, x, y, w, h, fill = '#e07000', border = '#a05000') {
      ctx.fillStyle = border;
      ctx.fillRect(x, y + 1, w, h - 2);
      ctx.fillRect(x + 1, y, w - 2, h);
      ctx.fillStyle = fill;
      ctx.fillRect(x + 3, y + 2, w - 6, h - 4);
      ctx.fillRect(x + 2, y + 3, w - 4, h - 6);
    }

    drawBanner(ctx, text, posMode, customY) {
      const bw = Math.min(this.w - 12, this.measureTextPx(ctx, text) + 18);
      const bx = (this.w - bw) >> 1;
      const by = posMode === 3 ? customY : (posMode === 0 ? ((this.viewH - 22) >> 1) : (posMode === 1 ? 26 : this.viewH - 27));
      this.drawBox(ctx, bx, by, bw, 22);
      this.drawBitmapString(ctx, text, this.w >> 1, by + 6, true);
    }

    measureTextPx(ctx, text) {
      const s = String(text || '');
      for (let i = 0; i < s.length; i++) {
        if (s.charCodeAt(i) > 255) {
          ctx.font = 'bold 11px Tahoma, Arial, sans-serif';
          return Math.ceil(ctx.measureText(s).width);
        }
      }
      return s.length * 7;
    }

    drawSoftBar(ctx, left, right) {
      const off = this.easeOffset(13);
      ctx.fillStyle = '#e07000';
      ctx.fillRect(0, this.viewH + 2 + off, this.w, 13);
      if (left) this.drawBitmapString(ctx, left, 4, this.viewH + 4 + off, false);
      if (right) this.drawBitmapString(ctx, right, this.w - this.measureTextPx(ctx, right) - 4, this.viewH + 4 + off, false);
    }

    drawTileAt(ctx, tileId, ovType, dx, dy, gx, gy) {
      if (this.visualOverrides && gx !== undefined) {
        const ov = this.visualOverrides[`${gy},${gx}`];
        if (ov && ov.source) {
          const srcPack = window.BobbyVault.getPack(ov.source);
          if (srcPack && srcPack.tilesetImg) {
            const cols = srcPack.tileCols || 8;
            const ts = srcPack.tileSize || 16;
            ctx.drawImage(srcPack.tilesetImg, (ov.tileId % cols) * ts, Math.floor(ov.tileId / cols) * ts, ts, ts, dx, dy, 24, 24);
            return;
          }
        }
      }

      if (tileId === 95 && this.flowersLeft === 0 && this.exitFrame !== 0 && this.img.ta) {
        ctx.drawImage(this.img.ta, 48, (this.exitFrame - 1) * 24, 24, 24, dx, dy, 24, 24);
      } else if (this.tideFrame !== 0 && tileId >= 33 && tileId <= 36 && this.img.ta) {
        ctx.drawImage(this.img.ta, (this.tideFrame - 1) * 24, (tileId - 33) * 24, 24, 24, dx, dy, 24, 24);
      } else if (this.img.ts) {
        const r = tileId >> 3, c = tileId - (r << 3);
        ctx.drawImage(this.img.ts, c * 24, r * 24, 24, 24, dx, dy, 24, 24);
      } else {
        ctx.fillStyle = tileId < 41 ? '#224420' : '#74b848';
        ctx.fillRect(dx, dy, 24, 24);
      }

      // Overlay object (1=stone 102, 2=seed 101 unless hidden in grass 1/12, 3=mower 100)
      if (ovType && this.img.ts) {
        let oid = -1;
        if (ovType === 1) oid = 102;
        else if (ovType === 2 && tileId !== 1 && tileId !== 12) oid = 101;
        else if (ovType === 3) oid = 100;
        if (oid !== -1) {
          const r = oid >> 3, c = oid - (r << 3);
          ctx.drawImage(this.img.ts, c * 24, r * 24, 24, 24, dx, dy, 24, 24);
        }
      }
    }

    drawPlayfield(ctx) {
      ctx.fillStyle = '#142414';
      ctx.fillRect(0, 0, this.w, this.h);
      const sx = this.shakeTicks > 0 ? Math.floor((Math.random() - 0.5) * this.shakeTicks * 2) : 0;
      const sy = this.shakeTicks > 0 ? Math.floor((Math.random() - 0.5) * this.shakeTicks * 2) : 0;
      const offX = (this.cols * 24 < this.w ? ((this.w - this.cols * 24) >> 1) : -this.camX) + sx;
      const offY = (this.rows * 24 < this.h ? ((this.h - this.rows * 24) >> 1) : -this.camY) + sy;

      for (let y = 0; y < this.rows; y++) {
        const dy = y * 24 + offY;
        if (dy < -24 || dy > this.h) continue;
        for (let x = 0; x < this.cols; x++) {
          const dx = x * 24 + offX;
          if (dx < -24 || dx > this.w) continue;
          this.drawTileAt(ctx, this.grid[y][x], this.overlays[y][x], dx, dy, x, y);
        }
      }

      // Radar sparkle
      if (this.radarX !== -1 && (this.radarTimer % 8) >= 4 && this.img.ts) {
        ctx.drawImage(this.img.ts, (101 - 96) * 24, 12 * 24, 24, 24, this.radarX + offX, this.radarY + offY, 24, 24);
      }

      // Rafts
      if (this.img.ts) {
        for (const r of this.rafts) {
          ctx.drawImage(this.img.ts, (103 - 96) * 24, 12 * 24, 24, 24, r.x + offX, r.y + offY, 24, 24);
        }
      }

      // Bobby (walking or lawnmower!)
      this.drawBobby(ctx, offX, offY);

      // Mower key warning bubble
      if (this.mowerWarn > 0 && this.mowerWarnTick >= 4 && this.img.hud) {
        let wy = this.py - 38 + offY;
        if (wy < 0) wy += 57;
        ctx.drawImage(this.img.hud, 40, 0, 20, 19, this.px + 2 + offX, wy, 20, 19);
      }

      // Butterfly
      if (this.state === 1 && this.img.bf) {
        ctx.drawImage(this.img.bf, 0, Math.floor(this.bfFrame / 3) * 16, 16, 16, (this.bfX >> 4) + offX, (this.bfY >> 4) + offY, 16, 16);
      }
    }

    drawBobby(ctx, offX, offY) {
      if (!this.onMower) {
        const sp = this.bobbySprites[this.dir];
        if (!sp) return;
        const bx = this.px + offX;
        const by = this.py - 18 + offY - (this.onRaftVisual ? 6 : 0);
        const fr = Math.max(0, this.frame);
        if (this.turboLeft > 0 && this.dir === 3 && this.img.mow) {
          ctx.drawImage(this.img.mow, Math.floor(this.mowAnim / 3) * 24, 24, 24, 24, bx, this.py - 6 + offY, 24, 24);
        }
        ctx.drawImage(sp, fr * 24, 0, 24, 36, bx, by, 24, 36);
        if (this.turboLeft > 0 && this.dir !== 3 && this.img.mow) {
          const ox = this.dir === 0 ? 18 : (this.dir === 1 ? -18 : 0);
          ctx.drawImage(this.img.mow, Math.floor(this.mowAnim / 3) * 24, 24, 24, 24, bx + ox, this.py - 6 + offY, 24, 24);
        }
      } else {
        const sp = this.bobbySprites[7];
        if (!sp) return;
        const specs = [[31, -3, 0, 24, true], [31, -3, 31, -24, true], [24, 0, 62, 0, false], [24, 0, 86, 0, true]];
        const [sw, ox, sx, sprayX, sprayBehind] = specs[Math.min(3, this.dir)];
        const fr = this.frame & 1;
        const drawSpray = () => {
          if ((this.turboLeft > 0 || this.cuttingGrass) && this.img.mow) {
            ctx.drawImage(this.img.mow, Math.floor(this.mowAnim / 3) * 24, this.cuttingGrass ? 0 : 24, 24, 24, this.px + sprayX + offX, this.py - 6 + offY, 24, 24);
          }
        };
        if (sprayBehind) drawSpray();
        ctx.drawImage(sp, sx, fr * 42, sw, 42, this.px + ox + offX, this.py - 24 + offY, sw, 42);
        if (!sprayBehind) drawSpray();
      }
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

    drawHud(ctx) {
      if (this.epIdx !== 99) {
        const elapsed = !this.timerPaused ? Math.max(0, (performance.now() - this.levelStartMs) + this.pausedAccumMs) : this.pausedAccumMs;
        const mins = Math.floor(elapsed / 60000);
        const secs = Math.floor((elapsed % 60000) / 1000);
        this.drawNumber(ctx, 2, 2, mins, 2);
        this.drawNumber(ctx, 34, 2, secs, 2);
        if ((this.timerPaused || secs % 2 === 0) && this.img.numbers) ctx.drawImage(this.img.numbers, 120, 0, 5, 13, 28, 2, 5, 13);
        if (this.img.hud) {
          const fx = this.w - 21;
          ctx.drawImage(this.img.hud, 21, 0, 19, 19, fx, 2, 19, 19);
          this.drawNumber(ctx, fx - 28, 5, this.flowersLeft, 2);
        }
      }
      if (this.overview && this.img.hud) ctx.drawImage(this.img.hud, 0, 0, 21, 19, (this.w - 21) >> 1, 2, 21, 19);
      if (this.epIdx !== 99 && this.hasMowerKey && this.img.hud) ctx.drawImage(this.img.hud, 40, 0, 20, 19, this.w - 22, 23, 20, 19);
      window.BobbyMods.emit('onHudDraw', this.gameId, this, ctx);
    }

    drawWipe(ctx) {
      if (this.wipeMode === 0) return;
      ctx.fillStyle = '#000000';
      const cols = Math.ceil(this.w / 24), rows = Math.ceil(this.h / 24);
      let v = this.wipeVal;
      for (let x = 0; x < cols; x++) {
        const w = Math.max(0, Math.min(24, this.wipeMode === 1 ? (24 - v) : v));
        if (w > 0) ctx.fillRect(x * 24, 0, w, this.h);
        v -= 1.5;
      }
      v = this.wipeVal;
      for (let y = 0; y < rows; y++) {
        const h = Math.max(0, Math.min(24, this.wipeMode === 1 ? (24 - v) : v));
        if (h > 0) ctx.fillRect(0, y * 24, this.w, h);
        v -= 1.5;
      }
    }

    drawMenu(ctx) {
      if (window.BobbyMods.emit('onDrawMenu', this.gameId, this, ctx)) return;
      const yOff = this.easeOffset(this.h);
      const rowStep = 19;
      let y = this.menuTopY - yOff;
      const count = Math.min(this.visMenuRows, this.menuItems.length);
      if (this.menuTop > 0 && this.img.arrows) ctx.drawImage(this.img.arrows, 0, 0, 11, 6, (this.w - 11) >> 1, y - 8, 11, 6);

      for (let i = 0; i < count; i++) {
        const idx = this.menuTop + i;
        const isSel = (idx === this.menuSel);
        const bx = (this.w - this.menuBoxW) >> 1;
        this.drawBox(ctx, bx, y, this.menuBoxW, 17, isSel ? '#ff9000' : '#e07000', '#a05000');
        this.drawBitmapString(ctx, this.menuItems[idx], this.w >> 1, y + 4, true);

        if (this.menuKind === 3 && this.img.misc) {
          const ep = this.menuCodes[idx];
          if (this.epLevel[ep] < 0) ctx.drawImage(this.img.misc, 0, 0, 10, 11, bx + 6, y + 3, 10, 11);
          else if (this.epCleared[ep]) ctx.drawImage(this.img.misc, 21, 0, 18, 11, bx + 4, y + 3, 18, 11);
          else ctx.drawImage(this.img.misc, 10, 0, 11, 11, bx + 6, y + 3, 11, 11);
        } else if (this.menuKind === 2 && this.img.misc) {
          const fl = this.availLangs[this.menuCodes[idx]].flag;
          ctx.drawImage(this.img.misc, 60 + fl * 17, 0, 17, 11, bx + 6, y + 3, 17, 11);
        }
        y += rowStep;
      }
      if (this.menuTop + count < this.menuItems.length && this.img.arrows) ctx.drawImage(this.img.arrows, 0, 6, 11, 6, (this.w - 11) >> 1, y + 2, 11, 6);
      this.drawSoftBar(ctx, this.str(24), this.state !== 12 ? this.str(23) : null);
    }

    drawTextPanel(ctx, topPad, clearBg) {
      if (clearBg) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h); }
      const fullH = this.viewH - topPad;
      const bw = Math.max(20, (this.w - 16) - this.easeOffset(this.w - 16));
      const bh = Math.max(20, fullH - this.easeOffset(fullH));
      const bx = (this.w - bw) >> 1;
      const by = topPad + ((fullH - bh) >> 1);
      this.drawBox(ctx, bx, by, bw, bh);
      if (this.easePhase === 0) {
        const maxL = Math.max(2, Math.floor((bh - 18) / 12));
        const vis = this.dlgLines.slice(this.dlgScroll, this.dlgScroll + maxL);
        let ty = by + ((bh - vis.length * 12) >> 1);
        for (const ln of vis) { this.drawBitmapString(ctx, ln, this.w >> 1, ty, true); ty += 12; }
        if (this.dlgScroll > 0 && this.img.arrows) ctx.drawImage(this.img.arrows, 0, 0, 11, 6, (this.w >> 1) - 10, by + bh - 10, 11, 6);
        if (this.dlgScroll + maxL < this.dlgLines.length && this.img.arrows) ctx.drawImage(this.img.arrows, 0, 6, 11, 6, (this.w >> 1) + 2, by + bh - 10, 11, 6);
      }
    }

    render() {
      const ctx = this.ctx;
      const rs = this.renderScale || 1;
      ctx.setTransform(rs, 0, 0, rs, 0, 0);
      ctx.imageSmoothingEnabled = false;
      window.BobbyMods.emit('onBeforeDraw', this.gameId, this, ctx);

      switch (this.state) {
        case 11: {
          const v = Math.max(0, Math.min(255, this.logoBright | 0));
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, 0, this.w, this.h);
          break;
        }
        case 4:
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.title) window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { logoOverlay: true, viewH: this.viewH });
          if (!this.menuOpen) { if (!window.BobbyMods.emit('onDrawTitleOverlay', this.gameId, this, ctx) && this.titleShowPress) this.drawBanner(ctx, this.str(63), 3, this.h - 27); }
          break;
        case 1:
          this.drawPlayfield(ctx);
          this.drawHud(ctx);
          this.drawWipe(ctx);
          if (!this.menuOpen) {
            if (this.paused) this.drawBanner(ctx, this.str(28), 1, 0);
            else if (this.bannerTicks > 0) this.drawBanner(ctx, this.bannerText, this.bannerPos, 0);
            else if (this.dir === 5) this.drawBanner(ctx, this.str(42), 0, 0);
          }
          break;
        case 2:
          this.drawPlayfield(ctx);
          this.drawHud(ctx);
          this.drawTextPanel(ctx, 18, false);
          this.drawSoftBar(ctx, this.dlgLeft, this.dlgRight);
          break;
        case 5:
          this.drawTextPanel(ctx, 4, true);
          this.drawSoftBar(ctx, null, this.str(23));
          break;
        case 9: {
          this.drawTextPanel(ctx, 38, true);
          this.drawBox(ctx, 8, 4, this.w - 16, 32);
          const icons = HELP_ICONS[this.helpIdx];
          if (icons.length === 0) {
            this.drawBitmapString(ctx, this.str(this.helpIdx === 0 ? 37 : 38), this.w >> 1, 15, true);
          } else if (this.img.ts) {
            let ix = ((this.w - icons.length * 30 + 6) >> 1);
            for (const tid of icons) {
              const r = tid >> 3, c = tid - (r << 3);
              ctx.drawImage(this.img.ts, c * 24, r * 24, 24, 24, ix, 8, 24, 24);
              ix += 30;
            }
          }
          if (this.img.arrows) {
            ctx.drawImage(this.img.arrows, 11, 0, 6, 11, 12, 14, 6, 11);
            ctx.drawImage(this.img.arrows, 17, 0, 6, 11, this.w - 18, 14, 6, 11);
          }
          this.drawSoftBar(ctx, null, this.str(23));
          break;
        }
        case 7: {
          if (this.wipeMode > 0) this.drawPlayfield(ctx);
          else { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h); }
          const bw = Math.min(this.w - 16, 200), bh = this.clearedLines.length * 14 + 16;
          const bx = (this.w - bw) >> 1, by = (this.viewH - bh) >> 1;
          this.drawBox(ctx, bx, by, bw, bh);
          let y = by + 10;
          for (const ln of this.clearedLines) { this.drawBitmapString(ctx, ln, this.w >> 1, y, true); y += 14; }
          this.drawSoftBar(ctx, this.str(25), this.customLevel ? this.str(23) : null);
          break;
        }
        case 8: {
          ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.end) {
            const ex = (this.w - this.img.end.width) >> 1, ey = (this.h - this.img.end.height) >> 1;
            ctx.drawImage(this.img.end, ex, ey);
            const cw = Math.ceil(this.img.end.width / 3), ch = Math.ceil(this.img.end.height / 3);
            ctx.fillStyle = '#000000';
            for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
              if (!this.hasUnlockedPuzzlePiece(PUZZLE_MAP[r * 3 + c])) ctx.fillRect(ex + c * cw, ey + r * ch, cw, ch);
            }
          }
          if (this.endKind === 0) this.drawBitmapString(ctx, this.str(41), this.w >> 1, 12, true);
          break;
        }
        case 10:
          this.drawTextPanel(ctx, 16, true);
          this.drawSoftBar(ctx, this.confirmKind === 2 ? this.str(24) : this.str(26), this.confirmKind === 2 ? null : this.str(27));
          break;
      }

      if (this.menuOpen) this.drawMenu(ctx);
      if (this.menuBtnShow && this.wipeMode === 0 && this.img.arrows) {
        ctx.drawImage(this.img.arrows, 0, 6, 11, 6, 4, this.h - 10, 11, 6);
      }
      window.BobbyMods.emit('onAfterDraw', this.gameId, this, ctx);
    }

    // ---- External Controls ----
    triggerSoftLeft() { window.MidiSynth.ensureContext(); this.inSoftLeft = true; this.anyKey = true; }
    triggerSoftRight() { window.MidiSynth.ensureContext(); this.inSoftRight = true; this.anyKey = true; }
    quickRestart() { if (this.state === 1 && !this.menuOpen) this.initPlayLevel(); }

    handleKeyDown(e) {
      window.MidiSynth.ensureContext();
      this.anyKey = true;
      if (!this.cheatUnlocked && /^[0-9]$/.test(e.key)) {
        const c = e.key.charCodeAt(0);
        if (c === CHEAT_SEQ[this.cheatPos]) {
          if (++this.cheatPos >= CHEAT_SEQ.length) { this.cheatPos = 0; this.cheatUnlocked = true; }
        } else this.cheatPos = 0;
      }
      if (this.state === 1 && this.cheatEnabled) {
        if (e.key === '*') this.cheatStar = true;
        else if (e.key === '#' && this.cheatStar) { this.cheatStar = false; this.coins += 5; }
        else this.cheatStar = false;
      }

      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Numpad8') { this.inUp = true; return true; }
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Numpad2') { this.inDown = true; return true; }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'Numpad4') { this.inLeft = true; return true; }
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Numpad6') { this.inRight = true; return true; }
      if (e.code === 'Space' || e.code === 'Numpad5' || e.code === 'Digit5') { this.inFire = true; return true; }
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyQ' || e.code === 'KeyZ') {
        if (this.state === 1 && !this.menuOpen && (e.code === 'Enter' || e.code === 'NumpadEnter')) { this.inFire = true; return true; }
        this.inSoftLeft = true; return true;
      }
      if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyE' || e.code === 'KeyX') { this.inSoftRight = true; return true; }
      if (e.code === 'KeyR' && !e.repeat && this.state === 1 && !this.menuOpen) { this.quickRestart(); return true; }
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
      this.anyKey = true;
      if (button === 2) { this.inSoftRight = true; return; }
      if (this.menuOpen) {
        const cmg = window.BobbyStdCamMod && window.BobbyStdCamMod.getMenuGeometry(this);
        const count = cmg ? cmg.count : Math.min(this.visMenuRows, this.menuItems.length);
        const row = cmg ? Math.floor((ly - cmg.topY) / cmg.rowH) : Math.floor((ly - this.menuTopY) / 19);
        if (row >= 0 && row < count) { this.menuSel = this.menuTop + row; this.inSoftLeft = true; }
        return;
      }
      if (this.state === 4 || this.state === 7 || this.state === 8 || this.state === 10 || this.state === 2) {
        this.inSoftLeft = true; return;
      }
      if (this.state === 9) {
        if (ly < 40) { if (lx < this.w / 2) this.inLeft = true; else this.inRight = true; }
        else this.inSoftRight = true;
        return;
      }
      if (this.state === 1) {
        const offX = this.cols * 24 < this.w ? ((this.w - this.cols * 24) >> 1) : -this.camX;
        const offY = this.rows * 24 < this.h ? ((this.h - this.rows * 24) >> 1) : -this.camY;
        const bx = this.px + 12 + offX, by = this.py + 12 + offY;
        const dx = lx - bx, dy = ly - by;
        if (Math.hypot(dx, dy) < 14) { this.inFire = true; return; }
        const pulse = (prop) => { this[prop] = true; setTimeout(() => { this[prop] = false; }, 75); };
        if (Math.abs(dx) >= Math.abs(dy)) pulse(dx < 0 ? 'inLeft' : 'inRight');
        else pulse(dy < 0 ? 'inUp' : 'inDown');
      }
    }
  }

  return { create(canvas, pack, options) { return new Bobby4Instance(canvas, pack, options); } };
})();
