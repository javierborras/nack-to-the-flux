/**
 * Theme & Lore Configuration Template
 * Strict separation of narrative identity, visible strings, and era palettes
 * from 3D procedural geometry, physics, and rendering systems.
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
  landmarkType: 'canyon_viaduct' | 'suburban_night' | 'civic_storm' | 'commercial_plaza' | 'elevated_neon' | 'horizon_stable';
  palette: EraPaletteConfig;
  backdrop: EraBackdropColors;
}

export interface IntroActConfig {
  badge: string;
  caption: string;
  eraIndex: number;
}

export interface GameLoreConfig {
  appTitle: string;
  subtitleBadge: string;
  heroTitleMain: string;
  heroTitleAccent: string;
  heroDescription: string;
  vehicleName: string;
  grilleBadge: string;
  plateState: string;
  plateText: string;
  fuelName: string;
  fuelHudLabel: string;
  slowMoName: string;
  droneName: string;
  trainName: string;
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
    logbookTitle: string;
    hint: string;
    skipIntro: string;
    startCta: string;
    retryCta: string;
  };
  storagePrefix: string;
  eras: EraConfig[];
  introActs: [IntroActConfig, IntroActConfig, IntroActConfig, IntroActConfig];
}

export const LORE_CONFIG: GameLoreConfig = {
  appTitle: '88 MPH: Flux Chase — Retro-Industrial Edition',
  subtitleBadge: 'Chrono-Interceptor · Prototype 88',
  heroTitleMain: '88 MPH',
  heroTitleAccent: 'Flux Chase',
  heroDescription:
    'Lock onto the runaway stainless-steel interceptor before it reaches 88 MPH and tears a temporal rift.',
  vehicleName: 'Vector-88 Wedge Coupe',
  grilleBadge: 'FX-88',
  plateState: 'CHRONO SECTOR',
  plateText: 'FLUX-88',
  fuelName: 'Isotopic Cells',
  fuelHudLabel: 'Isotopic Cells & Rift Charge',
  slowMoName: 'Neon Aero-Board',
  droneName: 'Sentinel Drones',
  trainName: 'Chronal Locomotive V-19',
  panelTitle: 'Temporal Coordinates',
  panelRows: {
    destination: 'Destination',
    present: 'Present',
    lastDeparture: 'Last Run',
  },
  hudLabels: {
    score: 'Score',
    combo: 'Streak',
    speedUnit: 'MPH',
    gear: 'Gear',
    rpm: 'RPM',
    jumpPrefix: 'Jump to',
    logbookTitle: 'Temporal Logbook',
    hint: 'Hold the reticle over the interceptor until the lock ring closes — before it hits 88 MPH.',
    skipIntro: 'Skip Intro',
    startCta: 'Start Pursuit',
    retryCta: 'Retry Pursuit',
  },
  storagePrefix: 'fluxchase.v3.',
  eras: [
    {
      id: '1885',
      year: '1885',
      dateLabel: 'SEP 02 1885 · 08:00 AM',
      place: 'Viaduct Canyon',
      title: 'Arid Frontier',
      event: 'Timber railway trestle across the western gorge',
      landmarkType: 'canyon_viaduct',
      palette: {
        skyTop: 0x1c0b07,
        skyBot: 0x8a3a1e,
        fog: 0x452216,
        fogDensity: 0.0102,
        window: 0xffb060,
        lamp: 0xffc070,
        ambient: 0x7a4e38,
        moon: 0.65,
        rain: 0.0,
        stars: 0.12,
        wet: 0.18,
        grade: [1.1, 0.96, 0.8],
      },
      backdrop: {
        far: '#381910',
        near: '#180a06',
        lit: '#ffc478',
        haze: 'rgba(155, 72, 36, 0.52)',
        accent: '#f59e0b',
      },
    },
    {
      id: '1955_night',
      year: '1955',
      dateLabel: 'NOV 05 1955 · 06:15 AM',
      place: 'Suburban Avenue',
      title: 'Classic Mid-Century Night',
      event: 'Deep cobalt sky with warm mid-century neon signs',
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
      dateLabel: 'NOV 12 1955 · 10:04 PM',
      place: 'Civic Plaza',
      title: 'Plaza Thunderstorm',
      event: 'Heavy rain and lightning over the neoclassical clock facade',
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
      dateLabel: 'OCT 26 1985 · 01:21 AM',
      place: 'Commercial Esplanade',
      title: 'Midnight Sodium & Neon',
      event: 'Wet asphalt reflecting sodium streetlamps and commercial marquee',
      landmarkType: 'commercial_plaza',
      palette: {
        skyTop: 0x040710,
        skyBot: 0x162238,
        fog: 0x0c1424,
        fogDensity: 0.0115,
        window: 0xfde68a,
        lamp: 0xffb347,
        ambient: 0x364866,
        moon: 0.8,
        rain: 0.72,
        stars: 0.2,
        wet: 0.95,
        grade: [1.02, 0.99, 0.96],
      },
      backdrop: {
        far: '#142034',
        near: '#070b14',
        lit: '#fed7aa',
        haze: 'rgba(40, 62, 95, 0.5)',
        accent: '#38bdf8',
      },
    },
    {
      id: '2015_neon',
      year: '2015',
      dateLabel: 'OCT 21 2015 · 04:29 PM',
      place: 'Elevated Skyway',
      title: 'Neon Skyway Metropolis',
      event: 'Cyan and magenta night lanes with aerial traffic corridors',
      landmarkType: 'elevated_neon',
      palette: {
        skyTop: 0x060314,
        skyBot: 0x2c124a,
        fog: 0x190c30,
        fogDensity: 0.0122,
        window: 0x67e8f9,
        lamp: 0xf472b6,
        ambient: 0x4c2d73,
        moon: 0.7,
        rain: 0.85,
        stars: 0.12,
        wet: 1.0,
        grade: [1.02, 0.95, 1.08],
      },
      backdrop: {
        far: '#22103b',
        near: '#0c0518',
        lit: '#f472b6',
        haze: 'rgba(110, 35, 145, 0.48)',
        accent: '#22d3ee',
      },
    },
    {
      id: '2026_horizon',
      year: '2026',
      dateLabel: 'DEC 01 2026 · 07:00 PM',
      place: 'Stabilized Horizon',
      title: 'Equilibrium Horizon',
      event: 'Clear present-day skyline with balanced atmospheric grading',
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
      badge: 'ACT I · 1985 COMMERCIAL ESPLANADE',
      caption: 'Hover conversion ignition over the sodium-lit midnight parking esplanade',
      eraIndex: 3,
    },
    {
      badge: 'ACT II · 1955 CIVIC PLAZA STORM',
      caption: '1.21 GW atmospheric discharge captured into the dorsal flux rings',
      eraIndex: 2,
    },
    {
      badge: 'ACT III · 1885 VIADUCT CANYON',
      caption: 'Low-altitude canyon run alongside the Chronal Locomotive V-19',
      eraIndex: 0,
    },
    {
      badge: 'ACT IV · 88 MPH THRESHOLD',
      caption: 'Three pre-ignition plasma arcs, low flyby, and continuum rupture',
      eraIndex: 3,
    },
  ],
};
