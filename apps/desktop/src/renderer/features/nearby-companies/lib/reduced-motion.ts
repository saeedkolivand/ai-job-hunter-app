/** Whether the OS asks for reduced motion (animations then snap instead of flying/fading). */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
