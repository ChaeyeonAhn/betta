// The betta's own posts for its profile, made on the spot from its picture
// (the transparent side view CardSnapshot takes) and its body hue: square
// tiles drawn on canvas, no image filters (Safari's canvas has none).
//
//   selfie    close, on a glow of its own colour
//   close-up  just its head, filling the frame
//   bestie    with its mirror image, nose to nose
//   the deep  small, far down in dark water, a string of bubbles rising from its mouth
//   pop art   four times over, on four colours round the wheel from its own
//   sunset    its silhouette against a sunset

type Box = { x: number; y: number; w: number; h: number };

/** Where the fish is in the picture: the box of its visible pixels. */
function bounds(fish: ImageBitmap): Box {
  const canvas = document.createElement("canvas");
  canvas.width = fish.width;
  canvas.height = fish.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(fish, 0, 0);
  const { data } = ctx.getImageData(0, 0, fish.width, fish.height);
  let x0 = fish.width, y0 = fish.height, x1 = 0, y1 = 0;
  for (let y = 0; y < fish.height; y += 2) {
    for (let x = 0; x < fish.width; x += 2) {
      if (data[(y * fish.width + x) * 4 + 3] < 24) continue;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: fish.width, h: fish.height };
}

/** One air bubble: clear inside, a thin bright rim, a soft glow at its edge, light caught at the top left. */
function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  const body = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
  body.addColorStop(0, "rgb(200 230 255 / 4%)");
  body.addColorStop(0.7, "rgb(190 225 255 / 10%)");
  body.addColorStop(1, "rgb(210 236 255 / 38%)");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgb(235 246 255 / 70%)";
  ctx.lineWidth = Math.max(0.75, r * 0.09);
  ctx.stroke();
  // The highlight: an arc near the top left, and a pin of light below it.
  ctx.strokeStyle = "rgb(255 255 255 / 90%)";
  ctx.lineWidth = Math.max(0.75, r * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.66, Math.PI * 1.08, Math.PI * 1.42);
  ctx.stroke();
  ctx.fillStyle = "rgb(255 255 255 / 75%)";
  ctx.beginPath();
  ctx.arc(x + r * 0.38, y + r * 0.42, Math.max(0.5, r * 0.1), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round((((h % 1) + 1) % 1) * 360)} ${s}% ${l}%)`;

export function bettaPosts(fish: ImageBitmap, hue: number, size: number): HTMLCanvasElement[] {
  const box = bounds(fish);
  const tile = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    return { canvas, ctx: canvas.getContext("2d")! };
  };
  /** Draw the fish so its box is `width` wide, centred at (cx, cy); `flip` faces it the other way. */
  const put = (ctx: CanvasRenderingContext2D, cx: number, cy: number, width: number, flip = false) => {
    const k = width / box.w;
    ctx.save();
    ctx.translate(cx, cy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(fish, box.x, box.y, box.w, box.h, (-box.w * k) / 2, (-box.h * k) / 2, box.w * k, box.h * k);
    ctx.restore();
  };
  const S = size;

  const selfie = tile();
  {
    const g = selfie.ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.75);
    g.addColorStop(0, hsl(hue, 70, 62));
    g.addColorStop(1, hsl(hue, 60, 18));
    selfie.ctx.fillStyle = g;
    selfie.ctx.fillRect(0, 0, S, S);
    put(selfie.ctx, S / 2, S / 2, S * 0.92);
  }

  const closeUp = tile();
  {
    closeUp.ctx.fillStyle = hsl(hue + 0.5, 25, 12);
    closeUp.ctx.fillRect(0, 0, S, S);
    // Its head is on the right of the side view: blow the fish up and keep that end in frame.
    const width = S * 2.6;
    put(closeUp.ctx, S * 0.94 - width / 2, S / 2, width);
  }

  const bestie = tile();
  {
    bestie.ctx.fillStyle = hsl(hue + 0.08, 30, 84);
    bestie.ctx.fillRect(0, 0, S, S);
    put(bestie.ctx, S * 0.3, S * 0.52, S * 0.56);
    put(bestie.ctx, S * 0.7, S * 0.48, S * 0.56, true);
  }

  const deep = tile();
  {
    const g = deep.ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, "#1b3550");
    g.addColorStop(1, "#02060c");
    deep.ctx.fillStyle = g;
    deep.ctx.fillRect(0, 0, S, S);
    put(deep.ctx, S * 0.36, S * 0.68, S * 0.26);
    // A string of bubbles from its mouth, wobbling up and growing as they rise.
    const trail: [number, number, number][] = [
      [0.505, 0.63, 0.007], [0.515, 0.6, 0.009], [0.5, 0.555, 0.012], [0.522, 0.5, 0.016],
      [0.508, 0.43, 0.02], [0.535, 0.35, 0.026], [0.515, 0.26, 0.031], [0.548, 0.16, 0.038],
      // and a few strays off the line
      [0.575, 0.47, 0.008], [0.47, 0.39, 0.007], [0.57, 0.24, 0.011],
    ];
    for (const [x, y, r] of trail) drawBubble(deep.ctx, S * x, S * y, S * r);
  }

  const pop = tile();
  {
    [0, 0.25, 0.5, 0.75].forEach((shift, i) => {
      const x = (i % 2) * (S / 2);
      const y = Math.floor(i / 2) * (S / 2);
      pop.ctx.fillStyle = hsl(hue + 0.5 + shift, 80, 60);
      pop.ctx.fillRect(x, y, S / 2, S / 2);
      put(pop.ctx, x + S / 4, y + S / 4, S * 0.42, i % 2 === 1);
    });
  }

  const sunset = tile();
  {
    const g = sunset.ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, "#2b1d4a");
    g.addColorStop(0.55, "#e8615a");
    g.addColorStop(1, "#ffc27a");
    sunset.ctx.fillStyle = g;
    sunset.ctx.fillRect(0, 0, S, S);
    sunset.ctx.fillStyle = "#ffe3a8";
    sunset.ctx.beginPath();
    sunset.ctx.arc(S * 0.5, S * 0.62, S * 0.2, 0, Math.PI * 2);
    sunset.ctx.fill();
    // The fish in black: drawn on its own canvas, then filled where it is.
    const shadow = tile();
    put(shadow.ctx, S / 2, S * 0.55, S * 0.8);
    shadow.ctx.globalCompositeOperation = "source-in";
    shadow.ctx.fillStyle = "#120a14";
    shadow.ctx.fillRect(0, 0, S, S);
    sunset.ctx.drawImage(shadow.canvas, 0, 0);
  }

  return [selfie.canvas, closeUp.canvas, bestie.canvas, deep.canvas, pop.canvas, sunset.canvas];
}
