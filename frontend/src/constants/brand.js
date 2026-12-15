export const BRAND_NAME = 'Tusion';
export const BRAND_TAGLINE = 'Run tuition, swim, dance, and training classes in one place';

/** Vertical-aware short label for setup / feature intro copy. */
export function verticalLabel(category = 'tuition') {
  const map = {
    tuition: 'tuition',
    swim: 'swim',
    dance: 'dance',
    training: 'training',
    custom: 'class',
  };
  return map[category] || 'class';
}

/**
 * Fallback palette only. Live UI must use `useTheme().colors`
 * so Mode / Themes / color swatches stay in sync.
 */
export const BRAND_COLOR = {
  50: '#eef4ff',
  100: '#dce8ff',
  200: '#b8d0ff',
  300: '#8ab0ff',
  400: '#5c8bff',
  500: '#3766f5',
  600: '#2549d1',
  700: '#1e3aa8',
  800: '#1c3286',
  900: '#1b2c6b',
  sidebar: '#0b1c2e',
  sidebarActive: '#2549d1',
  sidebarHover: 'rgba(255,255,255,0.06)',
  sidebarText: '#e8f0f8',
  sidebarMuted: '#8aa8c4',
};
