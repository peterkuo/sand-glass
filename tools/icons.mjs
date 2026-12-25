// Original minimalist hourglass icon generator (zero external dependencies).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return Math.round(a + (b - a) * k);
}

function blend(dst, src, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [mix(dst[0], src[0], a), mix(dst[1], src[1], a), mix(dst[2], src[2], a)];
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Normalized hourglass half-width profile for v in [-1, 1]
function bulbHalfWidth(v) {
  const av = Math.abs(v);
  if (av > 1) return 0;
  // Smooth waist transitioning to rounded broad bulbs
  const t = Math.pow(av, 0.78);
  return 0.055 + 0.345 * (0.5 - 0.5 * Math.cos(Math.PI * t));
}

function renderPixel(u, v) {
  // Subtle rounded vignette on warm architectural charcoal background
  const distCorner = Math.hypot(u * 0.7, v * 0.7);
  let col = blend([47, 43, 38], [33, 30, 27], smoothstep(0.15, 0.95, distCorner));

  // Scale into hourglass coordinates (-1..1 vertically inside frame)
  const py = v / 0.68;
  const px = u / 0.68;
  const capHalfW = 0.455;
  const capH = 0.085;
  const innerGlass = bulbHalfWidth(py);

  // Subtle ambient warm glow inside bulbs
  if (Math.abs(py) < 0.985 && Math.abs(px) < innerGlass) {
    const radial = Math.abs(px) / Math.max(innerGlass, 0.001);
    const glassGlow = (1 - radial * radial) * 0.14;
    col = blend(col, [238, 232, 220], glassGlow);
  }

  // Upper sand (partially drained funnel)
  if (py < -0.02 && py > -0.78) {
    const surfaceY = -0.72 + Math.abs(px) * 0.28;
    const sandInTop = smoothstep(surfaceY - 0.015, surfaceY + 0.015, py);
    const edge = smoothstep(innerGlass - 0.01, innerGlass - 0.04, Math.abs(px));
    if (sandInTop * edge > 0.001) {
      const shade = 0.85 + 0.15 * (1 - Math.abs(px) / Math.max(innerGlass, 0.01));
      const grain = Math.sin(px * 95 + py * 130) * 8;
      const sc = [
        Math.min(255, Math.max(0, 206 * shade + grain)),
        Math.min(255, Math.max(0, 165 * shade + grain * 0.8)),
        Math.min(255, Math.max(0, 96 * shade + grain * 0.4))
      ];
      col = blend(col, sc, sandInTop * edge);
    }
  }

  // Thin falling sand stream
  if (py >= -0.18 && py <= 0.62) {
    const stream = (1 - smoothstep(0.012, 0.032, Math.abs(px))) * 0.92;
    if (stream > 0.001) col = blend(col, [224, 189, 124], stream);
  }

  // Lower sand cone
  if (py > 0.46 && py < 0.985) {
    const coneY = 0.56 + Math.abs(px) * 0.68;
    const sandInBot = smoothstep(coneY - 0.015, coneY + 0.015, py);
    const edge = smoothstep(innerGlass - 0.01, innerGlass - 0.04, Math.abs(px));
    if (sandInBot * edge > 0.001) {
      const slopeShade = 1 - Math.max(0, px) * 0.25;
      const grain = Math.cos(px * 105 - py * 140) * 7;
      const sc = [
        Math.min(255, Math.max(0, 202 * slopeShade + grain)),
        Math.min(255, Math.max(0, 160 * slopeShade + grain * 0.8)),
        Math.min(255, Math.max(0, 92 * slopeShade + grain * 0.4))
      ];
      col = blend(col, sc, sandInBot * edge);
    }
  }

  // Crisp borosilicate glass wall stroke
  if (Math.abs(py) <= 1.0) {
    const dWall = Math.abs(Math.abs(px) - innerGlass);
    const wall = 1 - smoothstep(0.018, 0.044, dWall);
    if (wall > 0.001) {
      const sideHi = px < 0 ? 0.92 : 0.68;
      col = blend(col, [242, 238, 230], wall * sideHi);
    }
    // Delicate left specular streak
    const specX = -innerGlass * 0.72;
    if (Math.abs(py) > 0.18 && Math.abs(py) < 0.82 && Math.abs(px - specX) < 0.04) {
      const spec = (1 - smoothstep(0.008, 0.036, Math.abs(px - specX))) * 0.35;
      col = blend(col, [255, 253, 248], spec);
    }
  }

  // Top & bottom minimalist turned caps
  for (const sign of [-1, 1]) {
    const cy = sign * (1.0 + capH * 0.42);
    const dy = Math.abs(py - cy) - capH * 0.48;
    const dx = Math.abs(px) - capHalfW;
    const r = 0.04;
    const sdf = Math.hypot(Math.max(dx + r, 0), Math.max(dy + r, 0)) + Math.min(Math.max(dx + r, dy + r), 0) - r;
    const cap = 1 - smoothstep(-0.008, 0.012, sdf);
    if (cap > 0.001) {
      const capShade = smoothstep(-capH * 0.5, capH * 0.5, py - cy);
      const capCol = [mix(239, 210, capShade), mix(234, 202, capShade), mix(223, 187, capShade)];
      col = blend(col, capCol, cap);
    }
  }

  return col;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const rowOffset = y * (n * 3 + 1);
    data[rowOffset] = 0;
    const v = ((y + 0.5) / n) * 2 - 1;
    for (let x = 0; x < n; x++) {
      const u = ((x + 0.5) / n) * 2 - 1;
      const [r, g, b] = renderPixel(u, v);
      const idx = rowOffset + 1 + x * 3;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
