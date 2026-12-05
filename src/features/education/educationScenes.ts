import {
  RED,
  RED2,
  fillDisc,
  fillPoly,
  fillRect,
  type SceneDrawer,
} from "@/shared/ascii/sceneDrawing";

/** A scroll with a ribbon and a red seal. */
export const drawDiploma: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const y = h * 0.5 + Math.sin(t * 1.4) * h * 0.03;

  fillRect(c, w * 0.16, y - h * 0.26, w * 0.68, h * 0.52, 0.85);
  for (let i = 0; i < 3; i += 1) {
    fillRect(c, w * 0.26, y - h * 0.14 + i * h * 0.1, w * 0.4, h * 0.035, 0.35);
  }
  fillDisc(c, w * 0.16, y, h * 0.26, 0.6);
  fillDisc(c, w * 0.84, y, h * 0.26, 0.6);
  fillDisc(c, w * 0.7, y + h * 0.14, h * 0.17, RED);
  fillPoly(
    c,
    [
      [w * 0.64, y + h * 0.22],
      [w * 0.6, y + h * 0.48],
      [w * 0.68, y + h * 0.4],
      [w * 0.72, y + h * 0.48],
      [w * 0.74, y + h * 0.24],
    ],
    RED2,
  );
};

/** A dotted line from the school to the university with a red pulse running along it. */
export const drawPathLine: SceneDrawer = (_c, S, t) => {
  const row = Math.floor(S.rows / 2);
  S.text(0, row, "-".repeat(S.cols), 1);
  S.text(0, row, "o", 0);
  S.text(S.cols - 1, row, "o", 0);

  const head = 1 + Math.floor((t * 14) % Math.max(1, S.cols - 2));
  for (let k = 4; k >= 1; k -= 1) {
    if (head - k > 0) S.text(head - k, row, "=", k <= 2 ? 3 : 2);
  }
  S.text(head, row, ">", 3);
};
