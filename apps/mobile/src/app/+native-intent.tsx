/**
 * Google sign-in hands back to gtrack://google-sign-in, which the sign-in browser
 * reads itself. Should Android also open the app with it, land wherever the
 * session says rather than on a screen that doesn't exist.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return path.includes('google-sign-in') ? '/' : path;
}
