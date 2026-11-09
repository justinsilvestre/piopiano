/** Ends the last measure with a final barline (thin then thick), replacing any barline it had on its right. */
export function endWithFinalBarline(measures: Element[]) {
  const last = measures.at(-1);
  if (!last) return;
  for (const barline of last.querySelectorAll(":scope > barline"))
    if ((barline.getAttribute("location") ?? "right") === "right")
      barline.remove();
  const doc = last.ownerDocument;
  const barline = doc.createElement("barline");
  barline.setAttribute("location", "right");
  const style = doc.createElement("bar-style");
  style.textContent = "light-heavy";
  barline.append(style);
  last.append(barline);
}
