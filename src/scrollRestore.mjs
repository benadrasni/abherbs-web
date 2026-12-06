/**
 * Decide whether to persist window.scrollY when leaving a page (route change or pagehide).
 *
 * When not mid-restore, always save. When mid-restore, save if the reader moved away
 * from where restore placed the viewport or if the restore already reached its target
 * (including target === 0). Skip only when a non-zero target is still clamped short by
 * unloaded layout and the reader has not scrolled away, so leaving does not clobber the
 * previously saved offset with 0.
 */
export function shouldSaveScrollOnLeave(restoring, state, currentY) {
  if (!restoring || !state) return true;
  const y = Number(currentY) || 0;
  const target = Number(state.target) || 0;
  const placedY = Number(state.placedY) || 0;
  if (Math.abs(y - placedY) > 1) return true;
  if (target <= 0 || y >= target - 1) return true;
  return false;
}
