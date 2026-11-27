/**
 * Galgame in-play HUD skin (isolated from Romance / site theme).
 * Local only: do not write funloom.theme or touch data-romance.
 */

export type GalgamePlaySkin = 'black' | 'paper';

export const GALGAME_PLAY_SKIN_STORAGE_KEY = 'funloom.galgame.playSkin';

export const GALGAME_PLAY_SKIN_OPTIONS: ReadonlyArray<{ value: GalgamePlaySkin; labelKey: string }> = [
  { value: 'black', labelKey: 'galgame.playSkinBlack' },
  { value: 'paper', labelKey: 'galgame.playSkinPaper' },
];

export function isGalgamePlaySkin(value: unknown): value is GalgamePlaySkin {
  return value === 'black' || value === 'paper';
}

export function readGalgamePlaySkin(): GalgamePlaySkin {
  try {
    const raw = localStorage.getItem(GALGAME_PLAY_SKIN_STORAGE_KEY);
    if (isGalgamePlaySkin(raw)) return raw;
  } catch {
    /* ignore */
  }
  return 'black';
}

export function writeGalgamePlaySkin(skin: GalgamePlaySkin): void {
  try {
    localStorage.setItem(GALGAME_PLAY_SKIN_STORAGE_KEY, skin);
  } catch {
    /* ignore */
  }
}