---

paths:
- "src/view/**/*.tsx"

---

# React views

- Components draw the state they are given and dispatch actions; logic belongs in `src/state`. Use the store, not `useState` or `useEffect`, for anything the state can describe. The exceptions are thin wrappers around the DOM, such as `ScoreSheet` for the `<score-sheet>` custom element and setting `document.title`.
- Pages dispatch with `useAppDispatch` from `#view/app/hooks.ts` and the `actions` from `#state/app/appAction.ts`. Reusable components under `src/view/ui` take callbacks as props instead of dispatching.
- The stylesheets in `src/web/*.css` and the end-to-end tests in `e2e/` select elements by their classes, ARIA attributes, and text. When you change a component's markup, check both.
- Links within the app are plain `<a href>`; the app intercepts clicks on them and routes without reloading.
- Tests of components are `.test.tsx` files beside them, starting with `// @vitest-environment jsdom`.
