import { useDispatch, useSelector } from "react-redux";
import type { AppAction } from "#state/app/appAction.ts";
import type { AppState } from "#state/app/appState.ts";

/** Dispatches the app's actions. */
export const useAppDispatch: () => (action: AppAction) => AppAction =
  useDispatch;

/** Reads the app's state. */
export const useAppSelector = useSelector.withTypes<AppState>();
