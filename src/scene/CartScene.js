import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BOARD_MAP, formatInches, getDerivedDims, getVariantMeta, getVariantParts } from '../data/cartSpec.js';

function createBirchTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#DFC7A0';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * 512;
    const h = 1 + (i % 3);
    const alpha = 0.04 + ((i * 17) % 10) * 0.008;
    ctx.fillStyle = i % 2 === 0 ? `rgba(176, 134, 82, ${alpha})` : `rgba(248, 236, 212, ${alpha})`;
    ctx.fillRect(0, y, 512, h);
  }

  for (let k = 0; k < 18; k++) {
    const x = (k * 73) % 480;
    const y = (k * 131) % 480;
    ctx.strokeStyle = 'rgba(155, 115, 68, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y, 36, 4.5, 0.05, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShape(points) {
  const s = new THREE.Shape();
  points.forEach(([x, y], idx) => {
    if (idx === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  });
  s.closePath();
  return s;
}

function createPocketMarkerGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.19, -0.24);
  s.absarc(0, -0.24, 0.19, Math.PI, Math.PI * 2, false);
  s.lineTo(0.14, 0.32);
  s.lineTo(0.24, 0.32);
  s.lineTo(0, 0.56);
  s.lineTo(-0.24, 0.32);
  s.lineTo(-0.14, 0.32);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

function createDimSprite(text, isAccent = false) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '600 24px "JetBrains Mono", ui-monospace, Menlo, monospace';
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const cw = Math.max(96, Math.ceil(textW + 34));
  const ch = 46;
  canvas.width = cw;
  canvas.height = ch;

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const r = 10;
  ctx.beginPath();
  ctx.roundRect(2, 2, cw - 4, ch - 4, r);
  ctx.fillStyle = isAccent ? '#B84A24' : '#FCFBF7';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = isAccent ? '#8A3315' : '#A99F8C';
  ctx.stroke();

  ctx.fillStyle = isAccent ? '#FFFFFF' : '#1D1A16';
  ctx.fillText(text, cw / 2, ch / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  const worldH = 2.6;
  sprite.scale.set((cw / ch) * worldH, worldH, 1);
  sprite.renderOrder = 25;
  return sprite;
}

function addDimLine(group, start, end, offsetVec, label, isAccent = false) {
  const lineColor = isAccent ? '#B84A24' : '#3A342C';
  const witnessColor = isAccent ? '#C97B5E' : '#8D8476';

  const lineMat = new THREE.LineBasicMaterial({ color: lineColor, transparent: true, opacity: 0.9 });
  const witnessMat = new THREE.LineBasicMaterial({ color: witnessColor, transparent: true, opacity: 0.72 });

  const offDir = offsetVec.clone().normalize();
  const p1 = start.clone().add(offsetVec);
  const p2 = end.clone().add(offsetVec);

  // Witness / extension lines
  const w1A = start.clone().addScaledVector(offDir, 0.5);
  const w1B = p1.clone().addScaledVector(offDir, 0.75);
  const w2A = end.clone().addScaledVector(offDir, 0.5);
  const w2B = p2.clone().addScaledVector(offDir, 0.75);

  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([w1A, w1B]), witnessMat));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([w2A, w2B]), witnessMat));

  // Main dimension line
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), lineMat));

  // Architectural 45-degree end ticks
  const lineDir = p2.clone().sub(p1).normalize();
  const tickDir = lineDir.clone().add(offDir).normalize().multiplyScalar(0.65);
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1.clone().sub(tickDir), p1.clone().add(tickDir)]), lineMat));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p2.clone().sub(tickDir), p2.clone().add(tickDir)]), lineMat));

  // Label sprite centered on dimension line
  const sprite = createDimSprite(label, isAccent);
  sprite.position.copy(p1).add(p2).multiplyScalar(0.5);
  group.add(sprite);
}

function buildCasterMesh(isLocking) {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#70757A', roughness: 0.4, metalness: 0.65 });
  const polyMat = new THREE.MeshStandardMaterial({ color: '#3B5978', roughness: 0.45, metalness: 0.1 });
  const hubMat = new THREE.MeshStandardMaterial({ color: '#2B2B2B', roughness: 0.6, metalness: 0.2 });

  const plate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 3.8), steelMat);
  plate.position.set(0, 4.875, 0);
  plate.castShadow = true;
  g.add(plate);

  const fork = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 2.0), steelMat);
  fork.position.set(0, 3.6, isLocking ? -0.4 : 0.4);
  fork.castShadow = true;
  g.add(fork);

  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 1.25, 24), polyMat);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 2.0, isLocking ? -0.75 : 0.75);
  wheel.castShadow = true;
  g.add(wheel);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.32, 16), hubMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.copy(wheel.position);
  g.add(hub);

  if (isLocking) {
    const pedalMat = new THREE.MeshStandardMaterial({ color: '#B84A24', roughness: 0.45 });
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 1.8), pedalMat);
    pedal.position.set(0, 2.95, 1.35);
    pedal.rotation.x = 0.22;
    g.add(pedal);
  }

  return g;
}

export class CartScene {
  constructor(canvas, onSelectPart) {
    this.canvas = canvas;
    this.onSelectPart = onSelectPart;

    this.variantId = 'deep';
    this.plyThickness = 0.75;
    this.explodeTarget = 0;
    this.explodeCurrent = 0;
    this.showDims = true;
    this.showPockets = true;
    this.colorByScrap = false;
    this.showLoad = false;
    this.showTwin = false;
    this.activeStep = 0;
    this.selectedPartId = null;

    this.partMeshes = [];
    this.partMap = new Map();
    this.pocketGroups = [];
    this.casterGroups = [];
    this.knobMeshes = [];
    this.twinGroup = null;
    this.loadGroup = null;
    this.dimGroup = null;
    this.selDimSprite = null;

    this.cameraAnim = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };

    this._initRenderer();
    this._initScene();
    this._rebuildGeometry();
    this._bindEvents();
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#ECE7DC');

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 420);
    this.camera.position.set(54, 40, 62);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 26;
    this.controls.maxDistance = 185;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.set(0, 15, 0);

    const hemi = new THREE.HemisphereLight('#FFFDF8', '#C9BFA8', 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7EA', 1.35);
    keyLight.position.set(55, 85, 62);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -65;
    keyLight.shadow.camera.right = 95;
    keyLight.shadow.camera.top = 65;
    keyLight.shadow.camera.bottom = -55;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#DCE6F2', 0.55);
    rimLight.position.set(-55, 40, -50);
    this.scene.add(rimLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 320),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(180, 30, '#C5BCA9', '#DDD6C7');
    grid.position.y = 0.02;
    this.scene.add(grid);

    this.woodTex = createBirchTexture();
    this.mainCartGroup = new THREE.Group();
    this.scene.add(this.mainCartGroup);
  }

  _makeMaterial(boardColor) {
    const baseColor = this.colorByScrap ? boardColor : '#E8D5B5';
    return new THREE.MeshStandardMaterial({
      color: baseColor,
      map: this.colorByScrap ? null : this.woodTex,
      roughness: 0.72,
      metalness: 0.03,
    });
  }

  _buildDimensionLines() {
    if (this.dimGroup) {
      this.scene.remove(this.dimGroup);
      this.dimGroup = null;
    }

    const g = new THREE.Group();
    const isDeep = this.variantId === 'deep';
    const meta = getVariantMeta(this.variantId);
    const { t, width, depth, innerW, innerD, lane2W, deckTop } = getDerivedDims(this.plyThickness, this.variantId);
    const boxH = meta.boxHeight;
    const totalH = deckTop + boxH;
    const frontH = isDeep ? 9.5 : 10.0;

    // 1. Overall Width along front floor
    const maxW = this.showTwin ? width * 1.5 : width / 2;
    const widthLabel = this.showTwin ? `${(width * 2).toFixed(1)}" W (twin)` : `${width.toFixed(1)}" W`;
    addDimLine(
      g,
      new THREE.Vector3(-width / 2, 0.1, depth / 2),
      new THREE.Vector3(maxW, 0.1, depth / 2),
      new THREE.Vector3(0, 0, 5.2),
      widthLabel,
      false
    );

    // 2. Overall Depth along left floor
    addDimLine(
      g,
      new THREE.Vector3(-width / 2, 0.1, -depth / 2),
      new THREE.Vector3(-width / 2, 0.1, depth / 2),
      new THREE.Vector3(-5.0, 0, 0),
      `${depth.toFixed(1)}" D`,
      false
    );

    // 3. Total Height (floor to top back) at rear-left corner
    addDimLine(
      g,
      new THREE.Vector3(-width / 2, 0, -depth / 2),
      new THREE.Vector3(-width / 2, totalH, -depth / 2),
      new THREE.Vector3(-5.2, 0, 0),
      `~${formatInches(totalH)} H`,
      false
    );

    // 4. Front Lip Height (deck top to front edge) at front-left
    addDimLine(
      g,
      new THREE.Vector3(-width / 2, deckTop, depth / 2),
      new THREE.Vector3(-width / 2, deckTop + frontH, depth / 2),
      new THREE.Vector3(-4.4, 0, 0),
      `${frontH.toFixed(1)}"`,
      false
    );

    // 5. Box Height at rear-right (single mode only)
    if (!this.showTwin) {
      addDimLine(
        g,
        new THREE.Vector3(width / 2, deckTop, -depth / 2),
        new THREE.Vector3(width / 2, totalH, -depth / 2),
        new THREE.Vector3(4.8, 0, 0),
        `${boxH.toFixed(1)}" box`,
        false
      );
    }

    // 6. Variant-specific interior clear bay / lane lines (accent)
    if (isDeep) {
      // Clear pull-out lane depth along Lane 1 top
      addDimLine(
        g,
        new THREE.Vector3(-7.25, totalH, -depth / 2 + t),
        new THREE.Vector3(-7.25, totalH, depth / 2 - t),
        new THREE.Vector3(0, 3.8, 0),
        `${formatInches(innerD)} lane`,
        true
      );

      // 3 Front lane clear widths above front threshold
      const lane1Start = -width / 2 + t;
      const lane1End = lane1Start + 7.0;
      const lane2Start = lane1End + t;
      const lane2End = lane2Start + lane2W;
      const lane3Start = lane2End + t;
      const lane3End = width / 2 - t;
      const yFront = deckTop + 9.5;

      addDimLine(
        g,
        new THREE.Vector3(lane1Start, yFront, depth / 2 - 2),
        new THREE.Vector3(lane1End, yFront, depth / 2 - 2),
        new THREE.Vector3(0, 3.6, 0),
        '7.0"',
        true
      );
      addDimLine(
        g,
        new THREE.Vector3(lane2Start, yFront, depth / 2 - 2),
        new THREE.Vector3(lane2End, yFront, depth / 2 - 2),
        new THREE.Vector3(0, 3.6, 0),
        formatInches(lane2W),
        true
      );
      addDimLine(
        g,
        new THREE.Vector3(lane3Start, yFront, depth / 2 - 2),
        new THREE.Vector3(lane3End, yFront, depth / 2 - 2),
        new THREE.Vector3(0, 3.6, 0),
        '6.5"',
        true
      );
    } else {
      // Wide clear interior width above Bay 1
      addDimLine(
        g,
        new THREE.Vector3(-innerW / 2, totalH, -9.8),
        new THREE.Vector3(innerW / 2, totalH, -9.8),
        new THREE.Vector3(0, 3.8, 0),
        `${formatInches(innerW)} clear`,
        true
      );

      // Wide Bay 1-4 clear depths stepped along right upper profile
      const rx = width / 2 - 2.2;
      const bays = [
        { z1: -13.5 + t, z2: -13.5 + 7.25, y: totalH, label: '6.5"' },
        { z1: -13.5 + 7.25 + t, z2: -13.5 + 14.5, y: deckTop + 28.0, label: '6.5"' },
        { z1: -13.5 + 14.5 + t, z2: -13.5 + 20.5, y: deckTop + 21.0, label: '5.25"' },
        { z1: -13.5 + 20.5 + t, z2: 13.5 - t, y: deckTop + 15.0, label: '5.0"' },
      ];
      for (const b of bays) {
        addDimLine(
          g,
          new THREE.Vector3(rx, b.y, b.z1),
          new THREE.Vector3(rx, b.y, b.z2),
          new THREE.Vector3(0, 3.0, 0),
          b.label,
          true
        );
      }
    }

    // 7. Twin-docked caster kingpin spacing on floor
    if (this.showTwin) {
      const kpLeft = isDeep ? 7.25 : 13.75;
      const kpRight = width - kpLeft;
      const zFront = 11.0;
      addDimLine(
        g,
        new THREE.Vector3(kpLeft, 0.12, zFront),
        new THREE.Vector3(kpRight, 0.12, zFront),
        new THREE.Vector3(0, 0, isDeep ? 8.2 : 8.8),
        isDeep ? '8.50" kingpins' : '9.50" kingpins',
        true
      );
    }

    g.visible = this.showDims && this.explodeCurrent < 0.12 && this.activeStep === 0;
    this.dimGroup = g;
    this.scene.add(g);
  }

  _updateSelectedPartLabel() {
    if (this.selDimSprite) {
      this.scene.remove(this.selDimSprite);
      this.selDimSprite = null;
    }
    if (!this.showDims || !this.selectedPartId) return;

    const mesh = this.partMap.get(this.selectedPartId);
    if (!mesh || !mesh.visible) return;

    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const sprite = createDimSprite(mesh.userData.part.dims, true);
    sprite.position.set(center.x, box.max.y + 2.4, center.z);
    this.selDimSprite = sprite;
    this.scene.add(sprite);
  }

  _rebuildGeometry() {
    this.mainCartGroup.clear();
    if (this.twinGroup) {
      this.scene.remove(this.twinGroup);
      this.twinGroup = null;
    }

    this.partMeshes = [];
    this.partMap.clear();
    this.pocketGroups = [];
    this.casterGroups = [];
    this.knobMeshes = [];

    if (!this.pocketMarkerGeo) {
      this.pocketMarkerGeo = createPocketMarkerGeo();
      this.pocketDotGeo = new THREE.CircleGeometry(0.08, 12);
      this.pocketMat = new THREE.MeshBasicMaterial({ color: '#22577A', side: THREE.DoubleSide });
      this.pocketDotMat = new THREE.MeshBasicMaterial({ color: '#FCFBF7', side: THREE.DoubleSide });
    }

    const isDeep = this.variantId === 'deep';
    const meta = getVariantMeta(this.variantId);
    const parts = getVariantParts(this.variantId, this.plyThickness);
    const { deckTop, innerW, innerD } = getDerivedDims(this.plyThickness, this.variantId);

    const shapes = {
      side: makeShape([[0, 0], [27, 0], [27, 10], [5, 32], [0, 32]]),
      center: makeShape([[0, 0], [11, 0], [11, 10], [0, 21]]),
      'v2-side': makeShape([[0, 0], [27, 0], [27, 9.5], [7, 23], [0, 23]]),
      'v2-div-a': makeShape([[0, 0], [innerD, 0], [innerD, 9.5], [6.25, 23], [0, 23]]),
      'v2-div-b': makeShape([[0, 0], [innerD, 0], [innerD, 9.5], [12.75, 14], [0, 14]]),
    };

    for (const part of parts) {
      let geom;
      const isExtruded = Boolean(shapes[part.shapeType]);
      if (isExtruded) {
        geom = new THREE.ExtrudeGeometry(shapes[part.shapeType], { depth: this.plyThickness, bevelEnabled: false });
      } else {
        geom = new THREE.BoxGeometry(part.boxSize[0], part.boxSize[1], part.boxSize[2]);
      }

      const mat = this._makeMaterial(BOARD_MAP[part.boardId].color);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      if (isExtruded) {
        mesh.rotation.y = -Math.PI / 2;
      }

      const edgeGeom = new THREE.EdgesGeometry(geom, 24);
      const edgeMat = new THREE.LineBasicMaterial({ color: '#4A4034', transparent: true, opacity: 0.42 });
      const edges = new THREE.LineSegments(edgeGeom, edgeMat);
      mesh.add(edges);

      if (part.pocketHoles && part.pocketHoles.length > 0) {
        const pGroup = new THREE.Group();
        for (const hole of part.pocketHoles) {
          const marker = new THREE.Group();
          const body = new THREE.Mesh(this.pocketMarkerGeo, this.pocketMat);
          const dot = new THREE.Mesh(this.pocketDotGeo, this.pocketDotMat);
          dot.position.set(0, 0.04, 0.012);
          marker.add(body);
          marker.add(dot);

          const n = new THREE.Vector3(...hole.normal).normalize();
          const a = new THREE.Vector3(...hole.aim).normalize();
          const xAxis = new THREE.Vector3().crossVectors(a, n).normalize();
          const rotMat = new THREE.Matrix4().makeBasis(xAxis, a, n);
          marker.quaternion.setFromRotationMatrix(rotMat);
          marker.position.set(...hole.local3d).addScaledVector(n, 0.04);
          pGroup.add(marker);
        }
        pGroup.visible = this.showPockets;
        mesh.add(pGroup);
        this.pocketGroups.push(pGroup);
      }

      const basePos = new THREE.Vector3(...(this.showTwin && part.twinPos ? part.twinPos : part.pos));
      const explodeVec = new THREE.Vector3(...part.explode);
      mesh.position.copy(basePos).addScaledVector(explodeVec, this.explodeCurrent);

      mesh.userData = {
        part,
        basePos,
        singlePos: new THREE.Vector3(...part.pos),
        twinPos: part.twinPos ? new THREE.Vector3(...part.twinPos) : null,
        explodeVec,
        edges,
      };

      this.mainCartGroup.add(mesh);
      this.partMeshes.push(mesh);
      this.partMap.set(part.id, mesh);
    }

    // 4 Casters under runners
    const casterCoords = isDeep
      ? [
          { x: -7.25, z: -11.0, locking: false },
          { x: 7.25, z: -11.0, locking: false },
          { x: -7.25, z: 11.0, locking: true },
          { x: 7.25, z: 11.0, locking: true },
        ]
      : [
          { x: -13.75, z: -11.75, locking: false },
          { x: 13.75, z: -11.75, locking: false },
          { x: -13.75, z: 11.0, locking: true },
          { x: 13.75, z: 11.0, locking: true },
        ];

    for (const c of casterCoords) {
      const cg = buildCasterMesh(c.locking);
      const basePos = new THREE.Vector3(c.x, 0, c.z);
      const explodeVec = new THREE.Vector3(c.x < 0 ? -4 : 4, -8, c.z < 0 ? -4 : 4);
      cg.position.copy(basePos).addScaledVector(explodeVec, this.explodeCurrent);
      cg.userData = { basePos, explodeVec };
      this.mainCartGroup.add(cg);
      this.casterGroups.push(cg);
    }

    // Exterior star knobs on the 3 tie-plates
    const insertMat = new THREE.MeshStandardMaterial({ color: '#262420', roughness: 0.35, metalness: 0.3 });
    const insertPoints = isDeep
      ? [
          { pos: [10.0, deckTop + 21.375, -13.5 - this.plyThickness - 0.35], exp: [4, 5.5, -15] },
          { pos: [10.0, deckTop + 3.25, -13.5 - this.plyThickness - 0.35], exp: [4, 0, -15] },
          { pos: [10.0, deckTop + 4.5, 13.5 + this.plyThickness + 0.35], exp: [4, 1.5, 15] },
        ]
      : [
          { pos: [17.0, deckTop + 30.375, -13.5 - this.plyThickness - 0.35], exp: [4, 7, -15.5] },
          { pos: [17.0, deckTop + 1.625, -13.5 - this.plyThickness - 0.35], exp: [4, 0, -15.5] },
          { pos: [17.0, deckTop + 4.0, 13.5 + this.plyThickness + 0.35], exp: [4, 1.5, 16.5] },
        ];

    for (const p of insertPoints) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.55, 0.7, 6), insertMat);
      knob.rotation.x = Math.PI / 2;
      const basePos = new THREE.Vector3(...p.pos);
      const explodeVec = new THREE.Vector3(...p.exp);
      knob.position.copy(basePos).addScaledVector(explodeVec, this.explodeCurrent);
      knob.userData = { basePos, explodeVec };
      this.mainCartGroup.add(knob);
      this.knobMeshes.push(knob);
    }

    // Test-Load Cabinet Panels Group
    this.loadGroup = new THREE.Group();
    const loadMat1 = new THREE.MeshStandardMaterial({ color: '#8A5A2B', transparent: true, opacity: 0.52, roughness: 0.65 });
    const loadMat2 = new THREE.MeshStandardMaterial({ color: '#3B6E8C', transparent: true, opacity: 0.48, roughness: 0.65 });
    const loadMat3 = new THREE.MeshStandardMaterial({ color: '#4A7C59', transparent: true, opacity: 0.5, roughness: 0.65 });

    if (isDeep) {
      for (let i = 0; i < 2; i++) {
        const pSide = new THREE.Mesh(new THREE.BoxGeometry(0.72, 34.5, 24.0), loadMat1);
        pSide.position.set(-9.8 + i * 1.15, deckTop + 17.25, -13.5 + this.plyThickness + 12.0);
        this.loadGroup.add(pSide);
      }
      for (let i = 0; i < 2; i++) {
        const pRip = new THREE.Mesh(new THREE.BoxGeometry(0.72, 48.0, 24.0), loadMat2);
        pRip.position.set(-6.8 + i * 1.15, deckTop + 24.0, -13.5 + this.plyThickness + 12.0);
        this.loadGroup.add(pRip);
      }
      for (let i = 0; i < 2; i++) {
        const pMid = new THREE.Mesh(new THREE.BoxGeometry(0.5, 18.0, 24.0), loadMat3);
        pMid.position.set(-1.2 + i * 1.1, deckTop + 9.0, -13.5 + this.plyThickness + 12.0);
        this.loadGroup.add(pMid);
      }
      const lane3X = 11.5 - this.plyThickness - 3.25;
      const pFront = new THREE.Mesh(new THREE.BoxGeometry(1.0, 12.0, 10.5), loadMat1);
      pFront.position.set(lane3X, deckTop + 6.0, 6.4);
      this.loadGroup.add(pFront);

      const pCubLow = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.5, 10.0), loadMat2);
      pCubLow.position.set(lane3X, deckTop + 2.25, -6.75);
      this.loadGroup.add(pCubLow);

      const pCubHigh = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.5, 10.0), loadMat3);
      pCubHigh.position.set(lane3X, deckTop + 7.5 + 2.25, -6.75);
      this.loadGroup.add(pCubHigh);
    } else {
      for (let i = 0; i < 2; i++) {
        const pSide = new THREE.Mesh(new THREE.BoxGeometry(34.5, 24.0, 0.72), loadMat1);
        pSide.position.set(0, deckTop + 12.0, -13.5 + this.plyThickness + 1.1 + i * 1.1);
        this.loadGroup.add(pSide);
      }
      for (let i = 0; i < 2; i++) {
        const pRip = new THREE.Mesh(new THREE.BoxGeometry(27.0, 48.0, 0.72), loadMat2);
        pRip.position.set(3.5, deckTop + 24.0, -13.5 + this.plyThickness + 3.6 + i * 1.1);
        this.loadGroup.add(pRip);
      }
      for (let i = 0; i < 2; i++) {
        const pMid = new THREE.Mesh(new THREE.BoxGeometry(Math.min(30, innerW - 2), 18.0, 0.5), loadMat3);
        pMid.position.set(-1.5, deckTop + 9.0, -13.5 + 9.5 + i * 1.1);
        this.loadGroup.add(pMid);
      }
      const pB3 = new THREE.Mesh(new THREE.BoxGeometry(14.0, 14.5, 0.72), loadMat1);
      pB3.position.set(-9.0, deckTop + 7.25, -13.5 + 17.5);
      this.loadGroup.add(pB3);

      const pB4 = new THREE.Mesh(new THREE.BoxGeometry(14.5, 8.5, 0.72), loadMat2);
      pB4.position.set(9.0, deckTop + 4.25, -13.5 + 23.6);
      this.loadGroup.add(pB4);
    }

    this.loadGroup.visible = this.showLoad && this.explodeCurrent < 0.05 && this.activeStep === 0;
    this.mainCartGroup.add(this.loadGroup);

    // Twin Dock Module 2
    const twinShift = meta.width;
    const seamX = meta.width / 2;
    this.twinGroup = new THREE.Group();
    for (const mesh of this.partMeshes) {
      if (mesh.userData.part.step === 7) continue;
      const twinMat = mesh.material.clone();
      const clone = new THREE.Mesh(mesh.geometry, twinMat);
      clone.rotation.copy(mesh.rotation);
      clone.position.copy(mesh.userData.basePos).add(new THREE.Vector3(twinShift, 0, 0));
      clone.castShadow = true;
      clone.receiveShadow = true;
      const edgeClone = new THREE.LineSegments(mesh.userData.edges.geometry, mesh.userData.edges.material.clone());
      clone.add(edgeClone);
      this.twinGroup.add(clone);
    }
    for (const cg of this.casterGroups) {
      const cClone = cg.clone();
      cClone.position.x = cg.userData.basePos.x + twinShift;
      cClone.position.y = 0;
      cClone.position.z = cg.userData.basePos.z;
      this.twinGroup.add(cClone);
    }

    const ringGeom = new THREE.RingGeometry(3.45, 3.65, 48);
    ringGeom.rotateX(-Math.PI / 2);
    const kpOffset = isDeep ? 7.25 : 13.75;
    const zVals = isDeep ? [-11.0, 11.0] : [-11.75, 11.0];
    for (const rx of [kpOffset, twinShift - kpOffset]) {
      for (const rz of zVals) {
        const ring = new THREE.Mesh(
          ringGeom,
          new THREE.MeshBasicMaterial({ color: '#B84A24', side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
        );
        ring.position.set(rx, 0.08, rz);
        this.twinGroup.add(ring);
      }
    }

    const seamZ = 16;
    const seamLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(seamX, 0.12, -seamZ), new THREE.Vector3(seamX, 0.12, seamZ)]),
      new THREE.LineBasicMaterial({ color: '#B84A24' })
    );
    this.twinGroup.add(seamLine);

    this.twinGroup.visible = this.showTwin && this.explodeCurrent < 0.05;
    this.scene.add(this.twinGroup);

    this._buildDimensionLines();
    this._applyVisualStates();
  }

  setVariant(variantId) {
    this.variantId = variantId;
    this.selectedPartId = null;
    this._rebuildGeometry();
    this.setCameraPreset(this.showTwin ? 'isoTwin' : 'iso');
  }

  setThickness(t) {
    this.plyThickness = t;
    this._rebuildGeometry();
  }

  setExplode(fraction) {
    this.explodeTarget = THREE.MathUtils.clamp(fraction, 0, 1);
  }

  setShowDims(enabled) {
    this.showDims = enabled;
    if (this.dimGroup) {
      this.dimGroup.visible = enabled && this.explodeCurrent < 0.12 && this.activeStep === 0;
    }
    this._updateSelectedPartLabel();
  }

  setShowPockets(enabled) {
    this.showPockets = enabled;
    for (const pg of this.pocketGroups) {
      pg.visible = enabled;
    }
  }

  setColorByScrap(enabled) {
    this.colorByScrap = enabled;
    this._rebuildGeometry();
  }

  setShowLoad(enabled) {
    this.showLoad = enabled;
    if (this.loadGroup) this.loadGroup.visible = enabled && this.explodeCurrent < 0.05 && this.activeStep === 0;
  }

  setShowTwin(enabled) {
    this.showTwin = enabled;
    if (this.twinGroup) this.twinGroup.visible = enabled && this.explodeCurrent < 0.05;

    for (const mesh of this.partMeshes) {
      if (mesh.userData.twinPos) {
        mesh.userData.basePos.copy(enabled ? mesh.userData.twinPos : mesh.userData.singlePos);
        mesh.position.copy(mesh.userData.basePos).addScaledVector(mesh.userData.explodeVec, this.explodeCurrent);
      }
    }
    this._buildDimensionLines();
    this.setCameraPreset(enabled ? 'isoTwin' : 'iso');
  }

  setActiveStep(step) {
    this.activeStep = step;
    this._applyVisualStates();
  }

  setSelectedPart(partId) {
    this.selectedPartId = partId;
    this._applyVisualStates();
  }

  _applyVisualStates() {
    const hasSelection = Boolean(this.selectedPartId);

    for (const mesh of this.partMeshes) {
      const { part, edges } = mesh.userData;
      const visibleInStep = this.activeStep === 0 || part.step <= this.activeStep;
      mesh.visible = visibleInStep;

      const isSelected = part.id === this.selectedPartId;
      const isCurrentStep = this.activeStep > 0 && part.step === this.activeStep;

      if (isSelected) {
        mesh.material.emissive.set('#B84A24');
        mesh.material.emissiveIntensity = 0.28;
        mesh.material.opacity = 1;
        mesh.material.transparent = false;
        edges.material.color.set('#1D1A16');
        edges.material.opacity = 0.95;
      } else if (hasSelection) {
        mesh.material.emissive.set('#000000');
        mesh.material.emissiveIntensity = 0;
        mesh.material.transparent = true;
        mesh.material.opacity = 0.48;
        edges.material.color.set('#4A4034');
        edges.material.opacity = 0.25;
      } else if (isCurrentStep) {
        mesh.material.emissive.set('#B84A24');
        mesh.material.emissiveIntensity = 0.16;
        mesh.material.transparent = false;
        mesh.material.opacity = 1;
        edges.material.color.set('#1D1A16');
        edges.material.opacity = 0.7;
      } else {
        mesh.material.emissive.set('#000000');
        mesh.material.emissiveIntensity = 0;
        mesh.material.transparent = false;
        mesh.material.opacity = 1;
        edges.material.color.set('#4A4034');
        edges.material.opacity = 0.42;
      }
    }

    const showCasters = this.activeStep === 0 || this.activeStep >= 2;
    for (const cg of this.casterGroups) cg.visible = showCasters;

    const showKnobs = this.activeStep === 0 || this.activeStep >= 7;
    for (const km of this.knobMeshes) km.visible = showKnobs;

    if (this.loadGroup) {
      this.loadGroup.visible = this.showLoad && this.explodeCurrent < 0.05 && this.activeStep === 0;
    }
    if (this.dimGroup) {
      this.dimGroup.visible = this.showDims && this.explodeCurrent < 0.12 && this.activeStep === 0;
    }
    for (const pg of this.pocketGroups) {
      pg.visible = this.showPockets;
    }
    this._updateSelectedPartLabel();
  }

  setCameraPreset(preset) {
    const meta = getVariantMeta(this.variantId);
    const isDeep = this.variantId === 'deep';
    const cx = this.showTwin ? meta.width / 2 : 0;
    const cy = isDeep ? 15 : 18;
    const distScale = this.showTwin ? 1.32 : 1;

    const presets = {
      iso: { pos: [(isDeep ? 54 : 52) * distScale + cx, (isDeep ? 36 : 40) * distScale, (isDeep ? 62 : 58) * distScale], target: [cx, cy, 0] },
      isoTwin: { pos: [cx + 56, 44, 72], target: [cx, cy, 0] },
      front: { pos: [cx, cy + 4, (isDeep ? 78 : 74) * distScale], target: [cx, cy, 0] },
      side: { pos: [(isDeep ? 78 : 74) + cx, cy + 5, 0], target: [cx, cy, 0] },
      rear: { pos: [cx, cy + 5, -(isDeep ? 78 : 74) * distScale], target: [cx, cy, 0] },
      under: { pos: [36 + cx, 8, 44], target: [cx, 6, 0] },
    };

    const p = presets[preset] || presets.iso;
    this.cameraAnim = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...p.pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...p.target),
      progress: 0,
    };
  }

  _bindEvents() {
    this._lastW = 0;
    this._lastH = 0;
    const resize = () => {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const w = Math.floor(parent.clientWidth);
      const h = Math.floor(parent.clientHeight);
      if (w <= 0 || h <= 0) return;
      if (w === this._lastW && h === this._lastH) return;
      this._lastW = w;
      this._lastH = h;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };

    this.resizeObserver = new ResizeObserver(() => requestAnimationFrame(resize));
    this.resizeObserver.observe(this.canvas.parentElement);
    resize();

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 5) return;

      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const visibleMeshes = this.partMeshes.filter((m) => m.visible);
      const hits = this.raycaster.intersectObjects(visibleMeshes, false);

      if (hits.length > 0) this.onSelectPart(hits[0].object.userData.part.id);
      else this.onSelectPart(null);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.partMeshes.filter((m) => m.visible), false);
      this.canvas.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const diff = this.explodeTarget - this.explodeCurrent;
    if (Math.abs(diff) > 0.001) {
      this.explodeCurrent += diff * 0.14;
      for (const mesh of this.partMeshes) {
        const { basePos, explodeVec } = mesh.userData;
        mesh.position.copy(basePos).addScaledVector(explodeVec, this.explodeCurrent);
      }
      for (const cg of this.casterGroups) {
        const { basePos, explodeVec } = cg.userData;
        cg.position.copy(basePos).addScaledVector(explodeVec, this.explodeCurrent);
      }
      for (const km of this.knobMeshes) {
        const { basePos, explodeVec } = km.userData;
        km.position.copy(basePos).addScaledVector(explodeVec, this.explodeCurrent);
      }
      if (this.loadGroup) {
        this.loadGroup.visible = this.showLoad && this.explodeCurrent < 0.05 && this.activeStep === 0;
      }
      if (this.twinGroup) {
        this.twinGroup.visible = this.showTwin && this.explodeCurrent < 0.05;
      }
      if (this.dimGroup) {
        this.dimGroup.visible = this.showDims && this.explodeCurrent < 0.12 && this.activeStep === 0;
      }
      if (this.selDimSprite && this.selectedPartId) {
        const mesh = this.partMap.get(this.selectedPartId);
        if (mesh) {
          const box = new THREE.Box3().setFromObject(mesh);
          const center = box.getCenter(new THREE.Vector3());
          this.selDimSprite.position.set(center.x, box.max.y + 2.4, center.z);
        }
      }
    }

    if (this.cameraAnim) {
      this.cameraAnim.progress = Math.min(1, this.cameraAnim.progress + 0.075);
      const t = 1 - Math.pow(1 - this.cameraAnim.progress, 3);
      this.camera.position.lerpVectors(this.cameraAnim.startPos, this.cameraAnim.endPos, t);
      this.controls.target.lerpVectors(this.cameraAnim.startTarget, this.cameraAnim.endTarget, t);
      if (this.cameraAnim.progress >= 1) this.cameraAnim = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
