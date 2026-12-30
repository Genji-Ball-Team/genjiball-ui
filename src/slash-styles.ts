// The brand sheet's slash: a thin line, green into a white edge, drawn left to right through the
// middle of the box at the logo cut's angle (or `--gb-slash-angle`), then fading. No glow: only the God and Demigod titles
// glow. The line sits in its own clipped layer, so the host never clips its content (focus rings
// stay whole).
export const slashStyles = `.cut { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }
.line {
  position: absolute; inset-inline-start: -10%; inset-block-start: 50%; inline-size: 120%; block-size: 1.5px;
  background: linear-gradient(90deg, transparent, var(--gb-slash, var(--green)) 30%, var(--fg) 60%, transparent);
  transform: translateY(-50%) rotate(calc(-1 * var(--gb-slash-angle, 14deg))); opacity: 0;
}
.line.play { animation: slash var(--slash-duration) var(--slash-ease) forwards; }
@keyframes slash {
  0% { opacity: 1; clip-path: inset(0 100% 0 0); }
  45% { opacity: 1; clip-path: inset(0); }
  100% { opacity: 0; clip-path: inset(0); }
}
@media (prefers-reduced-motion: reduce) { .line.play { animation: none; } }`;
