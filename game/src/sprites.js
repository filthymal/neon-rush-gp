// NEON RUSH GP — vector car sprites drawn straight on the canvas: the
// player's neon interceptor (rear view) and the traffic cars (rear view,
// one body colour each so rivals are told apart by silhouette and colour).
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw a rear-view race car centred at (cx, bottom) with pixel width w.
// `body` is the paint colour, `glow` the neon underglow colour, `detail`
// 1 = player car (spoiler + number), 0 = traffic car.
export function drawCar(ctx, cx, bottom, w, body, glow, detail) {
  const h = w * 0.46;
  const x = cx - w / 2;
  const y = bottom - h;
  ctx.save();

  // neon underglow
  ctx.fillStyle = glow;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(cx, bottom - h * 0.02, w * 0.52, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // wheels
  ctx.fillStyle = '#0a0a12';
  const wheelW = w * 0.11;
  const wheelH = h * 0.34;
  roundRect(ctx, x + w * 0.02, bottom - wheelH - h * 0.06, wheelW, wheelH, wheelW * 0.3);
  ctx.fill();
  roundRect(ctx, x + w * 0.87, bottom - wheelH - h * 0.06, wheelW, wheelH, wheelW * 0.3);
  ctx.fill();

  // main body
  const grad = ctx.createLinearGradient(x, y, x, bottom);
  grad.addColorStop(0, shade(body, 40));
  grad.addColorStop(0.55, body);
  grad.addColorStop(1, shade(body, -55));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.06, bottom - h * 0.30);
  ctx.lineTo(x + w * 0.10, bottom - h * 0.62);
  ctx.lineTo(x + w * 0.20, bottom - h * 0.72);
  ctx.lineTo(x + w * 0.80, bottom - h * 0.72);
  ctx.lineTo(x + w * 0.90, bottom - h * 0.62);
  ctx.lineTo(x + w * 0.94, bottom - h * 0.30);
  ctx.lineTo(x + w * 0.90, bottom - h * 0.10);
  ctx.lineTo(x + w * 0.10, bottom - h * 0.10);
  ctx.closePath();
  ctx.fill();

  // cabin / rear window
  ctx.fillStyle = '#120826';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.24, bottom - h * 0.68);
  ctx.lineTo(x + w * 0.30, bottom - h * 0.88);
  ctx.lineTo(x + w * 0.70, bottom - h * 0.88);
  ctx.lineTo(x + w * 0.76, bottom - h * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,240,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.28, bottom - h * 0.70);
  ctx.lineTo(x + w * 0.33, bottom - h * 0.84);
  ctx.lineTo(x + w * 0.67, bottom - h * 0.84);
  ctx.lineTo(x + w * 0.72, bottom - h * 0.70);
  ctx.closePath();
  ctx.fill();

  if (detail === 1) {
    // rear wing
    ctx.fillStyle = '#0d0d18';
    roundRect(ctx, x + w * 0.02, bottom - h * 0.98, w * 0.96, h * 0.07, h * 0.03);
    ctx.fill();
    ctx.fillStyle = glow;
    roundRect(ctx, x + w * 0.02, bottom - h * 0.98, w * 0.96, h * 0.02, h * 0.01);
    ctx.fill();
    ctx.fillStyle = '#0d0d18';
    ctx.fillRect(x + w * 0.10, bottom - h * 0.94, w * 0.03, h * 0.12);
    ctx.fillRect(x + w * 0.87, bottom - h * 0.94, w * 0.03, h * 0.12);
  }

  // tail light bar
  ctx.fillStyle = '#ff1e56';
  ctx.shadowColor = '#ff1e56';
  ctx.shadowBlur = w * 0.06;
  roundRect(ctx, x + w * 0.08, bottom - h * 0.42, w * 0.84, h * 0.09, h * 0.04);
  ctx.fill();
  ctx.shadowBlur = 0;

  // bumper + diffuser
  ctx.fillStyle = 'rgba(10,10,18,0.9)';
  roundRect(ctx, x + w * 0.08, bottom - h * 0.16, w * 0.84, h * 0.10, h * 0.03);
  ctx.fill();
  ctx.fillStyle = glow;
  ctx.fillRect(x + w * 0.42, bottom - h * 0.14, w * 0.16, h * 0.03);

  if (detail === 1) {
    // racing number on the rear window
    ctx.fillStyle = '#ffd319';
    ctx.font = `900 ${Math.round(h * 0.26)}px 'Arial Black', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('07', cx, bottom - h * 0.76);
  }
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt;
  let g = ((n >> 8) & 0xff) + amt;
  let b = (n & 0xff) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `rgb(${r},${g},${b})`;
}
