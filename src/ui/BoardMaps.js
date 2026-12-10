import { SCRAP_BOARDS, getVariantMeta, getVariantParts } from '../data/cartSpec.js';
import { drawPocketSymbol } from './AngleGuides.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

const SHORT_LABELS = {
  'side-left': 'Side #1',
  'side-right': 'Side #2',
  'deck-main': 'Main Deck',
  'deck-rear': 'Rear Strip',
  'front-apron': 'Front Apron',
  'rail-div1-up': 'Div 1 Up',
  'rail-div1-lo': 'Div 1 Low',
  'rail-div2-up': 'Div 2 Up',
  'rail-div2-lo': 'Div 2 Low',
  'center-divider': 'Center 11×21',
  'runner-left': 'Left Runner',
  'runner-center': 'Center Joist',
  'runner-right': 'Right Runner',
  'rail-div3-ul': 'Div 3 U-L',
  'rail-div3-ur': 'Div 3 U-R',
  'rail-div3-ll': 'Div 3 L-L',
  'rail-div3-lr': 'Div 3 L-R',
  'tie-rear-top': 'Tie #1',
  'tie-rear-bot': 'Tie #2',
  'tie-front': 'Tie #3',
  'rail-rear-top': 'Rear Top',
  'rail-rear-mid': 'Rear Mid',
  'rail-rear-bot': 'Rear Bot',
  'v2-side-left': 'Side #1',
  'v2-side-right': 'Side #2',
  'v2-deck': '1-Piece Deck',
  'v2-bin-lip': 'Bin Lip',
  'v2-tie-rear-top': 'Tie #1',
  'v2-tie-rear-bot': 'Tie #2',
  'v2-tie-front': 'Tie #3',
  'v2-div-a': 'Divider A',
  'v2-mid-stop': 'Mid-Stop',
  'v2-runner-center': 'Center Runner',
  'v2-back-lower': 'Lower Back',
  'v2-threshold': 'Threshold',
  'v2-rear-shelf': 'Cubby Shelf',
  'v2-div-b': 'Divider B',
  'v2-runner-left': 'Left Runner',
  'v2-runner-right': 'Right Runner',
  'v2-rail-rear-top': 'Rear Top',
  'v2-rail-rear-mid': 'Rear Mid',
};

function drawBoardDimensionLines(svg, x0, y0, bw, bh, widthLabel, heightLabel) {
  const dimStroke = '#3A342C';
  const witnessStroke = '#8D8476';

  // Bottom Horizontal Dimension Line
  const by = y0 + bh + 16;
  svg.appendChild(el('line', { x1: x0, y1: y0 + bh + 3, x2: x0, y2: by + 5, stroke: witnessStroke, 'stroke-width': 0.9 }));
  svg.appendChild(el('line', { x1: x0 + bw, y1: y0 + bh + 3, x2: x0 + bw, y2: by + 5, stroke: witnessStroke, 'stroke-width': 0.9 }));
  svg.appendChild(el('line', { x1: x0, y1: by, x2: x0 + bw, y2: by, stroke: dimStroke, 'stroke-width': 1.1 }));
  // 45-degree end ticks
  svg.appendChild(el('line', { x1: x0 - 4, y1: by + 4, x2: x0 + 4, y2: by - 4, stroke: dimStroke, 'stroke-width': 1.2 }));
  svg.appendChild(el('line', { x1: x0 + bw - 4, y1: by + 4, x2: x0 + bw + 4, y2: by - 4, stroke: dimStroke, 'stroke-width': 1.2 }));

  const midX = x0 + bw / 2;
  svg.appendChild(el('rect', { x: midX - 22, y: by - 8, width: 44, height: 15, rx: 3, fill: '#FCFBF7' }));
  svg.appendChild(
    el(
      'text',
      {
        x: midX,
        y: by + 3.5,
        'text-anchor': 'middle',
        fill: '#1D1A16',
        'font-size': 11,
        'font-weight': 600,
        'font-family': 'JetBrains Mono, monospace',
      },
      widthLabel
    )
  );

  // Left Vertical Dimension Line
  const lx = x0 - 16;
  svg.appendChild(el('line', { x1: x0 - 3, y1: y0, x2: lx - 5, y2: y0, stroke: witnessStroke, 'stroke-width': 0.9 }));
  svg.appendChild(el('line', { x1: x0 - 3, y1: y0 + bh, x2: lx - 5, y2: y0 + bh, stroke: witnessStroke, 'stroke-width': 0.9 }));
  svg.appendChild(el('line', { x1: lx, y1: y0, x2: lx, y2: y0 + bh, stroke: dimStroke, 'stroke-width': 1.1 }));
  svg.appendChild(el('line', { x1: lx - 4, y1: y0 + 4, x2: lx + 4, y2: y0 - 4, stroke: dimStroke, 'stroke-width': 1.2 }));
  svg.appendChild(el('line', { x1: lx - 4, y1: y0 + bh + 4, x2: lx + 4, y2: y0 + bh - 4, stroke: dimStroke, 'stroke-width': 1.2 }));

  const midY = y0 + bh / 2;
  svg.appendChild(el('rect', { x: lx - 8, y: midY - 18, width: 16, height: 36, rx: 3, fill: '#FCFBF7' }));
  svg.appendChild(
    el(
      'text',
      {
        x: lx + 3.5,
        y: midY,
        'text-anchor': 'middle',
        fill: '#1D1A16',
        'font-size': 11,
        'font-weight': 600,
        'font-family': 'JetBrains Mono, monospace',
        transform: `rotate(-90 ${lx + 3.5} ${midY})`,
      },
      heightLabel
    )
  );
}

export class BoardMaps {
  constructor(container, onSelectPart) {
    this.container = container;
    this.onSelectPart = onSelectPart;
    this.variantId = 'deep';
    this.selectedPartId = null;
    this.plyThickness = 0.75;
    this.partElements = new Map();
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
    for (const [id, node] of this.partElements.entries()) {
      node.classList.toggle('selected', id === partId);
    }
  }

  render() {
    this.container.innerHTML = '';
    this.partElements.clear();
    const parts = getVariantParts(this.variantId, this.plyThickness);
    const meta = getVariantMeta(this.variantId);

    for (const board of SCRAP_BOARDS) {
      const boardParts = parts.filter((p) => p.boardId === board.id);
      const panel = document.createElement('article');
      panel.className = board.id === 'E' ? 'board-panel wide' : 'board-panel';

      const top = document.createElement('div');
      top.className = 'board-top';
      top.innerHTML = `
        <div class="board-title">
          <span class="board-dot" style="background:${board.color}"></span>
          <span>${board.name} &mdash; ${board.label}</span>
        </div>
        <span class="board-meta mono">${boardParts.length} ${boardParts.length === 1 ? 'cut' : 'cuts'}</span>
      `;
      panel.appendChild(top);

      const padLeft = 34;
      const padRight = 14;
      const padTop = 14;
      const padBottom = 30;
      const scale = board.id === 'E' ? 9.2 : board.id === 'C' || board.id === 'D' ? 12.5 : 10;
      const bw = board.width * scale;
      const bh = board.height * scale;
      const svgW = bw + padLeft + padRight;
      const svgH = bh + padTop + padBottom;

      const svg = el('svg', {
        class: 'board-svg',
        viewBox: `0 0 ${svgW} ${svgH}`,
        role: 'img',
        'aria-label': `${board.name} ${board.label} cutting map`,
      });

      const toX = (inX) => padLeft + inX * scale;
      const toY = (inY) => padTop + (board.height - inY) * scale;

      svg.appendChild(
        el('rect', {
          x: padLeft,
          y: padTop,
          width: bw,
          height: bh,
          fill: '#F5F1E8',
          stroke: '#8D8476',
          'stroke-width': 1.4,
        })
      );

      for (const part of boardParts) {
        let shape;
        let labelX = 0;
        let labelY = 0;
        let boxW = 0;
        let boxH = 0;

        if (part.boardShape.type === 'rect') {
          const { x, y, w, h } = part.boardShape;
          const rx = toX(x);
          const ry = toY(y + h);
          const rw = w * scale;
          const rh = h * scale;
          boxW = rw;
          boxH = rh;
          shape = el('rect', {
            x: rx,
            y: ry,
            width: rw,
            height: rh,
            fill: board.color,
            'fill-opacity': 0.34,
            stroke: '#4A4034',
            'stroke-width': 1.2,
            class: 'svg-part',
          });
          labelX = rx + rw / 2;
          labelY = ry + rh / 2 + 4;
        } else {
          const pts = part.boardShape.points;
          const ptsStr = pts.map(([px, py]) => `${toX(px)},${toY(py)}`).join(' ');
          shape = el('polygon', {
            points: ptsStr,
            fill: board.color,
            'fill-opacity': 0.34,
            stroke: '#4A4034',
            'stroke-width': 1.2,
            class: 'svg-part',
          });
          const xs = pts.map((p) => p[0]);
          const ys = pts.map((p) => p[1]);
          const avgX = xs.reduce((a, b) => a + b, 0) / pts.length;
          const avgY = ys.reduce((a, b) => a + b, 0) / pts.length;
          boxW = (Math.max(...xs) - Math.min(...xs)) * scale;
          boxH = (Math.max(...ys) - Math.min(...ys)) * scale;
          labelX = toX(avgX);
          labelY = toY(avgY) + 4;
        }

        shape.addEventListener('click', () => this.onSelectPart(part.id));
        svg.appendChild(shape);
        this.partElements.set(part.id, shape);

        // Highlight angled cut edge on sloped polygon parts
        if (part.boardShape.type === 'polygon' && part.boardShape.points.length >= 4) {
          const pA = part.boardShape.points[2];
          const pB = part.boardShape.points[3];
          svg.appendChild(
            el('line', {
              x1: toX(pA[0]),
              y1: toY(pA[1]),
              x2: toX(pB[0]),
              y2: toY(pB[1]),
              stroke: '#B84A24',
              'stroke-width': 2,
              'stroke-dasharray': '5 3',
              'pointer-events': 'none',
            })
          );
        }

        // Render pocket-hole teardrop markers
        if (part.pocketHoles && part.pocketHoles.length > 0) {
          for (const h of part.pocketHoles) {
            drawPocketSymbol(svg, toX(h.bx), toY(h.by), h.dir);
          }
        }

        const fontSize = board.id === 'E' ? 10.5 : 11.5;
        const labelText = SHORT_LABELS[part.id] || part.name;
        const showSubDim = boxW >= 74 && boxH >= 32;

        svg.appendChild(
          el(
            'text',
            {
              x: labelX,
              y: showSubDim ? labelY - 6 : labelY,
              'text-anchor': 'middle',
              fill: '#1D1A16',
              'font-size': fontSize,
              'font-weight': 600,
              'font-family': 'Archivo, sans-serif',
              'pointer-events': 'none',
            },
            labelText
          )
        );

        if (showSubDim) {
          svg.appendChild(
            el(
              'text',
              {
                x: labelX,
                y: labelY + 7,
                'text-anchor': 'middle',
                fill: '#4A4034',
                'font-size': 9.5,
                'font-weight': 500,
                'font-family': 'JetBrains Mono, monospace',
                'pointer-events': 'none',
              },
              part.dims
            )
          );
        }
      }

      drawBoardDimensionLines(svg, padLeft, padTop, bw, bh, `${board.width}"`, `${board.height}"`);
      panel.appendChild(svg);

      const note = document.createElement('p');
      note.className = 'board-note';
      note.textContent = meta.boardNotes[board.id] || '';
      panel.appendChild(note);

      this.container.appendChild(panel);
    }
  }
}
