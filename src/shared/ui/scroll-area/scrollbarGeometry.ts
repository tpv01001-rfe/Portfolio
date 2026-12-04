export function scrollbarGeometry(view: number, content: number, track: number, scroll: number) {
  const maxScroll = Math.max(0, content - view);
  const thumb = Math.min(track, Math.max(24, track * view / Math.max(1, content)));
  const travel = Math.max(0, track - thumb);
  const offset = maxScroll ? travel * Math.max(0, Math.min(1, scroll / maxScroll)) : 0;
  return { maxScroll, thumb, travel, offset };
}
