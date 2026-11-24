/**
 * The likelihoods the engine carries to the next event, to compare the next ones with: those of the hypotheses still listed.
 * A settled hypothesis keeps the likelihood it was last given, and is left out even where its likelihood was worked out again
 * on the way to that of a listed hypothesis resting on it, so that the record never takes its likelihood away once nothing needs it.
 */
export function likelihoodsCarried(
  likelihoods: ReadonlyMap<string, number>,
  isListed: (id: string) => boolean,
): ReadonlyMap<string, number> {
  for (const id of likelihoods.keys())
    if (!isListed(id))
      return new Map([...likelihoods].filter(([each]) => isListed(each)));
  return likelihoods;
}
