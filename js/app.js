const canvas = document.querySelector('#fire-canvas');
const context = canvas.getContext('2d');
const staticOverlay = document.querySelector('#static-overlay');
const staticContext = staticOverlay.getContext('2d');
const paletteButton = document.querySelector('#palette-button');
const paletteName = document.querySelector('#palette-name');
const extinguishButton = document.querySelector('#extinguish-button');
const extinguishLabelElement = document.querySelector('#extinguish-label');
const fireControls = document.querySelector('.fire-controls');
const fireSpeed = document.querySelector('#fire-speed');
const pixelSizeControl = document.querySelector('#pixel-size');
const menuToggle = document.querySelector('#menu-toggle');
const controlsMenu = document.querySelector('.controls-menu');
const playButton = document.querySelector('#play-button');
const stepButton = document.querySelector('#step-button');
const resetButton = document.querySelector('#reset-button');
const displayButton = document.querySelector('#display-button');
const displayNumberIcon = document.querySelector('#display-number-icon');
const displayFireIcon = document.querySelector('#display-fire-icon');
let showNumbers = false;
let pixelSize = 8;
const numberCanvas = document.createElement('canvas');
const numberContext = numberCanvas.getContext('2d');
numberCanvas.id = 'number-canvas';
numberCanvas.setAttribute('aria-hidden', 'true');
canvas.insertAdjacentElement('afterend', numberCanvas);

const doomPalette = [
  '#070707', // 0
  '#1F0707', // 1
  '#2F0F07', // 2
  '#470F07', // 3
  '#571707', // 4
  '#671F07', // 5
  '#771F07', // 6
  '#8F2707', // 7
  '#9F2F07', // 8
  '#AF3F07', // 9
  '#BF4707', // 10
  '#C74707', // 11
  '#DF4F07', // 12
  '#DF5707', // 13
  '#DF5707', // 14
  '#D75F07', // 15
  '#D75F07', // 16
  '#D7670F', // 17
  '#CF6F0F', // 18
  '#CF770F', // 19
  '#CF7F0F', // 20
  '#CF8717', // 21
  '#C78717', // 22
  '#C78F17', // 23
  '#C7971F', // 24
  '#BF9F1F', // 25
  '#BF9F1F', // 26
  '#BFA727', // 27
  '#BFA727', // 28
  '#BFAF2F', // 29
  '#B7AF2F', // 30
  '#B7B72F', // 31
  '#B7B737', // 32
  '#CFCF6F', // 33
  '#DFDF9F', // 34
  '#EFEFC7', // 35
  '#FFFFFF', // 36
];

function createPalette(stops) {
  return Array.from({ length: 37 }, (_, index) => {
    const position = (index / 36) * (stops.length - 1);
    const lowerIndex = Math.floor(position);
    const upperIndex = Math.min(lowerIndex + 1, stops.length - 1);
    const mix = position - lowerIndex;
    const lower = stops[lowerIndex];
    const upper = stops[upperIndex];
    const red = Math.round(lower[0] + (upper[0] - lower[0]) * mix);
    const green = Math.round(lower[1] + (upper[1] - lower[1]) * mix);
    const blue = Math.round(lower[2] + (upper[2] - lower[2]) * mix);
    return `rgb(${red}, ${green}, ${blue})`;
  });
}

const palettes = {
  DOOM: doomPalette,
  Green: createPalette([[1, 8, 3], [4, 55, 20], [14, 142, 52], [93, 235, 120], [239, 255, 241]]),
  Blue: createPalette([[0, 0, 0], [4, 29, 76], [11, 113, 191], [62, 200, 247], [235, 252, 255]]),
  Magic: createPalette([[0, 0, 0], [59, 8, 121], [146, 34, 196], [241, 82, 225], [255, 241, 255]]),
};

function colorToRgb(color) {
  if (color.startsWith('#')) {
    return [
      Number.parseInt(color.slice(1, 3), 16),
      Number.parseInt(color.slice(3, 5), 16),
      Number.parseInt(color.slice(5, 7), 16),
    ];
  }

  return color.match(/\d+/g).map(Number);
}

const paletteRgb = Object.fromEntries(
  Object.entries(palettes).map(([name, palette]) => [name, palette.map(colorToRgb)]),
);

const paletteGradients = {
  DOOM: 'linear-gradient(to bottom, #741306, #ea5705 48%, #fff7be)',
  Green: 'linear-gradient(to bottom, #063d16, #20a951 48%, #d8ffdb)',
  Blue: 'linear-gradient(to bottom, #062c63, #168dd2 48%, #ddfbff)',
  Magic: 'linear-gradient(to bottom, #3b0a76, #d93bd4 48%, #fff0ff)',
};

const paletteOrder = Object.keys(palettes);
let paletteIndex = 0;
let firePalette = palettes[paletteOrder[paletteIndex]];
let displayedPaletteName = paletteOrder[paletteIndex];
let paletteTransition = null;
const paletteTransitionFeather = 12;
const paletteTransitionSpeed = 2;

let columns = 0;
let rows = 0;
let lastUpdateTime = 0;
let fireState = [];
let bottomRow = 0;
let updateDelay = 15;
let fuelEnabled = true;
let animationRunning = true;
let firePaused = false;
let fireFrame = null;
let pointerFire = {
  active: false,
  x: 0,
  y: 0,
  expiresAt: 0,
};

const pointerFireDuration = 3000;
const pointerHoldDuration = 1750;
const partialSmokeDelay = 750;
const partialSmokeExtraDuration = 1000;
const cursorSmokeExtraDuration = 2000;
let pointerFireTimer = null;
let pointerHoldTimer = null;
let pointerHoldSparkInterval = null;
let pointerHoldStartedAt = 0;
let cursorSmoke = [];
let cursorSmokeEndsAt = 0;
let partialSmokeEndsAt = 0;
let pointerIsInsideCanvas = false;
let pointerIsPressed = false;

initializeFire();
drawStaticOverlay();
updateControlLabels();

function getIndex(x, y) {
  return x + y * columns;
}

const maximumHeat = 36;


fireFrame = requestAnimationFrame(updateFire);

function createGrid() {
  columns = Math.ceil(window.innerWidth / pixelSize);
  rows = Math.ceil(window.innerHeight / pixelSize);

  // The CSS stretches this low resolution canvas to the viewport.
  // Each canvas pixel becomes one fire pixel on screen.
  canvas.width = columns;
  canvas.height = rows;
  clearGrid();
}

function initializeFire() {
  createGrid();
  fireState = new Array(columns * rows).fill(0);
  bottomRow = rows - 1;
}

function resizeFire() {
  const previousState = fireState;
  const previousColumns = columns;
  const previousRows = rows;

  createGrid();
  drawStaticOverlay();
  const resizedState = new Array(columns * rows).fill(0);

  for (let y = 0; y < rows; y += 1) {
    const previousY = Math.min(Math.floor((y * previousRows) / rows), previousRows - 1);

    for (let x = 0; x < columns; x += 1) {
      const previousX = Math.min(Math.floor((x * previousColumns) / columns), previousColumns - 1);
      resizedState[getIndex(x, y)] = previousState[previousX + previousY * previousColumns];
    }
  }

  fireState = resizedState;
  bottomRow = rows - 1;
  renderFuel();
  renderFire();
}

function drawStaticOverlay() {
  const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.ceil(window.innerWidth * devicePixelRatio);
  const height = Math.ceil(window.innerHeight * devicePixelRatio);

  staticOverlay.width = width;
  staticOverlay.height = height;
  numberCanvas.width = width;
  numberCanvas.height = height;

  const noise = staticContext.createImageData(width, height);

  for (let index = 0; index < noise.data.length; index += 4) {
    const shade = Math.floor(Math.random() * 256);
    noise.data[index] = shade;
    noise.data[index + 1] = shade;
    noise.data[index + 2] = shade;
    noise.data[index + 3] = 255;
  }

  staticContext.putImageData(noise, 0, 0);
}

function updateControlLabels() {
  paletteName.textContent = paletteOrder[paletteIndex];
  paletteButton.style.setProperty('--palette-gradient', paletteGradients[paletteOrder[paletteIndex]]);
  extinguishButton.style.setProperty('--palette-gradient', paletteGradients[paletteOrder[paletteIndex]]);
}

function cyclePalette() {
  paletteIndex = (paletteIndex + 1) % paletteOrder.length;
  const nextPaletteName = paletteOrder[paletteIndex];
  paletteTransition = {
    from: displayedPaletteName,
    to: nextPaletteName,
    front: bottomRow,
  };
  displayedPaletteName = nextPaletteName;
  updateControlLabels();
}

function blendColor(from, to, amount) {
  const red = Math.round(from[0] + (to[0] - from[0]) * amount);
  const green = Math.round(from[1] + (to[1] - from[1]) * amount);
  const blue = Math.round(from[2] + (to[2] - from[2]) * amount);
  return `rgb(${red}, ${green}, ${blue})`;
}

function getFireColor(heat, y) {
  if (!paletteTransition) return firePalette[heat];

  const blendStart = paletteTransition.front - paletteTransitionFeather;
  const amount = Math.min(1, Math.max(0, (y - blendStart) / paletteTransitionFeather));

  if (amount === 0) return palettes[paletteTransition.from][heat];
  if (amount === 1) return palettes[paletteTransition.to][heat];

  return blendColor(
    paletteRgb[paletteTransition.from][heat],
    paletteRgb[paletteTransition.to][heat],
    amount,
  );
}

function advancePaletteTransition() {
  if (!paletteTransition) return;

  paletteTransition.front -= paletteTransitionSpeed;

  if (paletteTransition.front + paletteTransitionFeather < 0) {
    firePalette = palettes[paletteTransition.to];
    paletteTransition = null;
  }
}

function updateExtinguishLabel() {
  extinguishLabelElement.textContent = fuelEnabled ? 'Extinguish' : 'Ignite';
}

function extinguishFire() {
  if (!fuelEnabled) {
    igniteFire();
    return;
  }

  fuelEnabled = false;
  clearCursorEffects();
  for (let x = 0; x < columns; x += 1) {
    fireState[getIndex(x, bottomRow)] = 0;
  }
  updateExtinguishLabel();
}

function igniteFire() {
  const wasRunning = animationRunning;

  fuelEnabled = true;
  animationRunning = true;
  updateExtinguishLabel();
  updateResetButton();

  if (!wasRunning && !firePaused) fireFrame = requestAnimationFrame(updateFire);
}

function setPixel(x, y, color) {
  if (x < 0 || x >= columns || y < 0 || y >= rows) return;
  context.fillStyle = color;
  context.fillRect(x, y, 1, 1);
}

function clearGrid() {
  context.clearRect(0, 0, columns, rows);
}

function renderFuel(){
  if (!fuelEnabled) return;

  // Put maximum heat into every cell on the bottom row.
  for (let x = 0; x < columns; x += 1) {
    fireState[getIndex(x, bottomRow)] = maximumHeat;
  }
}
function renderFire(){
  if (showNumbers) {
    renderFireNumbers();
    return;
  }

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const heat = fireState[getIndex(x, y)];
      setPixel(x, y, getFireColor(heat, y));
    }
  }
}

function renderFireNumbers() {
  const cellWidth = numberCanvas.width / columns;
  const cellHeight = numberCanvas.height / rows;
  numberContext.fillStyle = '#000';
  numberContext.fillRect(0, 0, numberCanvas.width, numberCanvas.height);
  numberContext.font = `${Math.max(1, cellHeight * 0.8)}px monospace`;
  numberContext.textAlign = 'center';
  numberContext.textBaseline = 'middle';

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const heat = fireState[getIndex(x, y)];
      numberContext.fillStyle = getFireColor(heat, y);
      numberContext.fillText(String(heat), (x + 0.5) * cellWidth, (y + 0.5) * cellHeight, cellWidth * 0.95);
    }
  }
}

function renderCursorSmoke() {
  const heldDuration = performance.now() - pointerHoldStartedAt;
  const partialSmokeActive = pointerIsPressed && heldDuration >= partialSmokeDelay;
  const heldSmokeActive = pointerIsPressed && heldDuration >= pointerHoldDuration;
  const fullSmokeActive = pointerFire.active || heldSmokeActive || performance.now() < cursorSmokeEndsAt;
  const partialSmokeTailActive = performance.now() < partialSmokeEndsAt;
  const smokeStrength = fullSmokeActive ? 2 : partialSmokeActive || partialSmokeTailActive ? 1 : 0;

  if (smokeStrength) {
    for (let particle = 0; particle < smokeStrength; particle += 1) {
      cursorSmoke.push({
        x: pointerFire.x + Math.floor(Math.random() * 5) - 2,
        y: pointerFire.y - 1 - Math.floor(Math.random() * 3),
        shade: 112 + Math.floor(Math.random() * 74),
        life: 16 + Math.floor(Math.random() * 14),
      });
    }
  }

  cursorSmoke = cursorSmoke.filter((particle) => {
    particle.x -= 0.08 + Math.random() * 0.12;
    particle.y -= 0.12 + Math.random() * 0.12;
    particle.life -= 1;

    if (particle.life <= 0) return false;

    const x = Math.round(particle.x);
    const y = Math.round(particle.y);
    const color = `rgb(${particle.shade}, ${particle.shade}, ${particle.shade})`;

    if (showNumbers) {
      const cellWidth = numberCanvas.width / columns;
      const cellHeight = numberCanvas.height / rows;
      numberContext.fillStyle = color;
      numberContext.fillText(String(Math.max(0, Math.min(36, particle.life))), (x + 0.5) * cellWidth, (y + 0.5) * cellHeight, cellWidth * 0.95);
    } else {
      setPixel(x, y, color);
    }
    return true;
  });
}

function setPointerFirePosition(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - bounds.left) * columns / bounds.width);
  const y = Math.floor((event.clientY - bounds.top) * rows / bounds.height);

  pointerFire.x = Math.max(0, Math.min(columns - 1, x));
  pointerFire.y = Math.max(0, Math.min(rows - 1, y));
}

function updatePointerFire(event) {
  if (!fuelEnabled || !animationRunning) return;

  pointerIsInsideCanvas = true;
  setPointerFirePosition(event);

  if (pointerFire.y >= Math.floor(rows * 2 / 3) && !pointerFireTimer) {

    pointerFireTimer = window.setTimeout(() => {
      if (pointerFire.y >= Math.floor(rows * 2 / 3)){
        activatePointerFire();
      }
      pointerFireTimer = null;
    }, pointerHoldDuration);


   /* pointerFire.active = true;
    pointerFire.expiresAt = performance.now() + pointerFireDuration;*/
  }
}

function activatePointerFire() {
  pointerFire.active = true;
  pointerFire.expiresAt = performance.now() + pointerFireDuration;
  cursorSmokeEndsAt = pointerFire.expiresAt + cursorSmokeExtraDuration;
}

function sparkAtPointer() {
  for (let spark = 0; spark < 7; spark += 1) {
    const x = Math.max(0, Math.min(columns - 1, pointerFire.x + Math.floor(Math.random() * 7) - 3));
    const y = Math.max(0, Math.min(bottomRow, pointerFire.y + Math.floor(Math.random() * 5) - 2));
    const index = getIndex(x, y);

    fireState[index] = Math.max(fireState[index], 18 + Math.floor(Math.random() * 15));
  }
}

function sparkFromPointerDown(event) {
  if (!fuelEnabled || !animationRunning) return;

  cancelPointerHold();
  setPointerFirePosition(event);
  sparkAtPointer();
  pointerHoldStartedAt = performance.now();
  pointerIsPressed = true;

  pointerHoldSparkInterval = window.setInterval(() => {
    if (!fuelEnabled || !animationRunning) {
      cancelPointerHold();
      return;
    }

    sparkAtPointer();
  }, 70);

  pointerHoldTimer = window.setTimeout(() => {
    if (fuelEnabled && animationRunning) {
      activatePointerFire();
    }
    pointerHoldTimer = null;
  }, pointerHoldDuration);
}

function cancelPointerHold() {
  if (pointerHoldTimer) {
    window.clearTimeout(pointerHoldTimer);
    pointerHoldTimer = null;
  }

  pointerHoldStartedAt = 0;

  if (pointerHoldSparkInterval) {
    window.clearInterval(pointerHoldSparkInterval);
    pointerHoldSparkInterval = null;
  }
}

function releasePointerHold() {
  if (pointerIsPressed && performance.now() - pointerHoldStartedAt >= pointerHoldDuration) {
    cursorSmokeEndsAt = Math.max(cursorSmokeEndsAt, performance.now() + cursorSmokeExtraDuration);
  } else if (pointerIsPressed && performance.now() - pointerHoldStartedAt >= partialSmokeDelay) {
    partialSmokeEndsAt = performance.now() + partialSmokeExtraDuration;
  } else {
    cursorSmoke = [];
    cursorSmokeEndsAt = 0;
    partialSmokeEndsAt = 0;
  }

  pointerIsPressed = false;
  cancelPointerHold();
}

function clearCursorEffects() {
  if (pointerFireTimer) {
    window.clearTimeout(pointerFireTimer);
    pointerFireTimer = null;
  }
  pointerFire.active = false;
  cursorSmoke = [];
  cursorSmokeEndsAt = 0;
  partialSmokeEndsAt = 0;
  pointerIsPressed = false;
  cancelPointerHold();
}

function handleCanvasLeave() {
  pointerIsInsideCanvas = false;
  clearCursorEffects();
}

function spawnPointerFire(timestamp) {
  const cursorIsInFireZone =
    pointerIsInsideCanvas && pointerFire.y >= Math.floor(rows * 2 / 3);

  if (pointerFire.active && cursorIsInFireZone) {
    pointerFire.expiresAt = timestamp + pointerFireDuration;
    cursorSmokeEndsAt = pointerFire.expiresAt + cursorSmokeExtraDuration;
  }

  if (!pointerFire.active || !fuelEnabled) return;

  if (timestamp >= pointerFire.expiresAt) {
    pointerFire.active = false;
    return;
  }

  for (let spark = 0; spark < 4; spark += 1) {
    const x = Math.max(0, Math.min(columns - 1, pointerFire.x + Math.floor(Math.random() * 5) - 2));
    const y = Math.max(0, Math.min(bottomRow, pointerFire.y + Math.floor(Math.random() * 3) - 1));
    const index = getIndex(x, y);

    fireState[index] = Math.max(fireState[index], 24 + Math.floor(Math.random() * 13));
  }
}

function propagateFire() {
  for (let y = 1; y <= bottomRow; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const sourceHeat = fireState[getIndex(x, y)];

      const decay = Math.floor(Math.random() * 3);
      const drift = Math.floor(Math.random() * 3);
      const newHeat = Math.max(sourceHeat - decay, 0);

      const destinationX = Math.max(x - drift, 0);
      const destinationY = y - 1;
      fireState[getIndex(destinationX, destinationY)] = newHeat;
    }
  }
}

function stepFire(timestamp) {
    renderFuel();
    spawnPointerFire(timestamp);
    propagateFire();
    renderFire();
    renderCursorSmoke();
    advancePaletteTransition();

    lastUpdateTime = timestamp;

    if (!fuelEnabled && !fireState.some((heat) => heat > 0)) {
      animationRunning = false;
    }
}

function updateFire(timestamp) {
  if (firePaused) return;

  if (timestamp - lastUpdateTime >= updateDelay) {
    stepFire(timestamp);
  }

  if (animationRunning) fireFrame = requestAnimationFrame(updateFire);
}

window.addEventListener('resize', resizeFire);

function updateResetButton() {
  resetButton.hidden = fireControls.hidden || (paletteIndex === 0 && !showNumbers && Number(fireSpeed.value) === 4 && pixelSize === 8 && !firePaused && fuelEnabled);
}

function updateDisplayMode() {
  numberCanvas.style.display = showNumbers ? 'block' : 'none';
  canvas.style.opacity = showNumbers ? '0' : '1';
  displayNumberIcon.hidden = showNumbers;
  displayFireIcon.toggleAttribute('hidden', !showNumbers);
  displayButton.setAttribute('aria-label', showNumbers ? 'Show flames' : 'Show numbers');
  renderFire();
}

function setMenuOpen(opening) {
  fireControls.hidden = !opening;
  menuToggle.setAttribute('aria-expanded', String(opening));
  menuToggle.setAttribute('aria-label', opening ? 'Close fire controls' : 'Open fire controls');
  updateResetButton();
}

paletteButton.addEventListener('click', () => {
  cyclePalette();
  updateResetButton();
});
displayButton.addEventListener('click', () => {
  showNumbers = !showNumbers;
  updateDisplayMode();
  updateResetButton();
});
fireSpeed.addEventListener('input', () => {
  updateDelay = 75 - Number(fireSpeed.value) * 15;
  updateResetButton();
});
pixelSizeControl.addEventListener('input', () => {
  pixelSize = Number(pixelSizeControl.value);
  resizeFire();
  updateResetButton();
});
menuToggle.addEventListener('click', () => {
  setMenuOpen(fireControls.hidden);
});
playButton.addEventListener('click', () => {
  firePaused = !firePaused;
  playButton.textContent = firePaused ? 'Play' : 'Pause';
  stepButton.hidden = !firePaused;
  if (firePaused) cancelAnimationFrame(fireFrame);
  if (!firePaused && animationRunning) fireFrame = requestAnimationFrame(updateFire);
  updateResetButton();
});
stepButton.addEventListener('click', () => {
  if (firePaused && animationRunning) stepFire(performance.now());
});
resetButton.addEventListener('click', () => {
  paletteIndex = 0;
  displayedPaletteName = 'DOOM';
  firePalette = palettes.DOOM;
  paletteTransition = null;
  showNumbers = false;
  updateDisplayMode();
  fireSpeed.value = '4';
  updateDelay = 15;
  pixelSizeControl.value = '8';
  pixelSize = 8;
  resizeFire();
  updateControlLabels();
  if (!fuelEnabled) igniteFire();
  if (firePaused) {
    firePaused = false;
    playButton.textContent = 'Pause';
    stepButton.hidden = true;
    if (animationRunning) fireFrame = requestAnimationFrame(updateFire);
  }
  updateResetButton();
});
extinguishButton.addEventListener('click', () => {
  extinguishFire();
  updateResetButton();
});
document.addEventListener('pointerdown', (event) => {
  if (!fireControls.hidden && !controlsMenu.contains(event.target)) setMenuOpen(false);
});
document.addEventListener('pointermove', (event) => {
  if (fireControls.hidden || event.pointerType !== 'mouse') return;
  const bounds = controlsMenu.getBoundingClientRect();
  const dx = Math.max(bounds.left - event.clientX, 0, event.clientX - bounds.right);
  const dy = Math.max(bounds.top - event.clientY, 0, event.clientY - bounds.bottom);
  if (Math.hypot(dx, dy) > 150) setMenuOpen(false);
});
controlsMenu.addEventListener('mouseenter', clearCursorEffects);
canvas.addEventListener('pointermove', updatePointerFire);
canvas.addEventListener('pointerdown', sparkFromPointerDown);
canvas.addEventListener('pointerup', releasePointerHold);
canvas.addEventListener('pointercancel', releasePointerHold);
canvas.addEventListener('pointerleave', handleCanvasLeave);
window.addEventListener('blur', clearCursorEffects);

window.fireGrid = { clearGrid, setPixel, get columns() { return columns; }, get rows() { return rows; } };
