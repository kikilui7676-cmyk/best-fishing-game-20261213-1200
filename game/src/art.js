// Hand-drawn canvas art for Dawnlight Angler: fish, the angler, dock and shoreline dressing.
// Everything is vector shapes painted per frame — no image files, no network.

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

/** One fish, nose toward +x when dir=1. `flop` bends the tail for the fight and the catch card. */
export function drawFish(ctx, x, y, len, dir, species, t = 0, flop = 0) {
  const h = len * 0.34;
  const wiggle = Math.sin(t * 9 + x * 0.02) * (2 + flop * 7);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(Math.sin(t * 7) * 0.04 * (1 + flop * 3));

  // tail fin
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.34, 0);
  ctx.quadraticCurveTo(-len * 0.62, -h * 0.85 + wiggle, -len * 0.66, -h * 0.15 + wiggle);
  ctx.quadraticCurveTo(-len * 0.58, wiggle * 0.6, -len * 0.66, h * 0.72 + wiggle);
  ctx.quadraticCurveTo(-len * 0.52, h * 0.5, -len * 0.34, h * 0.18);
  ctx.closePath();
  ctx.fill();

  // body with a lit back and pale belly
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, species.accent);
  grad.addColorStop(0.38, species.body);
  grad.addColorStop(1, '#f7f3e3');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.28, -h * 0.58, -len * 0.08, -h * 0.5);
  ctx.quadraticCurveTo(-len * 0.42, -h * 0.34, -len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.42, h * 0.36, -len * 0.06, h * 0.5);
  ctx.quadraticCurveTo(len * 0.3, h * 0.56, len * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // pattern, clipped to the body
  ctx.save();
  ctx.clip();
  if (species.pattern === 'stripes') {
    ctx.fillStyle = species.accent;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i += 1) {
      ctx.save();
      ctx.translate(len * (0.3 - i * 0.17), 0);
      ctx.rotate(0.35);
      ctx.fillRect(-len * 0.035, -h * 0.62, len * 0.07, h * 1.24);
      ctx.restore();
    }
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = species.accent;
    ctx.globalAlpha = 0.6;
    const spots = [[0.24, -0.14], [0.05, 0.1], [-0.12, -0.2], [-0.26, 0.06], [0.14, 0.22], [-0.02, -0.3]];
    for (const [sx, sy] of spots) { ellipse(ctx, sx * len, sy * h * 1.6, len * 0.045, len * 0.045); ctx.fill(); }
  } else if (species.pattern === 'bands') {
    ctx.fillStyle = species.accent;
    ctx.globalAlpha = 0.75;
    ellipse(ctx, len * 0.08, -h * 0.18, len * 0.17, h * 0.34, 0.4); ctx.fill();
    ellipse(ctx, -len * 0.24, h * 0.14, len * 0.13, h * 0.3, -0.3); ctx.fill();
    ellipse(ctx, len * 0.34, h * 0.2, len * 0.09, h * 0.22, 0.2); ctx.fill();
  } else if (species.pattern === 'glow') {
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 6; i += 1) {
      const gx = len * (0.32 - i * 0.13);
      const gy = Math.sin(i * 1.4) * h * 0.16;
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, len * 0.09);
      glow.addColorStop(0, species.accent);
      glow.addColorStop(1, 'rgba(255,215,106,0)');
      ctx.fillStyle = glow;
      ellipse(ctx, gx, gy, len * 0.09, len * 0.09); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // scale sheen
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.012);
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(len * (0.22 - i * 0.16), 0, h * 0.34, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();

  // dorsal + pectoral fins
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.12, -h * 0.46);
  ctx.quadraticCurveTo(-len * 0.05, -h * 0.82, -len * 0.26, -h * 0.42);
  ctx.quadraticCurveTo(-len * 0.05, -h * 0.34, len * 0.12, -h * 0.46);
  ctx.fill();
  ctx.save();
  ctx.translate(len * 0.16, h * 0.22);
  ctx.rotate(0.7 + Math.sin(t * 10) * 0.25);
  ellipse(ctx, 0, len * 0.07, len * 0.05, len * 0.11, 0.4);
  ctx.fill();
  ctx.restore();

  // gill curve, eye, mouth
  ctx.strokeStyle = 'rgba(30,40,50,0.35)';
  ctx.lineWidth = Math.max(1.2, len * 0.016);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.36, -1.25, 1.25);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, len * 0.36, -h * 0.14, Math.min(len * 0.055, 10), Math.min(len * 0.055, 10)); ctx.fill();
  ctx.fillStyle = '#18242e';
  ellipse(ctx, len * 0.375, -h * 0.14, Math.min(len * 0.03, 5.6), Math.min(len * 0.03, 5.6)); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, len * 0.385, -h * 0.18, Math.min(len * 0.011, 2.2), Math.min(len * 0.011, 2.2)); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.55)';
  ctx.beginPath();
  ctx.arc(len * 0.47, h * 0.08, len * 0.045, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
}

/** The angler on the dock: hat, vest, boots, and arms that follow the rod angle. Returns hand + rod tip. */
export function drawAngler(ctx, x, y, rodAngle, bend, t, reeling) {
  const bob = Math.sin(t * 1.6) * 1.2;
  const hipY = y - 52 + bob;
  const shoulderY = y - 96 + bob;
  ctx.save();
  ctx.lineCap = 'round';

  // legs + boots
  ctx.strokeStyle = '#37506b';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(x - 4, hipY); ctx.lineTo(x - 14, y - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 8, hipY); ctx.lineTo(x + 20, y - 8); ctx.stroke();
  ctx.fillStyle = '#4a3521';
  ctx.fillRect(x - 26, y - 10, 24, 9);
  ctx.fillRect(x + 12, y - 10, 26, 9);

  // torso: teal shirt, tan fishing vest with pockets
  ctx.fillStyle = '#2e7d74';
  ctx.beginPath();
  ctx.moveTo(x - 17, hipY + 6);
  ctx.quadraticCurveTo(x - 20, shoulderY, x - 8, shoulderY - 4);
  ctx.lineTo(x + 14, shoulderY - 4);
  ctx.quadraticCurveTo(x + 22, shoulderY + 22, x + 18, hipY + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.moveTo(x - 15, hipY + 4);
  ctx.quadraticCurveTo(x - 16, shoulderY + 8, x - 4, shoulderY + 2);
  ctx.lineTo(x + 2, hipY + 4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 6, shoulderY + 2);
  ctx.quadraticCurveTo(x + 19, shoulderY + 12, x + 16, hipY + 4);
  ctx.lineTo(x + 5, hipY + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8874f';
  ctx.fillRect(x - 13, hipY - 18, 11, 12);
  ctx.fillRect(x + 7, hipY - 18, 9, 12);
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(x - 11, hipY - 16, 7, 4);

  // head, beard, wide-brim hat
  ctx.fillStyle = '#e8b48c';
  ellipse(ctx, x + 3, shoulderY - 22, 15, 16); ctx.fill();
  ctx.fillStyle = '#7a5a3d';
  ctx.beginPath();
  ctx.arc(x + 6, shoulderY - 14, 12, 0.15, Math.PI - 0.4);
  ctx.quadraticCurveTo(x + 2, shoulderY - 2, x - 6, shoulderY - 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#18242e';
  ellipse(ctx, x + 11, shoulderY - 24, 2.2, 2.8); ctx.fill();
  ctx.fillStyle = '#d9a441';
  ellipse(ctx, x + 2, shoulderY - 34, 27, 7, -0.06); ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 2, shoulderY - 34, 15, Math.PI, 0);
  ctx.quadraticCurveTo(x + 2, shoulderY - 52, x - 13, shoulderY - 34);
  ctx.fill();
  ctx.fillStyle = '#b23a2e';
  ctx.fillRect(x - 13, shoulderY - 38, 30, 5);

  // arms to the rod grip; the far hand cranks when reeling
  const handX = x + 34 + Math.cos(rodAngle) * 10;
  const handY = shoulderY + 16 + Math.sin(rodAngle) * 14;
  const crank = reeling ? Math.sin(t * 14) * 7 : 0;
  ctx.strokeStyle = '#2e7d74';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x + 10, shoulderY + 6); ctx.quadraticCurveTo(x + 30, shoulderY + 22, handX, handY); ctx.stroke();
  ctx.strokeStyle = '#256b63';
  ctx.beginPath(); ctx.moveTo(x - 6, shoulderY + 8); ctx.quadraticCurveTo(x + 16, shoulderY + 34 + crank, handX - 12, handY + 12 + crank); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ellipse(ctx, handX, handY, 6.5, 6.5); ctx.fill();
  ellipse(ctx, handX - 12, handY + 12 + crank, 6, 6); ctx.fill();

  // rod: cork grip, reel, blank bending toward the fish
  const rodLen = 215;
  const tipX = handX + Math.cos(rodAngle) * rodLen;
  const tipY = handY + Math.sin(rodAngle) * rodLen + bend * 46;
  const midX = handX + Math.cos(rodAngle) * rodLen * 0.55;
  const midY = handY + Math.sin(rodAngle) * rodLen * 0.55 + bend * 16;
  ctx.strokeStyle = '#8a6234';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(handX - Math.cos(rodAngle) * 26, handY - Math.sin(rodAngle) * 26);
  ctx.lineTo(handX + Math.cos(rodAngle) * 16, handY + Math.sin(rodAngle) * 16);
  ctx.stroke();
  ctx.strokeStyle = '#3d2c1c';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,210,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(handX, handY - 2);
  ctx.quadraticCurveTo(midX, midY - 2, tipX, tipY - 1);
  ctx.stroke();
  // guides
  ctx.strokeStyle = '#c9d4d8';
  ctx.lineWidth = 1.6;
  for (const f of [0.35, 0.6, 0.82, 1]) {
    const gx = (1 - f) * (1 - f) * handX + 2 * (1 - f) * f * midX + f * f * tipX;
    const gy = (1 - f) * (1 - f) * handY + 2 * (1 - f) * f * midY + f * f * tipY;
    ellipse(ctx, gx, gy + 3, 3.4, 3.4); ctx.stroke();
  }
  // reel
  ctx.fillStyle = '#54626e';
  ellipse(ctx, handX - 4, handY + 13, 10, 10); ctx.fill();
  ctx.fillStyle = '#d9e4ea';
  ellipse(ctx, handX - 4, handY + 13, 5.5, 5.5); ctx.fill();
  ctx.strokeStyle = '#33414c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(handX - 4, handY + 13);
  ctx.lineTo(handX - 4 + Math.cos(t * (reeling ? 14 : 0)) * 13, handY + 13 + Math.sin(t * (reeling ? 14 : 0)) * 13);
  ctx.stroke();
  ctx.restore();
  return { handX, handY, tipX, tipY };
}

export function drawDock(ctx, x, y, w, night) {
  ctx.save();
  // posts into the water
  ctx.fillStyle = '#5d4630';
  for (const px of [x + 18, x + w * 0.45, x + w - 26]) ctx.fillRect(px, y, 13, 150);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const px of [x + 18, x + w * 0.45, x + w - 26]) ctx.fillRect(px + 9, y, 4, 150);
  // planks
  for (let i = 0; i < 7; i += 1) {
    ctx.fillStyle = i % 2 ? '#9a7648' : '#a98252';
    ctx.fillRect(x, y - 14 + i * 2, w, 13);
    ctx.fillStyle = 'rgba(60,40,20,0.35)';
    ctx.fillRect(x, y - 2 + i * 2, w, 1.6);
  }
  ctx.fillStyle = 'rgba(255,230,190,0.25)';
  ctx.fillRect(x, y - 14, w, 3);
  // bucket + tackle box + coiled rope
  ctx.fillStyle = '#b23a2e';
  ctx.beginPath();
  ctx.moveTo(x + 26, y - 44); ctx.lineTo(x + 58, y - 44); ctx.lineTo(x + 54, y - 14); ctx.lineTo(x + 30, y - 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d8e6ea';
  ellipse(ctx, x + 42, y - 44, 16, 4.5); ctx.fill();
  ctx.strokeStyle = '#7d2a20'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + 42, y - 44, 15, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#2e6b62';
  ctx.fillRect(x + w - 92, y - 40, 56, 26);
  ctx.fillStyle = '#24564f';
  ctx.fillRect(x + w - 92, y - 40, 56, 8);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(x + w - 70, y - 34, 12, 7);
  ctx.strokeStyle = '#c9b083'; ctx.lineWidth = 4;
  ellipse(ctx, x + w - 120, y - 16, 17, 6); ctx.stroke();
  ellipse(ctx, x + w - 120, y - 19, 12, 4.5); ctx.stroke();
  if (night) {
    // lantern on a post
    const lx = x + w - 14;
    ctx.fillStyle = '#3a2c1e';
    ctx.fillRect(lx, y - 128, 7, 116);
    const glow = ctx.createRadialGradient(lx + 3, y - 138, 4, lx + 3, y - 138, 120);
    glow.addColorStop(0, 'rgba(255,196,86,0.55)');
    glow.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = glow;
    ellipse(ctx, lx + 3, y - 138, 120, 120); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(lx - 8, y - 152, 22, 28);
    ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 3;
    ctx.strokeRect(lx - 8, y - 152, 22, 28);
    ctx.beginPath(); ctx.moveTo(lx - 12, y - 152); ctx.lineTo(lx + 3, y - 166); ctx.lineTo(lx + 18, y - 152); ctx.stroke();
  }
  ctx.restore();
}

export function drawTree(ctx, x, y, scale, color, t, willow = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -46, -2, -84); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-1, -60); ctx.quadraticCurveTo(-26, -84, -40, -96); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -72); ctx.quadraticCurveTo(24, -92, 38, -104); ctx.stroke();
  ctx.fillStyle = color;
  const blobs = [[-34, -104, 34], [0, -126, 42], [36, -108, 34], [-8, -96, 36], [18, -132, 28]];
  for (const [bx, by, r] of blobs) { ellipse(ctx, bx, by, r, r * 0.78); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  for (const [bx, by, r] of blobs) { ellipse(ctx, bx - r * 0.3, by - r * 0.32, r * 0.45, r * 0.3); ctx.fill(); }
  if (willow) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.75;
    for (let i = 0; i < 9; i += 1) {
      const sx = -52 + i * 13;
      const sway = Math.sin(t * 0.9 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(sx, -108 + Math.abs(i - 4) * 5);
      ctx.quadraticCurveTo(sx + sway, -58, sx + sway * 1.6, -14 + (i % 3) * 8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawReeds(ctx, x, y, count, t, color = '#4a7d4f') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i += 1) {
    const rx = x + i * 9 + Math.sin(i * 7.3) * 4;
    const hgt = 52 + ((i * 37) % 40);
    const sway = Math.sin(t * 1.3 + i * 0.8) * 5;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(rx, y);
    ctx.quadraticCurveTo(rx + sway * 0.4, y - hgt * 0.6, rx + sway, y - hgt);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#7a5230';
      ellipse(ctx, rx + sway, y - hgt - 6, 4, 11, sway * 0.02);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawWaterPlants(ctx, x, y, t, color = 'rgba(46,125,100,0.8)') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    const px = x + i * 13;
    const hgt = 44 + ((i * 29) % 34);
    const sway = Math.sin(t * 1.1 + i) * 9;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.bezierCurveTo(px - sway, y - hgt * 0.35, px + sway, y - hgt * 0.7, px + sway * 0.6, y - hgt);
    ctx.stroke();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = 'rgba(16,34,44,0.88)', stroke = 'rgba(255,214,150,0.35)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}
