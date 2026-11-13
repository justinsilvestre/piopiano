import type { ReactNode } from "react";

/** The header of the sight-reading home and the scales home: a link back to Home, the page's title, and the page's actions. */
export function TrainingHeader({
  title,
  actions,
}: {
  title: string;
  actions: ReactNode;
}) {
  return (
    <header className="training-header">
      <a className="button button-quiet training-back" href="/">
        ← Home
      </a>
      <h1 className="training-title">{title}</h1>
      <div className="training-actions">{actions}</div>
    </header>
  );
}
