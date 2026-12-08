import ditherCoastSrc from '../shaders/dither-coast.frag?raw';
import emberThundraSrc from '../shaders/ember-thundra.frag?raw';
import ditherOrbitSrc from '../shaders/dither-orbit.frag?raw';
import saltFlatsSrc from '../shaders/salt-flats-dither.frag?raw';
import duneDitherSrc from '../shaders/dune-dither.frag?raw';
import type { ShaderTimeMode } from '../lib/audioUniforms';

export type ShaderId =
  | 'dither-coast'
  | 'ember-thundra'
  | 'dither-moon'
  | 'dither-orbit'
  | 'salt-flats-dither'
  | 'dune-dither';

export interface ShaderDefinition {
  id: ShaderId;
  name: string;
  source: string;
  recommendedScale: number;
  recommendedIntensity: number;
  loopSeconds: number;
  timeMode: ShaderTimeMode;
  theme: {
    bgSolid: string;
    glassBg: string;
    glassBgElevated: string;
    accent: string;
    accentBorder: string;
    accentSoft: string;
    textMain: string;
    textMuted: string;
    ramp: [string, string, string, string, string];
  };
}

export const SHADER_LOOP_WRAP = 4800.0; // 100 × 48.0s seamless loop

const ditherMoonSrc = ditherCoastSrc
  .replace(/^\s+/, '')
  .replace('const int   styleMode = 0;', 'const int   styleMode = 4;');

export const SHADERS: Record<ShaderId, ShaderDefinition> = {
  'dither-coast': {
    id: 'dither-coast',
    name: 'Dither Coast',
    source: ditherCoastSrc.replace(/^\s+/, ''),
    recommendedScale: 0.5,
    recommendedIntensity: 0.65,
    loopSeconds: 48,
    timeMode: 'gentle',
    theme: {
      bgSolid: '#000019',
      glassBg: 'rgba(2, 2, 26, 0.44)',
      glassBgElevated: 'rgba(4, 4, 32, 0.80)',
      accent: '#F78463',
      accentBorder: 'rgba(247, 132, 99, 0.46)',
      accentSoft: 'rgba(247, 132, 99, 0.18)',
      textMain: '#FFEFB5',
      textMuted: 'rgba(255, 239, 181, 0.88)',
      ramp: ['#000019', '#292973', '#7B4A9C', '#F78463', '#FFEFB5'],
    },
  },
  'ember-thundra': {
    id: 'ember-thundra',
    name: 'Ember Thundra',
    source: emberThundraSrc.replace(/^\s+/, ''),
    recommendedScale: 0.5,
    recommendedIntensity: 0.55,
    loopSeconds: 48,
    timeMode: 'constant',
    theme: {
      bgSolid: '#08103A',
      glassBg: 'rgba(8, 16, 52, 0.46)',
      glassBgElevated: 'rgba(8, 14, 48, 0.80)',
      accent: '#F76B19',
      accentBorder: 'rgba(247, 107, 25, 0.46)',
      accentSoft: 'rgba(247, 107, 25, 0.18)',
      textMain: '#FFFFCE',
      textMuted: 'rgba(255, 255, 206, 0.88)',
      ramp: ['#08103A', '#214A9C', '#5A9CE6', '#F76B19', '#FFC55A'],
    },
  },
  'dither-moon': {
    id: 'dither-moon',
    name: 'Drowned Moon',
    source: ditherMoonSrc,
    recommendedScale: 0.5,
    recommendedIntensity: 0.65,
    loopSeconds: 48,
    timeMode: 'gentle',
    theme: {
      bgSolid: '#021210',
      glassBg: 'rgba(3, 20, 19, 0.48)',
      glassBgElevated: 'rgba(3, 22, 20, 0.80)',
      accent: '#52D9A8',
      accentBorder: 'rgba(82, 217, 168, 0.44)',
      accentSoft: 'rgba(82, 217, 168, 0.18)',
      textMain: '#EAFFF5',
      textMuted: 'rgba(234, 255, 245, 0.88)',
      ramp: ['#000000', '#002828', '#086858', '#48D090', '#D8FFE8'],
    },
  },
  'dither-orbit': {
    id: 'dither-orbit',
    name: 'Deep Orbit',
    source: ditherOrbitSrc.replace(/^\s+/, ''),
    recommendedScale: 0.5,
    recommendedIntensity: 0.72,
    loopSeconds: 48,
    timeMode: 'constant',
    theme: {
      bgSolid: '#050214',
      glassBg: 'rgba(8, 4, 26, 0.48)',
      glassBgElevated: 'rgba(10, 5, 32, 0.82)',
      accent: '#B98EFF',
      accentBorder: 'rgba(185, 142, 255, 0.46)',
      accentSoft: 'rgba(185, 142, 255, 0.18)',
      textMain: '#F1EAFF',
      textMuted: 'rgba(241, 234, 255, 0.88)',
      ramp: ['#080021', '#311973', '#7B39BD', '#B5ADFF', '#F2ECFF'],
    },
  },
  'salt-flats-dither': {
    id: 'salt-flats-dither',
    name: 'Salt Flats',
    source: saltFlatsSrc.replace(/^\s+/, ''),
    recommendedScale: 0.75,
    recommendedIntensity: 0.52,
    loopSeconds: 48,
    timeMode: 'constant',
    theme: {
      bgSolid: '#100008',
      glassBg: 'rgba(18, 4, 10, 0.48)',
      glassBgElevated: 'rgba(20, 5, 12, 0.82)',
      accent: '#FFC563',
      accentBorder: 'rgba(255, 197, 99, 0.46)',
      accentSoft: 'rgba(255, 197, 99, 0.18)',
      textMain: '#FFFFDE',
      textMuted: 'rgba(255, 255, 222, 0.88)',
      ramp: ['#100008', '#732110', '#DE6319', '#FFC563', '#FFFFDE'],
    },
  },
  'dune-dither': {
    id: 'dune-dither',
    name: 'Dune Dither',
    source: duneDitherSrc.replace(/^\s+/, ''),
    recommendedScale: 0.4,
    recommendedIntensity: 0.60,
    loopSeconds: 48,
    timeMode: 'gentle',
    theme: {
      bgSolid: '#191919',
      glassBg: 'rgba(18, 15, 15, 0.50)',
      glassBgElevated: 'rgba(20, 16, 16, 0.82)',
      accent: '#E67B3A',
      accentBorder: 'rgba(230, 123, 58, 0.46)',
      accentSoft: 'rgba(230, 123, 58, 0.18)',
      textMain: '#FFFFE6',
      textMuted: 'rgba(255, 255, 230, 0.88)',
      ramp: ['#191919', '#943A19', '#E67B3A', '#FFE6B5', '#FFFFE6'],
    },
  },
};

export const ALL_BG_SHADER_IDS: ShaderId[] = [
  'dither-coast',
  'ember-thundra',
  'dither-moon',
  'dither-orbit',
  'salt-flats-dither',
  'dune-dither',
];
