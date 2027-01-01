// Exactly one slide is shown, so the words of two slides can never sit on top of each other.
export function carouselFrame(index, count) {
  const selected = Math.max(0, Math.min(Math.max(0, count - 1), Math.round(index)));
  const opacities = Array.from({ length: count }, (_, i) => Number(i === selected));
  const percent = count > 0 ? (selected + 1) / count * 100 : 0;
  return { selected, opacities, percent };
}
