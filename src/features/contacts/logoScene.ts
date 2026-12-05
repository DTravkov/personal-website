import { RED, type SceneDrawer } from "@/shared/ascii/sceneDrawing";
import type { SocialId } from "./contactDetails";

export type LogoState = { hovered: boolean };

/** Brand glyphs on a 24 × 24 grid (simple-icons, CC0). */
const LOGO_PATHS: Record<SocialId, string> = {
  github:
    "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
  telegram:
    "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z",
  linkedin:
    "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Draws one brand glyph. A slow light band drifts across it; on hover a
 * critically damped spring fills the glyph from the bottom up and outlines it in red.
 */
export function createLogoDrawer(id: SocialId): SceneDrawer<LogoState> {
  const path = new Path2D(LOGO_PATHS[id]);
  let hover = 0;
  let velocity = 0;
  let phase = 0;
  let last = 0;

  return (c, S, t) => {
    const dt = clamp(t - last, 0, 0.05);
    last = t;

    const target = S.state.hovered ? 1 : 0;
    const omega = target > hover ? 10 : 7.5;
    velocity += (omega * omega * (target - hover) - 2 * omega * velocity) * dt;
    hover = clamp(hover + velocity * dt, 0, 1);
    if (Math.abs(target - hover) < 0.002 && Math.abs(velocity) < 0.01) {
      hover = target;
      velocity = 0;
    }
    phase += dt * 0.6 * (1 - hover);

    const size = Math.min(S.w, S.h) * 0.78;
    c.save();
    c.translate((S.w - size) / 2, (S.h - size) / 2);
    c.scale(size / 24, size / 24);

    c.fillStyle = "rgb(150,150,150)";
    c.fill(path);

    const bandCenter = ((phase * 0.4) % 1.6) - 0.3;
    const gradient = c.createLinearGradient(0, 0, 24, 24);
    gradient.addColorStop(
      clamp(bandCenter - 0.25, 0, 1),
      "rgba(255,255,255,0)",
    );
    gradient.addColorStop(clamp(bandCenter, 0, 1), "rgba(255,255,255,0.35)");
    gradient.addColorStop(
      clamp(bandCenter + 0.25, 0, 1),
      "rgba(255,255,255,0)",
    );
    c.fillStyle = gradient;
    c.fill(path);

    if (hover > 0) {
      c.save();
      c.beginPath();
      c.rect(0, 24 * (1 - hover), 24, 24 * hover + 0.5);
      c.clip();
      c.fillStyle = "rgb(255,255,255)";
      c.fill(path);
      c.restore();

      c.globalAlpha = hover;
      c.strokeStyle = RED;
      c.lineWidth = 0.7;
      c.stroke(path);
      c.globalAlpha = 1;
    }

    c.restore();
  };
}
