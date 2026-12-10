import { BOARD_MAP, SCRAP_BOARDS, formatInches, getDerivedDims, getVariantMeta, getVariantParts } from '../data/cartSpec.js';

export class CutListView {
  constructor(els, callbacks) {
    this.els = els;
    this.callbacks = callbacks;
    this.variantId = 'deep';
    this.plyThickness = 0.75;
    this.selectedPartId = null;
    this.boardFilter = 'ALL';
    this.checkedParts = new Set();
  }

  setState(next) {
    if (next.variantId !== undefined) this.variantId = next.variantId;
    if (next.plyThickness !== undefined) this.plyThickness = next.plyThickness;
    if (next.selectedPartId !== undefined) this.selectedPartId = next.selectedPartId;
    if (next.boardFilter !== undefined) this.boardFilter = next.boardFilter;
    if (next.checkedParts !== undefined) this.checkedParts = next.checkedParts;

    this.render();
  }

  render() {
    const meta = getVariantMeta(this.variantId);
    const parts = getVariantParts(this.variantId, this.plyThickness);
    const dims = getDerivedDims(this.plyThickness, this.variantId);

    this.els.clearSelBtn.hidden = !this.selectedPartId;
    this.els.quickCountLabel.textContent = `All ${parts.length} Cut Pieces`;

    // 1. Inspector Panel
    const selected = parts.find((p) => p.id === this.selectedPartId);
    if (selected) {
      const board = BOARD_MAP[selected.boardId];
      const stepMeta = meta.steps.find((s) => s.step === selected.step);
      this.els.inspectorPanel.innerHTML = `
        <div class="insp-title-row">
          <span class="board-dot" style="background:${board.color}"></span>
          <h2 class="insp-name">${selected.name}</h2>
        </div>
        <p class="insp-role">${selected.role}</p>
        <div class="insp-kv">
          <div class="kv-item">
            <span class="kv-k">Cut Dimensions</span>
            <span class="kv-v mono">${selected.dims}</span>
          </div>
          <div class="kv-item">
            <span class="kv-k">Source Scrap</span>
            <span class="kv-v">${board.name} (${board.label})</span>
          </div>
          <div class="kv-item">
            <span class="kv-k">Sheet Coordinates</span>
            <span class="kv-v mono">${selected.cutPos}</span>
          </div>
          <div class="kv-item">
            <span class="kv-k">Build Step</span>
            <span class="kv-v">Step ${selected.step}: ${stepMeta ? stepMeta.title : ''}</span>
          </div>
          <div class="kv-item kv-span-2">
            <span class="kv-k">Pocket Holes (3/4&Prime; Jig)</span>
            <span class="kv-v">${selected.pocketSummary || 'None'}</span>
          </div>
        </div>
      `;
    } else {
      const innerSpan = this.variantId === 'deep'
        ? `${formatInches(dims.innerW)} W × ${formatInches(dims.innerD)} D`
        : formatInches(dims.innerW);
      this.els.inspectorPanel.innerHTML = `
        <div class="insp-title-row">
          <span class="board-dot" style="background:#B84A24"></span>
          <h2 class="insp-name">${meta.title}</h2>
        </div>
        <p class="insp-role">${meta.overviewDesc}</p>
        <div class="insp-kv">
          <div class="kv-item">
            <span class="kv-k">Outer Footprint</span>
            <span class="kv-v mono">${meta.width.toFixed(1)}"W × ${meta.depth.toFixed(1)}"D</span>
          </div>
          <div class="kv-item">
            <span class="kv-k">Clear Interior</span>
            <span class="kv-v mono">${innerSpan}</span>
          </div>
          <div class="kv-item">
            <span class="kv-k">Total Height</span>
            <span class="kv-v mono">${meta.totalHeightLabel}</span>
          </div>
          <div class="kv-item">
            <span class="kv-k">Pocket Screws</span>
            <span class="kv-v mono">${meta.pocketCount} holes (${meta.yieldPct} yield)</span>
          </div>
        </div>
      `;
    }

    // 2. Sidebar Quick Parts List
    this.els.progressBadge.textContent = `${this.checkedParts.size} / ${parts.length} cut`;
    this.els.quickList.innerHTML = '';
    for (const p of parts) {
      const board = BOARD_MAP[p.boardId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `part-row-btn ${p.id === this.selectedPartId ? 'selected' : ''}`;
      btn.innerHTML = `
        <span class="part-row-left">
          <span class="board-dot" style="background:${board.color}"></span>
          <span class="part-row-title">${p.name}</span>
        </span>
        <span class="part-row-dim mono">${p.dims}</span>
      `;
      btn.addEventListener('click', () => this.callbacks.onSelectPart(p.id));
      this.els.quickList.appendChild(btn);
    }

    // 3. Filter Pills
    const filterContainer = this.els.filterPills;
    filterContainer.innerHTML = '';
    const filterOptions = [
      { id: 'ALL', label: `All (${parts.length})` },
      ...SCRAP_BOARDS.map((b) => ({ id: b.id, label: b.name })),
    ];
    for (const opt of filterOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill ${opt.id === this.boardFilter ? 'active' : ''}`;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => this.callbacks.onChangeFilter(opt.id));
      filterContainer.appendChild(btn);
    }

    // 4. Cut List Table
    const filtered = this.boardFilter === 'ALL' ? parts : parts.filter((p) => p.boardId === this.boardFilter);
    this.els.cutTableBody.innerHTML = '';

    for (const p of filtered) {
      const board = BOARD_MAP[p.boardId];
      const isChecked = this.checkedParts.has(p.id);
      const isSelected = p.id === this.selectedPartId;

      const pocketCount = p.pocketHoles ? p.pocketHoles.length : 0;
      const pocketCell = pocketCount > 0 ? `${pocketCount} (${p.pocketFace})` : 'None';

      const tr = document.createElement('tr');
      tr.className = `cut-row ${isChecked ? 'checked' : ''} ${isSelected ? 'selected' : ''}`;
      tr.innerHTML = `
        <td class="col-check no-print">
          <input type="checkbox" class="cut-checkbox" aria-label="Mark ${p.name} cut" ${isChecked ? 'checked' : ''} />
        </td>
        <td>
          <span class="board-badge">
            <span class="board-dot" style="background:${board.color}"></span>
            <span>${board.name} (${board.label})</span>
          </span>
        </td>
        <td class="part-cell-name"><strong>${p.name}</strong></td>
        <td class="mono">${p.dims}</td>
        <td class="mono">${p.qty}</td>
        <td class="mono">${p.cutPos}</td>
        <td>${pocketCell}</td>
        <td>Step ${p.step}</td>
      `;

      const cb = tr.querySelector('.cut-checkbox');
      cb.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onToggleChecked(p.id);
      });

      tr.addEventListener('click', () => this.callbacks.onSelectPart(p.id));
      this.els.cutTableBody.appendChild(tr);
    }

    // 5. Hardware & Design Safeguards
    this.els.hardwareBody.innerHTML = meta.hardware
      .map(
        (hw) => `
      <tr>
        <td><strong>${hw.item}</strong></td>
        <td class="mono">${hw.qty}</td>
        <td>${hw.spec}</td>
        <td>${hw.where}</td>
      </tr>
    `
      )
      .join('');

    this.els.notesList.innerHTML = meta.safeguards
      .map((item) => `<li><strong>${item.title}:</strong> ${item.detail}</li>`)
      .join('');
  }
}
