const form = document.querySelector('#check-form');
const input = document.querySelector('#message');
const counter = document.querySelector('#counter');
const verdictCard = document.querySelector('#verdict-card');
const verdictTitle = document.querySelector('#verdict-title');
const verdictSummary = document.querySelector('#verdict-summary');
const severityBadge = document.querySelector('#severity-badge');
const severityFill = document.querySelector('#severity-fill');
const severityText = document.querySelector('#severity-text');
const rouletteCard = document.querySelector('#roulette-card');
const rouletteResult = document.querySelector('#roulette-result');
const spinBtn = document.querySelector('#spin-btn');
const chancesEl = document.querySelector('#chances');
const spinTime = document.querySelector('#spin-time');
const spinCustom = document.querySelector('#spin-custom');
const spinUnit = document.querySelector('#spin-unit');
const wheel = document.querySelector('#wheel');
const canvas = document.querySelector('#wheel-canvas');
const confettiEl = document.querySelector('#confetti');

const ctx = canvas.getContext('2d');

const spinSound = typeof Audio !== 'undefined' ? new Audio('./sound/while.mp3') : null;
const winSound = typeof Audio !== 'undefined' ? new Audio('./sound/win.mp3') : null;

if (spinSound) {
  spinSound.loop = true;
  spinSound.volume = 0.55;
}
if (winSound) {
  winSound.volume = 0.9;
}

const TIERS = [
  { id: '10m', label: '10 мин', minutes: 10, mild: 55, severe: 1, color: '#81c995' },
  { id: '1h',  label: '1 час',  minutes: 60, mild: 28, severe: 5, color: '#fdd663' },
  { id: '6h',  label: '6 часов', minutes: 360, mild: 11, severe: 11, color: '#ffb74d' },
  { id: '1d',  label: '1 день', minutes: 1440, mild: 4, severe: 24, color: '#f28b82' },
  { id: '3d',  label: '3 дня',  minutes: 4320, mild: 2, severe: 34, color: '#ea4335' },
  { id: '1w',  label: '1 неделя', minutes: 10080, mild: 0, severe: 25, color: '#d93025' },
];

const CONFETTI_COLORS = ['#81c995', '#fdd663', '#ffb74d', '#f28b82', '#ea4335', '#d93025', '#8ab4f8', '#c58af9', '#ffffff'];
const WINNER_GROW = 1.5;
const SPIN_TURNS_PER_SECOND = 1.2;

let currentWeights = [];
let spinning = false;
let rotation = 0;
let winnerFrame = null;
let confettiTimer = null;
let spinEaseParams = null;

function autoResize() {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
}

function updateCounter() {
  counter.textContent = `${input.value.length}/${input.maxLength}`;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function startSpinSound() {
  if (!spinSound) return;
  try {
    spinSound.currentTime = 0;
    spinSound.play().catch(() => {});
  } catch {}
}

function stopSpinSound() {
  if (!spinSound) return;
  try {
    spinSound.pause();
    spinSound.currentTime = 0;
  } catch {}
}

function playWinSound() {
  if (!winSound) return;
  try {
    winSound.currentTime = 0;
    winSound.play().catch(() => {});
  } catch {}
}

function clearConfetti() {
  if (confettiTimer) {
    clearTimeout(confettiTimer);
    confettiTimer = null;
  }
  if (confettiEl) confettiEl.innerHTML = '';
}

function launchConfetti() {
  if (!confettiEl) return;
  clearConfetti();

  const fall = Math.max(320, rouletteCard.getBoundingClientRect().height + 40);
  const count = window.matchMedia('(max-width: 600px)').matches ? 70 : 110;
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span');
    const size = 6 + Math.random() * 7;
    piece.className = 'confetti__piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.width = `${size}px`;
    piece.style.height = `${size * (Math.random() > 0.5 ? 1.7 : 1)}px`;
    piece.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    piece.style.borderRadius = Math.random() > 0.6 ? '50%' : '2px';
    piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 220}px`);
    piece.style.setProperty('--rot', `${Math.random() * 1080 - 540}deg`);
    piece.style.setProperty('--fall', `${fall}px`);
    piece.style.setProperty('--dur', `${1.8 + Math.random() * 1.8}s`);
    piece.style.setProperty('--delay', `${Math.random() * 0.5}s`);
    fragment.appendChild(piece);
  }

  confettiEl.appendChild(fragment);
  confettiTimer = setTimeout(clearConfetti, 4200);
}

function getWeights(severity) {
  const t = clamp((severity - 1) / 9, 0, 1);
  const raw = TIERS.map((tier) => tier.mild * (1 - t) + tier.severe * t);
  const total = raw.reduce((a, b) => a + b, 0) || 1;
  return raw.map((value) => (value / total) * 100);
}

function currentSpinDuration() {
  if (spinTime.value === 'custom') {
    const value = Number.parseFloat(spinCustom.value);
    return clamp(Number.isFinite(value) ? value : 4, 1, 60);
  }
  return Number(spinTime.value) || 4;
}

function prepareSpinEase(duration, turns) {
  // Короткий ровный ход, длинное торможение на весь спин, затем ~2 секунды
  // медленного доползания (~30°/с), чтобы было видно, как оно «добирает».
  const crawlSeconds = Math.min(2, duration * 0.25);
  const cruiseSeconds = duration * 0.15;
  const brakeSeconds = Math.max(0, duration - cruiseSeconds - crawlSeconds);

  const t1 = cruiseSeconds / duration;
  const t2 = (cruiseSeconds + brakeSeconds) / duration;
  const scale = (turns * 360) / duration; // градусов на единицу скорости
  const vCrawl = 12 / scale;

  const area = (t1 + t2) / 2;
  const vFast = (1 - vCrawl * (1 - area)) / area;

  spinEaseParams = { t1, t2, vFast, vCrawl };
}

function easeSpin(progress) {
  const { t1, t2, vFast, vCrawl } = spinEaseParams;
  if (progress <= t1) return progress * vFast;

  const brakeSpan = t2 - t1;
  if (progress <= t2) {
    const x = progress - t1;
    // Скорость линейно падает от vFast до vCrawl — позиция это интеграл.
    return vFast * t1 + vFast * x + ((vCrawl - vFast) * x * x) / (2 * brakeSpan);
  }

  const atBrakeEnd = vFast * t1 + ((vFast + vCrawl) / 2) * brakeSpan;
  return atBrakeEnd + vCrawl * (progress - t2);
}

function severityLabel(severity) {
  if (severity <= 1) return 'Лёгкое нарушение';
  if (severity <= 3) return 'Заметное нарушение';
  if (severity <= 6) return 'Серьёзное нарушение';
  return 'Жёсткий спойлер/подсказка';
}

function pickWeighted(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

function getDisplayWeights(weights) {
  // Минимальный угол для сегмента, чтобы даже редкий «1 неделя» был виден на колесе.
  const boosted = weights.map((value) => Math.max(value, 1.8));
  const total = boosted.reduce((a, b) => a + b, 0);
  return boosted.map((value) => (value / total) * 100);
}

function computeLayout(display, winnerIndex, grow) {
  const n = display.length;
  const angles = display.map((pct) => (pct / 100) * Math.PI * 2);

  let acc = -Math.PI / 2;
  const baseStarts = [];
  for (const angle of angles) {
    baseStarts.push(acc);
    acc += angle;
  }

  if (winnerIndex == null || grow <= 1.0001) {
    return angles.map((angle, i) => ({
      start: baseStarts[i],
      angle,
      winner: i === winnerIndex,
    }));
  }

  // Победивший сектор расширяем, центр оставляем на месте под указателем,
  // остальные сектора пропорционально сжимаем.
  const center = baseStarts[winnerIndex] + angles[winnerIndex] / 2;
  const newWinnerAngle = Math.min(angles[winnerIndex] * grow, Math.PI * 1.7);
  const restBase = Math.PI * 2 - angles[winnerIndex] || 1;
  const scale = (Math.PI * 2 - newWinnerAngle) / restBase;

  const layout = new Array(n);
  layout[winnerIndex] = {
    start: center - newWinnerAngle / 2,
    angle: newWinnerAngle,
    winner: true,
  };

  let pos = center + newWinnerAngle / 2;
  for (let k = 1; k < n; k += 1) {
    const i = (winnerIndex + k) % n;
    const angle = angles[i] * scale;
    layout[i] = { start: pos, angle, winner: false };
    pos += angle;
  }

  return layout;
}

function drawWheel(weights, { winnerIndex = null, grow = 1 } = {}) {
  const dpr = window.devicePixelRatio || 1;
  // Логический размер больше видимого круга: оставляем запас под свечение,
  // иначе canvas обрезает его по краю.
  const size = 400;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 36;
  const display = getDisplayWeights(weights);
  const layout = computeLayout(display, winnerIndex, grow);

  const drawSegment = (i) => {
    const seg = layout[i];
    const tier = TIERS[i];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, seg.start, seg.start + seg.angle);
    ctx.closePath();
    ctx.fillStyle = tier.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  layout.forEach((seg, i) => drawSegment(i));

  // Победивший сектор подсвечиваем, не выходя за общий круг колеса.
  if (winnerIndex != null) {
    const seg = layout[winnerIndex];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, seg.start, seg.start + seg.angle);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.stroke();
    ctx.restore();
  }

  const drawLabel = (i) => {
    const seg = layout[i];
    const tier = TIERS[i];
    const mid = seg.start + seg.angle / 2;
    const normalized = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const flip = normalized > Math.PI / 2 && normalized < (Math.PI * 3) / 2;
    const radius = r;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(flip ? mid + Math.PI : mid);
    ctx.textAlign = flip ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = seg.winner ? 'rgba(0,0,0,0.9)' : 'rgba(0,0,0,0.72)';
    ctx.font = seg.winner ? '700 15px Arial, sans-serif' : '600 13px Arial, sans-serif';
    ctx.fillText(tier.label, flip ? -(radius - 18) : radius - 18, 0);
    ctx.restore();
  };

  layout.forEach((seg, i) => {
    if (!seg.winner) drawLabel(i);
  });
  if (winnerIndex != null) drawLabel(winnerIndex);

  // Внутренний круг под кнопку
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#202124';
  ctx.fill();
  ctx.strokeStyle = '#3c4043';
  ctx.stroke();
}

function cancelWinnerAnimation() {
  if (winnerFrame) {
    cancelAnimationFrame(winnerFrame);
    winnerFrame = null;
  }
}

function animateWinner(weights, winnerIndex) {
  cancelWinnerAnimation();
  const startTime = performance.now();
  const duration = 700;

  const step = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    drawWheel(weights, { winnerIndex, grow: 1 + (WINNER_GROW - 1) * eased });
    if (t < 1) {
      winnerFrame = requestAnimationFrame(step);
    } else {
      winnerFrame = null;
    }
  };

  winnerFrame = requestAnimationFrame(step);
}

function resetWheelEffects() {
  cancelWinnerAnimation();
  clearConfetti();
  wheel.classList.remove('is-winner');
  if (currentWeights.length) drawWheel(currentWeights);
}

function buildChances(weights) {
  chancesEl.innerHTML = TIERS.map((tier, i) => {
    const pct = weights[i];
    return `
      <div class="chance">
        <div class="chance__row">
          <span>${tier.label}</span>
          <span>${pct.toFixed(1)}%</span>
        </div>
        <div class="chance__bar"><div class="chance__fill" style="width:${pct}%;background:${tier.color}"></div></div>
      </div>
    `;
  }).join('');
}

function spin() {
  if (spinning || !currentWeights.length) return;
  spinning = true;
  spinBtn.disabled = true;
  rouletteResult.textContent = 'Крутим...';
  rouletteResult.className = 'roulette-result';
  rouletteResult.style.removeProperty('--win-color');

  resetWheelEffects();
  startSpinSound();

  const chosenIndex = pickWeighted(currentWeights);
  const chosenTier = TIERS[chosenIndex];
  const display = getDisplayWeights(currentWeights);

  // Центр выбранного сегмента в системе колеса (0° — вверх).
  let before = 0;
  for (let i = 0; i < chosenIndex; i += 1) before += display[i];
  const segmentCenter = before + display[chosenIndex] / 2;
  const segmentAngle = (segmentCenter / 100) * 360;

  // Несколько полных оборотов + доворот до нужного сегмента.
  // Целевой угол (360 - segmentAngle) — абсолютный, поэтому учитываем текущий
  // поворот колеса по модулю 360, иначе ошибка накапливается с каждым спином.
  const currentRotation = ((rotation % 360) + 360) % 360;
  const wantedRotation = (360 - segmentAngle) % 360;
  const alignRotation = (wantedRotation - currentRotation + 360) % 360;

  // Число оборотов растёт вместе с длительностью, поэтому скорость вращения
  // остаётся примерно одинаковой и на 2, и на 60 секундах.
  const duration = currentSpinDuration();
  const turns = Math.max(5, Math.round(SPIN_TURNS_PER_SECOND * duration));
  prepareSpinEase(duration, turns);
  const startRotation = rotation;
  const totalDistance = turns * 360 + alignRotation;
  const endRotation = startRotation + totalDistance;

  wheel.style.transition = 'none';
  wheel.style.transform = `rotate(${startRotation}deg)`;

  let finished = false;
  let frameId = null;
  let fallbackId = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    if (frameId) cancelAnimationFrame(frameId);
    if (fallbackId) clearTimeout(fallbackId);

    rotation = endRotation;
    wheel.style.transform = `rotate(${rotation}deg)`;
    spinning = false;
    spinBtn.disabled = false;

    stopSpinSound();
    playWinSound();
    wheel.classList.add('is-winner');
    animateWinner(currentWeights, chosenIndex);
    launchConfetti();

    rouletteResult.textContent = `Выпало: ${chosenTier.label} мута`;
    rouletteResult.className = 'roulette-result is-win';
    rouletteResult.style.setProperty('--win-color', chosenTier.color);
  };

  const startTime = performance.now();
  const step = (now) => {
    if (finished) return;
    const progress = Math.min(1, (now - startTime) / (duration * 1000));
    rotation = startRotation + totalDistance * easeSpin(progress);
    wheel.style.transform = `rotate(${rotation}deg)`;
    if (progress < 1) {
      frameId = requestAnimationFrame(step);
    } else {
      finish();
    }
  };

  frameId = requestAnimationFrame(step);
  // Страховка, если вкладка была в фоне и requestAnimationFrame замер.
  fallbackId = setTimeout(finish, duration * 1000 + 600);
}

function showResult(raw) {
  if (spinning) return;

  const res = window.ChatChecker.checkMessage(raw);
  const verdict = window.ChatChecker.VERDICTS[res.status] || window.ChatChecker.VERDICTS.empty;

  stopSpinSound();
  resetWheelEffects();

  verdictCard.hidden = false;
  verdictCard.dataset.status = res.status;
  verdictTitle.textContent = verdict.title;
  verdictSummary.textContent = verdict.summary;

  if (res.status === 'ok' || res.status === 'empty') {
    severityBadge.textContent = res.status === 'ok' ? 'чисто' : 'пусто';
    severityFill.style.width = '0%';
    severityText.textContent = res.status === 'ok'
      ? 'Нарушений нет — колесо не нужно.'
      : 'Введи сообщение зрителя для проверки.';
    rouletteCard.hidden = true;
    currentWeights = [];
    return;
  }

  const severity = clamp(res.severity || 1, 1, 10);
  const pct = (severity / 10) * 100;
  severityBadge.textContent = `${severity}/10`;
  severityFill.style.width = `${pct}%`;
  severityText.textContent = severityLabel(severity);

  currentWeights = getWeights(severity);
  rouletteCard.hidden = false;
  rouletteResult.textContent = 'Нажми «Крутить», чтобы определить мут.';
  rouletteResult.className = 'roulette-result';
  rouletteResult.style.removeProperty('--win-color');
  buildChances(currentWeights);
  drawWheel(currentWeights);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  showResult(input.value);
});

input.addEventListener('input', () => {
  updateCounter();
  autoResize();
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

spinBtn.addEventListener('click', spin);

spinTime.addEventListener('change', () => {
  const isCustom = spinTime.value === 'custom';
  spinCustom.hidden = !isCustom;
  spinUnit.hidden = !isCustom;
  if (isCustom) {
    spinCustom.focus();
    spinCustom.select();
  }
});

spinCustom.addEventListener('change', () => {
  spinCustom.value = String(currentSpinDuration());
});

updateCounter();
autoResize();
