export const preferenceKey = 'folix.rendering';
export function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}');
    return {
      highDpi: saved.highDpi !== false,
      maxMemoryMb: [100, 250, 500].includes(saved.maxMemoryMb) ? Number(saved.maxMemoryMb) : 250,
    };
  } catch {
    return { highDpi: true, maxMemoryMb: 250 };
  }
}
