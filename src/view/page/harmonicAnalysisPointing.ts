import { actions } from "#state/app/appAction.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/**
 * The handlers that tell the page which reading's bar is pointed at or focused, so that the bars joined to it are outlined with it.
 * A bar with nothing joined to it, given no id, has none, so that pointing at it changes nothing on the page.
 */
export function usePointing(id: string | undefined) {
  const dispatch = useAppDispatch();
  if (id === undefined) return {};
  const pointed = () => dispatch(actions.harmonicAnalysisReadingPointed(id));
  const left = () =>
    dispatch(actions.harmonicAnalysisReadingPointed(undefined));
  return {
    onPointerEnter: pointed,
    onPointerLeave: left,
    onFocus: pointed,
    onBlur: left,
  };
}
