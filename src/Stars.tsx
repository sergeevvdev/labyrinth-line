import css from "./ui.module.scss";

export function Stars({
  count,
  label,
  id,
}: {
  count: number;
  label: string;
  id?: string;
}) {
  return (
    <span
      id={id}
      className={css.stars}
      role="img"
      aria-label={`${label} ${count}/3`}
    >
      <span>{"★".repeat(count)}</span>
      <span className={css.emptyStars}>{"☆".repeat(3 - count)}</span>
    </span>
  );
}
