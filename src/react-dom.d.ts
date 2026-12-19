// react-dom ships with Expo for the web but without its types; this is the one function Paced uses (src/fade.web.ts).
declare module 'react-dom' {
  export function flushSync<R>(fn: () => R): R;
}
