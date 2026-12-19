/** Native: the theme, colour and font simply change. The web version cross-fades (fade.web.ts). */
export function withFade(change: () => void): void {
  change();
}
