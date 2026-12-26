export const POINTS_PER_OBJECT = 10;

export function awardedStars(score: number, objectCount: number) {
  const collected = Math.floor(score / POINTS_PER_OBJECT);
  if (objectCount > 0 && collected >= objectCount) return 3;
  if (objectCount > 0 && collected >= Math.ceil(objectCount / 2)) return 2;
  return 1;
}
