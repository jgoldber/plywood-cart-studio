import { formatInches, getDerivedDims, getVariantParts } from '../data/cartSpec.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

function addHatchPattern(svg, id) {
  const defs = el('defs');
  const pat = el('pattern', {
    id,
    width: 8,
    height: 8,
    patternUnits: 'userSpaceOnUse',
    patternTransform: 'rotate(45)',
  });
  pat.appendChild(el('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: '#8D8476', 'stroke-width': 1.3, 'stroke-opacity': 0.35 }));
  defs.appendChild(pat);
  svg.appendChild(defs);
  return `url(#${id})`;
}

function drawDim(svg, x1, y1, x2, y2, ox, oy, label, variant = 'dark') {
  const stroke = variant === 'accent' ? '#B84A24' : variant === 'pocket' ? '#22577A' : '#3A342C';
  const witness = variant === 'accent' ? '#C97B5E' : variant === 'pocket' ? '#5E88A3' : '#8D8476';
  const pillFill = variant === 'accent' ? '#B84A24' : variant === 'pocket' ? '#22577A' : '#FCFBF7';
  const textFill = variant === 'dark' ? '#1D1A16' : '#FFFFFF';

  const len = Math.hypot(ox, oy) || 1;
  const ux = ox / len;
  const uy = oy / len;

  const px1 = x1 + ox;
  const py1 = y1 + oy;
  const px2 = x2 + ox;
  const py2 = y2 + oy;

  // Extension witness lines with 4px stand-off and 5px overshoot
  svg.appendChild(el('line', { x1: x1 + ux * 4, y1: y1 + uy * 4, x2: px1 + ux * 5, y2: py1 + uy * 5, stroke: witness, 'stroke-width': 0.9 }));
  svg.appendChild(el('line', { x1: x2 + ux * 4, y1: y2 + uy * 4, x2: px2 + ux * 5, y2: py2 + uy * 5, stroke: witness, 'stroke-width': 0.9 }));
  svg.appendChild(el('line', { x1: px1, y1: py1, x2: px2, y2: py2, stroke, 'stroke-width': 1.15 }));

  // Architectural 45-degree ticks
  const dx = px2 - px1;
  const dy = py2 - py1;
  const dLen = Math.hypot(dx, dy) || 1;
  const tx = (dx / dLen + ux) * 3.5;
  const ty = (dy / dLen + uy) * 3.5;
  svg.appendChild(el('line', { x1: px1 - tx, y1: py1 - ty, x2: px1 + tx, y2: py1 + ty, stroke, 'stroke-width': 1.25 }));
  svg.appendChild(el('line', { x1: px2 - tx, y1: py2 - ty, x2: px2 + tx, y2: py2 + ty, stroke, 'stroke-width': 1.25 }));

  const mx = (px1 + px2) / 2;
  const my = (py1 + py2) / 2;
  const pillW = Math.max(38, label.length * 6.8 + 12);
  svg.appendChild(
    el('rect', {
      x: mx - pillW / 2,
      y: my - 8,
      width: pillW,
      height: 16,
      rx: 3,
      fill: pillFill,
      stroke: variant === 'dark' ? '#DDD6C7' : 'none',
      'stroke-width': 0.8,
    })
  );
  svg.appendChild(
    el(
      'text',
      {
        x: mx,
        y: my + 3.5,
        'text-anchor': 'middle',
        fill: textFill,
        'font-size': 10.5,
        'font-weight': 600,
        'font-family': 'JetBrains Mono, monospace',
      },
      label
    )
  );
}

function drawDiagonalCheck(svg, x1, y1, x2, y2, label) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const angleDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  // Offset slightly perpendicular (above/right of the cut line)
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dLen = Math.hypot(dx, dy) || 1;
  const nx = dy / dLen;
  const ny = -dx / dLen;
  const cx = mx + nx * 13;
  const cy = my + ny * 13;

  const g = el('g', { transform: `rotate(${angleDeg.toFixed(1)} ${cx} ${cy})` });
  const pw = Math.max(66, label.length * 6.6 + 14);
  g.appendChild(el('rect', { x: cx - pw / 2, y: cy - 8, width: pw, height: 16, rx: 3, fill: '#B84A24' }));
  g.appendChild(
    el(
      'text',
      {
        x: cx,
        y: cy + 3.5,
        'text-anchor': 'middle',
        fill: '#FFFFFF',
        'font-size': 10,
        'font-weight': 600,
        'font-family': 'JetBrains Mono, monospace',
      },
      label
    )
  );
  svg.appendChild(g);
}

function drawMarkPin(svg, cx, cy, num, labelText = '', dx = 0, dy = -14) {
  const g = el('g');
  g.appendChild(el('circle', { cx, cy, r: 7.5, fill: '#B84A24', stroke: '#FCFBF7', 'stroke-width': 1.4 }));
  g.appendChild(
    el(
      'text',
      {
        x: cx,
        y: cy + 3.5,
        'text-anchor': 'middle',
        fill: '#FFFFFF',
        'font-size': 9.5,
        'font-weight': 700,
        'font-family': 'JetBrains Mono, monospace',
      },
      String(num)
    )
  );
  if (labelText) {
    g.appendChild(
      el(
        'text',
        {
          x: cx + dx,
          y: cy + dy,
          'text-anchor': dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle',
          fill: '#1D1A16',
          'font-size': 9.5,
          'font-weight': 600,
          'font-family': 'JetBrains Mono, monospace',
        },
        labelText
      )
    );
  }
  svg.appendChild(g);
}

function drawAngleArc(svg, vx, vy, r, deg, label) {
  const rad = (deg * Math.PI) / 180;
  const ex = vx - Math.cos(rad) * r;
  const ey = vy - Math.sin(rad) * r;
  // Horizontal reference baseline inside the triangle
  svg.appendChild(el('line', { x1: vx - r - 12, y1: vy, x2: vx, y2: vy, stroke: '#8D8476', 'stroke-width': 0.9, 'stroke-dasharray': '3 2' }));
  svg.appendChild(
    el('path', {
      d: `M ${vx - r} ${vy} A ${r} ${r} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      fill: 'none',
      stroke: '#B84A24',
      'stroke-width': 1.2,
    })
  );
  svg.appendChild(
    el(
      'text',
      {
        x: vx - r - 6,
        y: vy - 6,
        'text-anchor': 'end',
        fill: '#B84A24',
        'font-size': 10,
        'font-weight': 600,
        'font-family': 'JetBrains Mono, monospace',
      },
      label
    )
  );
}

export function drawPocketSymbol(svg, cx, cy, dir) {
  const angle = dir === 'up' ? -90 : dir === 'down' ? 90 : dir === 'left' ? 180 : 0;
  const g = el('g', { transform: `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${angle})` });
  // Teardrop + tiny tip pointing along +X (which rotates to `dir`)
  g.appendChild(
    el('path', {
      d: 'M -6,-3.2 A 3.2,3.2 0 1,0 -6,3.2 L 3.5,2.2 L 7.5,0 L 3.5,-2.2 Z',
      fill: '#22577A',
      stroke: '#FCFBF7',
      'stroke-width': 0.9,
    })
  );
  g.appendChild(el('circle', { cx: -3.2, cy: 0, r: 1.2, fill: '#FCFBF7' }));
  svg.appendChild(g);
}

export class AngleGuides {
  constructor(container, onSelectPart) {
    this.container = container;
    this.onSelectPart = onSelectPart;
    this.variantId = 'deep';
    this.plyThickness = 0.75;
    this.selectedPartId = null;
    this.plateMap = new Map();
    this.render();
  }

  setVariant(variantId) {
    this.variantId = variantId;
    this.selectedPartId = null;
    this.render();
  }

  setThickness(t) {
    this.plyThickness = t;
    this.render();
    this.setSelectedPart(this.selectedPartId);
  }

  setSelectedPart(partId) {
    this.selectedPartId = partId;
    for (const [ids, card] of this.plateMap.entries()) {
      card.classList.toggle('selected', ids.includes(partId));
    }
  }

  render() {
    this.container.innerHTML = '';
    this.plateMap.clear();
    const parts = getVariantParts(this.variantId, this.plyThickness);
    const dims = getDerivedDims(this.plyThickness, this.variantId);

    const plates = this.variantId === 'deep'
      ? [
          this._buildSingleBlankPlate({
            partIds: ['v2-side-left', 'v2-side-right'],
            isWide: true,
            parts,
            title: 'Boards B1 & B2 (48" × 23") — Clamp & Gang-Cut Outer Walls (2×)',
            blankW: 27.0,
            blankH: 23.0,
            topFlat: 7.0,
            frontH: 9.5,
            color: '#3B6E8C',
            faceNote: '2× stacked blanks · 0 pocket holes · screw upward from under deck (3", 9.5", 16.5", 24")',
            calloutColor: '#59534A',
            steps: [
              'Crosscut two 27.0" × 23.0" blanks (one from Board B1, one from Board B2) using their factory 23" width with zero rip cuts.',
              'Stack both blanks dead-flush on all 4 edges (1-1/2" total thickness) and clamp firmly outside the dashed cut line.',
              'Mark 1 at 7" along top and 2 at 9-1/2" up front, tape-check 24-1/8" diagonal, clamp straightedge, and gang-cut both walls in one pass.',
              'Attach to Deck (0 Pocket Holes): Glue onto outer deck edges and drive 4 countersunk #8 × 1-5/8" screws upward through the open deck perimeter at 3", 9.5", 16.5", 24".',
            ],
          }),
          this._buildSingleBlankPlate({
            partId: 'v2-div-a',
            parts,
            title: 'Board A — Divider A (23" Tall)',
            blankW: dims.innerD,
            blankH: 23.0,
            topFlat: 6.25,
            frontH: 9.5,
            color: '#C98A3E',
            faceNote: 'Flip cutout over · drill 7 pocket holes on Left (Lane 1) face',
            steps: [
              `Cut a 23" × ${formatInches(dims.innerD)} blank from Board A right of the Deck (x: 23-1/8" to 46-1/8", rotated 90°).`,
              'Mark 1 at 6-1/4" along top edge; mark 2 at 9-1/2" up from bottom-right corner.',
              `Tape-check diagonal (${formatInches(Math.hypot(dims.innerD - 6.25, 13.5))}), clamp straightedge, saw off hatched waste, then flip piece over and drill 7 pocket holes on Left face.`,
            ],
          }),
          this._buildSingleBlankPlate({
            partId: 'v2-div-b',
            parts,
            title: 'Board E — Divider B (14" Stepped)',
            blankW: dims.innerD,
            blankH: 14.0,
            topFlat: 12.75,
            frontH: 9.5,
            color: '#6E567F',
            faceNote: 'Flip cutout over · drill 6 pocket holes on Left (Lane 2) face',
            steps: [
              `Crosscut blank to ${formatInches(dims.innerD)} wide × 14" tall from Board E left end.`,
              'Mark 1 at 12-3/4" along top edge; mark 2 at 9-1/2" up from bottom-right corner.',
              `Tape-check diagonal (${formatInches(Math.hypot(dims.innerD - 12.75, 4.5))}), clamp straightedge, saw off hatched waste, then flip piece over and drill 6 pocket holes on Left face.`,
            ],
          }),
        ]
      : [
          this._buildBoardAPlate({
            partIds: ['side-left', 'side-right'],
            parts,
            title: 'Board A (48" × 33") — Outer Sloped Sides (2×)',
            depth: 27.0,
            backH: 32.0,
            frontH: 10.0,
            topFlat: 5.0,
            diagGap: '4.95"',
            color: '#C98A3E',
          }),
          this._buildSingleBlankPlate({
            partId: 'center-divider',
            parts,
            title: 'Board B2 — Center Half-Divider (45°)',
            blankW: 11.0,
            blankH: 21.0,
            topFlat: 0,
            frontH: 10.0,
            color: '#4A7C59',
            faceNote: 'Drill 4 pocket holes on Right (+X) face',
            steps: [
              'Rip the right remainder of Board B2 into an 11" wide × 21" tall squared blank.',
              'Mark 1 at the top-left corner (0", 21"); mark 2 at 10" up the right edge.',
              'Tape-check diagonal (15-9/16" at 45°), cut off the 11" × 11" waste triangle, then drill 4 pocket holes.',
            ],
          }),
        ];

    for (const plate of plates) {
      this.container.appendChild(plate);
    }
  }

  _buildBoardAPlate({ partIds, parts, title, depth, backH, frontH, topFlat, diagGap, color }) {
    const p1 = parts.find((p) => p.id === partIds[0]);
    const p2 = parts.find((p) => p.id === partIds[1]);
    const run = depth - topFlat;
    const drop = backH - frontH;
    const deg = ((Math.atan2(drop, run) * 180) / Math.PI).toFixed(1);
    const diagStr = formatInches(Math.hypot(run, drop));

    const card = document.createElement('article');
    card.className = 'angle-plate wide';
    card.innerHTML = `
      <div class="angle-plate-head">
        <div class="board-title">
          <span class="board-dot" style="background:${color}"></span>
          <span>${title}</span>
        </div>
        <div class="angle-specs-bar mono">
          <span>Slope: ${deg}&deg;</span>
          <span>Run &times; Drop: ${run}&Prime; &times; ${drop}&Prime;</span>
          <span>Diag Check: ${diagStr}</span>
        </div>
      </div>
    `;

    const scale = 11.2;
    const padL = 56;
    const padR = 56;
    const padT = 44;
    const padB = 46;
    const bw = 48 * scale;
    const bh = 33 * scale;
    const svgW = bw + padL + padR;
    const svgH = bh + padT + padB;

    const svg = el('svg', { class: 'board-svg', viewBox: `0 0 ${svgW} ${svgH}`, role: 'img', 'aria-label': title });
    const hatchFill = addHatchPattern(svg, `hatch-a-${this.variantId}`);
    const toX = (x) => padL + x * scale;
    const toY = (y) => padT + (33 - y) * scale;

    // Sheet background + hatched waste across whole board (parts sit on top)
    svg.appendChild(el('rect', { x: padL, y: padT, width: bw, height: bh, fill: '#F5F1E8', stroke: '#8D8476', 'stroke-width': 1.4 }));
    svg.appendChild(el('rect', { x: padL, y: padT, width: bw, height: bh, fill: hatchFill }));

    // Side #1 (bottom-left)
    const s1Pts = [[0, 0], [depth, 0], [depth, frontH], [topFlat, backH], [0, backH]];
    svg.appendChild(
      el('polygon', {
        points: s1Pts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' '),
        fill: '#FCFBF7',
        stroke: '#1D1A16',
        'stroke-width': 1.5,
      })
    );
    svg.appendChild(
      el('polygon', {
        points: s1Pts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' '),
        fill: color,
        'fill-opacity': 0.24,
      })
    );

    // Side #2 (top-right rotated 180 deg)
    const s2Pts = [[48, 33], [48 - depth, 33], [48 - depth, 33 - frontH], [48 - topFlat, 33 - backH], [48, 33 - backH]];
    svg.appendChild(
      el('polygon', {
        points: s2Pts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' '),
        fill: '#FCFBF7',
        stroke: '#1D1A16',
        'stroke-width': 1.5,
      })
    );
    svg.appendChild(
      el('polygon', {
        points: s2Pts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' '),
        fill: color,
        'fill-opacity': 0.16,
      })
    );

    // Dashed saw-cut lines on both sloped edges & vertical rips
    svg.appendChild(el('line', { x1: toX(topFlat), y1: toY(backH), x2: toX(depth), y2: toY(frontH), stroke: '#B84A24', 'stroke-width': 2.2, 'stroke-dasharray': '7 4' }));
    svg.appendChild(el('line', { x1: toX(48 - topFlat), y1: toY(33 - backH), x2: toX(48 - depth), y2: toY(33 - frontH), stroke: '#B84A24', 'stroke-width': 2.2, 'stroke-dasharray': '7 4' }));

    // Angle arc on Side #1 at front vertex (depth, frontH)
    drawAngleArc(svg, toX(depth), toY(frontH), 26, Number(deg), `${deg}°`);

    // Side #1 Dimension Lines
    drawDim(svg, toX(0), toY(0), toX(depth), toY(0), 0, 24, `${depth.toFixed(1)}"`);
    drawDim(svg, toX(0), toY(0), toX(0), toY(backH), -24, 0, `${backH.toFixed(1)}"`);
    drawDim(svg, toX(0), toY(backH), toX(topFlat), toY(backH), 0, -16, `${topFlat}" flat`);
    drawDim(svg, toX(depth), toY(0), toX(depth), toY(frontH), 18, 0, `${frontH}"`);
    drawDiagonalCheck(svg, toX(topFlat), toY(backH), toX(depth), toY(frontH), `Check ${diagStr}`);

    // Side #2 Dimension Lines (from top-right factory corner)
    drawDim(svg, toX(48 - depth), toY(33), toX(48), toY(33), 0, -24, `${depth.toFixed(1)}"`);
    drawDim(svg, toX(48), toY(33 - backH), toX(48), toY(33), 24, 0, `${backH.toFixed(1)}"`);
    drawDim(svg, toX(48 - topFlat), toY(33 - backH), toX(48), toY(33 - backH), 0, 16, `${topFlat}" flat`);
    drawDim(svg, toX(48 - depth), toY(33 - frontH), toX(48 - depth), toY(33), -18, 0, `${frontH}"`);

    // Center waste gap label
    svg.appendChild(
      el(
        'text',
        {
          x: toX(24),
          y: toY(16.5),
          'text-anchor': 'middle',
          fill: '#59534A',
          'font-size': 10.5,
          'font-weight': 600,
          'font-family': 'JetBrains Mono, monospace',
        },
        `${diagGap} waste gap`
      )
    );

    // Pencil Mark Pins 1-4
    drawMarkPin(svg, toX(topFlat), toY(backH), 1, `(${topFlat}", ${backH}")`, 10, -4);
    drawMarkPin(svg, toX(depth), toY(frontH), 2, `(${depth}", ${frontH}")`, 10, -4);
    drawMarkPin(svg, toX(48 - topFlat), toY(33 - backH), 3, `${topFlat}" in`, -10, 14);
    drawMarkPin(svg, toX(48 - depth), toY(33 - frontH), 4, `${frontH}" down`, -10, 14);

    // Pocket hole teardrops on both Sides
    if (p1) p1.pocketHoles.forEach((h) => drawPocketSymbol(svg, toX(h.bx), toY(h.by), h.dir));
    if (p2) p2.pocketHoles.forEach((h) => drawPocketSymbol(svg, toX(h.bx), toY(h.by), h.dir));

    // Fastener callout along Side #1 & Side #2 bottom edges
    svg.appendChild(
      el(
        'text',
        {
          x: toX(13.5),
          y: toY(3.4),
          'text-anchor': 'middle',
          fill: '#59534A',
          'font-size': 10,
          'font-weight': 600,
          'font-family': 'JetBrains Mono, monospace',
        },
        '0 pocket holes · screw upward from under deck (3", 9.5", 16.5", 24")'
      )
    );
    svg.appendChild(
      el(
        'text',
        {
          x: toX(34.5),
          y: toY(29.2),
          'text-anchor': 'middle',
          fill: '#59534A',
          'font-size': 10,
          'font-weight': 600,
          'font-family': 'JetBrains Mono, monospace',
        },
        '0 pocket holes · screw upward from under deck'
      )
    );

    card.appendChild(svg);

    const stepsEl = document.createElement('ol');
    stepsEl.className = 'angle-steps';
    stepsEl.innerHTML = `
      <li><strong>Side #1 (Bottom-Left):</strong> Measure ${depth}" right along bottom, ${backH}" up left, mark <strong>1</strong> at ${topFlat}" across top and <strong>2</strong> at ${frontH}" up front.</li>
      <li><strong>Verify &amp; Saw Side #1:</strong> Tape-check <strong>1</strong> to <strong>2</strong> equals <span class="mono">${diagStr}</span>, clamp a straightedge, and saw along the dashed line.</li>
      <li><strong>Side #2 (Top-Right):</strong> Lay Side #1 rotated 180&deg; in the top-right corner as a template (or measure <strong>3</strong> &amp; <strong>4</strong>) and cut (${diagGap} waste gap).</li>
      <li><strong>Attach to Deck (0 Pocket Holes):</strong> Glue onto the outer deck edges and drive 4 countersunk <strong>#8 &times; 1-5/8"</strong> screws straight up from under the open deck perimeter at <strong>3", 9.5", 16.5", 24"</strong> (prevents outward edge blowout).</li>
    `;
    card.appendChild(stepsEl);

    card.addEventListener('click', () => {
      if (p1) this.onSelectPart(p1.id);
    });
    this.plateMap.set(partIds, card);
    return card;
  }

  _buildSingleBlankPlate({ partId, partIds, parts, title, blankW, blankH, topFlat, frontH, color, faceNote, calloutColor = '#22577A', isWide = false, steps }) {
    const ids = partIds || [partId];
    const part = parts.find((p) => p.id === ids[0]);
    const run = blankW - topFlat;
    const drop = blankH - frontH;
    const deg = ((Math.atan2(drop, run) * 180) / Math.PI).toFixed(1);
    const diagStr = formatInches(Math.hypot(run, drop));

    const card = document.createElement('article');
    card.className = isWide ? 'angle-plate wide' : 'angle-plate';
    card.innerHTML = `
      <div class="angle-plate-head">
        <div class="board-title">
          <span class="board-dot" style="background:${color}"></span>
          <span>${title}</span>
        </div>
        <div class="angle-specs-bar mono">
          <span>Slope: ${deg}&deg;</span>
          <span>Diag: ${diagStr}</span>
        </div>
      </div>
    `;

    const padL = 52;
    const padR = 52;
    const padT = 40;
    const padB = 42;
    const maxDrawW = isWide ? 500 : 360;
    const maxDrawH = isWide ? 260 : 220;
    const scale = Math.min(maxDrawW / blankW, maxDrawH / blankH);
    const bw = blankW * scale;
    const bh = blankH * scale;
    const svgW = bw + padL + padR;
    const svgH = bh + padT + padB;

    const svg = el('svg', { class: 'board-svg', viewBox: `0 0 ${svgW} ${svgH}`, role: 'img', 'aria-label': title });
    const hatchFill = addHatchPattern(svg, `hatch-${ids[0]}`);
    const toX = (x) => padL + x * scale;
    const toY = (y) => padT + (blankH - y) * scale;

    // Squared blank perimeter + hatched waste triangle
    svg.appendChild(el('rect', { x: padL, y: padT, width: bw, height: bh, fill: '#F5F1E8', stroke: '#8D8476', 'stroke-width': 1.1, 'stroke-dasharray': '4 3' }));
    const wastePts = [[topFlat, blankH], [blankW, blankH], [blankW, frontH]];
    svg.appendChild(el('polygon', { points: wastePts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' '), fill: hatchFill }));
    svg.appendChild(
      el(
        'text',
        {
          x: toX((topFlat + blankW * 2) / 3),
          y: toY((blankH * 2 + frontH) / 3) + 3,
          'text-anchor': 'middle',
          fill: '#59534A',
          'font-size': 9.5,
          'font-weight': 600,
          'font-family': 'JetBrains Mono, monospace',
        },
        'Offcut'
      )
    );

    // Keep polygon
    const keepPts = topFlat > 0
      ? [[0, 0], [blankW, 0], [blankW, frontH], [topFlat, blankH], [0, blankH]]
      : [[0, 0], [blankW, 0], [blankW, frontH], [0, blankH]];
    svg.appendChild(
      el('polygon', {
        points: keepPts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' '),
        fill: '#FCFBF7',
        stroke: '#1D1A16',
        'stroke-width': 1.5,
      })
    );
    svg.appendChild(
      el('polygon', {
        points: keepPts.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' '),
        fill: color,
        'fill-opacity': 0.24,
      })
    );

    // Dashed saw cut line + angle arc + diag check
    svg.appendChild(el('line', { x1: toX(topFlat), y1: toY(blankH), x2: toX(blankW), y2: toY(frontH), stroke: '#B84A24', 'stroke-width': 2.2, 'stroke-dasharray': '7 4' }));
    drawAngleArc(svg, toX(blankW), toY(frontH), 24, Number(deg), `${deg}°`);
    drawDiagonalCheck(svg, toX(topFlat), toY(blankH), toX(blankW), toY(frontH), `Check ${diagStr}`);

    // Dimension lines around squared blank
    drawDim(svg, toX(0), toY(0), toX(blankW), toY(0), 0, 22, formatInches(blankW));
    drawDim(svg, toX(0), toY(0), toX(0), toY(blankH), -24, 0, formatInches(blankH));
    if (topFlat > 0) {
      drawDim(svg, toX(0), toY(blankH), toX(topFlat), toY(blankH), 0, -16, `${formatInches(topFlat)} flat`);
    }
    drawDim(svg, toX(blankW), toY(0), toX(blankW), toY(frontH), 20, 0, formatInches(frontH));

    // Pencil Mark Pins 1 & 2
    drawMarkPin(svg, toX(topFlat), toY(blankH), 1, topFlat > 0 ? formatInches(topFlat) : '0"', 10, -6);
    drawMarkPin(svg, toX(blankW), toY(frontH), 2, formatInches(frontH), 10, -4);

    // Pocket holes drawn from upright local coordinates & aim direction
    if (part && part.pocketHoles.length > 0) {
      for (const h of part.pocketHoles) {
        const symDir = h.aim[0] < 0 ? 'left' : h.aim[0] > 0 ? 'right' : h.aim[1] < 0 ? 'down' : 'up';
        drawPocketSymbol(svg, toX(h.local3d[0]), toY(h.local3d[1]), symDir);
      }
    }
    if (faceNote) {
      const partsNote = faceNote.split(' · ');
      const lines = [];
      let cur = '';
      for (const seg of partsNote) {
        const candidate = cur ? `${cur} · ${seg}` : seg;
        if (cur && candidate.length * 5.7 > bw + 40) {
          lines.push(cur);
          cur = seg;
        } else {
          cur = candidate;
        }
      }
      if (cur) lines.push(cur);

      const textEl = el('text', {
        x: toX(blankW * 0.52),
        y: toY(lines.length > 1 ? 4.3 : 3.3),
        'text-anchor': 'middle',
        fill: calloutColor,
        'font-size': 9.5,
        'font-weight': 600,
        'font-family': 'JetBrains Mono, monospace',
      });
      lines.forEach((line, idx) => {
        textEl.appendChild(el('tspan', { x: toX(blankW * 0.52), dy: idx === 0 ? 0 : 12 }, line));
      });
      svg.appendChild(textEl);
    }

    card.appendChild(svg);

    const stepsEl = document.createElement('ol');
    stepsEl.className = 'angle-steps';
    stepsEl.innerHTML = steps.map((s) => `<li>${s}</li>`).join('');
    card.appendChild(stepsEl);

    card.addEventListener('click', () => {
      if (part) this.onSelectPart(part.id);
    });
    this.plateMap.set(ids, card);
    return card;
  }
}
