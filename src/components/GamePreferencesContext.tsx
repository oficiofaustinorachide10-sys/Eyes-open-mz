import React, { createContext, useContext, useState } from 'react';

export interface GamePreferences {
  showMoveHints: boolean;
  showAiExplanations: boolean;
  showAnimatedHand: boolean;
  lampOn: boolean;
  aiDuelSpeed: 'normal' | 'fast';
}

const PREFS_KEY = 'salajogos_prefs_v1';

const DEFAULT_PREFS: GamePreferences = {
  showMoveHints: true,
  showAiExplanations: true,
  showAnimatedHand: true,
  lampOn: false,
  aiDuelSpeed: 'normal',
};

function loadPrefs(): GamePreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      showMoveHints: typeof parsed.showMoveHints === 'boolean' ? parsed.showMoveHints : true,
      showAiExplanations:
        typeof parsed.showAiExplanations === 'boolean' ? parsed.showAiExplanations : true,
      showAnimatedHand:
        typeof parsed.showAnimatedHand === 'boolean' ? parsed.showAnimatedHand : true,
      lampOn: typeof parsed.lampOn === 'boolean' ? parsed.lampOn : false,
      aiDuelSpeed: parsed.aiDuelSpeed === 'fast' ? 'fast' : 'normal',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface GamePreferencesContextValue {
  prefs: GamePreferences;
  updatePrefs: (patch: Partial<GamePreferences>) => void;
}

const PrefsCtx = createContext<GamePreferencesContextValue | null>(null);

export const GamePreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<GamePreferences>(() => loadPrefs());

  const updatePrefs = (patch: Partial<GamePreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return <PrefsCtx.Provider value={{ prefs, updatePrefs }}>{children}</PrefsCtx.Provider>;
};

export function useGamePreferences(): GamePreferencesContextValue {
  const ctx = useContext(PrefsCtx);
  if (!ctx) {
    throw new Error('useGamePreferences must be used inside GamePreferencesProvider');
  }
  return ctx;
}
