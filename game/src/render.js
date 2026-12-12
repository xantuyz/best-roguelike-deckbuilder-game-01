// All canvas drawing: the foggy tower, Lira and her lantern, procedural
// enemy art, the card fan, the map of rooms, and every screen. Rendering only
// reads state; clickable areas are registered as hit boxes for input.js.

import { CARD_SIZE, FIELD, FONT, PALETTE, actNameForFloor } from './config.js';
import { CARD_TYPES, cardDef, cardDisplayName, cardText } from './cards.js';
import { intentDescription, intentLabel } from './enemies.js';
import { NODE_TYPES, reachableNodes } from './map.js';
import { RELIC_BY_ID } from './relics.js';
import { canPlayCard, effectiveCardCost, incomingDamage } from './combat.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function wrapText(ctx, value, x, y, maxWidth, size, color, lineHeight, align) {
  ctx.font = '600 ' + size + 'px ' + FONT;
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  lines.forEach((entry, i) => text(ctx, entry, x, y + i * lineHeight, size, color, align || 'center', 600));
  return lines.length;
}

export function drawTowerBackdrop(ctx, time, mood) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, mood === 'boss' ? '#1a1030' : PALETTE.nightTop);
  grad.addColorStop(1, mood === 'boss' ? '#33204d' : PALETTE.nightBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Pale moon behind the fog.
  const moon = ctx.createRadialGradient(1080, 110, 8, 1080, 110, 150);
  moon.addColorStop(0, 'rgba(238,241,245,0.85)');
  moon.addColorStop(0.25, 'rgba(200,208,230,0.35)');
  moon.addColorStop(1, 'rgba(200,208,230,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(900, 0, 380, 300);
  // Distant tower silhouette with lit windows.
  ctx.fillStyle = 'rgba(10,13,26,0.75)';
  ctx.beginPath();
  ctx.moveTo(70, 720);
  ctx.lineTo(120, 240);
  ctx.lineTo(170, 150);
  ctx.lineTo(220, 240);
  ctx.lineTo(270, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(242,201,76,0.8)';
  for (let i = 0; i < 7; i += 1) {
    const wy = 300 + i * 56;
    ctx.fillRect(158 + (i % 2) * 22, wy, 9, 13);
  }
  // Drifting fog banks.
  for (let layer = 0; layer < 3; layer += 1) {
    ctx.fillStyle = 'rgba(139,147,163,' + (0.07 + layer * 0.05) + ')';
    for (let i = 0; i < 6; i += 1) {
      const fx = ((i * 260 + time * (9 + layer * 7) + layer * 90) % 1500) - 120;
      const fy = 470 + layer * 78 + Math.sin(time * 0.4 + i) * 8;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 190, 34 + layer * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Stone floor of the current room.
  ctx.fillStyle = 'rgba(8,10,20,0.55)';
  ctx.fillRect(0, 452, FIELD.width, 268);
  ctx.strokeStyle = 'rgba(120,132,170,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 452);
  ctx.lineTo(FIELD.width, 452);
  ctx.stroke();
}

function drawFlameGlyph(ctx, cx, cy, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.bezierCurveTo(cx + size * 0.75, cy - size * 0.25, cx + size * 0.55, cy + size * 0.55, cx, cy + size * 0.8);
  ctx.bezierCurveTo(cx - size * 0.55, cy + size * 0.55, cx - size * 0.75, cy - size * 0.25, cx, cy - size);
  ctx.fill();
  ctx.fillStyle = PALETTE.amberBright;
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.32, size * 0.3, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawShieldGlyph(ctx, cx, cy, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size * 0.8, cy - size * 0.6);
  ctx.lineTo(cx + size * 0.8, cy + size * 0.15);
  ctx.quadraticCurveTo(cx + size * 0.8, cy + size * 0.8, cx, cy + size);
  ctx.quadraticCurveTo(cx - size * 0.8, cy + size * 0.8, cx - size * 0.8, cy + size * 0.15);
  ctx.lineTo(cx - size * 0.8, cy - size * 0.6);
  ctx.closePath();
  ctx.fill();
}

function drawMothGlyph(ctx, cx, cy, size, color) {
  ctx.fillStyle = color;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * size * 0.55, cy - size * 0.25, size * 0.62, size * 0.36, side * -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + side * size * 0.45, cy + size * 0.4, size * 0.45, size * 0.28, side * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.cardInk;
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.18, size * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCardGlyph(ctx, glyph, cx, cy, size, color) {
  if (glyph === 'shield' || glyph === 'glass' || glyph === 'veil' || glyph === 'anchor') {
    drawShieldGlyph(ctx, cx, cy, size, color);
  } else if (glyph === 'moth') {
    drawMothGlyph(ctx, cx, cy, size, color);
  } else if (glyph === 'lantern' || glyph === 'eternal' || glyph === 'beacon' || glyph === 'stance') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    roundRect(ctx, cx - size * 0.55, cy - size * 0.8, size * 1.1, size * 1.6, 8);
    ctx.stroke();
    drawFlameGlyph(ctx, cx, cy + size * 0.1, size * 0.55, PALETTE.amber);
  } else if (glyph === 'wind' || glyph === 'rain' || glyph === 'step') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.8, cy + i * size * 0.45);
      ctx.quadraticCurveTo(cx, cy + i * size * 0.45 - size * 0.4, cx + size * 0.8, cy + i * size * 0.45);
      ctx.stroke();
    }
  } else if (glyph === 'needle' || glyph === 'whip' || glyph === 'twin') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.7, cy + size * 0.8);
    ctx.lineTo(cx + size * 0.7, cy - size * 0.8);
    ctx.stroke();
    if (glyph === 'twin') {
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.7, cy - size * 0.8);
      ctx.lineTo(cx + size * 0.7, cy + size * 0.8);
      ctx.stroke();
    }
  } else if (glyph === 'storm' || glyph === 'burst' || glyph === 'fan') {
    for (let i = -2; i <= 2; i += 1) {
      drawFlameGlyph(ctx, cx + i * size * 0.42, cy + Math.abs(i) * size * 0.16, size * (0.62 - Math.abs(i) * 0.09), color);
    }
  } else if (glyph === 'dawn') {
    ctx.fillStyle = PALETTE.amberBright;
    ctx.beginPath();
    ctx.arc(cx, cy + size * 0.35, size * 0.62, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i += 1) {
      const angle = Math.PI + (i / 4) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * size * 0.8, cy + size * 0.35 + Math.sin(angle) * size * 0.8);
      ctx.lineTo(cx + Math.cos(angle) * size * 1.05, cy + size * 0.35 + Math.sin(angle) * size * 1.05);
      ctx.stroke();
    }
  } else {
    drawFlameGlyph(ctx, cx, cy, size, color);
  }
}

const TYPE_EDGE = { attack: PALETTE.attackEdge, skill: PALETTE.skillEdge, power: PALETTE.powerEdge };
const TYPE_ART_BG = { attack: '#5a2430', skill: '#22405e', power: '#3d2a5e' };

export function drawCard(ctx, x, y, instance, options) {
  const opts = options || {};
  const scale = opts.scale || 1;
  const w = CARD_SIZE.width * scale;
  const h = CARD_SIZE.height * scale;
  const def = cardDef(instance);
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.hover ? 22 : 10;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = PALETTE.cardCream;
  roundRect(ctx, x, y, w, h, 12 * scale);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = (opts.selected ? 5 : 3.5) * scale;
  ctx.strokeStyle = opts.selected ? PALETTE.amberBright : TYPE_EDGE[def.type];
  roundRect(ctx, x, y, w, h, 12 * scale);
  ctx.stroke();
  // Name banner.
  ctx.fillStyle = TYPE_EDGE[def.type];
  roundRect(ctx, x + 6 * scale, y + 6 * scale, w - 12 * scale, 30 * scale, 7 * scale);
  ctx.fill();
  text(ctx, cardDisplayName(instance), x + w / 2 + 8 * scale, y + 22 * scale, 15.5 * scale, '#ffffff', 'center', 800);
  // Art window.
  ctx.fillStyle = TYPE_ART_BG[def.type];
  roundRect(ctx, x + 10 * scale, y + 42 * scale, w - 20 * scale, 74 * scale, 8 * scale);
  ctx.fill();
  drawCardGlyph(ctx, def.glyph, x + w / 2, y + 79 * scale, 30 * scale,
    def.type === 'attack' ? PALETTE.amber : def.type === 'skill' ? PALETTE.blockBlue : '#c9a7eb');
  // Rules text.
  wrapText(ctx, cardText(instance), x + w / 2, y + 132 * scale, w - 22 * scale, 13.5 * scale, PALETTE.cardInk, 17 * scale);
  text(ctx, CARD_TYPES[def.type] + (def.fire ? ' · Fire' : ''), x + w / 2, y + h - 15 * scale, 12 * scale, '#7a6a4f', 'center', 700);
  // Cost orb.
  const orbX = x + 4 * scale;
  const orbY = y + 4 * scale;
  const orbGrad = ctx.createRadialGradient(orbX, orbY, 2, orbX, orbY, 24 * scale);
  orbGrad.addColorStop(0, PALETTE.amberBright);
  orbGrad.addColorStop(1, '#c46a12');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 21 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5 * scale;
  ctx.strokeStyle = '#7a3d05';
  ctx.stroke();
  const shownCost = opts.cost !== undefined ? opts.cost : def.cost;
  text(ctx, String(shownCost), orbX, orbY + 1, 22 * scale, '#3a1e02', 'center', 900);
  if (opts.locked) {
    ctx.fillStyle = 'rgba(90,100,130,0.72)';
    roundRect(ctx, x, y, w, h, 12 * scale);
    ctx.fill();
    text(ctx, 'LOCKED', x + w / 2, y + h / 2 - 12 * scale, 20 * scale, '#ffffff', 'center', 900);
    text(ctx, 'by Fog', x + w / 2, y + h / 2 + 14 * scale, 15 * scale, '#dfe6f2', 'center', 700);
  }
  ctx.restore();
  return { x, y, w, h };
}

export function drawButton(ctx, hits, x, y, w, h, label, action, data, style) {
  const opts = style || {};
  ctx.fillStyle = opts.fill || (opts.primary ? '#b23a2e' : 'rgba(28,36,64,0.95)');
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = opts.edge || (opts.primary ? PALETTE.amberBright : PALETTE.panelEdge);
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 20, opts.color || '#ffffff', 'center', 800);
  if (hits && action) hits.push({ x, y, w, h, action, data });
  return { x, y, w, h };
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
}

export function drawKeeper(ctx, cx, baseY, time, light) {
  // Lantern glow first, so Lira stands inside her own circle of light.
  const glowR = 130 + Math.min(9, light) * 12 + Math.sin(time * 3) * 5;
  const glow = ctx.createRadialGradient(cx + 52, baseY - 118, 6, cx + 52, baseY - 118, glowR);
  glow.addColorStop(0, 'rgba(242,201,76,0.5)');
  glow.addColorStop(1, 'rgba(242,201,76,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx + 52 - glowR, baseY - 118 - glowR, glowR * 2, glowR * 2);
  // Cloak.
  ctx.fillStyle = '#2e4a5e';
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 168);
  ctx.quadraticCurveTo(cx + 52, baseY - 130, cx + 46, baseY);
  ctx.lineTo(cx - 46, baseY);
  ctx.quadraticCurveTo(cx - 52, baseY - 130, cx, baseY - 168);
  ctx.fill();
  ctx.fillStyle = '#3d637c';
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 168);
  ctx.quadraticCurveTo(cx + 30, baseY - 120, cx + 26, baseY);
  ctx.lineTo(cx - 4, baseY);
  ctx.quadraticCurveTo(cx - 16, baseY - 110, cx, baseY - 168);
  ctx.fill();
  // Hood and face in shadow.
  ctx.fillStyle = '#24404f';
  ctx.beginPath();
  ctx.arc(cx, baseY - 168, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(cx + 3, baseY - 164, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.arc(cx - 2, baseY - 176, 16, Math.PI * 0.9, Math.PI * 1.9);
  ctx.fill();
  // Amber scarf.
  ctx.fillStyle = PALETTE.amber;
  roundRect(ctx, cx - 20, baseY - 146, 44, 13, 6);
  ctx.fill();
  // Arm reaching out with the lantern.
  ctx.strokeStyle = '#2e4a5e';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 26, baseY - 126);
  ctx.quadraticCurveTo(cx + 58, baseY - 132, cx + 62, baseY - 108);
  ctx.stroke();
  // The lantern itself.
  const lx = cx + 62;
  const ly = baseY - 92 + Math.sin(time * 2.2) * 3;
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + 62, baseY - 108);
  ctx.lineTo(lx, ly - 24);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,214,110,0.92)';
  roundRect(ctx, lx - 15, ly - 22, 30, 42, 6);
  ctx.fill();
  ctx.strokeStyle = '#6e5220';
  ctx.lineWidth = 3;
  roundRect(ctx, lx - 15, ly - 22, 30, 42, 6);
  ctx.stroke();
  drawFlameGlyph(ctx, lx, ly, 13, '#e07b1f');
}

function drawEyes(ctx, cx, cy, gap, size, color) {
  ctx.fillStyle = color;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * gap, cy, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawEnemyFigure(ctx, enemy, cx, baseY, time) {
  const s = enemy.scale;
  const bob = Math.sin(time * 1.8 + cx * 0.01) * 5;
  const flash = enemy.flash > 0;
  const body = flash ? '#f2f4fa' : PALETTE.violet;
  const deep = flash ? '#c9cede' : PALETTE.violetDeep;
  ctx.save();
  ctx.translate(cx, baseY + bob);
  ctx.scale(s, s);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 6 - bob, 62, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  if (enemy.kind === 'wisp' || enemy.kind === 'choir') {
    const grad = ctx.createRadialGradient(0, -86, 8, 0, -80, 74);
    grad.addColorStop(0, flash ? '#ffffff' : 'rgba(196,188,240,0.95)');
    grad.addColorStop(1, 'rgba(123,111,208,0.12)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -82, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(123,111,208,0.35)';
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(i * 22, -26 + Math.abs(i) * 6, 13, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawEyes(ctx, 0, -92, 17, 6.5, '#1c1638');
    ctx.strokeStyle = '#1c1638';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -66, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (enemy.kind === 'hound') {
    ctx.fillStyle = deep;
    ctx.beginPath();
    ctx.ellipse(0, -62, 72, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(-58, -96, 34, 27, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-88, -84);
    ctx.lineTo(-122, -66);
    ctx.lineTo(-84, -58);
    ctx.closePath();
    ctx.fill();
    // Ears and dripping ink tail.
    ctx.fillStyle = deep;
    for (const ex of [-72, -44]) {
      ctx.beginPath();
      ctx.moveTo(ex, -116);
      ctx.lineTo(ex + 8, -148);
      ctx.lineTo(ex + 20, -114);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = deep;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(66, -76);
    ctx.quadraticCurveTo(104, -104, 96, -52);
    ctx.stroke();
    ctx.fillStyle = deep;
    for (const lx of [-46, -16, 30, 56]) ctx.fillRect(lx, -38, 13, 40);
    drawEyes(ctx, -70, -100, 11, 4.5, PALETTE.amberBright);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-116 + i * 12, -66);
      ctx.lineTo(-110 + i * 12, -54);
      ctx.lineTo(-104 + i * 12, -66);
      ctx.closePath();
      ctx.fill();
    }
  } else if (enemy.kind === 'bell') {
    ctx.fillStyle = flash ? '#e8e2d2' : '#7d7460';
    ctx.beginPath();
    ctx.moveTo(0, -168);
    ctx.quadraticCurveTo(56, -150, 58, -70);
    ctx.lineTo(70, -34);
    ctx.lineTo(-70, -34);
    ctx.lineTo(-58, -70);
    ctx.quadraticCurveTo(-56, -150, 0, -168);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-70, -48, 140, 14);
    ctx.strokeStyle = '#3a3428';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -150);
    ctx.lineTo(-4, -104);
    ctx.lineTo(-22, -70);
    ctx.stroke();
    ctx.fillStyle = '#5e5644';
    ctx.beginPath();
    ctx.arc(0, -22, 15, 0, Math.PI * 2);
    ctx.fill();
    drawEyes(ctx, 0, -112, 18, 6.5, PALETTE.amberBright);
    ctx.fillStyle = 'rgba(139,147,163,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, -8, 58, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === 'moth' || enemy.kind === 'queen') {
    const wing = enemy.kind === 'queen' ? '#9a6fd0' : body;
    ctx.fillStyle = wing;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 58, -118, 62, 34, side * -0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(side * 46, -52, 46, 27, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(242,201,76,0.75)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 72, -128, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = deep;
    ctx.beginPath();
    ctx.ellipse(0, -84, 21, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    if (enemy.kind === 'queen') {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(-20, -146);
      ctx.lineTo(-12, -172);
      ctx.lineTo(0, -150);
      ctx.lineTo(12, -172);
      ctx.lineTo(20, -146);
      ctx.closePath();
      ctx.fill();
    }
    drawEyes(ctx, 0, -126, 9, 4.5, PALETTE.amberBright);
  } else if (enemy.kind === 'crab') {
    ctx.fillStyle = flash ? '#e8d8cc' : '#a85f43';
    ctx.beginPath();
    ctx.ellipse(0, -58, 76, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 88, -96, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = deep;
      ctx.beginPath();
      ctx.moveTo(side * 88, -126);
      ctx.lineTo(side * 116, -146);
      ctx.lineTo(side * 104, -104);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#e8d8cc' : '#a85f43';
      ctx.strokeStyle = '#7c4230';
      ctx.lineWidth = 8;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(side * 56, -34 + i * 4);
        ctx.lineTo(side * (92 + i * 8), -4);
        ctx.stroke();
      }
    }
    drawEyes(ctx, 0, -96, 16, 6, '#2b1408');
  } else {
    // Warden and Fog King: tall cloaked figures.
    const robe = enemy.kind === 'king' ? '#3a2f63' : '#46536e';
    ctx.fillStyle = flash ? '#e6e9f4' : robe;
    ctx.beginPath();
    ctx.moveTo(0, -196);
    ctx.quadraticCurveTo(62, -160, 56, 0);
    ctx.lineTo(-56, 0);
    ctx.quadraticCurveTo(-62, -160, 0, -196);
    ctx.fill();
    ctx.fillStyle = 'rgba(139,147,163,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, -16, 62, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141126';
    ctx.beginPath();
    ctx.arc(0, -172, 27, 0, Math.PI * 2);
    ctx.fill();
    drawEyes(ctx, 0, -174, 10, 4.2, enemy.kind === 'king' ? '#ff8a7a' : PALETTE.amberBright);
    if (enemy.kind === 'king') {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(-28, -194);
      ctx.lineTo(-20, -228);
      ctx.lineTo(-6, -202);
      ctx.lineTo(4, -234);
      ctx.lineTo(14, -202);
      ctx.lineTo(26, -224);
      ctx.lineTo(30, -192);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2b2348';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(44, -120);
      ctx.lineTo(78, -44);
      ctx.stroke();
      ctx.fillStyle = 'rgba(196,188,240,0.9)';
      ctx.beginPath();
      ctx.arc(82, -38, 15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#8a93a8';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(48, -150);
      ctx.lineTo(72, -30);
      ctx.stroke();
      drawShieldGlyph(ctx, -46, -104, 30, '#5e6c8c');
    }
  }
  ctx.restore();
}

export function drawIntentBadge(ctx, enemy, cx, cy) {
  const intent = enemy.intent;
  const hidden = enemy.hideIntent || !intent;
  const label = hidden ? '?' : intentLabel(intent);
  const kindWord = hidden ? 'UNKNOWN' : intent.kind.toUpperCase();
  const w = Math.max(118, 72 + label.length * 18);
  const h = 52;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const fill = hidden ? '#3c4358' : intent.kind === 'attack' ? '#8c2b23' : intent.kind === 'block' ? '#24567e' : '#4a3f8f';
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 13);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffffff';
  roundRect(ctx, x, y, w, h, 13);
  ctx.stroke();
  const iconX = x + 26;
  if (hidden) {
    text(ctx, '?', iconX, cy + 1, 30, '#ffffff', 'center', 900);
  } else if (intent.kind === 'attack') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(iconX - 9, cy + 11);
    ctx.lineTo(iconX + 10, cy - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(iconX - 11, cy - 2);
    ctx.lineTo(iconX - 2, cy + 11);
    ctx.stroke();
  } else if (intent.kind === 'block') {
    drawShieldGlyph(ctx, iconX, cy, 15, '#ffffff');
  } else if (intent.kind === 'buff') {
    text(ctx, '↑', iconX, cy + 1, 30, '#ffffff', 'center', 900);
  } else {
    text(ctx, '✦', iconX, cy + 1, 26, '#ffffff', 'center', 900);
  }
  text(ctx, label, x + w / 2 + 24, cy - 9, 27, '#ffffff', 'center', 900);
  text(ctx, kindWord, x + w / 2 + 24, cy + 15, 12, 'rgba(255,255,255,0.85)', 'center', 800);
  return { x, y, w, h };
}

function drawStatusChips(ctx, status, cx, y) {
  const chips = [];
  if (status.burn > 0) chips.push(['Burn ' + status.burn, '#c65a1e']);
  if (status.vulnerable > 0) chips.push(['Vulnerable ' + status.vulnerable, '#8c4fae']);
  if (status.weak > 0) chips.push(['Weak ' + status.weak, '#5e7a5e']);
  if (status.strength > 0) chips.push(['Strength +' + status.strength, '#a83a32']);
  if (status.thorns > 0) chips.push(['Thorns ' + status.thorns, '#b07a1e']);
  let total = 0;
  ctx.font = '700 14px ' + FONT;
  for (const chip of chips) total += ctx.measureText(chip[0]).width + 26;
  let x = cx - total / 2;
  for (const chip of chips) {
    const w = ctx.measureText(chip[0]).width + 20;
    ctx.fillStyle = chip[1];
    roundRect(ctx, x, y, w, 24, 12);
    ctx.fill();
    text(ctx, chip[0], x + w / 2, y + 13, 14, '#ffffff', 'center', 700);
    x += w + 6;
  }
}

export function drawHpBar(ctx, cx, y, w, hp, maxHp, block) {
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(8,10,20,0.85)';
  roundRect(ctx, x - 3, y - 3, w + 6, 26, 9);
  ctx.fill();
  ctx.fillStyle = '#5e2430';
  roundRect(ctx, x, y, w, 20, 7);
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = frac > 0.35 ? '#d64541' : '#ff7a5c';
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(14, w * frac), 20, 7);
    ctx.fill();
  }
  text(ctx, hp + ' / ' + maxHp, cx, y + 11, 16, '#ffffff', 'center', 900);
  if (block > 0) {
    drawShieldGlyph(ctx, x - 24, y + 10, 15, PALETTE.blockBlue);
    text(ctx, String(block), x - 24, y + 11, 15, '#0b2c42', 'center', 900);
  }
}

export function drawTopHud(ctx, app, hits) {
  const run = app.run;
  ctx.fillStyle = 'rgba(10,13,26,0.88)';
  ctx.fillRect(0, 0, FIELD.width, 54);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 54);
  ctx.lineTo(FIELD.width, 54);
  ctx.stroke();
  text(ctx, 'LENTERA', 22, 28, 21, PALETTE.amberBright, 'left', 900);
  // HP
  drawHpBar(ctx, 292, 17, 190, run.hp, run.maxHp, 0);
  text(ctx, 'HP', 162, 28, 15, PALETTE.inkDim, 'left', 800);
  // Gold
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(412, 27, 11, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'G', 412, 28, 13, '#6e4d02', 'center', 900);
  text(ctx, String(run.gold) + ' gold', 430, 28, 19, PALETTE.gold, 'left', 800);
  // Floor
  const floorLabel = run.floor > 0 ? 'FLOOR ' + run.floor + '/15' : 'THE DROWNED SPIRE';
  text(ctx, floorLabel, 640, 20, 21, '#ffffff', 'center', 900);
  if (run.floor > 0) text(ctx, actNameForFloor(run.floor), 640, 42, 13, PALETTE.inkDim, 'center', 700);
  // Deck + buttons
  drawButton(ctx, hits, 872, 9, 128, 36, 'DECK (' + run.deck.length + ')', 'open-deck', null, { size: 16 });
  drawButton(ctx, hits, 1012, 9, 104, 36, app.muted ? 'UNMUTE' : 'MUTE (M)', 'toggle-mute', null, { size: 15 });
  drawButton(ctx, hits, 1128, 9, 128, 36, 'PAUSE (P)', 'toggle-pause', null, { size: 15 });
  // Relic bar
  if (run.relics.length > 0) {
    let x = 22;
    text(ctx, 'RELICS', x, 76, 13, PALETTE.inkDim, 'left', 800);
    x += 58;
    for (const relicId of run.relics) {
      const relic = RELIC_BY_ID[relicId];
      ctx.fillStyle = 'rgba(28,36,64,0.92)';
      ctx.beginPath();
      ctx.arc(x + 17, 76, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 2;
      ctx.stroke();
      drawCardGlyph(ctx, relic.glyph === 'coin' || relic.glyph === 'eye' || relic.glyph === 'stone' ? 'spark' : relic.glyph, x + 17, 76, 11, PALETTE.amberBright);
      hits.push({ x: x, y: 59, w: 34, h: 34, action: 'relic-info', data: relicId });
      x += 42;
    }
    if (app.relicHint) {
      const relic = RELIC_BY_ID[app.relicHint];
      if (relic) text(ctx, relic.name + ' — ' + relic.text, 22, 108, 16, PALETTE.amberBright, 'left', 700);
    }
  }
}

export function enemyPositions(combat) {
  const alive = combat.enemies;
  if (alive.length === 1) return [{ x: 880, baseY: 424 }];
  return [
    { x: 730, baseY: 424 },
    { x: 1030, baseY: 424 },
  ];
}

export function handCardRects(count) {
  const spacing = count <= 5 ? 158 : Math.min(158, 880 / count);
  const totalWidth = spacing * (count - 1) + CARD_SIZE.width;
  const startX = (FIELD.width - totalWidth) / 2;
  const rects = [];
  for (let i = 0; i < count; i += 1) {
    const arc = Math.abs(i - (count - 1) / 2) * 7;
    rects.push({ x: startX + i * spacing, y: 500 + arc, w: CARD_SIZE.width, h: CARD_SIZE.height });
  }
  return rects;
}

function drawPileStack(ctx, hits, x, y, label, count, action) {
  for (let i = 2; i >= 0; i -= 1) {
    ctx.fillStyle = i === 0 ? '#31406e' : '#232c4d';
    roundRect(ctx, x + i * 4, y - i * 4, 74, 104, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x + i * 4, y - i * 4, 74, 104, 9);
    ctx.stroke();
  }
  drawFlameGlyph(ctx, x + 37, y + 40, 20, PALETTE.amber);
  text(ctx, String(count), x + 37, y + 80, 26, '#ffffff', 'center', 900);
  text(ctx, label, x + 37, y + 122, 16, '#ffffff', 'center', 900);
  hits.push({ x: x - 4, y: y - 12, w: 90, h: 142, action, data: null });
}

export function drawCombatScreen(ctx, app, hits) {
  const run = app.run;
  const combat = app.combat;
  drawTowerBackdrop(ctx, app.time, combat.kind === 'boss' ? 'boss' : 'normal');
  if (app.shake > 0) {
    ctx.save();
    ctx.translate((Math.random() - 0.5) * app.shake, (Math.random() - 0.5) * app.shake);
  }
  // Enemies with intent badges.
  const positions = enemyPositions(combat);
  combat.enemies.forEach((enemy, index) => {
    if (enemy.dead) return;
    const pos = positions[index];
    const targeted = app.selectedUid !== null;
    if (targeted) {
      ctx.strokeStyle = 'rgba(242,201,76,' + (0.55 + Math.sin(app.time * 6) * 0.3) + ')';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.baseY - 92 * enemy.scale, 96 * enemy.scale, 116 * enemy.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawEnemyFigure(ctx, enemy, pos.x, pos.baseY, app.time);
    const badgeY = pos.baseY - 232 * enemy.scale;
    // Tall foes (elites, the Fog King) wear crowns and hoods up high, so
    // their intent badge sits beside the head instead of covering it.
    const badgeX = enemy.scale > 1.2 ? pos.x - 185 : pos.x;
    const badgeFinalY = enemy.scale > 1.2 ? Math.max(178, badgeY) : Math.max(118, badgeY);
    drawIntentBadge(ctx, enemy, badgeX, badgeFinalY);
    text(ctx, enemy.name + (enemy.enraged ? ' — ENRAGED' : ''), pos.x, pos.baseY + 24, 19, '#ffffff', 'center', 800);
    drawHpBar(ctx, pos.x, pos.baseY + 38, 190, enemy.hp, enemy.maxHp, enemy.block);
    drawStatusChips(ctx, enemy.status, pos.x, pos.baseY + 70);
    hits.push({ x: pos.x - 105 * enemy.scale, y: pos.baseY - 220 * enemy.scale, w: 210 * enemy.scale, h: 235 * enemy.scale, action: 'enemy', data: index });
  });
  // Lira.
  drawKeeper(ctx, 310, 424, app.time, combat.light);
  text(ctx, 'Lira, Lantern Keeper', 310, 446, 18, '#ffffff', 'center', 800);
  drawHpBar(ctx, 310, 458, 190, run.hp, run.maxHp, combat.playerBlock);
  if (combat.playerBlock > 0) {
    text(ctx, 'BLOCK ' + combat.playerBlock, 450, 469, 16, PALETTE.blockBlue, 'left', 900);
  }
  drawStatusChips(ctx, combat.playerStatus, 310, 484);
  if (app.shake > 0) ctx.restore();
  drawTopHud(ctx, app, hits);
  // Turn + incoming damage warning.
  const incoming = incomingDamage(combat);
  drawPanel(ctx, 468, 66, 344, 44);
  text(ctx, 'TURN ' + combat.turn + (incoming > 0 ? '   ·   INCOMING ' + incoming : '   ·   NO ATTACK INCOMING'),
    640, 89, 19, incoming > 0 ? '#ff9a8a' : PALETTE.healGreen, 'center', 900);
  // Combat log.
  combat.log.slice(-3).forEach((line, i) => {
    text(ctx, line, 22, 138 + i * 22, 15, 'rgba(214,222,238,0.85)', 'left', 600);
  });
  if (app.message) {
    drawPanel(ctx, 340, 428, 600, 40);
    text(ctx, app.message, 640, 449, 18, PALETTE.amberBright, 'center', 800);
  }
  // Ember orb.
  const orbX = 104;
  const orbY = 618;
  const orbGrad = ctx.createRadialGradient(orbX - 14, orbY - 16, 6, orbX, orbY, 58);
  orbGrad.addColorStop(0, '#ffd75e');
  orbGrad.addColorStop(0.55, PALETTE.amber);
  orbGrad.addColorStop(1, '#b3540e');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#7a3d05';
  ctx.stroke();
  drawFlameGlyph(ctx, orbX, orbY - 26, 15, '#fff3d6');
  text(ctx, combat.ember + '/' + combat.maxEmber, orbX, orbY + 12, 34, '#3a1e02', 'center', 900);
  text(ctx, 'EMBER', orbX, orbY + 40, 15, '#3a1e02', 'center', 900);
  // Kindle / Fog / Light meters beside the orb.
  const meters = [
    ['KINDLE ' + combat.kindle + ' — click: +1 Ember', PALETTE.amberBright, 'burn-kindle'],
    ['FOG ' + combat.fog + '/5' + (combat.fog >= 4 ? ' — lock soon!' : ' — locks at 5'), '#aeb8cc', null],
    ['LANTERN LIGHT ' + combat.light + (combat.light >= 5 ? ' — fire +2 dmg!' : '/5'), '#ffd75e', null],
  ];
  meters.forEach((meter, i) => {
    const y = 236 + i * 40;
    ctx.fillStyle = 'rgba(16,20,38,0.92)';
    roundRect(ctx, 16, y, 248, 34, 9);
    ctx.fill();
    ctx.strokeStyle = meter[2] && combat.kindle > 0 ? PALETTE.amberBright : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, 16, y, 248, 34, 9);
    ctx.stroke();
    text(ctx, meter[0], 30, y + 18, 15.5, meter[1], 'left', 800);
    if (meter[2]) hits.push({ x: 16, y, w: 248, h: 34, action: meter[2], data: null });
  });
  // Piles.
  drawPileStack(ctx, hits, 24, 428, 'DRAW', combat.piles.drawPile.length, 'view-draw');
  drawPileStack(ctx, hits, 1172, 428, 'DISCARD', combat.piles.discardPile.length, 'view-discard');
  // End turn.
  drawButton(ctx, hits, 1064, 330, 192, 72, 'END TURN', 'end-turn', null, { primary: true, size: 27 });
  text(ctx, 'Space / E', 1160, 420, 14, PALETTE.inkDim, 'center', 700);
  // Hand of cards.
  const hand = combat.piles.hand;
  const rects = handCardRects(hand.length);
  let hoverIndex = -1;
  rects.forEach((rect, i) => {
    if (app.mouse.x >= rect.x && app.mouse.x <= rect.x + rect.w && app.mouse.y >= rect.y - 30 && app.mouse.y <= rect.y + rect.h) {
      hoverIndex = i;
    }
  });
  if (app.forceHoverIndex !== undefined && app.forceHoverIndex !== null) hoverIndex = app.forceHoverIndex;
  hand.forEach((instance, i) => {
    if (i === hoverIndex) return;
    const rect = rects[i];
    const check = canPlayCard(run, combat, instance);
    drawCard(ctx, rect.x, rect.y, instance, {
      dim: !check.ok,
      locked: combat.lockedUid === instance.uid,
      selected: app.selectedUid === instance.uid,
      cost: effectiveCardCost(run, combat, instance),
    });
    hits.push({ x: rect.x, y: rect.y, w: rect.w, h: rect.h, action: 'hand-card', data: instance.uid });
  });
  if (hoverIndex >= 0 && hand[hoverIndex]) {
    const instance = hand[hoverIndex];
    const rect = rects[hoverIndex];
    const check = canPlayCard(run, combat, instance);
    const scale = 1.14;
    const w = CARD_SIZE.width * scale;
    const h = CARD_SIZE.height * scale;
    drawCard(ctx, rect.x + rect.w / 2 - w / 2, rect.y - 44 - (h - rect.h), instance, {
      scale,
      hover: true,
      dim: !check.ok,
      locked: combat.lockedUid === instance.uid,
      selected: app.selectedUid === instance.uid,
      cost: effectiveCardCost(run, combat, instance),
    });
    hits.push({ x: rect.x, y: rect.y - 44, w: rect.w, h: rect.h + 44, action: 'hand-card', data: instance.uid });
    if (!check.ok) {
      drawPanel(ctx, 440, 428, 400, 38);
      text(ctx, check.reason, 640, 448, 16, '#ffb3a3', 'center', 700);
    }
  }
  if (app.selectedUid !== null) {
    drawPanel(ctx, 415, 120, 450, 42);
    text(ctx, 'Choose a target — click an enemy (Esc to cancel)', 640, 142, 18, PALETTE.amberBright, 'center', 800);
  }
  drawFloaters(ctx, app);
}

export function drawFloaters(ctx, app) {
  for (const floater of app.floaters) {
    const alpha = Math.max(0, 1 - floater.age / floater.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    text(ctx, floater.text, floater.x, floater.y - floater.age * 62, floater.size || 34, floater.color, 'center', 900);
    ctx.restore();
  }
}

function drawNodeGlyph(ctx, type, cx, cy, size, color) {
  if (type === 'combat') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - size, cy + size);
    ctx.lineTo(cx + size, cy - size);
    ctx.moveTo(cx + size, cy + size);
    ctx.lineTo(cx - size, cy - size);
    ctx.stroke();
  } else if (type === 'elite') {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? size * 1.25 : size * 0.55;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (type === 'rest') {
    drawFlameGlyph(ctx, cx, cy, size, color);
  } else if (type === 'treasure') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - size * 1.2);
    ctx.lineTo(cx + size, cy - size * 0.2);
    ctx.lineTo(cx, cy + size * 1.2);
    ctx.lineTo(cx - size, cy - size * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'shop') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, size, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '$', cx, cy + 1, size * 1.5, '#4a3402', 'center', 900);
  } else if (type === 'boss') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - size * 1.2, cy + size * 0.7);
    ctx.lineTo(cx - size * 0.9, cy - size * 0.8);
    ctx.lineTo(cx - size * 0.3, cy - size * 0.1);
    ctx.lineTo(cx, cy - size * 1.1);
    ctx.lineTo(cx + size * 0.3, cy - size * 0.1);
    ctx.lineTo(cx + size * 0.9, cy - size * 0.8);
    ctx.lineTo(cx + size * 1.2, cy + size * 0.7);
    ctx.closePath();
    ctx.fill();
  } else {
    text(ctx, '?', cx, cy + 1, size * 2, color, 'center', 900);
  }
}

export function mapNodePosition(node) {
  const laneX = [470, 640, 810];
  return { x: laneX[node.lane], y: 664 - (node.floor - 1) * 33.5 };
}

export function drawMapScreen(ctx, app, hits) {
  const run = app.run;
  drawTowerBackdrop(ctx, app.time, 'normal');
  drawTopHud(ctx, app, hits);
  text(ctx, 'CHOOSE YOUR PATH', 640, 88, 34, '#ffffff', 'center', 900);
  text(ctx, 'FLOOR ' + Math.max(1, run.floor) + '/15 — climb to the Fog King. Every room ends the run or feeds it.',
    640, 118, 17, PALETTE.inkDim, 'center', 700);
  const reachable = reachableNodes(run.map, run.currentNodeId);
  const reachableIds = {};
  for (const node of reachable) reachableIds[node.id] = true;
  // Paths first.
  for (const row of run.map.floors) {
    for (const node of row) {
      const from = mapNodePosition(node);
      for (const nextId of node.next) {
        let target = null;
        for (const row2 of run.map.floors) {
          for (const candidate of row2) if (candidate.id === nextId) target = candidate;
        }
        if (!target) continue;
        const to = mapNodePosition(target);
        const travelled = node.visited && target.visited;
        const open = node.id === run.currentNodeId || (!run.currentNodeId && node.floor === 1);
        ctx.strokeStyle = travelled ? PALETTE.amber : open && reachableIds[target.id] ? 'rgba(242,201,76,0.85)' : 'rgba(120,132,170,0.35)';
        ctx.lineWidth = travelled || (open && reachableIds[target.id]) ? 4 : 2;
        ctx.setLineDash(travelled || (open && reachableIds[target.id]) ? [] : [5, 6]);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  // Floor labels.
  for (let floor = 1; floor <= 15; floor += 1) {
    const y = 664 - (floor - 1) * 33.5;
    text(ctx, 'F' + floor, 368, y, 15, floor === run.floor ? PALETTE.amberBright : PALETTE.inkDim, 'right', 800);
  }
  // Nodes.
  for (const row of run.map.floors) {
    for (const node of row) {
      const pos = mapNodePosition(node);
      const isCurrent = node.id === run.currentNodeId;
      const isReachable = Boolean(reachableIds[node.id]);
      const r = node.type === 'boss' ? 27 : node.type === 'elite' ? 22 : 19;
      if (isReachable) {
        const pulse = 6 + Math.sin(app.time * 4) * 3;
        ctx.strokeStyle = 'rgba(242,201,76,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = node.visited ? '#8a5a16' : isReachable ? '#31406e' : 'rgba(28,36,64,0.75)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = isCurrent ? 4 : 2.5;
      ctx.strokeStyle = isCurrent ? '#ffffff' : node.type === 'boss' ? PALETTE.emberRed : node.type === 'elite' ? PALETTE.gold : PALETTE.panelEdge;
      ctx.stroke();
      const glyphColor = node.visited || isReachable ? '#ffffff' : 'rgba(214,222,238,0.55)';
      drawNodeGlyph(ctx, node.type, pos.x, pos.y, node.type === 'boss' ? 15 : 10.5, glyphColor);
      if (isReachable || node.type === 'boss' || node.type === 'elite') {
        text(ctx, NODE_TYPES[node.type].label, pos.x + r + 8, pos.y, 14.5,
          isReachable ? PALETTE.amberBright : PALETTE.inkDim, 'left', 800);
      }
      if (isReachable) {
        hits.push({ x: pos.x - r - 6, y: pos.y - r - 6, w: (r + 6) * 2, h: (r + 6) * 2, action: 'map-node', data: node.id });
      }
    }
  }
  // Legend.
  drawPanel(ctx, 952, 150, 300, 330);
  text(ctx, 'ROOMS OF THE TOWER', 1102, 180, 18, PALETTE.amberBright, 'center', 900);
  const legend = [
    ['combat', 'Combat — win a card + gold'],
    ['elite', 'Elite — win a relic'],
    ['rest', 'Rest — heal or upgrade'],
    ['treasure', 'Treasure — a free relic'],
    ['shop', 'Shop — cards, relics, removal'],
    ['event', 'Mystery — a strange choice'],
    ['boss', 'Floor 15 — The Fog King'],
  ];
  legend.forEach((entry, i) => {
    const y = 222 + i * 38;
    drawNodeGlyph(ctx, entry[0], 986, y, 11, '#ffffff');
    text(ctx, entry[1], 1012, y, 15.5, PALETTE.ink, 'left', 600);
  });
  drawPanel(ctx, 28, 150, 300, 210);
  text(ctx, 'LIRA', 178, 180, 18, PALETTE.amberBright, 'center', 900);
  text(ctx, 'HP ' + run.hp + '/' + run.maxHp + '   ·   ' + run.gold + ' gold', 178, 214, 17, '#ffffff', 'center', 700);
  text(ctx, 'Deck: ' + run.deck.length + ' cards   ·   Relics: ' + run.relics.length, 178, 244, 16, PALETTE.ink, 'center', 600);
  wrapText(ctx, 'Click a glowing room to enter it. Your path burns amber behind you.',
    178, 296, 262, 15, PALETTE.inkDim, 21);
  if (app.message) {
    drawPanel(ctx, 390, 676, 500, 36);
    text(ctx, app.message, 640, 695, 16, PALETTE.amberBright, 'center', 700);
  }
}

export function drawRewardScreen(ctx, app, hits) {
  const run = app.run;
  const reward = app.reward;
  drawTowerBackdrop(ctx, app.time, 'normal');
  drawTopHud(ctx, app, hits);
  text(ctx, 'VICTORY!', 640, 118, 52, PALETTE.amberBright, 'center', 900);
  text(ctx, 'Choose a card for your deck  ·  +' + reward.gold + ' gold claimed  ·  Deck: ' + run.deck.length + ' cards',
    640, 162, 21, '#ffffff', 'center', 800);
  if (reward.relicId) {
    const relic = RELIC_BY_ID[reward.relicId];
    text(ctx, 'Relic found: ' + relic.name + ' — ' + relic.text, 640, 196, 18, PALETTE.gold, 'center', 700);
  }
  reward.cards.forEach((instance, i) => {
    const x = 640 + (i - 1) * 250 - CARD_SIZE.width / 2;
    const y = 238;
    const hover = app.mouse.x >= x && app.mouse.x <= x + CARD_SIZE.width && app.mouse.y >= y && app.mouse.y <= y + CARD_SIZE.height;
    drawCard(ctx, x, y - (hover ? 14 : 0), instance, { hover });
    hits.push({ x, y: y - 14, w: CARD_SIZE.width, h: CARD_SIZE.height + 14, action: 'reward-card', data: instance.uid });
    text(ctx, 'Click to take', x + CARD_SIZE.width / 2, y + CARD_SIZE.height + 26, 15, PALETTE.inkDim, 'center', 700);
  });
  drawButton(ctx, hits, 540, 560, 200, 56, 'SKIP CARD', 'reward-skip', null, { size: 20 });
  text(ctx, 'A thin deck draws its best cards more often. Skipping is a real choice.',
    640, 648, 16, PALETTE.inkDim, 'center', 600);
  drawFloaters(ctx, app);
}

export function drawTitleScreen(ctx, app, hits) {
  drawTowerBackdrop(ctx, app.time, 'normal');
  drawKeeper(ctx, 300, 560, app.time, 5);
  text(ctx, 'LENTERA', 760, 150, 92, PALETTE.amberBright, 'center', 900);
  text(ctx, 'MENARA KABUT — THE DROWNED SPIRE', 760, 208, 24, '#ffffff', 'center', 800);
  wrapText(ctx, 'Lira, keeper of the last lantern, climbs a fog-drowned tower of fifteen floors. '
    + 'Every room is a card battle: spend Ember, bank Kindle, read enemy intents, and keep the Lantern Light burning '
    + 'until the Fog King falls and the beacon wakes.',
    760, 262, 640, 19, PALETTE.ink, 27);
  drawButton(ctx, hits, 600, 392, 320, 70, '▶  START THE CLIMB', 'start-run', null, { primary: true, size: 26 });
  drawPanel(ctx, 470, 492, 580, 168);
  text(ctx, 'HOW TO PLAY', 760, 520, 19, PALETTE.amberBright, 'center', 900);
  const lines = [
    'Click a glowing room on the map, then fight with your hand of 5 cards.',
    'Click a card, then click an enemy. Enemy intents show their next move.',
    'Burn Kindle tokens for +1 Ember. Fog locks your priciest card at 5.',
    'Fire cards raise Lantern Light — at 5 they deal +2 damage.',
    'Keys: Space end turn · D deck · K burn Kindle · M mute · P pause',
  ];
  lines.forEach((line, i) => text(ctx, line, 760, 552 + i * 24, 16.5, PALETTE.ink, 'center', 600));
  if (app.best) {
    text(ctx, 'Best climb: floor ' + app.best.floor + '/15' + (app.best.victory ? ' — RUN COMPLETE' : ''),
      760, 692, 17, PALETTE.gold, 'center', 800);
  }
}

export function drawRestScreen(ctx, app, hits) {
  const run = app.run;
  drawTowerBackdrop(ctx, app.time, 'normal');
  drawTopHud(ctx, app, hits);
  drawKeeper(ctx, 300, 520, app.time, 4);
  text(ctx, 'REST SITE', 760, 130, 46, PALETTE.amberBright, 'center', 900);
  wrapText(ctx, 'A dry landing above the fog. Lira trims the wick, breathes, and decides how to spend the quiet.',
    760, 182, 560, 19, PALETTE.ink, 26);
  if (app.rest.done) {
    text(ctx, app.rest.done, 760, 280, 22, PALETTE.healGreen, 'center', 800);
    drawButton(ctx, hits, 620, 340, 280, 62, 'BACK TO MAP', 'to-map', null, { primary: true, size: 22 });
    return;
  }
  const healAmount = Math.round(run.maxHp * 0.3);
  drawButton(ctx, hits, 470, 250, 580, 66, 'REST — heal ' + healAmount + ' HP (' + run.hp + '/' + run.maxHp + ')',
    'rest-heal', null, { size: 21 });
  text(ctx, 'OR UPGRADE ONE CARD:', 760, 356, 18, PALETTE.inkDim, 'center', 800);
  const upgradeable = run.deck.filter((card) => !card.upgraded).slice(0, 5);
  upgradeable.forEach((instance, i) => {
    const x = 760 + (i - (upgradeable.length - 1) / 2) * 190 - 75;
    drawCard(ctx, x, 386, instance, { scale: 1 });
    hits.push({ x, y: 386, w: CARD_SIZE.width, h: CARD_SIZE.height, action: 'rest-upgrade', data: instance.uid });
  });
  if (upgradeable.length === 0) text(ctx, 'Every card already shines at its brightest.', 760, 460, 18, PALETTE.ink, 'center', 700);
}

export function drawShopScreen(ctx, app, hits) {
  const run = app.run;
  const shop = app.shop;
  drawTowerBackdrop(ctx, app.time, 'normal');
  drawTopHud(ctx, app, hits);
  text(ctx, 'THE MOTH MARKET', 640, 104, 42, PALETTE.amberBright, 'center', 900);
  text(ctx, '"Cards for the keeper! Slightly damp, mostly honest."   ·   You have ' + run.gold + ' gold',
    640, 144, 19, '#ffffff', 'center', 700);
  shop.cards.forEach((offer, i) => {
    const x = 250 + i * 250 - CARD_SIZE.width / 2;
    const y = 190;
    if (offer.sold) {
      drawPanel(ctx, x, y, CARD_SIZE.width, CARD_SIZE.height);
      text(ctx, 'SOLD', x + CARD_SIZE.width / 2, y + 105, 26, PALETTE.inkDim, 'center', 900);
    } else {
      drawCard(ctx, x, y, offer.instance, { dim: run.gold < offer.price });
      drawButton(ctx, hits, x + 5, y + CARD_SIZE.height + 14, CARD_SIZE.width - 10, 44,
        'BUY · ' + offer.price + 'g', 'shop-buy-card', i, { size: 18, primary: run.gold >= offer.price });
    }
  });
  // Relic + removal column.
  drawPanel(ctx, 930, 190, 300, 300);
  text(ctx, 'ALSO FOR SALE', 1080, 222, 18, PALETTE.amberBright, 'center', 900);
  if (shop.relic && !shop.relic.sold) {
    const relic = RELIC_BY_ID[shop.relic.relicId];
    text(ctx, relic.name, 1080, 262, 21, '#ffffff', 'center', 800);
    wrapText(ctx, relic.text, 1080, 296, 262, 16, PALETTE.ink, 22);
    drawButton(ctx, hits, 980, 344, 200, 48, 'BUY RELIC · ' + shop.relic.price + 'g', 'shop-buy-relic', null,
      { size: 17, primary: run.gold >= shop.relic.price });
  } else {
    text(ctx, 'No relic on the shelf.', 1080, 280, 17, PALETTE.inkDim, 'center', 600);
  }
  if (!shop.removeUsed) {
    drawButton(ctx, hits, 955, 416, 250, 52, 'REMOVE A CARD · ' + shop.removePrice + 'g', 'shop-remove', null,
      { size: 16, primary: run.gold >= shop.removePrice });
  } else {
    text(ctx, 'Card removal used.', 1080, 442, 16, PALETTE.inkDim, 'center', 600);
  }
  if (app.message) text(ctx, app.message, 640, 548, 18, PALETTE.amberBright, 'center', 800);
  drawButton(ctx, hits, 520, 592, 240, 58, 'LEAVE SHOP', 'to-map', null, { primary: true, size: 21 });
}

export function drawEventScreen(ctx, app, hits) {
  drawTowerBackdrop(ctx, app.time, 'normal');
  drawTopHud(ctx, app, hits);
  const event = app.eventState.event;
  drawPanel(ctx, 290, 130, 700, 440);
  text(ctx, event.title.toUpperCase(), 640, 190, 38, PALETTE.amberBright, 'center', 900);
  wrapText(ctx, event.body, 640, 252, 600, 20, PALETTE.ink, 29);
  if (app.eventState.result) {
    wrapText(ctx, app.eventState.result, 640, 372, 600, 21, PALETTE.healGreen, 29);
    drawButton(ctx, hits, 500, 462, 280, 60, 'BACK TO MAP', 'to-map', null, { primary: true, size: 22 });
    return;
  }
  event.choices.forEach((choice, i) => {
    const affordable = app.run.gold >= choice.cost;
    drawButton(ctx, hits, 370, 356 + i * 84, 540, 64, choice.label, 'event-choice', i,
      { size: 19, primary: affordable });
  });
}

export function drawTreasureScreen(ctx, app, hits) {
  drawTowerBackdrop(ctx, app.time, 'normal');
  drawTopHud(ctx, app, hits);
  text(ctx, 'TREASURE', 640, 140, 48, PALETTE.amberBright, 'center', 900);
  // A brass chest in the fog.
  ctx.fillStyle = '#6e5220';
  roundRect(ctx, 540, 300, 200, 120, 14);
  ctx.fill();
  ctx.fillStyle = '#8a6a2f';
  roundRect(ctx, 540, 262, 200, 58, 24);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, 622, 300, 36, 52, 8);
  ctx.fill();
  const glow = ctx.createRadialGradient(640, 300, 10, 640, 300, 260);
  glow.addColorStop(0, 'rgba(255,215,94,0.45)');
  glow.addColorStop(1, 'rgba(255,215,94,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(380, 40, 520, 520);
  if (app.treasureRelic) {
    const relic = RELIC_BY_ID[app.treasureRelic];
    text(ctx, 'You found: ' + relic.name, 640, 478, 28, '#ffffff', 'center', 900);
    text(ctx, relic.text, 640, 516, 19, PALETTE.ink, 'center', 700);
  } else {
    text(ctx, 'The chest holds only damp gold: +40.', 640, 478, 24, '#ffffff', 'center', 800);
  }
  drawButton(ctx, hits, 500, 560, 280, 62, 'TAKE IT — TO MAP', 'to-map', null, { primary: true, size: 21 });
}

export function drawEndScreen(ctx, app, hits, victory) {
  const run = app.run;
  drawTowerBackdrop(ctx, app.time, victory ? 'normal' : 'boss');
  if (victory) {
    // The beacon wakes: a great beam over the tower.
    const beam = ctx.createLinearGradient(640, 90, 640, 560);
    beam.addColorStop(0, 'rgba(255,225,140,0.75)');
    beam.addColorStop(1, 'rgba(255,225,140,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(610, 96);
    ctx.lineTo(670, 96);
    ctx.lineTo(860, 560);
    ctx.lineTo(420, 560);
    ctx.closePath();
    ctx.fill();
    drawKeeper(ctx, 640, 560, app.time, 9);
    text(ctx, 'RUN COMPLETE', 640, 130, 64, PALETTE.amberBright, 'center', 900);
    text(ctx, 'The Fog King is ash. The beacon burns again.', 640, 182, 24, '#ffffff', 'center', 800);
  } else {
    text(ctx, 'THE FOG TAKES LIRA', 640, 150, 56, '#ff9a8a', 'center', 900);
    text(ctx, 'Her lantern gutters out on floor ' + run.floor + ' of 15. The tower keeps its secret — this time.',
      640, 202, 21, '#ffffff', 'center', 700);
  }
  drawPanel(ctx, 390, 238, 500, 240);
  const rows = [
    ['Floor reached', run.floor + ' / 15'],
    ['Combats won', String(run.stats.combatsWon)],
    ['Elites defeated', String(run.stats.elitesWon)],
    ['Cards in deck', String(run.deck.length)],
    ['Relics carried', String(run.relics.length)],
    ['Gold earned', String(run.stats.goldEarned)],
    ['Turns taken', String(run.stats.turnsTaken)],
  ];
  rows.forEach((row, i) => {
    const y = 272 + i * 30;
    text(ctx, row[0], 440, y, 18, PALETTE.inkDim, 'left', 600);
    text(ctx, row[1], 840, y, 19, '#ffffff', 'right', 800);
  });
  drawButton(ctx, hits, 480, 520, 320, 68, '▶  NEW RUN', 'start-run', null, { primary: true, size: 26 });
}

export function drawDeckOverlay(ctx, app, hits) {
  ctx.fillStyle = 'rgba(6,8,16,0.86)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const view = app.deckView;
  text(ctx, view.title + ' (' + view.cards.length + ')', 640, 52, 32, PALETTE.amberBright, 'center', 900);
  const scale = 0.62;
  const w = CARD_SIZE.width * scale;
  const h = CARD_SIZE.height * scale;
  const cols = 8;
  view.cards.slice(0, 32).forEach((instance, i) => {
    const x = 92 + (i % cols) * (w + 22);
    const y = 92 + Math.floor(i / cols) * (h + 20);
    drawCard(ctx, x, y, instance, { scale });
    if (view.pickAction) {
      hits.push({ x, y, w, h, action: view.pickAction, data: instance.uid });
    }
  });
  if (view.cards.length > 32) {
    text(ctx, '…and ' + (view.cards.length - 32) + ' more', 640, 668, 17, PALETTE.inkDim, 'center', 700);
  }
  if (view.hint) text(ctx, view.hint, 640, 640, 18, PALETTE.amberBright, 'center', 800);
  drawButton(ctx, hits, 1080, 24, 160, 48, 'CLOSE (Esc)', 'close-overlay', null, { size: 17 });
}

export function drawPauseOverlay(ctx, app, hits) {
  ctx.fillStyle = 'rgba(6,8,16,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawPanel(ctx, 440, 190, 400, 330);
  text(ctx, 'PAUSED', 640, 248, 42, PALETTE.amberBright, 'center', 900);
  text(ctx, 'The fog waits. It is patient.', 640, 292, 18, PALETTE.ink, 'center', 600);
  drawButton(ctx, hits, 510, 330, 260, 56, 'RESUME', 'toggle-pause', null, { primary: true, size: 21 });
  drawButton(ctx, hits, 510, 402, 260, 56, app.muted ? 'UNMUTE (M)' : 'MUTE (M)', 'toggle-mute', null, { size: 19 });
  drawButton(ctx, hits, 510, 474, 260, 56, 'ABANDON RUN', 'abandon-run', null, { size: 19 });
}

export function renderApp(ctx, app) {
  const hits = [];
  if (app.screen === 'title') drawTitleScreen(ctx, app, hits);
  else if (app.screen === 'map') drawMapScreen(ctx, app, hits);
  else if (app.screen === 'combat') drawCombatScreen(ctx, app, hits);
  else if (app.screen === 'reward') drawRewardScreen(ctx, app, hits);
  else if (app.screen === 'rest') drawRestScreen(ctx, app, hits);
  else if (app.screen === 'shop') drawShopScreen(ctx, app, hits);
  else if (app.screen === 'event') drawEventScreen(ctx, app, hits);
  else if (app.screen === 'treasure') drawTreasureScreen(ctx, app, hits);
  else if (app.screen === 'victory') drawEndScreen(ctx, app, hits, true);
  else if (app.screen === 'gameover') drawEndScreen(ctx, app, hits, false);
  if (app.overlay === 'deck' && app.deckView) drawDeckOverlay(ctx, app, hits);
  if (app.overlay === 'pause') drawPauseOverlay(ctx, app, hits);
  return hits;
}
