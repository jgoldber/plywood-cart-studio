import { getVariantMeta } from './data/cartSpec.js';
import { CartScene } from './scene/CartScene.js';
import { AngleGuides } from './ui/AngleGuides.js';
import { BoardMaps } from './ui/BoardMaps.js';
import { CutListView } from './ui/CutListView.js';

function storageKey(variantId) {
  return `scrap-cart-checked-${variantId}-v1`;
}

function loadChecked(variantId) {
  try {
    const raw = localStorage.getItem(storageKey(variantId));
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveChecked(variantId, set) {
  try {
    localStorage.setItem(storageKey(variantId), JSON.stringify([...set]));
  } catch {
    // Ignore storage errors in private mode
  }
}

const state = {
  variant: 'deep',
  plyThickness: 0.75,
  selectedPartId: null,
  explode: 0,
  showDims: true,
  showPockets: true,
  colorByScrap: false,
  showLoad: false,
  showTwin: false,
  activeStep: 0,
  boardFilter: 'ALL',
  checkedParts: loadChecked('deep'),
};

const canvas = document.getElementById('cart-canvas');
const brandDimEl = document.getElementById('brand-dim');
const scrapSummaryEl = document.getElementById('scrap-summary');
const pocketBadgeEl = document.getElementById('pocket-summary-badge');
const explodeSlider = document.getElementById('explode-slider');
const explodeVal = document.getElementById('explode-val');
const explodeBtn = document.getElementById('btn-explode');
const explodeBtnLabel = document.getElementById('explode-btn-label');
const dimsBtn = document.getElementById('btn-dims');
const pocketsBtn = document.getElementById('btn-pockets');
const scrapColorBtn = document.getElementById('btn-scrap-color');
const loadTestBtn = document.getElementById('btn-load-test');
const twinDockBtn = document.getElementById('btn-twin-dock');
const stepPillsEl = document.getElementById('step-pills');
const stepCaptionEl = document.getElementById('step-caption');

let scene;
let boardMaps;
let angleGuides;
let cutListView;

function selectPart(partId) {
  state.selectedPartId = partId === state.selectedPartId ? null : partId;
  scene.setSelectedPart(state.selectedPartId);
  boardMaps.setSelectedPart(state.selectedPartId);
  angleGuides.setSelectedPart(state.selectedPartId);
  cutListView.setState({ selectedPartId: state.selectedPartId });
}

scene = new CartScene(canvas, selectPart);
boardMaps = new BoardMaps(document.getElementById('board-grid'), selectPart);
angleGuides = new AngleGuides(document.getElementById('angle-grid'), selectPart);
cutListView = new CutListView(
  {
    inspectorPanel: document.getElementById('inspector-panel'),
    clearSelBtn: document.getElementById('btn-clear-sel'),
    quickCountLabel: document.getElementById('quick-count-label'),
    quickList: document.getElementById('quick-parts-list'),
    progressBadge: document.getElementById('cut-progress-badge'),
    filterPills: document.getElementById('board-filter-pills'),
    cutTableBody: document.getElementById('cut-table-body'),
    hardwareBody: document.getElementById('hardware-table-body'),
    notesList: document.getElementById('notes-list'),
  },
  {
    onSelectPart: selectPart,
    onChangeFilter: (boardId) => {
      state.boardFilter = boardId;
      cutListView.setState({ boardFilter: boardId });
    },
    onToggleChecked: (partId) => {
      if (state.checkedParts.has(partId)) state.checkedParts.delete(partId);
      else state.checkedParts.add(partId);
      saveChecked(state.variant, state.checkedParts);
      cutListView.setState({ checkedParts: state.checkedParts });
    },
  }
);

function renderStepPills() {
  const meta = getVariantMeta(state.variant);
  stepPillsEl.innerHTML = '';
  const items = [{ step: 0, label: 'All' }, ...meta.steps.map((s) => ({ step: s.step, label: `${s.step}` }))];
  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `step-pill ${item.step === state.activeStep ? 'active' : ''}`;
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      state.activeStep = item.step;
      scene.setActiveStep(item.step);
      renderStepPills();
      updateStepCaption();
    });
    stepPillsEl.appendChild(btn);
  }
}

function updateStepCaption() {
  const meta = getVariantMeta(state.variant);
  if (state.activeStep === 0) {
    stepCaptionEl.textContent = `Showing all 7 assembly stages (${meta.pieceCount} cut pieces)`;
  } else {
    const s = meta.steps.find((st) => st.step === state.activeStep);
    stepCaptionEl.textContent = `Step ${s.step}: ${s.title} — ${s.summary}`;
  }
}

function syncVariantHeaders() {
  const meta = getVariantMeta(state.variant);
  brandDimEl.textContent = meta.dimBadge;
  scrapSummaryEl.textContent = `${meta.pieceCount} pieces · ${meta.netYieldArea.toLocaleString()} / ${meta.totalScrapArea.toLocaleString()} sq in (${meta.yieldPct} net yield) · 0 extra sheets`;
  pocketBadgeEl.textContent = `${meta.pocketCount} pocket holes · 3/4" jig setting · 1-1/4" coarse screws`;
  updateStepCaption();
}

function setVariant(variantId) {
  if (variantId === state.variant) return;
  state.variant = variantId;
  state.selectedPartId = null;
  state.activeStep = 0;
  state.boardFilter = 'ALL';
  state.checkedParts = loadChecked(variantId);

  document.querySelectorAll('[data-variant]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.variant === variantId);
  });

  scene.setVariant(variantId);
  boardMaps.setVariant(variantId);
  angleGuides.setVariant(variantId);
  cutListView.setState({
    variantId,
    selectedPartId: null,
    boardFilter: 'ALL',
    checkedParts: state.checkedParts,
  });
  renderStepPills();
  syncVariantHeaders();
}

// Initial Sync
cutListView.setState({
  variantId: state.variant,
  plyThickness: state.plyThickness,
  selectedPartId: state.selectedPartId,
  boardFilter: state.boardFilter,
  checkedParts: state.checkedParts,
});
renderStepPills();
syncVariantHeaders();

// Variant switcher buttons
document.querySelectorAll('[data-variant]').forEach((btn) => {
  btn.addEventListener('click', () => setVariant(btn.dataset.variant));
});

// Thickness segmented toggle (3/4" vs 23/32")
document.querySelectorAll('.ply-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const t = parseFloat(btn.dataset.ply);
    state.plyThickness = t;
    document.querySelectorAll('.ply-btn').forEach((b) => b.classList.toggle('active', b === btn));
    scene.setThickness(t);
    boardMaps.setThickness(t);
    angleGuides.setThickness(t);
    cutListView.setState({ plyThickness: t });
  });
});

// Explode slider + quick toggle button
function applyExplode(pct) {
  state.explode = pct;
  explodeSlider.value = String(pct);
  explodeVal.textContent = `${pct}%`;
  explodeBtnLabel.textContent = pct > 15 ? 'Assemble Cart' : 'Explode View';
  scene.setExplode(pct / 100);
}

explodeSlider.addEventListener('input', (e) => applyExplode(Number(e.target.value)));
explodeBtn.addEventListener('click', () => applyExplode(state.explode > 15 ? 0 : 100));

// Feature toggles
dimsBtn.addEventListener('click', () => {
  state.showDims = !state.showDims;
  dimsBtn.setAttribute('aria-pressed', String(state.showDims));
  scene.setShowDims(state.showDims);
});

pocketsBtn.addEventListener('click', () => {
  state.showPockets = !state.showPockets;
  pocketsBtn.setAttribute('aria-pressed', String(state.showPockets));
  scene.setShowPockets(state.showPockets);
});

scrapColorBtn.addEventListener('click', () => {
  state.colorByScrap = !state.colorByScrap;
  scrapColorBtn.setAttribute('aria-pressed', String(state.colorByScrap));
  scene.setColorByScrap(state.colorByScrap);
});

loadTestBtn.addEventListener('click', () => {
  state.showLoad = !state.showLoad;
  loadTestBtn.setAttribute('aria-pressed', String(state.showLoad));
  if (state.showLoad && state.explode > 0) applyExplode(0);
  scene.setShowLoad(state.showLoad);
});

twinDockBtn.addEventListener('click', () => {
  state.showTwin = !state.showTwin;
  twinDockBtn.setAttribute('aria-pressed', String(state.showTwin));
  if (state.showTwin && state.explode > 0) applyExplode(0);
  scene.setShowTwin(state.showTwin);
});

// Camera presets
document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b === btn));
    scene.setCameraPreset(btn.dataset.cam);
  });
});

// Clear selection & Reset checks & Print
document.getElementById('btn-clear-sel').addEventListener('click', () => selectPart(null));

document.getElementById('btn-reset-checks').addEventListener('click', () => {
  state.checkedParts.clear();
  saveChecked(state.variant, state.checkedParts);
  cutListView.setState({ checkedParts: state.checkedParts });
});

document.getElementById('btn-print').addEventListener('click', () => window.print());

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'e' || e.key === 'E') applyExplode(state.explode > 15 ? 0 : 100);
  else if (e.key === 'd' || e.key === 'D') dimsBtn.click();
  else if (e.key === 'p' || e.key === 'P') pocketsBtn.click();
  else if (e.key === 'Escape') selectPart(null);
  else if (['1', '2', '3', '4', '5'].includes(e.key)) {
    const camOrder = ['iso', 'front', 'side', 'rear', 'under'];
    const cam = camOrder[Number(e.key) - 1];
    document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === cam));
    scene.setCameraPreset(cam);
  }
});
