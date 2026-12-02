// Bobby Carrot 5: Forever & 9 Level Up! DLCs (FDG) — Faithful Web Engine Port from Bobby_5.java / a_5.java
// Features: 32x32 HD 16-col Tileset (ts.png), Animated Tiles (ta.png), Hang Glider (b9.png), Shovel (b8.png),
// Lawnmower (b7.png), Cannon & Mirrors & Breakable Rocks, Wind Fans & Clouds, Beanstalk Vines, Crumbling Bridges,
// Slippery Ice, Waterfall Rafts, Color Gates, Timed 60s Bonus Levels, Shop, Jukebox, Train, Sandman, Stars & Custom JSON
window.Bobby5Engine = (function () {
  const UPGRADE_COSTS = [5, 10, 30, 20, 10, 25, 10];
  const LAWN_VARIANTS = [94, 95, -112, -111];
  const CHEAT_SEQ = [49, 49, 51, 51, 55, 55, 57, 57]; // 1-1-3-3-7-7-9-9
  const RESET_SEQ = [57, 49, 51, 51, 55];             // 9-1-3-3-7 (RMS reset in DLC)
  const EASE_CURVE = [0, 0, 1, 3, 5, 8, 12, 17, 23, 31, 41, 53, 70, 91, 118, 153, 198, 256, 256];
  const HELP_STR_IDS = [59, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80];
  const HELP_ICONS = [
    [], [], [-54, -52], [-57, -56], [-106], [-36, -96, -35], [-72, -74, -94], [-19],
    [-61, -58, -65, -62], [-80, -81], [-71, -69, -66, -67, -92], [89, 87, -90], [-20],
    [-13], [-12, -11], [-29, -24, -40, -39], [-79, -78, -76, -77], [-44, -43, -42],
    [-32, -30, -14, -15], [-48, -45, -87, -86], [-49, -33], [-97, 124], [-10]
  ];

  const FALLBACK_STRINGS = Array.from({ length: 125 }, (_, i) => {
    const map = {
      0: 'NEW GAME', 1: 'CONTINUE', 2: 'ON', 3: 'OFF', 4: 'SOUND: ', 5: 'VOLUME: ',
      6: 'JUKEBOX', 7: 'INGAME 1', 8: 'INGAME 2', 9: 'INGAME 3', 10: 'BONUS', 11: 'CLEARED',
      12: 'MOWER', 13: 'SANDMAN', 14: 'SHOP', 15: 'UNIVERSE', 16: 'FLYING',
      17: 'LANGUAGE', 18: 'HELP', 19: 'ABOUT', 20: 'EXIT LEVEL', 21: 'QUIT GAME',
      22: 'SHOP', 23: 'TRAIN', 24: 'CODES', 25: 'STATION 1', 26: 'STATION 2', 27: 'RESTART',
      28: 'MENU', 29: 'BACK', 30: 'OK', 31: 'CONTINUE', 32: 'YES', 33: 'NO',
      37: 'PAUSED', 38: 'LOADING...', 39: 'LEVEL ', 40: 'SANDMAN', 41: 'STATION', 42: 'BONUS', 43: 'INTRO',
      44: 'CLEARED!', 45: 'TIME: ', 46: 'COINS: ', 47: 'TOTAL: ', 48: '/', 49: 'STORY', 50: 'CONTROLS',
      51: 'ERROR!', 52: 'BOBBY CARROT 5: FOREVER#(C) FDG#BC ENGINE V5.27',
      53: 'PRESS ANY KEY', 54: 'TIME UP!', 55: 'EXIT LEVEL?', 56: 'QUIT GAME?', 57: 'ENABLE SOUND?',
      81: 'PRESS ANY KEY', 87: 'TURBO SHOES: ', 88: 'COIN RADAR: ', 89: 'MUSIC: ', 90: 'RND',
      98: 'NOT ENOUGH COINS!', 99: 'BUY ITEM?', 100: 'COINS: ', 101: '#',
      102: 'STARS: ', 103: '#GENERATE CODE?', 104: 'COLLECT STARS FIRST!',
      105: 'GENERATING...', 106: 'CODE SAVED!', 107: 'REDEEMED ', 108: ' STARS!',
      109: 'WELCOME!', 110: 'WELCOME TO BOBBY CARROT 5!', 111: 'BOBBY CARROT FOREVER!',
      112: 'FLY TO THE STARS?', 113: 'TIMED BONUS! ', 114: 'FREE ENTRY!',
      115: 'PLAY FOR 3 COINS? YOU HAVE ', 116: '#', 117: 'PLAY WITHOUT COINS?', 118: 'GO!',
      119: 'BUY TRAIN TICKETS IN THE SHOP!', 120: 'STAR COLLECTED! TOTAL: ', 121: '#', 122: 'YOUR CODES:##',
    };
    return map[i] || `TEXT ${i}`;
  });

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

  class Bobby5Instance {
    constructor(canvas, pack, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.ctx.imageSmoothingEnabled = false;
      this.pack = pack;
      this.gameId = pack.gameId || 'b5';
      const dlcMatch = String(this.gameId).match(/^b5_dlc(\d+)$/);
      this.dlcOrder = dlcMatch ? parseInt(dlcMatch[1], 10) : 0;
      this.saveKey = 'bobby5_rms_' + this.gameId;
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
      this.viewH = this.h - 20;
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

      // Cheats (1-1-3-3-7-7-9-9, *#, and 9-1-3-3-7 RMS reset)
      this.cheatPos = 0;
      this.cheatUnlocked = false;
      this.resetUnlocked = false;
      this.cheatEnabled = false;
      this.cheatStar = false;
      this.resetPos = 0;
      this.resetUnlocked = false;

      // State Machine
      this.state = 10; // 10=logo, 4=title, 1=play, 2=dlg, 5=text, 7=cleared, 8=help, 9=confirm, 12=train, 14=starOutro, 15=starAward
      this.running = false;
      this.rafId = 0;
      this.lastTs = 0;
      this.accum = 0;
      this.logoFrame = 0;
      this.logoTick = 0;
      this.logoHold = 0;
      this.logoPhase = -1;

      // Wipe transition
      this.wipeMode = 0;
      this.wipeVal = 0;

      // Persistent Save & Episodes
      this.soundOn = true;
      this.volumeLevel = 3; // 1..5
      this.langCode = 'EN';
      this.availLangs = [];
      this.strings = FALLBACK_STRINGS.slice();
      this.episodes = []; // auto-discovered from 01.dat..09.dat!
      this.hasSpecial00 = false;

      this.epLevel = [];   // A[]
      this.epCleared = []; // B[]
      this.shopOwned = [0, 0, 0, 0, 0, 0, 0]; // D[0..6]
      this.useRadar = false;
      this.useShoes = false;
      this.musicChoice = 0; // H (-1=random, 0..2)
      this.coins = 0;       // I
      this.collectedCoins = {}; // lvKey -> ['x,y', ...]
      this.runCollectedCoins = [];
      this.stars = 0;       // J
      this.starMask = 0;    // K bitmask
      this.introDone = false; // G

      // Grid & Overlays (32x32 tiles!)
      this.cols = 16; this.rows = 16;
      this.grid = [];     // cq (Int8Array)
      this.overlays = []; // cr (Int8Array, -1 = empty)
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;

      // Smooth Camera & Cutscene Pan
      this.camX = 0; this.camY = 0;
      this.tgtCamX = 0; this.tgtCamY = 0;
      this.velCamX = 0; this.velCamY = 0;
      this.decCamX = 0; this.decCamY = 0;
      this.maxCamX = 0; this.maxCamY = 0;
      this.camSnap = false;
      this.camHoldTicks = 0; // aQ
      this.shakeTicks = 0;

      // Dynamic Objects (Rafts -20, Clouds -32,-31,-30)
      this.dynamics = [];
      this.vines = [];      // growing beanstalks { x, y, step, timer }
      this.cracks = [];     // breaking rocks { x, y, timer }

      // Wind Fans & Cannon
      this.fanUp = null;   this.fanUpOn = false;
      this.fanDown = null; this.fanDownOn = false;
      this.fanLeft = null; this.fanLeftOn = false;
      this.fanRight = null;this.fanRightOn = false;
      this.cannonPos = null;
      this.cannonState = -1; // -1=idle, 0=charging, 1=flying
      this.cannonTimer = 0;
      this.ballX = -1; this.ballY = -1;
      this.ballDir = 0; this.ballNextDir = -1; this.ballRem = 4; this.ballSpin = 0;

      // Bobby Entity
      this.tileX = 0; this.tileY = 0;
      this.px = 0; this.py = 0;
      this.dir = 6; this.prevDir = 3;
      this.moveRem = 0;
      this.frame = 9;
      this.animFwd = false;
      this.animSkip = false;
      this.idleTicks = 0;
      this.stepTriggered = false;
      this.hasMowerKey = false; // cT
      this.hasGlider = false;   // cU
      this.hasShovel = false;   // cV
      this.beans = 0;           // cz
      this.onMower = false;     // bf
      this.onVine = false;      // bg
      this.gliding = false;     // bj
      this.gliderAction = 0;    // aY (1=takeoff, 2=land)
      this.mowerAction = 0;     // aU (1=board, 2=dismount)
      this.cuttingGrass = false;// bh
      this.fastShoes = false;   // bi
      this.onIce = false;       // bk
      this.afterDig = false;    // bl
      this.digTicks = 0;        // aZ
      this.turboLeft = 0;       // aK
      this.mowAnim = 0;
      this.elevY = 0;           // aT (raft=8, glider=16)
      this.warnIcon = 0; this.warnTicks = 0; this.warnBlink = 0;
      this.alarmFrame = -1;
      this.pushRaft = false; this.raftIdx = -1;
      this.pendTrapX = -1; this.pendTrapY = -1;
      this.pendRotX = -1;  this.pendRotY = -1;
      this.pendMirX = -1;  this.pendMirY = -1;
      this.pendBrgX = -1;  this.pendBrgY = -1;
      this.crumbleX = -1;  this.crumbleY = -1; this.crumbleTimer = 0;
      this.pendEggX = -1;  this.pendEggY = -1;

      // Weather, Butterfly, Stars & Sparkles
      this.snowMode = false;
      this.snowX = [0, 0, 0, 0, 0];
      this.snowY = [0, 0, 0, 0, 0];
      this.prevCamY = 0;
      this.bfX = 0; this.bfY = 0; this.bfTgtX = 0; this.bfTgtY = 0; this.bfFrame = 0; this.bfUp = true;
      this.radarX = -1; this.radarY = -1; this.radarTimer = 0;
      this.sparkles = Array.from({ length: 5 }, () => ({ x: 0, y: 0, f: -1 }));

      // Episode / Level State
      this.epNum = 1;       // bS (0=special 00.dat, 1..N=episodes)
      this.levelNum = 1;    // bR
      this.lastEp = 1;
      this.goalsLeft = 0;   // cy
      this.isCarrotMode = true; // cQ
      this.isTimedBonus = false; // cR
      this.bonusStarted = false; // db
      this.bonusTicket = false;  // da
      this.bonusNoCoins = false; // dc
      this.coinsGot = 0;
      this.runCollectedCoins = [];
      this.coinsTotal = 0;
      this.levelStartMs = 0;
      this.pausedAccumMs = 0;
      this.timerPaused = true;

      // Tile Animation Counters
      this.animTick = 0;
      this.anim8 = 0; this.anim6 = 0; this.anim4 = 0; this.anim3 = 0;
      this.coinGlint = false;

      // UI / Menus / Dialogs / Special Scenes
      this.menuOpen = false;
      this.menuBtnShow = false;
      this.paused = false;
      this.overview = false;
      this.menuKind = 0;
      this.menuSub = -1;
      this.menuItems = [];
      this.menuCodes = [];
      this.menuSel = 0; this.menuTop = 0;
      this.visMenuRows = 6;
      this.menuBoxW = 200;
      this.menuTopY = 50;
      this.bannerTicks = 0; this.bannerText = ''; this.bannerPos = 1;
      this.easePhase = 0; this.easeStep = 0; this.easeCb = -1;
      this.titleBlink = 0; this.titleShowPress = true;
      this.titlePhase = 0; this.titleVx = 0; this.titleVy = 0; this.titleTargetY = 140;
      this.trainBg1 = 0; this.trainBg2 = 0;

      // Dialog / Text / Help / Cleared / Outro
      this.dlgAction = -1;
      this.dlgLeft = null; this.dlgRight = null;
      this.dlgScroll = 0; this.dlgLines = [];
      this.confirmKind = 0;
      this.textReturnState = 4; this.textReturnMenu = false;
      this.helpIdx = 0;
      this.clearedLines = [];
      this.outroParts = []; this.outroIdx = 0; this.outroTimer = 0; this.outroStarX = -1;

      this.img = {};
      this.bobbySprites = new Array(10).fill(null);
      this.currentMidi = null;
    }

    getImg(name) { return window.BobbyVault.getImageWithMods(this.pack, name); }
    getFile(name) { return window.BobbyVault.getFileWithMods(this.pack, name); }
    str(idx) {
      const base = (this.strings && this.strings[idx] != null) ? this.strings[idx] : (FALLBACK_STRINGS[idx] || '');
      return window.BobbyMods.emit('onTranslateString', this.gameId, this, base, idx);
    }

    discoverLanguages() {
      const cands = [
        { code: 'DE', label: 'DEUTSCH', flag: 0 },
        { code: 'EN', label: 'ENGLISH', flag: 1 },
        { code: 'FR', label: 'FRANCAIS', flag: 2 },
        { code: 'IT', label: 'ITALIANO', flag: 3 },
        { code: 'SP', label: 'ESPANOL', flag: 4 },
        { code: 'PG', label: 'PORTUGUES', flag: 5 }
      ];
      this.availLangs = cands.filter((c) => !!this.getFile(`${c.code}.dat`));
      if (this.availLangs.length === 0) this.availLangs = [cands[1]];
      if (!this.availLangs.some((c) => c.code === this.langCode)) this.langCode = this.availLangs[0].code;
    }

    loadLanguage(code) {
      const data = this.getFile(`${code}.dat`) || this.getFile('EN.dat');
      const parsed = readDatStrings(data);
      this.strings = parsed ? parsed : FALLBACK_STRINGS.slice();
    }

    discoverEpisodes() {
      this.hasSpecial00 = !!this.getFile('00.dat');
      this.episodes = [];
      const langMap = { DE: 0, EN: 1, FR: 2, IT: 3, SP: 4, PG: 5 };
      const li = langMap[this.langCode] != null ? langMap[this.langCode] : 1;

      for (let ep = 1; ep <= 9; ep++) {
        const fname = `0${ep}.dat`;
        const data = this.getFile(fname);
        if (!data) continue;
        const parsed = window.BobbyVault.parseBc5DatFile(data);
        if (!parsed || parsed.levels.length === 0) continue;
        const hdr = parsed.header;
        const lObj = (hdr && hdr.langs && (hdr.langs[li] || hdr.langs[1] || hdr.langs[0])) || null;
        this.episodes.push({
          epNum: ep,
          diff: hdr ? hdr.diff : 1,
          name: (lObj && lObj.name) ? lObj.name : `EPISODE ${ep}`,
          outro: (lObj && lObj.outro) ? lObj.outro : 'CONGRATULATIONS!',
          levelCount: parsed.levels.length,
          parsed
        });
      }
      while (this.epLevel.length < this.episodes.length) this.epLevel.push(0);
      while (this.epCleared.length < this.episodes.length) this.epCleared.push(false);
    }

    playTrack(name, loop) {
      if (!this.soundOn) return;
      if (loop && this.currentMidi === name && window.BobbyAudio.isMidiPlaying()) return;
      this.currentMidi = loop ? name : null;
      window.BobbyAudio.playMidi(name, loop);
    }
    stopTrack() { this.currentMidi = null; window.BobbyAudio.stopMidi(); }

    setResolution(w, h, renderScale) {
      this.w = Math.max(176, w | 0);
      this.h = Math.max(176, h | 0);
      this.viewH = this.h - 20;
      if (renderScale != null) this.renderScale = Math.max(1, Math.min(12, Math.round(renderScale)));
      const rs = this.renderScale || 1;
      this.canvas.width = this.w * rs;
      this.canvas.height = this.h * rs;
      this.ctx.setTransform(rs, 0, 0, rs, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      this.visMenuRows = Math.max(4, Math.floor((this.viewH - 22) / 25));
      if ((this.menuOpen || this.state === 12) && this.menuItems) {
        this.menuTopY = (this.viewH - Math.min(this.visMenuRows, this.menuItems.length) * 25) >> 1;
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
      this.discoverEpisodes();
      this.visMenuRows = Math.max(4, Math.floor((this.viewH - 22) / 25));
      window.BobbyMods.emit('onInit', this.gameId, this);

      if (this.customLevel) {
        this.startCustomLevel(this.customLevel);
      } else if (this.startLevel) {
        this.customLevel = null;
        this.epNum = (this.startLevel.epNum != null) ? (this.startLevel.epNum | 0) : 1;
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
        while (this.accum >= stepMs && n < 4) { this.accum -= stepMs; n++; this.tick(); }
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
      this.img.numbers = this.getImg('numbers.png');
      this.img.arrows = this.getImg('arrows.png');
      this.img.misc = this.getImg('misc.png');
      this.img.ts = this.getImg('ts.png') || this.getImg('tileset.png');
      this.img.ta = this.getImg('ta.png');
      this.img.mow = this.getImg('mow.png');
      this.img.hud = this.getImg('hud.png');
      this.img.bf = this.getImg('bf.png');
      this.img.alarm = this.getImg('alarm.png');
      this.img.train = this.getImg('train.png');
      this.img.sleep = this.getImg('sleep.png');
      for (let i = 0; i < 10; i++) this.bobbySprites[i] = this.getImg(`b${i}.png`);
    }

    // ---- Persistence ----
    loadPersistentData() {
      try {
        const raw = JSON.parse(localStorage.getItem(this.saveKey) || 'null');
        if (!raw) return;
        if (typeof raw.soundOn === 'boolean') this.soundOn = raw.soundOn;
        if (typeof raw.volumeLevel === 'number') this.volumeLevel = raw.volumeLevel;
        if (raw.langCode) this.langCode = raw.langCode;
        if (Array.isArray(raw.epLevel)) this.epLevel = raw.epLevel;
        if (Array.isArray(raw.epCleared)) this.epCleared = raw.epCleared;
        if (Array.isArray(raw.shopOwned)) this.shopOwned = raw.shopOwned;
        this.useRadar = !!raw.useRadar;
        this.useShoes = !!raw.useShoes;
        if (typeof raw.musicChoice === 'number') this.musicChoice = raw.musicChoice;
        this.coins = raw.coins | 0;
        this.stars = raw.stars | 0;
        this.starMask = raw.starMask | 0;
        this.introDone = !!raw.introDone;
        if (raw.collectedCoins && typeof raw.collectedCoins === 'object') this.collectedCoins = raw.collectedCoins;
      } catch (e) {}
    }

    savePersistentData() {
      try {
        localStorage.setItem(this.saveKey, JSON.stringify({
          soundOn: this.soundOn, volumeLevel: this.volumeLevel, langCode: this.langCode,
          epLevel: this.epLevel, epCleared: this.epCleared, shopOwned: this.shopOwned,
          useRadar: this.useRadar, useShoes: this.useShoes, musicChoice: this.musicChoice,
          coins: this.coins, stars: this.stars, starMask: this.starMask, introDone: this.introDone,
          collectedCoins: this.collectedCoins
        }));
      } catch (e) {}
    }

    // ---- Level Loading ----
    recalcCameraBounds() {
      this.maxCamX = Math.max(0, this.cols * 32 - this.w);
      this.maxCamY = Math.max(0, this.rows * 32 - this.h);
    }

    loadDatLevel(epNum, lvNum) {
      const fname = (epNum < 10 ? '0' : '') + epNum + '.dat';
      const data = this.getFile(fname);
      if (!data) throw new Error(`Файл ${fname} не найден в .jar`);
      const parsed = window.BobbyVault.parseBc5DatFile(data);
      const lv = parsed.levels[lvNum - 1];
      if (!lv) throw new Error(`Уровень ${lvNum} не найден в ${fname}`);

      this.cols = lv.width; this.rows = lv.height;
      this.grid = Array.from({ length: this.rows }, (_, y) => Int8Array.from(lv.tiles[y]));
      this.overlays = Array.from({ length: this.rows }, () => new Int8Array(this.cols).fill(-1));
      const lvKey = (!this.replayMode && epNum !== 0) ? `${epNum}-${lvNum}` : null;
      const prevSet = new Set((lvKey && Array.isArray(this.collectedCoins[lvKey])) ? this.collectedCoins[lvKey] : []);
      this.coinsTotal = 0;
      for (const [k, b] of Object.entries(lv.overlays || {})) {
        const [oy, ox] = k.split(',').map(Number);
        if (oy >= 0 && oy < this.rows && ox >= 0 && ox < this.cols) {
          if (b === -8) {
            this.coinsTotal++;
            if (!prevSet.has(`${ox},${oy}`)) this.overlays[oy][ox] = -8;
          } else {
            this.overlays[oy][ox] = b;
          }
        }
      }
      this.dynamics = (lv.dynamics || []).map((d) => ({ type: d.type, x: d.x * 32, y: d.y * 32, dir: 4, rem: 0, fast: false }));
      this.visualOverrides = null;
      this.tilesetSource = this.gameId;
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, { custom: false, epNum, lvNum, grid: this.grid });
    }

    startCustomLevel(lvl) {
      this.customLevel = lvl;
      this.epNum = 1; this.levelNum = 1;
      this.initPlayLevel();
      this.state = 1;
      this.menuBtnShow = true;
    }

    loadCustomGrid(lvl) {
      const w = Math.max(8, Math.min(48, lvl.width || (lvl.tiles && lvl.tiles[0] ? lvl.tiles[0].length : 16)));
      const h = Math.max(8, Math.min(48, lvl.height || (lvl.tiles ? lvl.tiles.length : 16)));
      this.cols = w; this.rows = h;
      this.grid = Array.from({ length: h }, () => new Int8Array(w));
      this.overlays = Array.from({ length: h }, () => new Int8Array(w).fill(-1));
      this.dynamics = [];
      this.coinsTotal = 0;

      // Map editor unsigned tile IDs (>=201 are overlay/dynamic objects!)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const raw = (lvl.tiles && lvl.tiles[y] && lvl.tiles[y][x] != null) ? (lvl.tiles[y][x] & 255) : 0;
          const sb = (raw << 24) >> 24;
          if (raw === 236) { this.grid[y][x] = 85; this.dynamics.push({ type: -20, x: x * 32, y: y * 32, dir: 4, rem: 0, fast: false }); }
          else if (raw === 224 || raw === 225 || raw === 226) { this.grid[y][x] = 71; this.dynamics.push({ type: sb, x: x * 32, y: y * 32, dir: 4, rem: 0, fast: false }); }
          else if (raw === 215) {
            this.grid[y][x] = 94;
            this.overlays[y][x] = -41;
            if (x + 1 < w) this.overlays[y][x + 1] = -40;
            if (x + 2 < w) this.overlays[y][x + 2] = -39;
          } else if (raw >= 201 && raw <= 254) {
            this.grid[y][x] = (raw === 212) ? 71 : 94;
            this.overlays[y][x] = sb;
            if (sb === -8) this.coinsTotal++;
          } else {
            this.grid[y][x] = sb;
          }
        }
      }
      if (lvl.overlays) {
        for (const [k, b] of Object.entries(lvl.overlays)) {
          const [oy, ox] = k.split(',').map(Number);
          if (oy >= 0 && oy < h && ox >= 0 && ox < w) {
            this.overlays[oy][ox] = b;
            if (b === -8) this.coinsTotal++;
          }
        }
      }
      if (Array.isArray(lvl.dynamics)) {
        for (const d of lvl.dynamics) this.dynamics.push({ type: d.type, x: d.x * 32, y: d.y * 32, dir: 4, rem: 0, fast: false });
      }
      this.visualOverrides = lvl.visualOverrides || null;
      this.tilesetSource = lvl.tilesetSource || this.gameId;
      this.recalcCameraBounds();
      window.BobbyMods.emit('onLevelLoad', this.gameId, this, { custom: true, level: lvl, grid: this.grid });
    }

    scanLevelObjects() {
      const shopStock = (this.epNum === 0 && this.levelNum === 1)
        ? [1 - this.shopOwned[0], 1 - this.shopOwned[1], 1 - this.shopOwned[2], 1 - this.shopOwned[3], 2 - this.shopOwned[4], 1 - this.shopOwned[5], 1 - this.shopOwned[6]]
        : [0, 0, 0, 0, 0, 0, 0];

      this.goalsLeft = 0;
      this.isCarrotMode = true;
      this.isTimedBonus = (this.epNum !== 0 && (this.levelNum === 11 || this.levelNum === 12));
      this.snowMode = false;
      this.fanUp = this.fanDown = this.fanLeft = this.fanRight = null;
      this.fanUpOn = this.fanDownOn = this.fanLeftOn = this.fanRightOn = false;
      this.cannonPos = null; this.cannonState = -1;
      this.vines = []; this.cracks = [];
      let foundStart = false;

      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const b = this.grid[y][x];
          const ov = this.overlays[y][x];
          const ub = b & 255;
          if (b === -107) {
            this.tileX = x; this.tileY = y; this.px = x * 32; this.py = y * 32; foundStart = true;
          } else if (b === -56) {
            this.goalsLeft++;
          } else if (b === 77) {
            this.snowMode = true;
          } else if (this.epNum === 0 && this.levelNum === 1 && ub >= 151 && ub <= 157) {
            const si = ub - 151;
            if (shopStock[si] > 0) shopStock[si]--;
            else this.grid[y][x] = -98;
          }
          if (ov === -54) { this.isCarrotMode = true; this.goalsLeft++; }
          else if (ov === -53) { this.isCarrotMode = false; this.goalsLeft++; }
          else if (ov === -48) this.fanUp = { x, y };
          else if (ov === -47) this.fanDown = { x, y };
          else if (ov === -46) this.fanLeft = { x, y };
          else if (ov === -45) this.fanRight = { x, y };
          else if (ov === -41) this.cannonPos = { x, y };
        }
      }
      if (!foundStart) { this.tileX = 1; this.tileY = 1; this.px = 32; this.py = 32; }
    }

    getLevelMusic() {
      if (this.onMower) return 'mow.mid';
      if (this.epNum !== 0) {
        if (this.isTimedBonus) return this.bonusStarted ? 'bonus.mid' : 'shop.mid';
        const tr = this.musicChoice !== -1 ? this.musicChoice : Math.floor(Math.random() * (this.shopOwned[4] + 1));
        return `ingame${tr}.mid`;
      }
      if (this.levelNum === 2 || this.levelNum === 4 || this.levelNum === 5) return 'sandman.mid';
      return 'shop.mid';
    }

    initPlayLevel() {
      this.cheatUnlocked = false;
      this.resetUnlocked = false;
      this.startWipe(true);
      if (this.customLevel) this.loadCustomGrid(this.customLevel);
      else this.loadDatLevel(this.epNum, this.levelNum);
      this.scanLevelObjects();

      const mw = this.cols * 32, mh = this.rows * 32;
      if (this.snowMode) {
        for (let i = 0; i < 5; i++) { this.snowX[i] = Math.floor(Math.random() * this.w) << 4; this.snowY[i] = Math.floor(Math.random() * this.h) << 4; }
      } else {
        this.bfTgtX = Math.random() < 0.5 ? -16 : mw;
        this.bfTgtY = Math.floor(Math.random() * Math.max(1, mh - 16));
        this.bfX = this.bfTgtX << 4; this.bfY = this.bfTgtY << 4;
      }
      this.radarX = -1;
      this.coinsGot = 0;
      this.runCollectedCoins = [];
      this.bonusStarted = false; this.bonusTicket = false; this.bonusNoCoins = false;
      this.beans = 0;
      this.timerPaused = true; this.pausedAccumMs = 0;
      this.paused = false; this.overview = false; this.camSnap = false;
      this.moveRem = 0; this.dir = 6; this.frame = 9; this.animFwd = false; this.animSkip = false;
      this.stepTriggered = false; this.pushRaft = false; this.raftIdx = -1;
      this.hasMowerKey = false; this.hasGlider = false; this.hasShovel = false;
      this.onMower = false; this.onVine = false; this.gliding = false;
      this.gliderAction = 0; this.mowerAction = 0; this.cuttingGrass = false;
      this.fastShoes = false; this.onIce = false; this.afterDig = false; this.digTicks = 0;
      this.turboLeft = 0; this.elevY = 0; this.warnTicks = 0; this.alarmFrame = -1;
      this.shakeTicks = 0; this.camHoldTicks = 0; this.idleTicks = 0;
      this.pendTrapX = -1; this.pendRotX = -1; this.pendMirX = -1;
      this.pendBrgX = -1; this.crumbleX = -1; this.pendEggX = -1;
      this.updateCameraTarget();
      this.camX = this.tgtCamX; this.camY = this.tgtCamY; this.prevCamY = this.camY;

      const dispEp = this.dlcOrder > 0 ? (this.dlcOrder * 4 + this.epNum) : this.epNum;
      let label = this.customLevel ? (this.customLevel.title || 'CUSTOM LEVEL') : `${this.str(39)}${dispEp}-${this.levelNum}`;
      if (!this.customLevel && this.epNum === 0) {
        const names = [22, 40, 41, 42, 43];
        label = this.str(names[Math.min(4, Math.max(0, this.levelNum - 1))]);
      } else if (!this.customLevel && this.isTimedBonus) {
        label = this.str(42);
      }
      this.bannerTicks = 75; this.bannerText = label; this.bannerPos = 1;
      this.playTrack(this.getLevelMusic(), true);
      this.menuBtnShow = true;
      this.setSoftkeys(this.str(28), null);
      if (window.BobbyReplays && this.epNum !== 0) {
        const dispEp = this.dlcOrder > 0 ? (this.dlcOrder * 4 + this.epNum) : this.epNum;
        window.BobbyReplays.onLevelStart(this, {
          custom: !!this.customLevel,
          gameId: this.gameId,
          levelKey: `${this.gameId}:ep${this.epNum}:${this.levelNum}`,
          levelLabel: `Эпизод ${dispEp} · Ур. ${this.levelNum}${this.isTimedBonus ? ' (Бонус)' : ''}`,
          startSpec: { epNum: this.epNum, level: this.levelNum }
        });
      }
    }

    // ---- Camera & Wipe ----
    startWipe(opening) { this.wipeVal = 0; this.wipeMode = opening ? 1 : 2; }
    updateCameraTarget(cx, cy) {
      const tx = cx != null ? cx : this.px;
      const ty = cy != null ? cy : this.py;
      this.tgtCamX = Math.max(0, Math.min(this.maxCamX, (tx + 16) - (this.w >> 1)));
      this.tgtCamY = Math.max(0, Math.min(this.maxCamY, (ty + 16) - (this.h >> 1)));
    }
    stepSmoothCamera() {
      const dx = this.tgtCamX - this.camX, dy = this.tgtCamY - this.camY;
      const adx = Math.abs(dx), ady = Math.abs(dy);
      const maxV = (this.camSnap || this.overview || this.camHoldTicks > 0) ? 16 : 4;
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

    // ---- Core Mechanics (1-to-1 with a_5.java) ----
    overlap32(x1, y1, x2, y2) { return (y1 + 31) >= y2 && y1 <= (y2 + 31) && (x1 + 31) >= x2 && x1 <= (x2 + 31); }

    dynBlocked(px, py, selfIdx, dir) {
      for (let i = 0; i < this.dynamics.length; i++) {
        if (i === selfIdx) continue;
        const d = this.dynamics[i];
        if (selfIdx === -1) {
          let rx = d.x, ry = d.y;
          if (d.dir === 0) rx -= d.rem; else if (d.dir === 1) rx += d.rem;
          else if (d.dir === 2) ry -= d.rem; else if (d.dir === 3) ry += d.rem;
          if (this.overlap32(px, py, rx, ry)) return true;
        } else if (d.dir !== dir && this.overlap32(px, py, d.x, d.y)) return true;
      }
      return false;
    }

    canDynEnter(tx, ty, dir, type) {
      if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return false;
      const ov = this.overlays[ty][tx];
      if (ov === -44 || ov === -43 || ov === -42 || (ov >= -29 && ov <= -26) || ov === -19 || (ov >= -7 && ov <= -2)) return false;
      const b = this.grid[ty][tx];
      if (type === -20) {
        if (b === 85 || b === 86) return true;
        if (b === 87 || b === 91 || b === 92 || b === 93) return dir !== 2;
        if (b === 88) return dir !== 3;
        if (b === 89) return dir !== 0;
        if (b === 90) return dir !== 1;
        return false;
      }
      // Clouds (-32, -31, -30) float on sky tiles 71..76 and cannot move against opposing active fans!
      if (dir === 0 && this.fanRightOn && this.fanRight && ty === this.fanRight.y && tx >= this.fanRight.x + 1 && tx <= this.fanRight.x + 3) return false;
      if (dir === 1 && this.fanLeftOn && this.fanLeft && ty === this.fanLeft.y && tx >= this.fanLeft.x - 3 && tx <= this.fanLeft.x - 1) return false;
      if (dir === 2 && this.fanDownOn && this.fanDown && tx === this.fanDown.x && ty >= this.fanDown.y + 1 && ty <= this.fanDown.y + 3) return false;
      if (dir === 3 && this.fanUpOn && this.fanUp && tx === this.fanUp.x && ty >= this.fanUp.y - 3 && ty <= this.fanUp.y - 1) return false;
      const ub = b & 255;
      return ub >= 71 && ub <= 76;
    }

    findIdleDyn(tx, ty) {
      const rx = tx * 32, ry = ty * 32;
      for (let i = 0; i < this.dynamics.length; i++) {
        const d = this.dynamics[i];
        if (d.dir === 4 && d.x === rx && d.y === ry) { this.pushRaft = true; this.raftIdx = i; return true; }
      }
      return false;
    }

    tickDynamics() {
      for (let i = 0; i < this.dynamics.length; i++) {
        const d = this.dynamics[i];
        let lockedOnMarker = false;
        if (d.rem > 0) {
          const step = d.fast ? 4 : 2;
          let dx = 0, dy = 0;
          if (d.dir === 0) dx = -step; else if (d.dir === 1) dx = step;
          else if (d.dir === 2) dy = -step; else if (d.dir === 3) dy = step;
          if (!d.fast || !this.dynBlocked(d.x + dx, d.y + dy, i, 4)) {
            d.x += dx; d.y += dy;
            if (this.raftIdx === i) {
              this.px += dx; this.py += dy;
              this.tileX = Math.floor(this.px / 32);
              this.tileY = Math.floor(this.py / 32);
            }
            d.rem -= step;
          }
        }
        if (d.rem <= 0) {
          const tx = Math.floor(d.x / 32), ty = Math.floor(d.y / 32);
          const b = this.grid[ty][tx], ov = this.overlays[ty][tx];
          d.rem = 0; d.fast = false;
          if (d.type === -20) {
            if (b === 90 && this.canDynEnter(tx - 1, ty, 0, -20) && !this.dynBlocked(d.x - 32, d.y, i, 0)) { d.dir = 0; d.rem = 32; }
            else if (b === 89 && this.canDynEnter(tx + 1, ty, 1, -20) && !this.dynBlocked(d.x + 32, d.y, i, 1)) { d.dir = 1; d.rem = 32; }
            else if (b === 88 && this.canDynEnter(tx, ty - 1, 2, -20) && !this.dynBlocked(d.x, d.y - 32, i, 2)) { d.dir = 2; d.rem = 32; }
            else if (b === 87 && this.canDynEnter(tx, ty + 1, 3, -20) && !this.dynBlocked(d.x, d.y + 32, i, 3)) { d.dir = 3; d.rem = 32; }
            else if ((b === 91 || b === 92 || b === 93) && this.canDynEnter(tx, ty + 1, 3, -20) && !this.dynBlocked(d.x, d.y + 32, i, 3)) { d.dir = 3; d.rem = 32; d.fast = true; }
          } else if ((d.type === -32 && ov === -16) || (d.type === -31 && ov === -15) || (d.type === -30 && ov === -14)) {
            lockedOnMarker = true;
          } else {
            if (this.fanUpOn && this.fanUp && d.dir !== 2 && tx === this.fanUp.x && ty >= this.fanUp.y - 3 && ty <= this.fanUp.y - 1 && this.canDynEnter(tx, ty - 1, 2, d.type) && !this.dynBlocked(d.x, d.y - 32, i, 2)) { d.dir = 2; d.rem = 32; }
            else if (this.fanDownOn && this.fanDown && d.dir !== 3 && tx === this.fanDown.x && ty >= this.fanDown.y + 1 && ty <= this.fanDown.y + 3 && this.canDynEnter(tx, ty + 1, 3, d.type) && !this.dynBlocked(d.x, d.y + 32, i, 3)) { d.dir = 3; d.rem = 32; }
            else if (this.fanLeftOn && this.fanLeft && d.dir !== 0 && ty === this.fanLeft.y && tx >= this.fanLeft.x - 3 && tx <= this.fanLeft.x - 1 && this.canDynEnter(tx - 1, ty, 0, d.type) && !this.dynBlocked(d.x - 32, d.y, i, 0)) { d.dir = 0; d.rem = 32; }
            else if (this.fanRightOn && this.fanRight && d.dir !== 1 && ty === this.fanRight.y && tx >= this.fanRight.x + 1 && tx <= this.fanRight.x + 3 && this.canDynEnter(tx + 1, ty, 1, d.type) && !this.dynBlocked(d.x + 32, d.y, i, 1)) { d.dir = 1; d.rem = 32; }
          }
          if (!lockedOnMarker && d.rem === 0) {
            if (d.dir === 0 && this.canDynEnter(tx - 1, ty, 0, d.type) && !this.dynBlocked(d.x - 32, d.y, i, 0)) d.rem = 32;
            else if (d.dir === 1 && this.canDynEnter(tx + 1, ty, 1, d.type) && !this.dynBlocked(d.x + 32, d.y, i, 1)) d.rem = 32;
            else if (d.dir === 2 && this.canDynEnter(tx, ty - 1, 2, d.type) && !this.dynBlocked(d.x, d.y - 32, i, 2)) d.rem = 32;
            else if (d.dir === 3 && this.canDynEnter(tx, ty + 1, 3, d.type) && !this.dynBlocked(d.x, d.y + 32, i, 3)) d.rem = 32;
          }
          if (d.rem === 0) d.dir = 4;
        }
      }
    }

    tickCannonball() {
      this.ballSpin = (this.ballSpin + 1) & 7;
      this.camHoldTicks = 16;
      this.updateCameraTarget(this.ballX, this.ballY);
      if (this.ballRem === 3) {
        const tx = Math.floor(this.ballX / 32), ty = Math.floor(this.ballY / 32);
        if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) { this.cannonState = -1; return; }
        const b = this.grid[ty][tx], ov = this.overlays[ty][tx], ub = b & 255;
        let ok = (ub >= 94 && ub <= 200) || (ub >= 85 && ub <= 93) || (ub >= 71 && ub <= 76);
        if (b === -61 || b === -59) ok = false;
        if (ok) {
          if (ov === -41 || ov === -40 || ov === -19) ok = false;
          else if (ov === -29) {
            this.overlays[ty][tx] = -28;
            this.cracks.push({ x: tx, y: ty, timer: 6 });
          }
        }
        if (ok) {
          if (b === -79) { if (this.ballDir === 0) this.ballNextDir = 3; else if (this.ballDir === 2) this.ballNextDir = 1; else ok = false; }
          else if (b === -78) { if (this.ballDir === 1) this.ballNextDir = 3; else if (this.ballDir === 2) this.ballNextDir = 0; else ok = false; }
          else if (b === -77) { if (this.ballDir === 0) this.ballNextDir = 2; else if (this.ballDir === 3) this.ballNextDir = 1; else ok = false; }
          else if (b === -76) { if (this.ballDir === 1) this.ballNextDir = 2; else if (this.ballDir === 3) this.ballNextDir = 0; else ok = false; }
        }
        if (!ok) { this.cannonState = -1; return; }
      } else if (this.ballRem === 0) {
        this.ballRem = 8;
        if (this.ballNextDir !== -1) { this.ballDir = this.ballNextDir; this.ballNextDir = -1; }
      }
      this.ballRem--;
      if (this.ballDir === 0) this.ballX -= 4;
      else if (this.ballDir === 1) this.ballX += 4;
      else if (this.ballDir === 2) this.ballY -= 4;
      else this.ballY += 4;
    }

    tickVinesAndCracks() {
      for (let i = 0; i < this.cracks.length; i++) {
        const cr = this.cracks[i];
        if (--cr.timer <= 0) {
          const cur = this.overlays[cr.y][cr.x];
          if (cur === -28) { this.overlays[cr.y][cr.x] = -27; cr.timer = 6; }
          else if (cur === -27) { this.overlays[cr.y][cr.x] = -26; cr.timer = 6; }
          else { this.overlays[cr.y][cr.x] = -1; this.cracks.splice(i--, 1); }
        }
      }
      for (let i = 0; i < this.vines.length; i++) {
        const v = this.vines[i];
        if (--v.timer <= 0) {
          const ny = v.y - v.step;
          if (ny >= 0 && this.overlays[ny][v.x] === -1 && (this.grid[ny][v.x] & 255) <= 93) {
            this.overlays[ny + 1][v.x] = -34;
            if (v.step <= 1) this.overlays[v.y][v.x] = -18;
            this.overlays[ny][v.x] = -50;
            v.step++; v.timer = 16;
          } else {
            this.vines.splice(i--, 1);
          }
        }
      }
    }

    rotateRotary(b) {
      if (b === -93) return -92; if (b === -92) return -93;
      if (b === -71) return -68; if (b === -70) return -71;
      if (b === -69) return -70; if (b === -68) return -69;
      if (b === -67) return -66; if (b === -66) return -67;
      return b;
    }
    rotateMirror(b) {
      if (b === -79) return -78; if (b === -78) return -76;
      if (b === -77) return -79; if (b === -76) return -77;
      return b;
    }
    toggleAllRotary() {
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) this.grid[y][x] = this.rotateRotary(this.grid[y][x]);
    }
    togglePairGroup(kind) {
      const [a, b, c, d, swOff, swOn] = kind === 0 ? [-73, -75, -72, -74, -95, -94] : [90, 88, 89, 87, -91, -90];
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        const v = this.grid[y][x];
        if (v === swOn) this.grid[y][x] = swOff; else if (v === swOff) this.grid[y][x] = swOn;
        else if (v === d) this.grid[y][x] = b; else if (v === b) this.grid[y][x] = d;
        else if (v === c) this.grid[y][x] = a; else if (v === a) this.grid[y][x] = c;
      }
    }
    toggleColorGate(b) {
      const [s1, s2, g1, g2] = (b === -65 || b === -64) ? [-65, -64, -61, -60] : [-63, -62, -59, -58];
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        const v = this.grid[y][x];
        if (v === s1) this.grid[y][x] = s2; else if (v === s2) this.grid[y][x] = s1;
        else if (v === g1) this.grid[y][x] = g2; else if (v === g2) this.grid[y][x] = g1;
      }
    }
    swapTile(fromB, toB) {
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (this.grid[y][x] === fromB) this.grid[y][x] = toB;
    }

    canMove(dx, dy, isTurboCheck) {
      const nx = this.tileX + dx, ny = this.tileY + dy;
      this.digTicks = 0;
      if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) return false;
      if (this.gliding) return true;

      const cur = this.grid[this.tileY][this.tileX];
      const tgt = this.grid[ny][nx];
      const ov = this.overlays[ny][nx];

      if (cur === -66 && dx === 0) return false;
      if (cur === -67 && dy === 0) return false;
      if (cur === -68 && !(dx === 1 || dy === 1)) return false;
      if (cur === -69 && !(dx === -1 || dy === 1)) return false;
      if (cur === -70 && !(dx === -1 || dy === -1)) return false;
      if (cur === -71 && !(dx === 1 || dy === -1)) return false;

      if (!this.onMower && this.findIdleDyn(nx, ny)) return true;

      const ut = tgt & 255;
      let walkable = (ut >= 94 && ut <= 200);
      if (walkable) {
        if (ut >= 185 && ut <= 190) {
          if (this.onMower) walkable = false;
          else if (tgt === -71) walkable = (dx === -1 || dy === 1);
          else if (tgt === -70) walkable = (dx === 1 || dy === 1);
          else if (tgt === -69) walkable = (dx === 1 || dy === -1);
          else if (tgt === -68) walkable = (dx === -1 || dy === -1);
          else if (tgt === -67) walkable = dy !== 0;
          else if (tgt === -66) walkable = dx !== 0;
        } else if (ut >= 177 && ut <= 180) {
          walkable = !this.onMower;
        } else if (tgt === -57 || tgt === -56) {
          if (this.onMower) this.cuttingGrass = true;
          else walkable = false;
        } else if (tgt === -61 || tgt === -59) {
          walkable = false;
        }
      } else if (tgt === 77 && !this.onMower) {
        if (this.hasShovel) {
          this.digTicks = 32; this.frame = 0;
          this.dir = dx !== 0 ? (dx < 0 ? 0 : 1) : (dy < 0 ? 2 : 3);
          this.fastShoes = false; this.turboLeft = 0; this.idleTicks = 0;
        } else {
          this.warnIcon = 3; this.warnTicks = 4;
        }
      }

      if (!walkable) return !this.onMower && (ov === -50 || ov === -44 || ov === -34);

      if (ov === -54) return !this.onMower;
      if (ov === -52 || (ov >= -48 && ov <= -45) || ov === -41 || ov === -40 || ov === -38 || ov === -37 || ov === -29 || ov === -25 || (ov >= -7 && ov <= -2)) return false;
      if (ov === -51) {
        if (this.onMower) return false;
        if (!this.bonusTicket && this.shopOwned[2] === 0) { this.warnIcon = 1; this.warnTicks = 4; return false; }
        return true;
      }
      if (ov === -36) {
        if (!this.hasMowerKey) { this.warnIcon = 0; this.warnTicks = 4; return false; }
        return true;
      }
      if (ov === -19) return this.onMower && (this.turboLeft > 0 || isTurboCheck);
      if (ov === -12) {
        if (this.onMower) return false;
        if (!this.hasGlider) { this.warnIcon = 2; this.warnTicks = 4; return false; }
        return true;
      }
      if (ov === -22 || ov === -9) {
        if (this.isTimedBonus) {
          if (this.bonusStarted || this.bonusTicket) this.openDialog(-1, this.str(118), this.str(30), null);
          else if (this.shopOwned[2] > 0) this.openDialog(-1, this.str(113) + this.str(114), this.str(30), null);
          else if (this.coins >= 3) this.openDialog(7, `${this.str(113)}${this.str(115)}${this.coins}${this.str(116)}`, this.str(32), this.str(33));
          else this.openDialog(7, this.str(113) + this.str(117), this.str(32), this.str(33));
        } else if (this.epNum === 0) {
          if (this.levelNum === 1) this.openDialog(-1, `${this.str(100)}${this.coins}${this.str(101)}`, this.str(30), null);
          else if (this.levelNum === 2) this.openDialog(-1, `${this.str(102)}${this.stars}`, this.str(30), null);
          else if (this.levelNum === 4) this.openDialog(10, this.str(112), this.str(32), this.str(33));
          else this.openDialog(-1, this.str(110), this.str(30), null);
        }
        return false;
      }
      if (ov === -21) { this.openDialog(-1, this.str(111), this.str(30), null); return false; }
      return true;
    }

    tryStartMove() {
      const b = this.grid[this.tileY][this.tileX];
      const ov = this.overlays[this.tileY][this.tileX];

      if (this.afterDig) {
        this.afterDig = false;
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const [dx, dy] = dirs[this.dir] || [0, 0];
        if (this.canMove(dx, dy, false)) {
          this.tileX += dx; this.tileY += dy; this.moveRem = 32;
          if (this.useShoes) this.fastShoes = true;
          return true;
        }
      }

      if (this.gliding) {
        if (this.dir === 0) this.tileX--; else if (this.dir === 1) this.tileX++;
        else if (this.dir === 2) this.tileY--; else this.tileY++;
        this.moveRem = 32;
        return true;
      }

      if (ov !== -44) {
        if (b === -73 && this.canMove(-1, 0, true)) { this.dir = 0; this.turboLeft = 3; }
        else if (b === -72 && this.canMove(1, 0, true)) { this.dir = 1; this.turboLeft = 3; }
        else if (b === -75 && this.canMove(0, -1, true)) { this.dir = 2; this.turboLeft = 3; }
        else if (b === -74 && this.canMove(0, 1, true)) { this.dir = 3; this.turboLeft = 3; }
      }

      if (this.turboLeft > 0) {
        let extend = false, blocked = false;
        if (this.dir === 0) { if (this.canMove(-1, 0, false)) { this.tileX--; extend = !this.overview && this.inLeft; } else blocked = true; }
        else if (this.dir === 1) { if (this.canMove(1, 0, false)) { this.tileX++; extend = !this.overview && this.inRight; } else blocked = true; }
        else if (this.dir === 2) { if (this.canMove(0, -1, false)) { this.tileY--; extend = !this.overview && this.inUp; } else blocked = true; }
        else if (this.dir === 3) { if (this.canMove(0, 1, false)) { this.tileY++; extend = !this.overview && this.inDown; } else blocked = true; }
        if (!blocked) {
          if (this.onMower && this.overlays[this.tileY][this.tileX] === -19) {
            this.overlays[this.tileY][this.tileX] = -1;
            this.shakeTicks = 8;
          }
          this.turboLeft = (extend || b === -108) ? 3 : (this.turboLeft - 1);
          if (b === -108) this.onIce = true;
          this.moveRem = 32;
          return true;
        }
        this.turboLeft = 0;
        this.shakeTicks = 8;
      }

      // Slippery ice auto-slide (-108)
      if (this.moveRem === 0 && b === -108 && this.dir < 4) {
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const [dx, dy] = dirs[this.dir];
        if (this.canMove(dx, dy, false)) {
          this.tileX += dx; this.tileY += dy; this.moveRem = 32;
          this.onIce = true; this.frame = 1;
          if (!this.onMower && this.useShoes) this.fastShoes = true;
          return true;
        }
      }

      if (this.overview || this.camHoldTicks > 0) return false;
      const tryDir = (d, dx, dy) => {
        if (!this.canMove(dx, dy, false)) return false;
        this.tileX += dx; this.tileY += dy; this.dir = d; this.moveRem = 32;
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
      const ov = this.overlays[this.tileY][this.tileX];
      window.BobbyMods.emit('onTileStep', this.gameId, this, b, this.tileX, this.tileY);

      if (this.pendTrapX !== -1) { this.grid[this.pendTrapY][this.pendTrapX] = -81; this.pendTrapX = -1; }
      else if (this.pendRotX !== -1) { this.grid[this.pendRotY][this.pendRotX] = this.rotateRotary(this.grid[this.pendRotY][this.pendRotX]); this.pendRotX = -1; }
      else if (this.pendMirX !== -1) { this.grid[this.pendMirY][this.pendMirX] = this.rotateMirror(this.grid[this.pendMirY][this.pendMirX]); this.pendMirX = -1; }
      else if (this.pendBrgX !== -1) {
        if (this.crumbleX !== -1) this.overlays[this.crumbleY][this.crumbleX] = -1;
        this.overlays[this.pendBrgY][this.pendBrgX] = -43;
        this.crumbleX = this.pendBrgX; this.crumbleY = this.pendBrgY; this.crumbleTimer = 6;
        this.pendBrgX = -1;
      } else if (this.pendEggX !== -1) {
        this.goalsLeft--;
        this.overlays[this.pendEggY][this.pendEggX] = -52;
        this.pendEggX = -1;
      }

      if (this.gliding) {
        if (ov !== -11) return;
        this.gliderAction = 2;
      } else if (ov === -12) {
        this.gliderAction = 1;
        this.elevY = 0;
        return;
      }

      if (ov === -44) { this.pendBrgX = this.tileX; this.pendBrgY = this.tileY; return; }
      if (ov === -39 && this.cannonPos && this.cannonState === -1) { this.cannonState = 0; this.cannonTimer = 6; }

      this.onVine = false;
      if (!this.onMower) {
        if (ov === -51) {
          this.bonusTicket = false;
          if (this.isTimedBonus && !this.bonusStarted) {
            this.bonusStarted = true; this.playTrack(this.getLevelMusic(), true);
            this.pausedAccumMs = 0; this.resumeTimer();
          }
          this.overlays[this.tileY][this.tileX] = -1;
        } else if (ov === -8) { this.coinsGot++; this.runCollectedCoins.push(`${this.tileX},${this.tileY}`); this.overlays[this.tileY][this.tileX] = -1; }
        else if (ov === -35) { this.warnTicks = 0; this.hasMowerKey = true; this.overlays[this.tileY][this.tileX] = -1; }
        else if (ov === -13) { this.warnTicks = 0; this.hasGlider = true; this.overlays[this.tileY][this.tileX] = -1; }
        else if (ov === -49) { this.beans++; this.overlays[this.tileY][this.tileX] = -1; }
        else if (ov === -54) { this.goalsLeft--; this.overlays[this.tileY][this.tileX] = -55; }
        else if (ov === -53) { this.pendEggX = this.tileX; this.pendEggY = this.tileY; }
        else if (ov === -33) {
          if (this.beans > 0) {
            this.beans--;
            this.vines.push({ x: this.tileX, y: this.tileY, step: 1, timer: 16 });
            this.overlays[this.tileY][this.tileX] = -17;
          } else { this.warnIcon = 4; this.warnTicks = 4; }
        } else if (ov === -18 || ov === -34 || ov === -50) { this.onVine = true; }
        else if (ov === -36) { this.mowerAction = 1; }
        else if (ov === -10) {
          if (this.replayMode) {
            if (window.BobbyReplays) window.BobbyReplays.onReplayFinished(this);
            this.overlays[this.tileY][this.tileX] = -1;
            this.pauseTimer();
            this.openStarAward();
            return;
          }
          if (window.BobbyReplays && !this.customLevel && this.epNum !== 0) {
            const dispEp = this.dlcOrder > 0 ? (this.dlcOrder * 4 + this.epNum) : this.epNum;
            window.BobbyReplays.onLevelCleared(this, {
              custom: false,
              levelLabel: `Эпизод ${dispEp} · Ур. ${this.levelNum} (Бонус)`,
              timeMs: Math.max(0, Math.round(this.pausedAccumMs)),
              steps: null
            });
          }
          if (!this.customLevel && !this.hasStarCollected(this.epNum, this.levelNum)) {
            this.stars++;
          }
          this.overlays[this.tileY][this.tileX] = -1;
          this.markStarCollected(this.epNum, this.levelNum);
          if (window.BobbyProgress && !this.customLevel) window.BobbyProgress.markCompleted(`${this.gameId}:ep${this.epNum}:${this.levelNum}`);
          this.commitLevelCoins();
          this.savePersistentData();
          this.pauseTimer();
          this.openStarAward();
          return;
        }
      }

      if (b === -92) { this.toggleAllRotary(); return; }
      if (b === -94) { this.togglePairGroup(0); return; }
      if (b === -90) { this.togglePairGroup(1); return; }
      if (b === -108) { this.onIce = true; this.frame = 1; return; }
      if (b === -65 || b === -64 || b === -63 || b === -62) { this.toggleColorGate(b); return; }
      if (b === -80) { this.pendTrapX = this.tileX; this.pendTrapY = this.tileY; return; }
      if (!this.onMower && (b & 255) >= 185 && (b & 255) <= 190) { this.pendRotX = this.tileX; this.pendRotY = this.tileY; return; }
      if (!this.onMower && (b & 255) >= 177 && (b & 255) <= 180) { this.pendMirX = this.tileX; this.pendMirY = this.tileY; return; }
      if (!this.onMower && b === -97) { this.hasShovel = true; this.grid[this.tileY][this.tileX] = 124; return; }
      if (b === -89) { this.fanUpOn = false; this.swapTile(-89, -88); return; }
      if (b === -87) { this.fanDownOn = false; this.swapTile(-87, -86); return; }
      if (b === -85) { this.fanLeftOn = false; this.swapTile(-85, -84); return; }
      if (b === -83) { this.fanRightOn = false; this.swapTile(-83, -82); return; }
      if (b === -88) { this.fanUpOn = true; this.swapTile(-88, -89); if (this.fanUp) { this.camHoldTicks = 40; this.updateCameraTarget(this.fanUp.x * 32, this.fanUp.y * 32); } return; }
      if (b === -86) { this.fanDownOn = true; this.swapTile(-86, -87); if (this.fanDown) { this.camHoldTicks = 40; this.updateCameraTarget(this.fanDown.x * 32, this.fanDown.y * 32); } return; }
      if (b === -84) { this.fanLeftOn = true; this.swapTile(-84, -85); if (this.fanLeft) { this.camHoldTicks = 40; this.updateCameraTarget(this.fanLeft.x * 32, this.fanLeft.y * 32); } return; }
      if (b === -82) { this.fanRightOn = true; this.swapTile(-82, -83); if (this.fanRight) { this.camHoldTicks = 40; this.updateCameraTarget(this.fanRight.x * 32, this.fanRight.y * 32); } return; }
      if (!this.onMower && b === -81) { this.triggerDeath(false); return; }
      if (!this.onMower && this.goalsLeft === 0 && b === -106) {
        this.menuBtnShow = false; this.pauseTimer();
        this.prevDir = this.dir; this.dir = 6; this.frame = 0; this.animFwd = true;
        return;
      }
      if (this.onMower && b === -96) { this.mowerAction = 2; return; }
      const ub = b & 255;
      if (ub >= 151 && ub <= 157) {
        const si = ub - 151;
        const canBuy = this.coins >= UPGRADE_COSTS[si];
        this.openDialog(canBuy ? si : -1, `${this.str(82 + si)}${this.str(91 + si)}${this.str(canBuy ? 99 : 98)}`, canBuy ? this.str(32) : this.str(30), canBuy ? this.str(33) : null);
      }
    }

    triggerDeath(timeOut) {
      this.menuBtnShow = false; this.pauseTimer();
      this.moveRem = 0; this.dir = 5; this.gliding = false; this.onVine = false; this.frame = 0;
      if (timeOut) this.alarmFrame = 0;
      if (this.overview) { this.overview = false; this.updateCameraTarget(); }
      this.playTrack(timeOut ? 'alarm.mid' : 'death.mid', false);
      this.anyKey = false;
    }

    starBit(ep, lv) {
      const base = (ep - 1) * 3;
      if (lv === 11) return base;
      if (lv === 12) return base + 1;
      if (lv === 10) return base + 2;
      return -1;
    }
    hasStarCollected(ep, lv) { const bit = this.starBit(ep, lv); return bit === -1 || ((this.starMask & (1 << bit)) !== 0); }
    markStarCollected(ep, lv) { const bit = this.starBit(ep, lv); if (bit >= 0) this.starMask |= (1 << bit); }

    pauseTimer() { if (!this.timerPaused) { this.pausedAccumMs += (performance.now() - this.levelStartMs); this.timerPaused = true; } }
    resumeTimer() { this.levelStartMs = performance.now(); this.timerPaused = false; }

    // ---- Sky/Title/Menu/Dialog Transitions ----
    enterTitle() {
      this.customLevel = null;
      this.onMower = false; this.onVine = false; this.gliding = false;
      this.elevY = 0; this.turboLeft = 0; this.frame = 0;
      this.wipeMode = 0;
      this.state = 4; this.menuOpen = false; this.menuBtnShow = false;
      this.titleBlink = 0; this.titleShowPress = true; this.anyKey = false;
      this.playTrack('title.mid', true);
      this.setSoftkeys(this.str(28), null);
    }

    openMenu(kind, sub) {
      this.menuKind = kind; this.menuSub = sub;
      if (!this.menuOpen) { if (!this.paused) this.pauseTimer(); this.menuBtnShow = false; this.menuOpen = true; }
      this.menuItems = []; this.menuCodes = [];
      this.menuSel = 0; this.menuTop = 0;

      if (kind === 0) {
        if (this.epLevel.some((lv) => lv > 0)) { this.menuItems.push(this.str(1)); this.menuCodes.push(1); }
        this.menuItems.push(this.str(0)); this.menuCodes.push(0);
        if (this.hasSpecial00) {
          this.menuItems.push(this.str(22)); this.menuCodes.push(20);
          if (this.img.train) { this.menuItems.push(this.str(23)); this.menuCodes.push(14); }
        }
        this.menuItems.push(this.str(18)); this.menuCodes.push(10);
        this.menuItems.push(this.str(4) + this.str(this.soundOn ? 2 : 3)); this.menuCodes.push(11);
        this.menuItems.push(this.str(5) + this.volumeLevel); this.menuCodes.push(13);
        if (this.shopOwned[3] > 0) { this.menuItems.push(this.str(6)); this.menuCodes.push(16); }
        if (this.availLangs.length > 1) { this.menuItems.push(this.str(17)); this.menuCodes.push(12); }
        this.menuItems.push(this.str(19)); this.menuCodes.push(3);
        this.menuItems.push(this.str(21)); this.menuCodes.push(4);
      } else if (kind === 1) {
        if (this.epNum !== 0) {
          if (this.cheatEnabled) { this.menuItems.push('SKIP LEVEL!'); this.menuCodes.push(99); }
          if (this.shopOwned[5] > 0) { this.menuItems.push(this.str(87) + this.str(this.useShoes ? 2 : 3)); this.menuCodes.push(30); }
          if (this.shopOwned[6] > 0) { this.menuItems.push(this.str(88) + this.str(this.useRadar ? 2 : 3)); this.menuCodes.push(31); }
          if (!this.bonusNoCoins) { this.menuItems.push(this.str(27)); this.menuCodes.push(6); }
          this.menuItems.push(this.str(18)); this.menuCodes.push(10);
        }
        this.menuItems.push(this.str(4) + this.str(this.soundOn ? 2 : 3)); this.menuCodes.push(11);
        if (this.epNum !== 0 && this.shopOwned[4] > 0) {
          this.menuItems.push(this.str(89) + (this.musicChoice !== -1 ? String(this.musicChoice + 1) : this.str(90)));
          this.menuCodes.push(32);
        }
        this.menuItems.push(this.customLevel ? 'EXIT TO LAUNCHER' : this.str(20));
        this.menuCodes.push(8);
      } else if (kind === 2) {
        for (let i = 0; i < this.availLangs.length; i++) {
          this.menuItems.push(this.availLangs[i].label); this.menuCodes.push(i);
          if (this.availLangs[i].code === this.langCode) this.menuSel = i;
        }
      } else if (kind === 3) {
        for (let i = 0; i < this.episodes.length; i++) {
          if (sub === 0 || (sub === 1 && this.epLevel[i] > 0)) {
            this.menuItems.push(this.episodes[i].name);
            this.menuCodes.push(i);
          }
        }
      } else if (kind === 4) {
        if (this.shopOwned[0] > 0) { this.menuItems.push(this.str(25)); this.menuCodes.push(1); }
        if (this.shopOwned[1] > 0) { this.menuItems.push(this.str(26)); this.menuCodes.push(2); }
      } else if (kind === 5) {
        const juke = [7, 8, 9, 12, 13, 14, 15, 16, 10, 11];
        for (let i = 0; i < juke.length; i++) { this.menuItems.push(this.str(juke[i])); this.menuCodes.push(i); }
      }

      const filtered = window.BobbyMods.emit('onFilterMenuPairs', this.gameId, this, { kind, sub, items: this.menuItems, codes: this.menuCodes });
      if (filtered && Array.isArray(filtered.items) && Array.isArray(filtered.codes)) {
        this.menuItems = filtered.items;
        this.menuCodes = filtered.codes;
        if (this.menuSel >= this.menuItems.length) this.menuSel = Math.max(0, this.menuItems.length - 1);
      }
      const maxChars = Math.max(...this.menuItems.map((s) => s.length), 10);
      this.menuBoxW = Math.min(this.w - 16, Math.max(Math.min(280, Math.floor((this.w * 2) / 3)), (maxChars + 1) * 9 + (kind === 3 || kind === 2 ? 56 : 18)));
      this.menuTopY = (this.viewH - Math.min(this.visMenuRows, this.menuItems.length) * 25) >> 1;
      this.startEase(true, -1);
      this.setSoftkeys(this.str(30), this.str(29));
    }

    closeMenu() {
      this.menuOpen = false;
      if (this.state === 1) { this.menuBtnShow = true; this.setSoftkeys(this.str(28), null); if (!this.paused) this.resumeTimer(); }
      else this.setSoftkeys(this.str(28), null);
    }

    startEase(opening, cb) { this.easePhase = opening ? 1 : 2; this.easeStep = 10; this.easeCb = cb; }
    easeOffset(span) {
      if (this.easePhase === 0) return 0;
      const idx = Math.min(18, Math.max(0, Math.round(this.easeStep * 1.8)));
      return this.easePhase === 1 ? ((EASE_CURVE[idx] * span) >> 8) : ((EASE_CURVE[18 - idx] * span) >> 8);
    }

    openDialog(action, text, left, right) {
      this.dlgAction = action; this.dlgLeft = left; this.dlgRight = right;
      this.dlgScroll = 0; this.dlgLines = this.wrapBitmapText(text, this.w - 40);
      this.state = 2; this.startEase(true, -1); this.setSoftkeys(left, right);
    }

    openConfirm(kind) {
      this.confirmKind = kind; this.menuOpen = false;
      this.dlgLines = this.wrapBitmapText(this.str(55 + kind), this.w - 28);
      this.dlgScroll = 0; this.state = 9; this.startEase(true, -1);
      this.setSoftkeys(this.str(32), this.str(33));
    }

    openTextBox(str, isHelp = false) {
      this.textReturnState = this.state; this.textReturnMenu = this.menuOpen;
      this.menuOpen = false; this.dlgScroll = 0;
      this.dlgLines = this.wrapBitmapText(str, this.w - 24);
      this.state = isHelp ? 8 : 5;
      this.startEase(true, -1);
      this.setSoftkeys(null, this.str(29));
    }

    openTrain() {
      this.openMenu(4, -1);
      this.menuOpen = false;
      this.trainBg1 = 0; this.trainBg2 = 0;
      if (this.menuItems.length === 0) {
        this.dlgLines = this.wrapBitmapText(this.str(119), this.w - 28);
        this.dlgScroll = 0;
      }
      this.startWipe(true);
      this.state = 12;
      this.playTrack('train.mid', true);
      this.setSoftkeys(this.menuItems.length > 0 ? this.str(30) : null, this.str(29));
    }

    openStarAward() {
      this.dlgLines = this.wrapBitmapText(`${this.str(120)}${this.stars}${this.str(121)}`, this.w - 28);
      this.dlgScroll = 0;
      this.playTrack('cleared.mid', false);
      this.startWipe(true);
      this.state = 15;
      this.setSoftkeys(this.str(31), null);
    }

    commitLevelCoins() {
      if (this.customLevel || this.epNum === 0) {
        return { delta: 0, totalOnLevel: this.coinsGot };
      }
      const lvKey = `${this.epNum}-${this.levelNum}`;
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
      return { delta, totalOnLevel: Math.min(this.coinsTotal, set.size) };
    }

    enterClearedScreen() {
      if (this.replayMode) {
        if (window.BobbyReplays) window.BobbyReplays.onReplayFinished(this);
        this.playTrack('cleared.mid', false);
        this.startWipe(false); this.menuBtnShow = false;
        const secs = Math.floor(this.pausedAccumMs / 1000);
        const mm = String(Math.floor(secs / 60)).padStart(2, '0');
        const ss = String(secs % 60).padStart(2, '0');
        this.clearedLines = [this.str(44), '', `${this.str(45)}${mm}:${ss}`];
        this.state = 7; this.setSoftkeys(null, null);
        return;
      }
      const coinRes = this.commitLevelCoins();
      if (window.BobbyReplays && !this.customLevel && this.epNum !== 0) {
        const dispEp = this.dlcOrder > 0 ? (this.dlcOrder * 4 + this.epNum) : this.epNum;
        window.BobbyReplays.onLevelCleared(this, {
          custom: false,
          levelLabel: `Эпизод ${dispEp} · Ур. ${this.levelNum}${this.isTimedBonus ? ' (Бонус)' : ''}`,
          timeMs: Math.max(0, Math.round(this.pausedAccumMs)),
          steps: null
        });
      }
      this.playTrack('cleared.mid', false);
      this.startWipe(false);
      this.menuBtnShow = false;
      const secs = Math.floor(this.pausedAccumMs / 1000);
      const mm = String(Math.floor(secs / 60)).padStart(2, '0');
      const ss = String(secs % 60).padStart(2, '0');
      this.clearedLines = [
        this.str(44), '',
        `${this.str(45)}${mm}:${ss}`,
        `${this.str(46)}${coinRes.totalOnLevel}/${this.coinsTotal}`,
        `${this.str(47)}${this.coins}`
      ];
      this.state = 7;
      this.setSoftkeys(this.str(31), this.customLevel ? this.str(29) : null);
      const dispEp = this.dlcOrder > 0 ? (this.dlcOrder * 4 + this.epNum) : this.epNum;
      const bonusTag = this.isTimedBonus ? ' (Бонус)' : '';
      if (window.BobbyProgress && !this.customLevel) window.BobbyProgress.markCompleted(`${this.gameId}:ep${this.epNum}:${this.levelNum}`);
      window.BobbyMods.emit('onLevelCleared', this.gameId, this, {
        gameId: this.gameId,
        custom: !!this.customLevel,
        levelKey: this.customLevel
          ? `custom:${this.customLevel.id || this.customLevel.title || this.gameId}`
          : `${this.gameId}:ep${this.epNum}:${this.levelNum}`,
        groupKey: this.customLevel ? 'custom' : `ep${this.epNum}`,
        groupLabel: this.customLevel ? 'Свои уровни' : `Эпизод ${dispEp}`,
        levelNum: this.customLevel ? 0 : this.levelNum,
        levelLabel: this.customLevel
          ? (this.customLevel.title || 'Свой уровень')
          : `Эпизод ${dispEp} · Ур. ${this.levelNum}${bonusTag}`,
        timeMs: Math.max(0, Math.round(this.pausedAccumMs)),
        steps: null,
        coins: coinRes.totalOnLevel,
        coinsTotal: this.coinsTotal
      });
      if (this.customLevel && this.onCustomComplete) this.onCustomComplete({ time: `${mm}:${ss}`, steps: this.coinsGot });
    }

    advanceAfterLevel() {
      const epObj = this.episodes.find((e) => e.epNum === this.epNum);
      const epIdx = this.episodes.indexOf(epObj);
      const maxMain = epObj ? Math.min(10, epObj.levelCount) : 10;
      let nextLv = this.levelNum + 1;
      let nextEp = this.epNum;
      let epDone = false;

      if (this.levelNum === 3 && epObj && epObj.levelCount >= 11 && !this.hasStarCollected(this.epNum, 11)) nextLv = 11;
      else if (this.levelNum === 6 && epObj && epObj.levelCount >= 12 && !this.hasStarCollected(this.epNum, 12)) nextLv = 12;
      else if (this.levelNum === 11) nextLv = 4;
      else if (this.levelNum === 12) nextLv = 7;
      else if (this.levelNum >= maxMain) {
        if (epIdx >= 0) { this.epCleared[epIdx] = true; this.epLevel[epIdx] = 0; }
        epDone = true;
      }

      if (!epDone && epIdx >= 0) this.epLevel[epIdx] = nextLv;
      this.savePersistentData();

      if (epDone) {
        this.enterTitle();
        return;
      }
      this.epNum = nextEp; this.levelNum = nextLv;
      this.initPlayLevel();
      this.state = 1;
    }

    // ---- Tick ----
    tick() {
      window.BobbyMods.emit('onTick', this.gameId, this, 31);
      if (this.wipeMode > 0) { this.wipeVal += 2; if (this.wipeVal >= 56) this.wipeMode = 0; }
      if (this.menuOpen) { this.tickMenu(); return; }

      switch (this.state) {
        case 10:
          if (this.logoPhase === -1) {
            if (--this.easeStep <= 0) { this.easePhase = 0; this.logoPhase = -2; }
          } else if (this.logoPhase === -2) {
            if (++this.logoTick >= 3) { this.logoTick = 0; if (++this.logoFrame >= 3) this.logoPhase = -3; }
          } else if (this.logoPhase === -3) {
            if (++this.logoHold >= 24 || this.anyKey) { this.startEase(false, 0); this.logoPhase = -4; }
          } else if (--this.easeStep <= 0) {
            this.easePhase = 0; this.enterTitle();
          }
          break;
        case 4: this.tickTitle(); break;
        case 1: this.tickGameplay(); break;
        case 2: this.tickDialog(); break;
        case 5: this.tickTextBox(false); break;
        case 7: this.tickCleared(); break;
        case 8: this.tickTextBox(true); break;
        case 9: this.tickConfirm(); break;
        case 12: this.tickTrain(); break;
        case 15:
          if (this.wipeMode === 0 && (this.inSoftLeft || this.inFire)) {
            this.inSoftLeft = false; this.inFire = false;
            if (this.epNum === 0) this.enterTitle();
            else this.advanceAfterLevel();
          }
          break;
      }
    }

    tickTitle() {
      if (this.wipeMode === 0 && (this.anyKey || this.inSoftLeft || this.inFire)) {
        this.anyKey = false; this.inSoftLeft = false; this.inFire = false;
        this.openMenu(0, -1); return;
      }
      if (++this.titleBlink >= 20) { this.titleBlink = 0; this.titleShowPress = !this.titleShowPress; }
    }

    tickTrain() {
      const tw = (this.img.train && this.img.train.naturalWidth) || 256;
      this.trainBg1 = (this.trainBg1 + 1) % tw;
      this.trainBg2 = (this.trainBg2 + 3) % tw;
      if (this.inSoftRight) { this.inSoftRight = false; this.enterTitle(); return; }
      if (this.menuItems.length > 0) {
        if (this.inUp) { this.inUp = false; this.menuSel = (this.menuSel + this.menuItems.length - 1) % this.menuItems.length; }
        else if (this.inDown) { this.inDown = false; this.menuSel = (this.menuSel + 1) % this.menuItems.length; }
        else if (this.inSoftLeft || this.inFire) {
          this.inSoftLeft = false; this.inFire = false;
          this.epNum = 0; this.levelNum = this.menuCodes[this.menuSel] === 1 ? 3 : 2;
          this.initPlayLevel(); this.state = 1;
        }
      }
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
      if (this.inUp) { this.inUp = false; this.menuSel = this.menuSel > 0 ? this.menuSel - 1 : this.menuItems.length - 1; }
      else if (this.inDown) { this.inDown = false; this.menuSel = this.menuSel < this.menuItems.length - 1 ? this.menuSel + 1 : 0; }
      else if (this.inLeft || this.inRight) {
        if (this.menuKind === 0 && this.menuCodes[this.menuSel] === 13) {
          if (this.inLeft && this.volumeLevel > 1) this.volumeLevel--;
          if (this.inRight && this.volumeLevel < 5) this.volumeLevel++;
          window.BobbyAudio.setVolume(this.volumeLevel / 5);
          this.savePersistentData();
          this.menuItems[this.menuSel] = this.str(5) + this.volumeLevel;
        }
        this.inLeft = false; this.inRight = false;
      } else if (this.inSoftLeft || this.inFire) {
        this.inSoftLeft = false; this.inFire = false;
        const code = this.menuCodes[this.menuSel];
        if (this.menuKind === 5 || (this.menuKind !== 2 && (code === 11 || code === 13 || code === 30 || code === 31 || code === 32))) {
          this.execMenuAction();
        } else this.startEase(false, 0);
        return;
      } else if (this.inSoftRight) {
        this.inSoftRight = false; this.startEase(false, 1); return;
      }
      if (this.menuSel < this.menuTop) this.menuTop = this.menuSel;
      else if (this.menuSel >= this.menuTop + this.visMenuRows) this.menuTop = this.menuSel - this.visMenuRows + 1;
    }

    execMenuAction() {
      const code = this.menuCodes[this.menuSel];
      if (this.menuKind === 0 || this.menuKind === 1) {
        if (code === 0 || code === 1) { this.openMenu(3, code); return; }
        if (code === 3) { this.openTextBox(this.str(52), false); return; }
        if (code === 4) { this.openConfirm(1); return; }
        if (code === 6) { this.initPlayLevel(); this.state = 1; this.closeMenu(); return; }
        if (code === 8) {
          if (this.customLevel) { this.stop(); this.onExit(); return; }
          if (this.epNum !== 0) { this.openConfirm(0); return; }
          this.closeMenu(); this.enterTitle(); return;
        }
        if (code === 10) { this.helpIdx = 0; this.openTextBox(this.str(HELP_STR_IDS[0]), true); return; }
        if (code === 11) {
          this.soundOn = !this.soundOn; this.savePersistentData();
          if (!this.soundOn) this.stopTrack();
          else this.playTrack(this.state === 4 ? 'title.mid' : this.getLevelMusic(), true);
          this.menuItems[this.menuSel] = this.str(4) + this.str(this.soundOn ? 2 : 3);
          return;
        }
        if (code === 12) { this.openMenu(2, -1); return; }
        if (code === 13) {
          this.volumeLevel = (this.volumeLevel % 5) + 1;
          window.BobbyAudio.setVolume(this.volumeLevel / 5);
          this.savePersistentData();
          this.menuItems[this.menuSel] = this.str(5) + this.volumeLevel;
          return;
        }
        if (code === 14) { this.openTrain(); return; }
        if (code === 16) { this.openMenu(5, 0); return; }
        if (code === 20) { this.epNum = 0; this.levelNum = 1; this.initPlayLevel(); this.state = 1; this.closeMenu(); return; }
        if (code === 30) { this.useShoes = !this.useShoes; this.savePersistentData(); this.menuItems[this.menuSel] = this.str(87) + this.str(this.useShoes ? 2 : 3); return; }
        if (code === 31) { this.useRadar = !this.useRadar; this.savePersistentData(); this.menuItems[this.menuSel] = this.str(88) + this.str(this.useRadar ? 2 : 3); return; }
        if (code === 32) {
          this.musicChoice++; if (this.musicChoice > this.shopOwned[4]) this.musicChoice = -1;
          this.savePersistentData();
          this.playTrack(this.getLevelMusic(), true);
          this.menuItems[this.menuSel] = this.str(89) + (this.musicChoice !== -1 ? String(this.musicChoice + 1) : this.str(90));
          return;
        }
        if (code === 99) { this.closeMenu(); this.goalsLeft = 0; this.enterClearedScreen(); return; }
      } else if (this.menuKind === 2) {
        const chosen = this.availLangs[code];
        if (chosen && chosen.code !== this.langCode) {
          this.langCode = chosen.code; this.loadLanguage(this.langCode); this.discoverEpisodes(); this.savePersistentData();
        }
        this.openMenu(0, -1);
      } else if (this.menuKind === 3) {
        const epObj = this.episodes[code];
        if (!epObj) return;
        this.epNum = epObj.epNum;
        this.levelNum = (this.menuSub === 1 && this.epLevel[code] > 0) ? this.epLevel[code] : 1;
        this.initPlayLevel(); this.state = 1; this.closeMenu();
      } else if (this.menuKind === 5) {
        const tracks = ['ingame0.mid', 'ingame1.mid', 'ingame2.mid', 'mow.mid', 'sandman.mid', 'shop.mid', 'universe.mid', 'fly.mid', 'bonus.mid', 'cleared.mid'];
        this.playTrack(tracks[code] || 'title.mid', false);
      }
    }

    execMenuBack() {
      if (this.menuKind === 5) this.playTrack('title.mid', true);
      if (this.menuKind === 2 || this.menuKind === 3 || this.menuKind === 5) this.openMenu(0, -1);
      else this.closeMenu();
    }

    tickGameplay() {
      if (!this.replayMode && this.menuBtnShow && (this.inSoftLeft || this.inSoftRight) && this.wipeMode === 0) {
        this.inSoftLeft = false; this.inSoftRight = false; this.openMenu(1, -1); return;
      }
      if (this.paused) {
        if (this.anyKey) { this.anyKey = false; this.paused = false; this.resumeTimer(); }
        return;
      }
      if (window.BobbyReplays && window.BobbyReplays.onGameplayTick(this)) return;
      if (this.bannerTicks > 0) this.bannerTicks--;
      if (!this.camSnap && this.camHoldTicks === 0 && this.dir !== 5 && this.inFire) {
        this.inFire = false;
        this.overview = !this.overview;
        if (!this.overview) { this.updateCameraTarget(); this.camSnap = true; }
      }
      if (this.warnTicks > 0) { this.warnBlink = (this.warnBlink + 1) & 7; if (this.warnBlink === 0) this.warnTicks--; }

      // 60-second timed bonus countdown
      if (this.isTimedBonus && this.bonusStarted && this.dir !== 5) {
        const elapsed = !this.timerPaused ? (performance.now() - this.levelStartMs) + this.pausedAccumMs : this.pausedAccumMs;
        if (60000 - elapsed <= 0) this.triggerDeath(true);
      }

      if (this.camHoldTicks > 0 && this.tgtCamX === this.camX && this.tgtCamY === this.camY) {
        if (--this.camHoldTicks === 0) { this.updateCameraTarget(); this.camSnap = true; }
      }

      if (this.epNum === 0 && this.levelNum === 1 && !this.cheatEnabled && this.cheatUnlocked) {
        this.cheatUnlocked = false;
      this.resetUnlocked = false;
        this.openDialog(8, window.BobbyMods.emit('onTranslateText', this.gameId, this, 'ENABLE CHEAT MODE?'), this.str(32), this.str(33));
        return;
      }

      // Digging snow pile (77 -> 124)
      if (this.digTicks > 0) {
        if (--this.digTicks <= 0) {
          const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          const [dx, dy] = dirs[this.dir] || [0, 0];
          const nx = this.tileX + dx, ny = this.tileY + dy;
          if (ny >= 0 && ny < this.rows && nx >= 0 && nx < this.cols) this.grid[ny][nx] = 124;
          this.frame = 3; this.idleTicks = 0; this.afterDig = true;
        }
      } else if (this.dir <= 4 && this.moveRem === 0) {
        this.onIce = false;
        if (this.pushRaft && this.raftIdx >= 0) {
          this.pushRaft = false; this.turboLeft = 0;
          const d = this.dynamics[this.raftIdx];
          if (d && d.type === -20) {
            const tx = Math.floor(d.x / 32), ty = Math.floor(d.y / 32);
            const b = this.grid[ty][tx];
            let ok = true;
            if ((b === 87 || b === 91 || b === 92 || b === 93) && this.dir === 2) ok = false;
            else if (b === 88 && this.dir === 3) ok = false;
            else if (b === 89 && this.dir === 0) ok = false;
            else if (b === 90 && this.dir === 1) ok = false;
            if (ok) {
              const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
              const [dx, dy] = dirs[this.dir];
              if (this.canDynEnter(tx + dx, ty + dy, this.dir, -20) && !this.dynBlocked(d.x + dx * 32, d.y + dy * 32, this.raftIdx, this.dir)) {
                d.rem = 32; d.dir = this.dir; d.fast = false;
              }
            }
          }
        }
        if (this.raftIdx === -1 || (this.dynamics[this.raftIdx] && this.dynamics[this.raftIdx].dir === 4)) {
          if (this.tryStartMove()) {
            if (!this.pushRaft) this.raftIdx = -1;
            this.stepTriggered = true;
            if (!this.onMower && !this.gliding) this.frame = 3;
          } else if (this.idleTicks === 0 && !this.onMower && !this.gliding && this.digTicks === 0) {
            this.frame = 3;
          }
        }
      }

      // Animation
      if (!this.animSkip || (this.dir <= 3 && !this.gliding && (this.turboLeft > 0 || (this.useShoes && !this.onMower && this.digTicks <= 0)))) {
        this.mowAnim = (this.mowAnim + 1) % 12;
        if (this.onMower) this.frame = (this.frame + 1) & 1;
        else if (this.gliding) this.frame = 0;
        else if (this.digTicks > 0) this.frame = (this.frame + 1) % 9;
        else {
          switch (this.dir) {
            case 0: case 1: case 2: case 3: if (this.moveRem !== 0) this.frame = this.onIce ? 1 : ((this.frame + 1) & 7); break;
            case 4: if (!this.animFwd) { if (--this.frame < 0) { this.frame = 1; this.animFwd = true; } } else { if (++this.frame >= 3) { this.frame = 1; this.animFwd = false; } } break;
            case 5: if (this.frame < 7) this.frame++; break;
            case 6:
              if (!this.animFwd) { if (--this.frame < 0) { this.dir = 3; this.frame = 3; this.resumeTimer(); } }
              else if (++this.frame >= 10) {
                if (this.epNum !== 0) { this.enterClearedScreen(); return; }
                this.enterTitle(); return;
              }
              break;
          }
        }
        if (this.alarmFrame !== -1) this.alarmFrame = (this.alarmFrame + 1) & 1;
        this.animSkip = true;
      } else this.animSkip = false;

      if (this.dir === 5 && (this.inFire || this.inSoftLeft || this.inSoftRight)) {
        this.inFire = this.inSoftLeft = this.inSoftRight = false;
        if (this.bonusNoCoins) this.advanceAfterLevel();
        else this.initPlayLevel();
        return;
      }

      // Pixel movement
      if (this.moveRem > 0) {
        if (this.stepTriggered && this.moveRem <= 16) {
          this.stepTriggered = false;
          this.onArriveTile();
          if (this.gliderAction === 0 && !this.gliding) this.elevY = (this.raftIdx !== -1) ? 8 : 0;
        }
        if (this.gliderAction === 1) this.elevY += 4;
        else if (this.gliderAction === 2) this.elevY -= 4;
        this.idleTicks = 0;
        const step = (this.turboLeft > 0 || this.fastShoes) ? 4 : 2;
        const real = Math.min(step, this.moveRem);
        this.moveRem -= real;
        const md = this.dir === 6 ? this.prevDir : this.dir;
        if (md === 0) this.px -= real; else if (md === 1) this.px += real;
        else if (md === 2) this.py -= real; else if (md === 3) this.py += real;

        if (this.moveRem === 0) {
          if (this.gliderAction === 1) { this.gliderAction = 0; this.gliding = true; this.elevY = 16; this.frame = 0; this.turboLeft = 1; }
          else if (this.gliderAction === 2) { this.gliderAction = 0; this.gliding = false; this.elevY = 0; this.frame = 0; }
          this.fastShoes = false;
          if (this.cuttingGrass) {
            this.cuttingGrass = false;
            if (this.grid[this.tileY][this.tileX] === -56) this.overlays[this.tileY][this.tileX] = this.isCarrotMode ? -54 : -53;
            this.grid[this.tileY][this.tileX] = LAWN_VARIANTS[Math.floor(Math.random() * 4)];
          }
          if (this.mowerAction === 1) {
            this.mowerAction = 0; this.overlays[this.tileY][this.tileX] = -1;
            this.turboLeft = 0; this.onMower = true; this.frame = 0;
            this.playTrack(this.getLevelMusic(), true);
          } else if (this.mowerAction === 2) {
            this.mowerAction = 0; this.onMower = false; this.turboLeft = 0;
            this.overlays[this.tileY][this.tileX] = -36;
            this.tileX = Math.min(this.cols - 1, this.tileX + 1); this.px += 32;
            this.playTrack(this.getLevelMusic(), true);
            this.inLeft = this.inRight = this.inUp = this.inDown = false;
          }
        }
      } else if (!this.onMower && !this.onVine && !this.gliding && this.digTicks === 0 && this.dir < 4) {
        if (++this.idleTicks >= 160) { this.dir = 4; this.frame = 0; this.animFwd = true; }
      }

      // Crumbling bridge
      if (this.crumbleX !== -1 && --this.crumbleTimer <= 0) {
        if (this.overlays[this.crumbleY][this.crumbleX] === -43) { this.overlays[this.crumbleY][this.crumbleX] = -42; this.crumbleTimer = 6; }
        else { this.overlays[this.crumbleY][this.crumbleX] = -1; this.crumbleX = -1; }
      }

      // Cannon charging -> fire!
      if (this.cannonState === 0 && this.cannonPos && --this.cannonTimer <= 0) {
        const cur = this.overlays[this.cannonPos.y][this.cannonPos.x];
        if (cur === -41) this.overlays[this.cannonPos.y][this.cannonPos.x] = -24;
        else if (cur === -24) this.overlays[this.cannonPos.y][this.cannonPos.x] = -23;
        else {
          this.overlays[this.cannonPos.y][this.cannonPos.x] = -41;
          this.ballX = this.cannonPos.x * 32; this.ballY = this.cannonPos.y * 32 + 16;
          this.ballDir = 0; this.ballNextDir = -1; this.ballRem = 4; this.cannonState = 1;
        }
        this.cannonTimer = 6;
      }
      if (this.cannonState > 0) this.tickCannonball();

      this.tickDynamics();
      this.tickVinesAndCracks();

      // Tile anims
      if (++this.animTick >= 4) {
        this.animTick = 0;
        this.anim8 = (this.anim8 + 1) % 8;
        this.anim6 = (this.anim6 + 1) % 6;
        this.anim4 = (this.anim4 + 1) % 4;
        this.anim3 = (this.anim3 + 1) % 3;
        if (this.anim4 === 0) this.coinGlint = this.coinGlint ? false : (Math.random() < 0.16);
      }

      // Snow or Butterfly
      if (this.snowMode) {
        const dy = this.prevCamY < this.camY ? 16 : (this.prevCamY > this.camY ? 48 : 32);
        for (let i = 0; i < 5; i++) {
          if ((this.snowY[i] >> 4) > this.h) { this.snowX[i] = Math.floor(Math.random() * this.w) << 4; this.snowY[i] = -(Math.floor(Math.random() * 10) << 4); }
          this.snowX[i] += (Math.floor(Math.random() * 3) - 1) << 4;
          this.snowY[i] += dy;
        }
        this.prevCamY = this.camY;
      } else {
        if (this.bfUp) { if (++this.bfFrame >= 8) { this.bfFrame = 8; this.bfUp = false; } }
        else { if (--this.bfFrame <= 0) { this.bfFrame = 0; this.bfUp = true; } }
        const bx = this.bfX >> 4, by = this.bfY >> 4;
        if (Math.abs(bx - this.bfTgtX) < 3) this.bfTgtX = Math.floor(Math.random() * Math.max(1, this.cols * 32 - 16));
        if (Math.abs(by - this.bfTgtY) < 3) this.bfTgtY = Math.floor(Math.random() * Math.max(1, this.rows * 32 - 16));
        this.bfX += (bx < this.bfTgtX ? 1 : -1) * Math.floor(Math.random() * 32);
        this.bfY += (by < this.bfTgtY ? 1 : -1) * Math.floor(Math.random() * 16);
      }

      // Coin radar
      if (this.useRadar) {
        if (this.radarX !== -1) { if (--this.radarTimer <= 0) this.radarX = -1; }
        else {
          const rx = Math.floor((this.camX + Math.random() * this.w) / 32);
          const ry = Math.floor((this.camY + Math.random() * this.h) / 32);
          if (ry >= 0 && ry < this.rows && rx >= 0 && rx < this.cols && this.overlays[ry][rx] === -8 && (this.grid[ry][rx] === -57 || this.grid[ry][rx] === -56)) {
            this.radarX = rx * 32; this.radarY = ry * 32; this.radarTimer = 32;
          }
        }
      } else this.radarX = -1;

      if (!this.overview && this.camHoldTicks === 0) this.updateCameraTarget();
      if (this.overview) {
        if (this.inLeft) this.tgtCamX -= 16; else if (this.inRight) this.tgtCamX += 16;
        else if (this.inUp) this.tgtCamY -= 16; else if (this.inDown) this.tgtCamY += 16;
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
          if (this.easePhase === 2) { this.easePhase = 0; this.resolveDialog(this.easeCb === 0); }
          else this.easePhase = 0;
        }
        return;
      }
      if (this.inUp) { this.inUp = false; this.dlgScroll = Math.max(0, this.dlgScroll - 2); }
      else if (this.inDown) { this.inDown = false; this.dlgScroll = Math.min(Math.max(0, this.dlgLines.length - 6), this.dlgScroll + 2); }
      else if (this.dlgLeft && (this.inSoftLeft || this.inFire)) { this.inSoftLeft = false; this.inFire = false; this.startEase(false, 0); }
      else if (this.dlgRight && this.inSoftRight) { this.inSoftRight = false; this.startEase(false, 1); }
    }

    resolveDialog(yes) {
      this.state = 1; this.setSoftkeys(this.str(28), null);
      if (!yes || this.dlgAction === -1) return;
      if (this.dlgAction === 8) { this.cheatEnabled = true; return; }
      if (this.dlgAction === 11) { try { localStorage.removeItem(this.saveKey); } catch (e) {} this.stop(); this.onExit(); return; }
      if (this.dlgAction === 7) {
        if (this.coins < 3) this.bonusNoCoins = true;
        else this.coins -= 3;
        this.bonusTicket = true;
        this.savePersistentData();
        return;
      }
      if (this.dlgAction >= 0 && this.dlgAction <= 6) {
        this.coins -= UPGRADE_COSTS[this.dlgAction];
        this.grid[this.tileY][this.tileX] = -98;
        this.shopOwned[this.dlgAction]++;
        if (this.dlgAction === 4) this.musicChoice = this.shopOwned[4];
        if (this.dlgAction === 5) this.useShoes = true;
        if (this.dlgAction === 6) this.useRadar = true;
        this.savePersistentData();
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
          } else this.easePhase = 0;
        }
        return;
      }
      if (this.inSoftLeft || this.inFire) { this.inSoftLeft = false; this.inFire = false; this.startEase(false, 0); }
      else if (this.inSoftRight) { this.inSoftRight = false; this.startEase(false, 1); }
    }

    tickTextBox(isHelp) {
      if (this.easePhase !== 0) {
        if (--this.easeStep <= 0) {
          this.easeStep = 0;
          if (this.easePhase === 2) {
            this.easePhase = 0; this.state = this.textReturnState; this.menuOpen = this.textReturnMenu;
            this.setSoftkeys(this.menuOpen ? this.str(30) : this.str(28), this.menuOpen ? this.str(29) : null);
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
      else if (this.inSoftLeft || this.inSoftRight || this.inFire) { this.inSoftLeft = this.inSoftRight = this.inFire = false; this.startEase(false, 0); }
    }

    tickCleared() {
      if (this.wipeMode > 0) return;
      if (this.customLevel) {
        if (this.inSoftLeft || this.inFire) { this.inSoftLeft = this.inFire = false; this.initPlayLevel(); this.state = 1; }
        else if (this.inSoftRight) { this.inSoftRight = false; this.stop(); this.onExit(); }
        return;
      }
      if (this.inSoftLeft || this.inFire) { this.inSoftLeft = this.inFire = false; this.advanceAfterLevel(); }
    }

    // ---- Rendering (32x32 HD 16-col ts.png + 4-col ta.png + Blue BC5 UI!) ----
    wrapBitmapText(str, maxW) {
      const maxCols = Math.max(12, Math.floor(maxW / 9));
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
      let useSys = !this.img.font;
      if (!useSys) { for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 255) { useSys = true; break; } }
      if (useSys) {
        ctx.font = 'bold 12px Tahoma, Arial, sans-serif';
        ctx.textAlign = centered ? 'center' : 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = '#000000'; ctx.fillText(s, x + 1, y + 1);
        ctx.fillStyle = '#ffffff'; ctx.fillText(s, x, y);
        return;
      }
      let cx = centered ? Math.round(x - ((s.length * 9 - 1) / 2)) : Math.round(x);
      const cy = Math.round(y);
      for (let i = 0; i < s.length; i++) {
        if (s[i] !== ' ') {
          const g = fontGlyphInfo(s[i].toUpperCase());
          if (g) {
            ctx.drawImage(this.img.font, (g.idx % 18) * 8, Math.floor(g.idx / 18) * 12, 8, 12, cx, cy, 8, 12);
            if (g.accent !== -1) ctx.drawImage(this.img.font, 128 + (g.accent % 2) * 8, 24 + Math.floor(g.accent / 2) * 3, 8, 3, cx, cy + (g.accent === 5 ? 12 : -3), 8, 3);
          }
        }
        cx += 9;
      }
    }

    drawBox(ctx, x, y, w, h, fill = '#005997', border = '#002882') {
      ctx.fillStyle = border;
      ctx.fillRect(x, y + 1, w, h - 2); ctx.fillRect(x + 1, y, w - 2, h);
      ctx.fillStyle = fill;
      ctx.fillRect(x + 3, y + 2, w - 6, h - 4); ctx.fillRect(x + 2, y + 3, w - 4, h - 6);
    }

    drawBanner(ctx, text, posMode, customY) {
      const bw = Math.min(this.w - 12, this.measureTextPx(ctx, text) + 20);
      const bx = (this.w - bw) >> 1;
      const by = posMode === 3 ? customY : (posMode === 0 ? ((this.viewH - 26) >> 1) : (posMode === 1 ? 34 : this.viewH - 31));
      this.drawBox(ctx, bx, by, bw, 26);
      this.drawBitmapString(ctx, text, this.w >> 1, by + 7, true);
    }

    measureTextPx(ctx, text) {
      const s = String(text || '');
      for (let i = 0; i < s.length; i++) {
        if (s.charCodeAt(i) > 255) {
          ctx.font = 'bold 12px Tahoma, Arial, sans-serif';
          return Math.ceil(ctx.measureText(s).width);
        }
      }
      return s.length * 9;
    }

    drawSoftBar(ctx, left, right) {
      const off = this.easeOffset(18);
      ctx.fillStyle = '#005997';
      ctx.fillRect(0, this.viewH + 2 + off, this.w, 18);
      if (left) this.drawBitmapString(ctx, left, 4, this.viewH + 5 + off, false);
      if (right) this.drawBitmapString(ctx, right, this.w - this.measureTextPx(ctx, right) - 4, this.viewH + 5 + off, false);
    }

    drawSingleTile(ctx, b, dx, dy) {
      let useTa = false, idx = b & 255;
      if (this.anim4 !== 0 && b === -106 && this.goalsLeft === 0) { useTa = true; idx = this.anim4 - 1; }
      else if (this.anim4 !== 0 && b === -8 && this.coinGlint) { useTa = true; idx = 14 + this.anim4; }
      else if (this.anim6 !== 0 && b === -12) { useTa = true; idx = 25 + this.anim6; }
      else if (this.anim8 !== 0 && b === 86) { useTa = true; idx = 38 + this.anim8; }
      else if (this.anim3 !== 0 && b >= 87 && b <= 93) {
        useTa = true;
        const base = b === 87 ? 33 : b === 88 ? 31 : b === 89 ? 37 : b === 90 ? 35 : b === 91 ? 46 : b === 92 ? 48 : 50;
        idx = base + (this.anim3 - 1);
      } else if (this.anim4 !== 0 && b >= -75 && b <= -72) {
        useTa = true;
        const base = b === -75 ? 3 : b === -74 ? 6 : b === -73 ? 9 : 12;
        idx = base + (this.anim4 - 1);
      } else if (this.fanUpOn && this.anim3 !== 0 && b === -48) { useTa = true; idx = 17 + this.anim3; }
      else if (this.fanDownOn && this.anim3 !== 0 && b === -47) { useTa = true; idx = 19 + this.anim3; }
      else if (this.fanLeftOn && this.anim3 !== 0 && b === -46) { useTa = true; idx = 21 + this.anim3; }
      else if (this.fanRightOn && this.anim3 !== 0 && b === -45) { useTa = true; idx = 23 + this.anim3; }

      const sheet = useTa ? this.img.ta : this.img.ts;
      if (!sheet) return;
      const shift = useTa ? 2 : 4;
      const row = idx >> shift;
      const col = idx - (row << shift);
      ctx.drawImage(sheet, col * 32, row * 32, 32, 32, dx, dy, 32, 32);
    }

    drawPlayfield(ctx) {
      ctx.fillStyle = '#0e1d26';
      ctx.fillRect(0, 0, this.w, this.h);
      const sx = this.shakeTicks > 0 ? Math.floor((Math.random() - 0.5) * this.shakeTicks * 2) : 0;
      const sy = this.shakeTicks > 0 ? Math.floor((Math.random() - 0.5) * this.shakeTicks * 2) : 0;
      const offX = (this.cols * 32 < this.w ? ((this.w - this.cols * 32) >> 1) : -this.camX) + sx;
      const offY = (this.rows * 32 < this.h ? ((this.h - this.rows * 32) >> 1) : -this.camY) + sy;

      for (let y = 0; y < this.rows; y++) {
        const dy = y * 32 + offY;
        if (dy < -32 || dy > this.h) continue;
        for (let x = 0; x < this.cols; x++) {
          const dx = x * 32 + offX;
          if (dx < -32 || dx > this.w) continue;
          const ovVis = this.visualOverrides && this.visualOverrides[`${y},${x}`];
          if (ovVis && ovVis.source) {
            const pk = window.BobbyVault.getPack(ovVis.source);
            if (pk && pk.tilesetImg) {
              const cols = pk.tileCols || 8, ts = pk.tileSize || 16;
              ctx.drawImage(pk.tilesetImg, (ovVis.tileId % cols) * ts, Math.floor(ovVis.tileId / cols) * ts, ts, ts, dx, dy, 32, 32);
              continue;
            }
          }
          const b = this.grid[y][x];
          const ov = this.overlays[y][x];
          this.drawSingleTile(ctx, b, dx, dy);
          if (ov !== -1 && b !== -1 && b !== -57) this.drawSingleTile(ctx, ov, dx, dy);
        }
      }

      if (this.radarX !== -1 && (this.radarTimer % 8) >= 4) this.drawSingleTile(ctx, -8, this.radarX + offX, this.radarY + offY);

      // Dynamic rafts & clouds
      for (const d of this.dynamics) this.drawSingleTile(ctx, d.type, d.x + offX, d.y + offY);

      // Active wind streams from ta.png (tiles 52..57)
      if (this.img.ta) {
        const drawTa = (id, wx, wy) => ctx.drawImage(this.img.ta, (id & 3) * 32, (id >> 2) * 32, 32, 32, wx, wy, 32, 32);
        if (this.fanUpOn && this.fanUp) for (let k = 0; k < 3; k++) drawTa(52 + this.anim3, this.fanUp.x * 32 + offX, this.fanUp.y * 32 - 16 - k * 32 + offY);
        if (this.fanDownOn && this.fanDown) for (let k = 0; k < 3; k++) drawTa(52 + this.anim3, this.fanDown.x * 32 + offX, this.fanDown.y * 32 + 16 + k * 32 + offY);
        if (this.fanLeftOn && this.fanLeft) for (let k = 0; k < 3; k++) drawTa(55 + this.anim3, this.fanLeft.x * 32 - 16 - k * 32 + offX, this.fanLeft.y * 32 + offY);
        if (this.fanRightOn && this.fanRight) for (let k = 0; k < 3; k++) drawTa(55 + this.anim3, this.fanRight.x * 32 + 16 + k * 32 + offX, this.fanRight.y * 32 + offY);
      }

      // Bobby
      this.drawBobby(ctx, offX, offY);

      // Flying cannonball
      if (this.cannonState > 0 && this.img.hud) {
        ctx.drawImage(this.img.hud, this.ballSpin < 4 ? 196 : 217, 0, 21, 21, this.ballX - 10 + offX, this.ballY - 10 + offY, 21, 21);
      }

      // Warning bubble
      if (this.warnTicks > 0 && this.warnBlink >= 4 && this.img.hud) {
        const specs = [[57, 28, 26], [85, 16, 26], [101, 26, 27], [127, 26, 26], [170, 26, 26]];
        const [sx2, sw, sh] = specs[this.warnIcon] || specs[0];
        let wy = this.py - 25 - sh + offY;
        if (wy < 0) wy += sh + 50;
        ctx.drawImage(this.img.hud, sx2, 0, sw, sh, this.px + ((32 - sw) >> 1) + offX, wy, sw, sh);
      }

      // Weather or Butterfly
      if (this.state === 1) {
        if (this.snowMode && this.img.hud) {
          for (let i = 0; i < 5; i++) ctx.drawImage(this.img.hud, 238, 0, 12, 8, this.snowX[i] >> 4, this.snowY[i] >> 4, 12, 8);
        } else if (this.img.bf) {
          ctx.drawImage(this.img.bf, 0, Math.floor(this.bfFrame / 3) * 16, 16, 16, (this.bfX >> 4) + offX, (this.bfY >> 4) + offY, 16, 16);
        }
      }
    }

    drawBobby(ctx, offX, offY) {
      if (this.onMower && this.bobbySprites[7]) {
        const specs = [[40, -4, 0, 32, true], [40, -4, 40, -32, true], [32, 0, 80, 0, false], [32, 0, 112, 0, true]];
        const [sw, ox, sx, sprayX, behind] = specs[Math.min(3, this.dir)];
        const drawSpray = () => {
          if ((this.turboLeft > 0 || this.cuttingGrass) && this.img.mow) {
            ctx.drawImage(this.img.mow, Math.floor(this.mowAnim / 3) * 32, this.cuttingGrass ? 0 : 32, 32, 32, this.px + sprayX + offX, this.py - 8 + offY, 32, 32);
          }
        };
        if (behind) drawSpray();
        ctx.drawImage(this.bobbySprites[7], sx, (this.frame & 1) * 56, sw, 56, this.px + ox + offX, this.py - 32 + offY, sw, 56);
        if (!behind) drawSpray();
        return;
      }
      if (this.gliding && this.bobbySprites[9]) {
        const sx = Math.min(3, this.dir) * 80;
        ctx.drawImage(this.bobbySprites[9], sx, 0, 80, 48, this.px - 24 + offX, this.py - 24 - this.elevY + offY, 80, 48);
        return;
      }
      if (this.digTicks > 0 && this.bobbySprites[8]) {
        const sx = Math.min(3, this.dir) * 48;
        ctx.drawImage(this.bobbySprites[8], sx, Math.floor(this.frame / 3) * 48, 48, 48, this.px - 8 + offX, this.py - 24 - this.elevY + offY, 48, 48);
        return;
      }
      const spIdx = this.onVine ? 2 : this.dir;
      const sp = this.bobbySprites[spIdx];
      if (!sp) return;
      const fr = Math.max(0, this.frame);
      ctx.drawImage(sp, fr * 32, 0, 32, 48, this.px + offX, this.py - 24 - this.elevY + offY, 32, 48);
    }

    drawNumber(ctx, x, y, val, digits) {
      if (!this.img.numbers) return;
      let mod = 10, div = 1, cx = x + 13 * (digits - 1);
      for (let i = 0; i < digits; i++) {
        ctx.drawImage(this.img.numbers, Math.floor((val % mod) / div) * 12, 0, 12, 13, cx, y, 12, 13);
        cx -= 13; div = mod; mod *= 10;
      }
    }

    drawHud(ctx) {
      if (this.epNum !== 0) {
        let elapsed = !this.timerPaused ? Math.max(0, (performance.now() - this.levelStartMs) + this.pausedAccumMs) : this.pausedAccumMs;
        if (this.isTimedBonus) elapsed = this.bonusStarted ? Math.max(0, 60000 - elapsed) : 60000;
        const mins = Math.floor(elapsed / 60000), secs = Math.floor((elapsed % 60000) / 1000);
        this.drawNumber(ctx, 2, 2, mins, 2);
        this.drawNumber(ctx, 34, 2, secs, 2);
        if ((this.timerPaused || secs % 2 === 0) && this.img.numbers) ctx.drawImage(this.img.numbers, 120, 0, 5, 13, 28, 2, 5, 13);
        if (this.img.hud) {
          const gw = this.isCarrotMode ? 28 : 17, gh = this.isCarrotMode ? 27 : 21;
          const gx = this.w - gw - 2;
          ctx.drawImage(this.img.hud, this.isCarrotMode ? 29 : 153, 0, gw, gh, gx, 2, gw, gh);
          this.drawNumber(ctx, gx - 28, 2 + ((gw - 13) >> 1), this.goalsLeft, 2);
        }
      }
      if (this.overview && this.img.hud) ctx.drawImage(this.img.hud, 0, 0, 29, 27, (this.w - 29) >> 1, 2, 29, 27);
      if (this.epNum !== 0 && this.img.hud) {
        let ix = this.w, iy = (this.isCarrotMode ? 27 : 21) + 4;
        if (this.hasMowerKey) { ix -= 30; ctx.drawImage(this.img.hud, 57, 0, 28, 26, ix, iy, 28, 26); }
        if (this.hasGlider) { ix -= 28; ctx.drawImage(this.img.hud, 101, 0, 26, 27, ix, iy, 26, 27); }
        if (this.hasShovel) { ix -= 28; ctx.drawImage(this.img.hud, 127, 0, 26, 26, ix, iy, 26, 26); }
        if (this.beans > 0) { ix -= 28; ctx.drawImage(this.img.hud, 170, 0, 26, 26, ix, iy, 26, 26); }
        if (this.bonusTicket || this.shopOwned[2] > 0) { ix -= 18; ctx.drawImage(this.img.hud, 85, 0, 16, 26, ix, iy, 16, 26); }
      }
      if (this.alarmFrame !== -1 && this.img.alarm) {
        ctx.drawImage(this.img.alarm, this.alarmFrame * 48, 0, 48, 48, (this.w - 48) >> 1, (this.h - 48) >> 1, 48, 48);
      }
      window.BobbyMods.emit('onHudDraw', this.gameId, this, ctx);
    }

    drawWipe(ctx) {
      if (this.wipeMode === 0) return;
      ctx.fillStyle = '#000000';
      const cols = Math.ceil(this.w / 32), rows = Math.ceil(this.h / 32);
      let v = this.wipeVal;
      for (let x = 0; x < cols; x++) { const w = Math.max(0, Math.min(32, this.wipeMode === 1 ? (32 - v) : v)); if (w > 0) ctx.fillRect(x * 32, 0, w, this.h); v -= 2; }
      v = this.wipeVal;
      for (let y = 0; y < rows; y++) { const h = Math.max(0, Math.min(32, this.wipeMode === 1 ? (32 - v) : v)); if (h > 0) ctx.fillRect(0, y * 32, this.w, h); v -= 2; }
    }

    drawMenu(ctx) {
      if (window.BobbyMods.emit('onDrawMenu', this.gameId, this, ctx)) return;
      const yOff = this.easeOffset(this.h);
      let y = this.menuTopY - yOff;
      const count = Math.min(this.visMenuRows, this.menuItems.length);
      if (this.menuTop > 0 && this.img.arrows) ctx.drawImage(this.img.arrows, 0, 0, 13, 7, (this.w - 13) >> 1, y - 9, 13, 7);
      for (let i = 0; i < count; i++) {
        const idx = this.menuTop + i, isSel = (idx === this.menuSel);
        const bx = (this.w - this.menuBoxW) >> 1;
        this.drawBox(ctx, bx, y, this.menuBoxW, 22, isSel ? '#00a2ba' : '#005997', '#002882');
        this.drawBitmapString(ctx, this.menuItems[idx], this.w >> 1, y + 5, true);
        if (this.menuKind === 2 && this.img.misc) {
          const fl = this.availLangs[this.menuCodes[idx]].flag;
          ctx.drawImage(this.img.misc, 50 + fl * 20, 0, 20, 14, bx + 6, y + 4, 20, 14);
        } else if (this.menuKind === 3 && this.img.misc) {
          const epIdx = this.menuCodes[idx];
          if (this.epCleared[epIdx]) ctx.drawImage(this.img.misc, 15, 0, 20, 14, bx + 6, y + 4, 20, 14);
          else ctx.drawImage(this.img.misc, 0, 0, 15, 14, bx + 8, y + 4, 15, 14);
        }
        y += 25;
      }
      if (this.menuTop + count < this.menuItems.length && this.img.arrows) ctx.drawImage(this.img.arrows, 0, 7, 13, 7, (this.w - 13) >> 1, y + 2, 13, 7);
      this.drawSoftBar(ctx, this.str(30), this.str(29));
    }

    drawTextPanel(ctx, topPad, clearBg) {
      if (clearBg) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h); }
      const fullH = this.viewH - topPad;
      const bw = Math.max(24, (this.w - 16) - this.easeOffset(this.w - 16));
      const bh = Math.max(24, fullH - this.easeOffset(fullH));
      const bx = (this.w - bw) >> 1, by = topPad + ((fullH - bh) >> 1);
      this.drawBox(ctx, bx, by, bw, bh);
      if (this.easePhase === 0) {
        const maxL = Math.max(2, Math.floor((bh - 18) / 16));
        const vis = this.dlgLines.slice(this.dlgScroll, this.dlgScroll + maxL);
        let ty = by + ((bh - vis.length * 16) >> 1);
        for (const ln of vis) { this.drawBitmapString(ctx, ln, this.w >> 1, ty, true); ty += 16; }
      }
    }

    render() {
      const ctx = this.ctx;
      const rs = this.renderScale || 1;
      ctx.setTransform(rs, 0, 0, rs, 0, 0);
      ctx.imageSmoothingEnabled = false;
      window.BobbyMods.emit('onBeforeDraw', this.gameId, this, ctx);

      switch (this.state) {
        case 10:
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, this.w, this.h);

          break;
        case 4:
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.title) {
            const tr = window.BobbyVault.drawTitleImage(ctx, this.img.title, this.w, this.h, { logoOverlay: true, isB5: true, viewH: this.viewH });
            if (this.dlcOrder > 0 && tr) {
              const dlcY = tr.fullCover ? Math.max(12, this.h - 54) : (tr.y + tr.h + 2);
              this.drawBitmapString(ctx, window.BobbyMods.emit('onTranslateText', this.gameId, this, `EXTRA-LEVELPACK ${this.dlcOrder}`), this.w >> 1, dlcY, true);
            }
          }
          if (!this.menuOpen) { if (!window.BobbyMods.emit('onDrawTitleOverlay', this.gameId, this, ctx) && this.titleShowPress) this.drawBanner(ctx, this.str(81), 3, this.h - 32); }
          break;
        case 1:
          this.drawPlayfield(ctx);
          this.drawHud(ctx);
          this.drawWipe(ctx);
          if (!this.menuOpen) {
            if (this.paused) this.drawBanner(ctx, this.str(37), 1, 0);
            else if (this.bannerTicks > 0) this.drawBanner(ctx, this.bannerText, this.bannerPos, 0);
            else if (this.dir === 5) this.drawBanner(ctx, this.str(this.alarmFrame === -1 ? 53 : 54), this.alarmFrame === -1 ? 0 : 1, 0);
          }
          break;
        case 2:
          this.drawPlayfield(ctx); this.drawHud(ctx);
          this.drawTextPanel(ctx, 20, false);
          this.drawSoftBar(ctx, this.dlgLeft, this.dlgRight);
          break;
        case 5:
          this.drawTextPanel(ctx, 4, true);
          this.drawSoftBar(ctx, null, this.str(29));
          break;
        case 8: {
          this.drawTextPanel(ctx, 46, true);
          this.drawBox(ctx, 8, 4, this.w - 16, 40);
          const icons = HELP_ICONS[this.helpIdx];
          if (icons.length === 0) this.drawBitmapString(ctx, this.str(this.helpIdx === 0 ? 49 : 50), this.w >> 1, 18, true);
          else {
            let ix = (this.w - icons.length * 38 + 6) >> 1;
            for (const tid of icons) { this.drawSingleTile(ctx, tid, ix, 8); ix += 38; }
          }
          this.drawSoftBar(ctx, null, this.str(29));
          break;
        }
        case 7: {
          if (this.wipeMode > 0) this.drawPlayfield(ctx);
          else { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, this.w, this.h); }
          const bw = Math.min(this.w - 16, 220), bh = this.clearedLines.length * 16 + 18;
          const bx = (this.w - bw) >> 1, by = (this.viewH - bh) >> 1;
          this.drawBox(ctx, bx, by, bw, bh);
          let y = by + 10;
          for (const ln of this.clearedLines) { this.drawBitmapString(ctx, ln, this.w >> 1, y, true); y += 16; }
          this.drawSoftBar(ctx, this.str(31), this.customLevel ? this.str(29) : null);
          break;
        }
        case 9:
          this.drawTextPanel(ctx, 18, true);
          this.drawSoftBar(ctx, this.str(32), this.str(33));
          break;
        case 12:
          ctx.fillStyle = '#13366a'; ctx.fillRect(0, 0, this.w, this.h);
          if (this.img.train) {
            const tw = this.img.train.naturalWidth || 256;
            const tileStrip = (sy, sh, dy, scroll) => {
              for (let x = -scroll; x < this.w; x += tw) {
                ctx.drawImage(this.img.train, 0, sy, tw, sh, x, dy, tw, sh);
              }
            };
            tileStrip(0, 64, 0, 0);
            tileStrip(64, 25, 39, this.trainBg1);
            tileStrip(102, 36, 23, 0);
            tileStrip(89, 13, 51, this.trainBg2);
          }
          if (this.menuItems.length > 0) this.drawMenu(ctx);
          else { this.drawTextPanel(ctx, 72, false); this.drawSoftBar(ctx, null, this.str(29)); }
          this.drawWipe(ctx);
          break;
        case 15:
          ctx.fillStyle = '#13366a'; ctx.fillRect(0, 0, this.w, this.h);
          this.drawSingleTile(ctx, -10, (this.w - 32) >> 1, 18);
          this.drawTextPanel(ctx, 64, false);
          this.drawSoftBar(ctx, this.str(31), null);
          this.drawWipe(ctx);
          break;
      }

      if (this.menuOpen) this.drawMenu(ctx);
      if (this.menuBtnShow && this.wipeMode === 0 && this.img.arrows) ctx.drawImage(this.img.arrows, 0, 7, 13, 7, 4, this.h - 11, 13, 7);
      window.BobbyMods.emit('onAfterDraw', this.gameId, this, ctx);
    }

    // ---- External Controls ----
    triggerSoftLeft() { window.MidiSynth.ensureContext(); this.inSoftLeft = true; this.anyKey = true; }
    triggerSoftRight() { window.MidiSynth.ensureContext(); this.inSoftRight = true; this.anyKey = true; }
    quickRestart() { if (this.state === 1 && !this.menuOpen) this.initPlayLevel(); }

    handleKeyDown(e) {
      window.MidiSynth.ensureContext();
      this.anyKey = true;
      if (/^[0-9]$/.test(e.key)) {
        const c = e.key.charCodeAt(0);
        if (!this.cheatUnlocked) {
          if (c === CHEAT_SEQ[this.cheatPos]) { if (++this.cheatPos >= CHEAT_SEQ.length) { this.cheatPos = 0; this.cheatUnlocked = true; } }
          else this.cheatPos = 0;
        }
        if (!this.resetUnlocked) {
          if (c === RESET_SEQ[this.resetPos]) { if (++this.resetPos >= RESET_SEQ.length) { this.resetPos = 0; this.resetUnlocked = true; } }
          else this.resetPos = 0;
        }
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
      if (this.menuOpen || (this.state === 12 && this.menuItems.length > 0)) {
        const cmg = window.BobbyStdCamMod && window.BobbyStdCamMod.getMenuGeometry(this);
        const count = cmg ? cmg.count : Math.min(this.visMenuRows, this.menuItems.length);
        const row = cmg ? Math.floor((ly - cmg.topY) / cmg.rowH) : Math.floor((ly - this.menuTopY) / 25);
        if (row >= 0 && row < count) { this.menuSel = this.menuTop + row; this.inSoftLeft = true; }
        return;
      }
      if (this.state === 4 || this.state === 7 || this.state === 9 || this.state === 2 || this.state === 15) { this.inSoftLeft = true; return; }
      if (this.state === 8) { if (ly < 46) { if (lx < this.w / 2) this.inLeft = true; else this.inRight = true; } else this.inSoftRight = true; return; }
      if (this.state === 1) {
        const offX = this.cols * 32 < this.w ? ((this.w - this.cols * 32) >> 1) : -this.camX;
        const offY = this.rows * 32 < this.h ? ((this.h - this.rows * 32) >> 1) : -this.camY;
        const bx = this.px + 16 + offX, by = this.py + 16 + offY;
        const dx = lx - bx, dy = ly - by;
        if (Math.hypot(dx, dy) < 18) { this.inFire = true; return; }
        const pulse = (prop) => { this[prop] = true; setTimeout(() => { this[prop] = false; }, 75); };
        if (Math.abs(dx) >= Math.abs(dy)) pulse(dx < 0 ? 'inLeft' : 'inRight');
        else pulse(dy < 0 ? 'inUp' : 'inDown');
      }
    }
  }

  return { create(canvas, pack, options) { return new Bobby5Instance(canvas, pack, options); } };
})();
