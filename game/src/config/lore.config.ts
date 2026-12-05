/**
 * Theme & Lore Configuration
 * Centralizes 100% of visible strings, license plates, grille badges,
 * entity labels, era definitions, and 4-act intro cues.
 */

export interface EraPaletteConfig {
  skyTop: number;
  skyBot: number;
  fog: number;
  fogDensity: number;
  window: number;
  lamp: number;
  ambient: number;
  moon: number;
  rain: number;
  stars: number;
  wet: number;
  grade: [number, number, number];
}

export interface EraBackdropColors {
  far: string;
  near: string;
  lit: string;
  haze: string;
  accent: string;
}

export interface EraConfig {
  id: string;
  year: string;
  dateLabel: string;
  place: string;
  title: string;
  event: string;
  landmarkType:
  | 'canyon_viaduct'
  | 'suburban_night'
  | 'civic_storm'
  | 'commercial_plaza'
  | 'elevated_neon'
  | 'horizon_stable';
  palette: EraPaletteConfig;
  backdrop: EraBackdropColors;
}

export interface IntroActConfig {
  badge: string;
  caption: string;
  eraIndex: number;
}

export interface MenuTipConfig {
  title: string;
  body: string;
  color: string;
}

export interface World2015LoreConfig {
  noLanding: string;
  welcomeTop: string;
  welcomeMain: string;
  welcomeSub: string;
  welcomeRule: string;
  courthouseMall: string;
  courthouseSub: string;
  cafe80s: string;
  cafe80sSub: string;
  cafe80sBlade: string;
  blastPast: string;
  blastPastSub: string;
  blastBlade: string;
  goldieHover: string;
  goldieHoverSub: string;
  statlerHover: string;
  statlerHoverSub: string;
  texaco: string;
  texacoSub: string;
  holomax: string;
  jawsTitle: string;
  jawsSub: string;
  bank2015: string;
  fusionCorp: string;
  skywayTag: string;
}

export interface GameLoreConfig {
  appTitle: string;
  subtitleBadge: string;
  gameOverBadge: string;
  heroTitleMain: string;
  heroTitleAccent: string;
  gameOverTitleMain: string;
  gameOverTitleAccent: string;
  heroDescriptionHtml: string;
  gameOverDescription: string;
  vehicleName: string;
  grilleBadge: string;
  plateState: string;
  plateText: string;
  fuelName: string;
  fuelHudLabel: string;
  slowMoName: string;
  droneName: string;
  inverterName: string;
  trainName: string;
  trainBadge: string;
  newspaperName: string;
  almanacName: string;
  superLogName: string;
  boilerBuffName: string;
  panelTitle: string;
  panelRows: {
    destination: string;
    present: string;
    lastDeparture: string;
  };
  hudLabels: {
    score: string;
    combo: string;
    speedUnit: string;
    gear: string;
    rpm: string;
    jumpPrefix: string;
    paperLabel: string;
    logbookTitle: string;
    eraChipTitle: string;
    muteTitle: string;
    hint: string;
    hintTouch: string;
    skipIntro: string;
    skipKey: string;
    startCta: string;
    retryCta: string;
    replayIntroCta: string;
    replayIntroTitle: string;
    eraBoxTitle: string;
    lockedLabel: string;
    eraBtnTitleUnlocked: string;
    eraBtnTitleLocked: string;
    keysHelp: string;
    statScore: string;
    statCatches: string;
    statCombo: string;
    statBest: string;
  };
  pauseModal: {
    badge: string;
    titleMain: string;
    titleAccent: string;
    subBefore: string;
    keyEsc: string;
    subMiddle: string;
    keyP: string;
    subAfter: string;
    resumeCta: string;
    restartCta: string;
    introCta: string;
  };
  bootScreen: {
    loadingMsg: string;
    readyMsg: string;
    startBtn: string;
    webglFailMsg: string;
  };
  menuTips: [MenuTipConfig, MenuTipConfig, MenuTipConfig];
  toasts: {
    chaseStartedTitle: string;
    chaseStartedSub: string;
    eraJumpTitle: string;
    trainAnomalyTitle: string;
    trainAnomalySub: string;
    trainBonusStartTitle: string;
    trainBonusStartSub: string;
    trainBonusEndTitle: string;
    trainBonusEndSub: string;
    trainBonusMissTitle: string;
    trainBonusMissSub: string;
    trainBonusRandomTitle: string;
    trainBonusRandomSub: string;
    trainOverdriveTitle: string;
    trainOverdriveSub: string;
  };
  popups: {
    escape88: string;
    riskBonus: string;
    trainStabilized: string;
    slowMoActive: string;
    fuelAdded: string;
    fuelBonus: string;
    interference: string;
    inversion: string;
    inversionScaled: string;
    paradoxDelay: string;
    riftAbsorbedFuel: string;
    riftAbsorbedScore: string;
    newspaperCollected: string;
    newspaperReady: string;
    superLogYellow: string;
    superLogOrange: string;
    superLogRed: string;
    superLogOverdrive: string;
    superLogOverdriveBank: string;
    fluxRingHit: string;
    steamLeak: string;
    shieldBlocked: string;
    boilerDouble: string;
    boilerCellRestored: string;
    boilerCellBonus: string;
  };
  overlayLabels: {
    absorbRift: string;
    cellTag: string;
    slowMoTag: string;
    trainTag: string;
    avoidDrone: string;
    avoidInverter: string;
    avoidAlmanac: string;
    interference: string;
    interferenceHud: string;
    inversionTag: string;
    paradoxTag: string;
    inversionHud: string;
    paradoxHud: string;
    slowMoHud: string;
    distanceUnit: string;
    gearPrefix: string;
    newspaperTag: string;
    ghostTrainTag: string;
    bonusBannerTitle: string;
    bonusOverdriveTitle: string;
    bonusFlightHint: string;
    bonusFlightHintTouch: string;
    touchStandby: string;
    cosmicRingTag: string;
    cosmicFluxTag: string;
    phaseYellow: string;
    phaseOrange: string;
    phaseRed: string;
    streakBadge: string;
    fluxReadyBadge: string;
    bonusLogsLabel: string;
    bonusCreditsLabel: string;
    boilerHudT1: string;
    boilerHudT2: string;
    boilerHudT3: string;
    boilerPerkT1: string;
    boilerPerkT2: string;
    boilerPerkT3: string;
  };
  guiLabels: {
    title: string;
    graphicsFolder: string;
    quality: string;
    qualityOptions: {
      alta: string;
      media: string;
      baja: string;
    };
    adaptive: string;
    bloom: string;
    exposure: string;
    grain: string;
    rainDensity: string;
    holomaxMode: string;
    holomaxOptions: {
      full: string;
      subtle: string;
      off: string;
    };
    gameplayFolder: string;
    powerBase: string;
    lockTime: string;
    agility: string;
    riftRate: string;
    shake: string;
    touchSensitivity: string;
    showHitboxes: string;
  };
  debugLabels: {
    header: string;
    fps: string;
    dt: string;
    dpr: string;
    mode: string;
    quality: string;
    trauma: string;
    draw: string;
    tris: string;
    particles: string;
    smoke: string;
    wakes: string;
    vehicle: string;
    lock: string;
    none: string;
  };
  storagePrefix: string;
  baseEraId: string;
  world2015: World2015LoreConfig;
  cafeArcade: CafeArcadeLoreConfig;
  eras: EraConfig[];
  introActs: [IntroActConfig, IntroActConfig, IntroActConfig, IntroActConfig];
}

export interface CafeArcadeLoreConfig {
  menuBtnLabel: string;
  menuBtnTitle: string;
  hudBadge: string;
  lblScore: string;
  lblBest: string;
  lblRound: string;
  lblLives: string;
  walkHint: string;
  walkHintTouch: string;
  cabinetHint: string;
  cabinetHintTouch: string;
  stepBackBtn: string;
  restartBtn: string;
  exitBtn: string;
  floorPrompt: string;
  crtGameA: string;
  crtGameB: string;
  crtPressFire: string;
  crtTopScore: string;
  crtReady: string;
  crtScoreLabel: string;
  crtRoundLabel: string;
  crtTimeLabel: string;
  crtGunmanLabel: string;
  crtYouLabel: string;
  crtRewardLabel: string;
  crtWin: string;
  crtLose: string;
  crtFoul: string;
  crtOutBullets: string;
  crtVictoryTitle: string;
  crtVictorySub: string;
  crtGameOverTitle: string;
  crtBabyToyQuote: string;
  crtPlayAgain: string;
  crtOutlawNames: {
    Billy: string;
    Bob: string;
    Mark: string;
    Sheffer: string;
    Randy: string;
  };
}

export const LORE_CONFIG: GameLoreConfig = {
  appTitle: '88 MPH: Flux Chase — Edición Retro-Industrial',
  subtitleBadge: 'Interceptor cronal · prototipo FX-88',
  gameOverBadge: 'Continuo inestable',
  heroTitleMain: '88 MPH',
  heroTitleAccent: 'Flux Chase',
  gameOverTitleMain: 'Salto',
  gameOverTitleAccent: 'perdido',
  heroDescriptionHtml:
    'Un interceptor cronal experimental se ha desbocado. Fíjalo con la mira antes de que alcance las <b>88 MPH</b> y rompa el continuo espacio-tiempo.',
  gameOverDescription:
    'Las Celdas Isotópicas se agotaron y el interceptor se perdió en otra línea temporal.',
  vehicleName: 'Interceptor Cronal',
  grilleBadge: 'FX-88',
  plateState: 'SECTOR CRONAL',
  plateText: 'FLUX-88',
  fuelName: 'Celdas Isotópicas',
  fuelHudLabel: 'Celdas Isotópicas y carga de grieta',
  slowMoName: 'Aero-Tabla Neón',
  droneName: 'Drones Centinela',
  inverterName: 'Inversión Temporal',
  trainName: 'Locomotora Cronal V-19',
  trainBadge: 'V-19',
  newspaperName: 'Edición Cronal',
  almanacName: 'Almanaque Deportivo',
  superLogName: 'Super Leño',
  boilerBuffName: 'Super Caldera',
  panelTitle: 'Coordenadas Temporales',
  panelRows: {
    destination: 'Destino',
    present: 'Presente',
    lastDeparture: 'Última Partida',
  },
  hudLabels: {
    score: 'Puntos',
    combo: 'Racha',
    speedUnit: 'MPH',
    gear: 'Marcha',
    rpm: 'RPM',
    jumpPrefix: 'Salto a {year}',
    paperLabel: 'Ediciones',
    logbookTitle: 'Bitácora temporal',
    eraChipTitle: 'Coordenadas Temporales y bitácora',
    muteTitle: 'Audio [M]',
    hint: 'Mantén la mira sobre el interceptor hasta cerrar el anillo de fijación — antes de que alcance las 88 MPH.',
    hintTouch:
      'Desliza el dedo como un trackpad para mover la mira y mantenlo apoyado sobre el interceptor antes de 88 MPH.',
    skipIntro: 'Saltar intro',
    skipKey: 'ESPACIO',
    startCta: 'Iniciar persecución',
    retryCta: 'Reintentar',
    replayIntroCta: '↻ Intro',
    replayIntroTitle: 'Ver la secuencia de 4 actos',
    eraBoxTitle: 'Bitácora · toca una época desbloqueada para iniciar allí',
    lockedLabel: 'Bloqueado',
    eraBtnTitleUnlocked: 'Iniciar en {year} · {title}',
    eraBtnTitleLocked: 'Desbloquéala estabilizando saltos temporales',
    keysHelp: '[ESPACIO] Iniciar · [ESC] Pausa · [M] Audio · [F3] Telemetría',
    statScore: 'Puntos',
    statCatches: 'Capturas',
    statCombo: 'Racha máx.',
    statBest: 'Récord',
  },
  pauseModal: {
    badge: 'Continuo detenido',
    titleMain: 'En',
    titleAccent: 'pausa',
    subBefore: 'Presiona',
    keyEsc: 'ESC',
    subMiddle: 'o',
    keyP: 'P',
    subAfter: 'para reanudar.',
    resumeCta: 'Reanudar',
    restartCta: 'Reiniciar persecución',
    introCta: 'Ver secuencia de intro',
  },
  bootScreen: {
    loadingMsg: 'Inicializando motor 3D…',
    readyMsg: 'Motor listo · auriculares recomendados',
    startBtn: '▶ Iniciar · activar sonido',
    webglFailMsg:
      'Tu navegador no pudo crear un contexto WebGL. Activa la aceleración por hardware e intenta de nuevo.',
  },
  menuTips: [
    {
      title: 'Fijar objetivo',
      body: 'Mantén la mira sobre el interceptor hasta cerrar el anillo. Si llega a 88 MPH, salta y pierdes una celda.',
      color: '#9fe3ff',
    },
    {
      title: 'Grieta residual',
      body: 'Tras cada salto queda una grieta violeta: mantén la mira encima para absorber su energía.',
      color: '#d9b8ff',
    },
    {
      title: 'Equipo y amenazas',
      body: 'Aero-Tabla, Celdas y 3 periódicos (o anomalía aleatoria) activan el Vuelo Cósmico: pilota el tren por los anillos temporales. Evita Drones, Inversores y Almanaques.',
      color: '#ffd08a',
    },
  ],
  toasts: {
    chaseStartedTitle: '{place} · {title}',
    chaseStartedSub: 'Persecución iniciada · fija el interceptor antes de 88 MPH',
    eraJumpTitle: '{place} · {title}',
    trainAnomalyTitle: 'Anomalía temporal',
    trainAnomalySub: '{train} cruzando · fíjala para +1000',
    trainBonusStartTitle: 'Nivel Bonus · Cosmos Temporal',
    trainBonusStartSub: 'Pilota la locomotora y atraviesa los anillos temporales del cosmos',
    trainBonusEndTitle: 'Super Caldera Nv.{tier} activa',
    trainBonusEndSub: '{logs} Super Leños · +{credits} pts · {perk}',
    trainBonusMissTitle: 'Salto cósmico finalizado',
    trainBonusMissSub: 'No atravesaste anillos temporales esta vez',
    trainBonusRandomTitle: '¡Portal Cósmico Aleatorio!',
    trainBonusRandomSub: 'Pilota la locomotora por los anillos del cosmos para cargar Super Leños',
    trainOverdriveTitle: '¡SUPER IMPULSO NV.{level}!',
    trainOverdriveSub: '{total} Super Leños · {dur}s · Vel. ×{mult}',
  },
  popups: {
    escape88: '88 MPH · SALTO TEMPORAL',
    riskBonus: 'BONO RIESGO 88 · +500',
    trainStabilized: '+1000 · LOCOMOTORA CRONAL ESTABILIZADA',
    slowMoActive: 'AERO-TABLA NEÓN · DILATACIÓN TEMPORAL',
    fuelAdded: '+1 CELDA ISOTÓPICA',
    fuelBonus: 'CELDA ISOTÓPICA · +450',
    interference: 'DRON CENTINELA · MIRA INESTABLE',
    inversion: 'INVERSIÓN TEMPORAL · MIRA INVERTIDA',
    inversionScaled: 'INVERSIÓN TEMPORAL · {sec}s',
    paradoxDelay: 'ALMANAQUE · GRIETA PARADOJAL · DELAY {sec}s',
    riftAbsorbedFuel: 'GRIETA ABSORBIDA · +1 CELDA',
    riftAbsorbedScore: 'CRONO-CARGA · +{bonus}',
    newspaperCollected: 'PERIÓDICO {count}/3 · +{bonus}',
    newspaperReady: '3/3 PERIÓDICOS · ¡MODO TREN!',
    superLogYellow: 'SUPER LEÑO #{n} · AMARILLO · +{bonus}',
    superLogOrange: 'SUPER LEÑO #{n} · NARANJA · +{bonus}',
    superLogRed: 'SUPER LEÑO #{n} · ROJO · +{bonus}',
    superLogOverdrive: '¡SUPER IMPULSO NV.{level}! · +{bonus} · TIEMPO REINICIADO',
    superLogOverdriveBank: '¡SUPER IMPULSO NV.{level}! · +{bonus} · +{bank}s BANCO',
    fluxRingHit: 'ANILLO DE FLUJO · +2 LEÑOS · +{sec}s · +{bonus}',
    steamLeak: '-{sec}s · FUGA DE VAPOR',
    shieldBlocked: 'ESCUDO CALDERA · +{bonus}',
    boilerDouble: 'CALDERA ×2',
    boilerCellRestored: 'SUPER CALDERA · +1 CELDA',
    boilerCellBonus: 'SUPER CALDERA · +600',
  },
  overlayLabels: {
    absorbRift: 'ABSORBER GRIETA',
    cellTag: 'CELDA +1',
    slowMoTag: 'AERO-TABLA',
    trainTag: 'LOCOMOTORA CRONAL V-19 · +1000',
    avoidDrone: 'EVITAR DRON',
    avoidInverter: 'INVERSIÓN TEMPORAL',
    avoidAlmanac: 'EVITAR ALMANAQUE',
    interference: 'INTERFERENCIA EMP',
    interferenceHud: 'INTERFERENCIA EMP · MIRA INESTABLE · {sec} s',
    inversionTag: 'MIRA INVERTIDA',
    paradoxTag: 'DELAY TEMPORAL',
    inversionHud: 'INVERSIÓN TEMPORAL · CONTROLES INVERTIDOS · {sec} s',
    paradoxHud: 'GRIETA PARADOJAL · DELAY DE MIRA · {sec} s',
    slowMoHud: 'DILATACIÓN TEMPORAL · {sec} s',
    distanceUnit: 'm',
    gearPrefix: 'G',
    newspaperTag: 'PERIÓDICO {count}/3',
    ghostTrainTag: 'SUPER LEÑO #{next} · FIJAR',
    bonusBannerTitle: 'VUELO CÓSMICO · ANILLOS TEMPORALES',
    bonusOverdriveTitle: 'SUPER IMPULSO NV.{level} · ×{mult}',
    bonusFlightHint: 'Mueve el cursor o flechas para pilotar el tren por los anillos',
    bonusFlightHintTouch: 'Desliza para pilotar el tren por los anillos',
    touchStandby: 'DESLIZA PARA APUNTAR',
    cosmicRingTag: 'ANILLO #{next}',
    cosmicFluxTag: 'FLUJO +1.8s · ×2',
    phaseYellow: 'AMARILLO',
    phaseOrange: 'NARANJA',
    phaseRed: 'ROJO',
    streakBadge: 'RACHA ×{streak}',
    fluxReadyBadge: '★ FLUJO LISTO',
    bonusLogsLabel: 'SUPER LEÑOS',
    bonusCreditsLabel: 'CRÉDITOS',
    boilerHudT1: 'SUPER CALDERA NV.1 · FIJACIÓN TURBO · {sec} s',
    boilerHudT2: 'SUPER CALDERA NV.2 · TURBO + ESCUDO · {sec} s',
    boilerHudT3: 'SUPER CALDERA NV.3 · TURBO + ESCUDO + ×2 · {sec} s',
    boilerPerkT1: 'Fijación Turbo',
    boilerPerkT2: 'Fijación Turbo + Escudo',
    boilerPerkT3: 'Turbo + Escudo + Puntos ×2 + Celda',
  },
  guiLabels: {
    title: 'Calibrador · 88 MPH',
    graphicsFolder: 'Gráficos',
    quality: 'Calidad',
    qualityOptions: {
      alta: 'Alta',
      media: 'Media',
      baja: 'Baja',
    },
    adaptive: 'Resolución adaptativa',
    bloom: 'Bloom',
    exposure: 'Exposición',
    grain: 'Grano de película',
    rainDensity: 'Densidad de lluvia',
    holomaxMode: 'Holograma Holomax (2015)',
    holomaxOptions: {
      full: 'Completo (Tiburón)',
      subtle: 'Sutil (Fachada)',
      off: 'Apagado',
    },
    gameplayFolder: 'Jugabilidad',
    powerBase: 'Potencia base (mph/s)',
    lockTime: 'Tiempo de fijación (s)',
    agility: 'Agilidad del objetivo',
    riftRate: 'Absorción de grieta',
    shake: 'Vibración de cámara',
    touchSensitivity: 'Sensibilidad táctil',
    showHitboxes: 'Ver hitboxes',
  },
  debugLabels: {
    header: 'F3 · TELEMETRÍA DEL MOTOR',
    fps: 'FPS',
    dt: 'dt',
    dpr: 'DPR',
    mode: 'MODO',
    quality: 'CALIDAD',
    trauma: 'TRAUMA',
    draw: 'DRAW',
    tris: 'TRIS',
    particles: 'PARTÍCULAS',
    smoke: 'HUMO',
    wakes: 'ESTELAS',
    vehicle: 'INTERCEPTOR',
    lock: 'FIJACIÓN',
    none: '—',
  },
  storagePrefix: 'fluxchase.v3.',
  baseEraId: '2026_horizon',
  world2015: {
    noLanding: 'NO LANDING',
    welcomeTop: 'WELCOME TO',
    welcomeMain: 'HILL VALLEY 2015',
    welcomeSub: '"A Nice Place To Hover"',
    welcomeRule: 'SKYWAY ALTITUDE ENFORCED · NO GROUND LANDING',
    courthouseMall: 'COURTHOUSE MALL',
    courthouseSub: 'CIVIC ATRIUM & HOVER PLAZA',
    cafe80s: "CAFE 80'S",
    cafe80sSub: 'RETRO DINER · AUTO-CHEF',
    cafe80sBlade: '80s',
    blastPast: 'BLAST FROM THE PAST',
    blastPastSub: '20TH CENTURY ANTIQUES',
    blastBlade: 'BLAST',
    goldieHover: 'GOLDIE WILSON III',
    goldieHoverSub: 'HOVER CONVERSION SYSTEMS',
    statlerHover: 'STATLER PONTIAC',
    statlerHoverSub: '2015 HOVER SHOWROOM',
    texaco: 'TEXACO',
    texacoSub: 'AUTOMATED HOVER SERVICE',
    holomax: 'HOLOMAX',
    jawsTitle: 'JAWS 19',
    jawsSub: "THIS TIME IT'S REALLY REALLY PERSONAL",
    bank2015: 'BANK OF AMERICA · 2015',
    fusionCorp: 'FUSION HOME ENERGETICS',
    skywayTag: 'HV-2015',
  },
  eras: [
    {
      id: '1885',
      year: '1885',
      dateLabel: 'SEP 02 1885 · 08:00',
      place: 'Hill Valley 1885',
      title: 'Frontera del Viejo Oeste',
      event: 'Desierto rojo de Monument Valley, calle principal de madera y juzgado en construcción',
      landmarkType: 'canyon_viaduct',
      palette: {
        skyTop: 0x5d7a9e,
        skyBot: 0xd98a5b,
        fog: 0xb67452,
        fogDensity: 0.0036,
        window: 0xffb85c,
        lamp: 0xffaa4c,
        ambient: 0xd6a682,
        moon: 1.55,
        rain: 0.0,
        stars: 0.0,
        wet: 0.0,
        grade: [1.06, 0.99, 0.91],
      },
      backdrop: {
        far: '#8d5342',
        near: '#6c3a2b',
        lit: '#ffd594',
        haze: 'rgba(205, 134, 92, 0.42)',
        accent: '#f59e0b',
      },
    },
    {
      id: '1955_night',
      year: '1955',
      dateLabel: 'NOV 05 1955 · 06:15',
      place: 'Noche Suburbana Clásica',
      title: 'Avenida de Mediados de Siglo',
      event: 'Cielo nocturno azul profundo de mediados de siglo XX con neones cálidos',
      landmarkType: 'suburban_night',
      palette: {
        skyTop: 0x050a1c,
        skyBot: 0x1a2c54,
        fog: 0x0f1a36,
        fogDensity: 0.011,
        window: 0xffd28e,
        lamp: 0xffe0a8,
        ambient: 0x3b4d74,
        moon: 0.85,
        rain: 0.15,
        stars: 0.35,
        wet: 0.4,
        grade: [1.0, 0.99, 0.96],
      },
      backdrop: {
        far: '#13203d',
        near: '#080e1c',
        lit: '#ffd99e',
        haze: 'rgba(42, 68, 120, 0.48)',
        accent: '#fbbf24',
      },
    },
    {
      id: '1955_storm',
      year: '1955',
      dateLabel: 'NOV 12 1955 · 22:04',
      place: 'Tormenta en la Plaza Cívica',
      title: 'Tormenta Eléctrica',
      event: 'Lluvia intensa nocturna y relámpagos sobre fachada neoclásica con reloj iluminado',
      landmarkType: 'civic_storm',
      palette: {
        skyTop: 0x040712,
        skyBot: 0x1d2642,
        fog: 0x12182b,
        fogDensity: 0.0128,
        window: 0xffe2a8,
        lamp: 0xffe6b8,
        ambient: 0x3d4868,
        moon: 0.6,
        rain: 1.0,
        stars: 0.05,
        wet: 1.0,
        grade: [0.96, 0.98, 1.06],
      },
      backdrop: {
        far: '#161f36',
        near: '#090d18',
        lit: '#fef08a',
        haze: 'rgba(55, 70, 110, 0.55)',
        accent: '#38bdf8',
      },
    },
    {
      id: '1985_plaza',
      year: '1985',
      dateLabel: 'OCT 25 1985 · 08:25',
      place: 'Hill Valley 1985',
      title: 'Plaza del Reloj · 1985',
      event: 'Avenida comercial de 1985, autos ochentosos, parque cívico y Torre del Reloj detenida a las 10:04',
      landmarkType: 'commercial_plaza',
      palette: {
        skyTop: 0x5c90c9,
        skyBot: 0xd6e5f2,
        fog: 0xc2d4e3,
        fogDensity: 0.0028,
        window: 0xfff0cc,
        lamp: 0xffe4b5,
        ambient: 0xb8cde0,
        moon: 1.7,
        rain: 0.0,
        stars: 0.0,
        wet: 0.0,
        grade: [1.02, 1.0, 0.96],
      },
      backdrop: {
        far: '#7d92a0',
        near: '#566b5c',
        lit: '#e8eff5',
        haze: 'rgba(194, 212, 227, 0.45)',
        accent: '#38bdf8',
      },
    },
    {
      id: '2015_neon',
      year: '2015',
      dateLabel: 'OCT 21 2015 · 16:29',
      place: 'Hill Valley 2015',
      title: 'Plaza Courthouse Mall · 2015',
      event: 'Tarde nublada post-lluvia (16:29), Courthouse Mall, estanque, cine Holomax y tráfico aéreo',
      landmarkType: 'elevated_neon',
      palette: {
        skyTop: 0x6d87a6,
        skyBot: 0xcad6e3,
        fog: 0xbac8d8,
        fogDensity: 0.0026,
        window: 0x67e8f9,
        lamp: 0x38bdf8,
        ambient: 0xb8c9dc,
        moon: 1.55,
        rain: 0.06,
        stars: 0.0,
        wet: 0.95,
        grade: [1.0, 1.01, 1.04],
      },
      backdrop: {
        far: '#798da2',
        near: '#556867',
        lit: '#67e8f9',
        haze: 'rgba(186, 200, 216, 0.46)',
        accent: '#22d3ee',
      },
    },
    {
      id: '2026_horizon',
      year: '2026',
      dateLabel: 'DIC 01 2026 · 19:00',
      place: 'Horizonte Estabilizado',
      title: 'Línea Base Presente',
      event: 'Cielo limpio presente con gradación atmosférica equilibrada',
      landmarkType: 'horizon_stable',
      palette: {
        skyTop: 0x040914,
        skyBot: 0x182b47,
        fog: 0x0e1a2e,
        fogDensity: 0.0095,
        window: 0xcbe4ff,
        lamp: 0xfff1d6,
        ambient: 0x425878,
        moon: 0.95,
        rain: 0.25,
        stars: 0.42,
        wet: 0.6,
        grade: [0.99, 1.0, 1.03],
      },
      backdrop: {
        far: '#16263f',
        near: '#080f1c',
        lit: '#dbeafe',
        haze: 'rgba(42, 76, 120, 0.44)',
        accent: '#38bdf8',
      },
    },
  ],
  introActs: [
    {
      badge: 'ACTO I · 1985 · HILL VALLEY',
      caption: 'Despegue en sustentación sobre la avenida comercial de Hill Valley rumbo a la Plaza del Reloj',
      eraIndex: 3,
    },
    {
      badge: 'ACTO II · 1955 · TORMENTA EN LA PLAZA CÍVICA',
      caption: 'Un rayo atmosférico impacta el núcleo dorsal sobre la fachada neoclásica del reloj',
      eraIndex: 2,
    },
    {
      badge: 'ACTO III · 1885 · CAÑÓN DEL VIADUCTO',
      caption: 'Vuelo de calibración junto a la Locomotora Cronal V-19 sobre el puente del cañón',
      eraIndex: 0,
    },
    {
      badge: 'ACTO IV · UMBRAL DE 88 MPH',
      caption: 'Tres descargas de plasma, pasada rasante final y ruptura del continuo',
      eraIndex: 3,
    },
  ],
  cafeArcade: {
    menuBtnLabel: "Cafe 80's · Wild Gunman",
    menuBtnTitle: 'Explora el Cafe 80\'s (2015) en 3D y juega al arcade Wild Gunman',
    hudBadge: "CAFE 80'S · HILL VALLEY 2015",
    lblScore: 'PUNTOS',
    lblBest: 'RÉCORD',
    lblRound: 'RONDA',
    lblLives: 'VIDAS',
    walkHint: 'Arrastra en pantalla para caminar (o haz clic en el piso) · Acércate al arcade Wild Gunman',
    walkHintTouch: 'Desliza con el dedo para caminar por el Cafe 80\'s o toca el piso hacia el arcade',
    cabinetHint: 'Mueve el ratón para inclinar la palanca y guiar la mira · Clic para disparar',
    cabinetHintTouch: 'Desliza para mover la palanca y guiar la mira · Toca el botón rojo o haz tap para disparar',
    stepBackBtn: 'Alejarse',
    restartBtn: 'Reiniciar',
    exitBtn: 'Volver a 88 MPH',
    floorPrompt: 'WILD GUNMAN · ACÉRCATE',
    crtGameA: 'GAME A   1 OUTLAW',
    crtGameB: 'GAME B   2 OUTLAWS',
    crtPressFire: 'PRESS FIRE TO START',
    crtTopScore: 'TOP SCORE',
    crtReady: 'READY',
    crtScoreLabel: 'SCORE',
    crtRoundLabel: 'ROUND',
    crtTimeLabel: 'TIME',
    crtGunmanLabel: 'GUNMAN',
    crtYouLabel: 'YOU',
    crtRewardLabel: 'REWARD',
    crtWin: 'YOU WON!',
    crtLose: 'YOU LOSE!',
    crtFoul: 'FOUL!!',
    crtOutBullets: 'OUT OF BULLETS!',
    crtVictoryTitle: 'YOU WON!',
    crtVictorySub: 'SHARPSHOOTER!',
    crtGameOverTitle: 'GAME OVER',
    crtBabyToyQuote: '"THAT\'S LIKE A BABY\'S TOY!"',
    crtPlayAgain: 'PRESS FIRE TO PLAY AGAIN',
    crtOutlawNames: {
      Billy: 'BILLY',
      Bob: 'BOB',
      Mark: 'MARK',
      Sheffer: 'SHEFFER',
      Randy: 'RANDY',
    },
  },
};
