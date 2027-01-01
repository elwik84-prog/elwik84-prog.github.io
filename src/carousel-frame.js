// The current slide stays opaque while the next fades across the middle of the scroll interval.
export function carouselFrame(value, count, reducedMotion = false) {
  const progress = Math.max(0, Math.min(Math.max(0, count - 1), value));
  const selected = Math.round(progress);
  const lower = Math.floor(progress);
  const fraction = progress - lower;
  const t = Math.max(0, Math.min(1, (fraction - 0.25) / 0.5));
  const blend = t * t * (3 - 2 * t);
  const opacities = Array.from({ length: count }, (_, index) =>
    reducedMotion ? Number(index === selected) : index === lower ? 1 : index === lower + 1 ? blend : 0);
  const position = reducedMotion ? selected : progress;
  const percent = count > 0 ? (position + 1) / count * 100 : 0;
  return { selected, opacities, percent };
}
