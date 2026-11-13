import { useDispatch } from "react-redux";
import type { AppAction } from "#state/app/appAction.ts";

/** Dispatches the app's actions. */
export const useAppDispatch =
  useDispatch.withTypes<(action: AppAction) => AppAction>();
