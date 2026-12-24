import { create } from 'zustand';

export const DEFAULT_ACCENT = '#D63B6A';

export const ACCENT_PRESETS = [
  { id: 'rosa', name: 'Rosa', hex: '#D63B6A' },
  { id: 'azul', name: 'Azul', hex: '#2563EB' },
  { id: 'esmeralda', name: 'Esmeralda', hex: '#059669' },
  { id: 'violeta', name: 'Violeta', hex: '#7C3AED' },
  { id: 'petroleo', name: 'Petróleo', hex: '#0D9488' },
  { id: 'ambar', name: 'Âmbar', hex: '#D97706' },
  { id: 'terracota', name: 'Terracota', hex: '#EA580C' },
  { id: 'grafite', name: 'Grafite', hex: '#3F3F46' },
];

function isValidHex(hex) {
  return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

function hexToHsl(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h, s, l) {
  const sn = s / 100;
  const ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const color = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export function getAccentParticles(hex, isDark) {
  const safeHex = isValidHex(hex) ? hex : DEFAULT_ACCENT;
  const { h, s } = hexToHsl(safeHex);
  const sat = s < 10 ? 6 : clamp(s, 45, 78);
  if (isDark) {
    return [
      hslToHex(h, sat, 68),
      hslToHex(h, sat, 76),
      hslToHex(h, clamp(sat - 10, 8, 70), 58),
      hslToHex(h, clamp(sat - 15, 8, 65), 82),
    ];
  }
  return [
    hslToHex(h, sat, 52),
    hslToHex(h, sat, 62),
    hslToHex(h, clamp(sat - 10, 8, 70), 74),
    hslToHex(h, clamp(sat - 5, 8, 72), 84),
  ];
}

function updateDynamicFavicon(primaryHex, pastelHex) {
  if (typeof document === 'undefined') return;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="128" fill="${pastelHex}"/><rect x="128" y="144" width="64" height="64" rx="16" fill="${primaryHex}"/><rect x="224" y="160" width="176" height="32" rx="16" fill="${primaryHex}" opacity="0.5"/><polyline points="136,176 152,200 192,160" fill="none" stroke="white" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><rect x="128" y="240" width="64" height="64" rx="16" fill="${primaryHex}"/><rect x="224" y="256" width="136" height="32" rx="16" fill="${primaryHex}" opacity="0.5"/><polyline points="136,272 152,296 192,256" fill="none" stroke="white" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><rect x="128" y="336" width="64" height="64" rx="16" fill="${primaryHex}" opacity="0.55"/><rect x="224" y="352" width="104" height="32" rx="16" fill="${primaryHex}" opacity="0.3"/></svg>`;
  const href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  let link = document.querySelector('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.type = 'image/svg+xml';
  link.href = href;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', primaryHex);
  }
}

let _faviconTimer = null;
function scheduleFaviconAndStorage(primaryHex, pastelHex, normalizedHex) {
  if (_faviconTimer) clearTimeout(_faviconTimer);
  _faviconTimer = setTimeout(() => {
    localStorage.setItem('meutempo-accent', normalizedHex);
    updateDynamicFavicon(primaryHex, pastelHex);
  }, 150);
}

function getInitialTheme() {
  const saved = localStorage.getItem('meutempo-theme');
  if (saved && ['light', 'dark', 'auto'].includes(saved)) {
    return saved;
  }
  return 'auto';
}

function getInitialAccent() {
  const saved = localStorage.getItem('meutempo-accent');
  if (isValidHex(saved)) {
    return saved;
  }
  return DEFAULT_ACCENT;
}

function resolveActualTheme(preference) {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function applyThemeToDom(actualTheme, accentHex, immediateExtras = true) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = actualTheme === 'dark';

  if (isDark) {
    root.setAttribute('data-theme', 'dark');
    root.classList.add('dark');
  } else {
    root.setAttribute('data-theme', 'light');
    root.classList.remove('dark');
  }

  const safeHex = isValidHex(accentHex) ? accentHex : DEFAULT_ACCENT;
  const { h, s, l } = hexToHsl(safeHex);
  const isNeutral = s < 10;

  let vars;
  if (isDark) {
    const pSat = isNeutral ? 6 : clamp(s, 55, 82);
    const pLight = isNeutral ? 72 : 68;
    const primary = hslToHex(h, pSat, pLight);
    const primaryLight = hslToHex(h, pSat, clamp(pLight + 8, 70, 84));
    const bgSat = isNeutral ? 6 : clamp(Math.round(s * 0.45), 18, 42);
    const txtSat = isNeutral ? 8 : clamp(Math.round(s * 0.35), 14, 34);
    const pastel = hslToHex(h, bgSat, 22);

    vars = {
      '--color-primary': primary,
      '--color-primary-light': primaryLight,
      '--color-primary-soft': `hsla(${h}, ${pSat}%, ${pLight}%, 0.14)`,
      '--color-primary-border': `hsla(${h}, ${pSat}%, ${pLight}%, 0.26)`,
      '--color-bg': hslToHex(h, bgSat, 6),
      '--color-surface': hslToHex(h, bgSat, 10),
      '--color-surface-2': hslToHex(h, bgSat, 14),
      '--color-text': hslToHex(h, txtSat, 94),
      '--color-text-2': hslToHex(h, txtSat, 74),
      '--color-text-3': hslToHex(h, txtSat, 52),
      '--color-accent-pastel': pastel,
    };
    if (immediateExtras) {
      updateDynamicFavicon(primary, hslToHex(h, isNeutral ? 10 : clamp(s, 45, 75), 88));
    } else {
      scheduleFaviconAndStorage(primary, hslToHex(h, isNeutral ? 10 : clamp(s, 45, 75), 88), safeHex.toUpperCase());
    }
  } else {
    const pSat = isNeutral ? 8 : clamp(s, 48, 86);
    const pLight = isNeutral ? 28 : clamp(l, 38, 52);
    const primary = hslToHex(h, pSat, pLight);
    const primaryLight = hslToHex(h, pSat, clamp(pLight + 10, 48, 64));
    const bgSat = isNeutral ? 6 : clamp(Math.round(s * 0.55), 24, 65);
    const txtSat = isNeutral ? 8 : clamp(Math.round(s * 0.45), 18, 42);
    const pastel = hslToHex(h, isNeutral ? 10 : clamp(s, 45, 78), 88);

    vars = {
      '--color-primary': primary,
      '--color-primary-light': primaryLight,
      '--color-primary-soft': hslToHex(h, bgSat, 96),
      '--color-primary-border': `hsla(${h}, ${pSat}%, ${pLight}%, 0.22)`,
      '--color-bg': hslToHex(h, bgSat, 98.5),
      '--color-surface': '#FFFFFF',
      '--color-surface-2': hslToHex(h, bgSat, 95.5),
      '--color-text': hslToHex(h, txtSat, 10),
      '--color-text-2': hslToHex(h, txtSat, 30),
      '--color-text-3': hslToHex(h, txtSat, 46),
      '--color-accent-pastel': pastel,
    };
    if (immediateExtras) {
      updateDynamicFavicon(primary, pastel);
    } else {
      scheduleFaviconAndStorage(primary, pastel, safeHex.toUpperCase());
    }
  }

  Object.entries(vars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });
}

export const useThemeStore = create((set, get) => {
  const initialTheme = getInitialTheme();
  const initialActual = resolveActualTheme(initialTheme);
  const initialAccent = getInitialAccent();
  applyThemeToDom(initialActual, initialAccent);

  if (typeof window !== 'undefined' && window.matchMedia) {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', () => {
      const currentPref = get().theme;
      if (currentPref === 'auto') {
        const nextActual = resolveActualTheme('auto');
        applyThemeToDom(nextActual, get().accent);
        set({ actualTheme: nextActual });
      }
    });
  }

  return {
    theme: initialTheme, // 'light' | 'dark' | 'auto'
    actualTheme: initialActual, // 'light' | 'dark'
    accent: initialAccent,
    setTheme: (newTheme) => {
      localStorage.setItem('meutempo-theme', newTheme);
      const actual = resolveActualTheme(newTheme);
      applyThemeToDom(actual, get().accent);
      set({ theme: newTheme, actualTheme: actual });
    },
    setAccent: (newHex, live = false) => {
      const normalized = isValidHex(newHex) ? newHex.toUpperCase() : DEFAULT_ACCENT;
      if (normalized === get().accent) return;
      if (!live) {
        localStorage.setItem('meutempo-accent', normalized);
      }
      applyThemeToDom(get().actualTheme, normalized, !live);
      set({ accent: normalized });
    },
    resetAccent: () => {
      localStorage.removeItem('meutempo-accent');
      applyThemeToDom(get().actualTheme, DEFAULT_ACCENT);
      set({ accent: DEFAULT_ACCENT });
    },
    toggleTheme: () => {
      const current = get().actualTheme;
      const next = current === 'dark' ? 'light' : 'dark';
      get().setTheme(next);
    },
  };
});
