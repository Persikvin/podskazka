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

const ctx = canvas.getContext('2d');

const TIERS = [
  { id: '10m', label: '10 мин', minutes: 10, mild: 55, severe: 1, color: '#81c995' },
  { id: '1h',  label: '1 час',  minutes: 60, mild: 28, severe: 5, color: '#fdd663' },
  { id: '6h',  label: '6 часов', minutes: 360, mild: 11, severe: 11, color: '#ffb74d' },
  { id: '1d',  label: '1 день', minutes: 1440, mild: 4, severe: 24, color: '#f28b82' },
  { id: '3d',  label: '3 дня',  minutes: 4320, mild: 2, severe: 34, color: '#ea4335' },
  { id: '1w',  label: '1 неделя', minutes: 10080, mild: 0, severe: 25, color: '#d93025' },
];

let currentWeights = [];
let spinning = false;
let rotation = 0;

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

function drawWheel(weights) {
  const dpr = window.devicePixelRatio || 1;
  const size = 360;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;
  const display = getDisplayWeights(weights);

  let start = -Math.PI / 2;
  display.forEach((pct, i) => {
    const angle = (pct / 100) * Math.PI * 2;
    const end = start + angle;
    const tier = TIERS[i];

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = tier.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Подпись вдоль радиуса; на левой половине переворачиваем, чтобы читалась.
    const mid = start + angle / 2;
    const normalized = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const flip = normalized > Math.PI / 2 && normalized < (Math.PI * 3) / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(flip ? mid + Math.PI : mid);
    ctx.textAlign = flip ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.font = '600 13px Arial, sans-serif';
    ctx.fillText(tier.label, flip ? -(r - 18) : r - 18, 0);
    ctx.restore();

    start = end;
  });

  // Внутренний круг под кнопку
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#202124';
  ctx.fill();
  ctx.strokeStyle = '#3c4043';
  ctx.stroke();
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

  const chosenIndex = pickWeighted(currentWeights);
  const chosenTier = TIERS[chosenIndex];
  const display = getDisplayWeights(currentWeights);

  // Центр выбранного сегмента в системе колеса (0° — вверх).
  let before = 0;
  for (let i = 0; i < chosenIndex; i += 1) before += display[i];
  const segmentCenter = before + display[chosenIndex] / 2;
  const segmentAngle = (segmentCenter / 100) * 360;

  // Несколько полных оборотов + доворот до нужного сегмента.
  const baseTurns = 5 + Math.floor(Math.random() * 3);
  const targetRotation = baseTurns * 360 + (360 - segmentAngle);
  rotation += targetRotation;

  const duration = currentSpinDuration();
  wheel.style.transition = `transform ${duration}s cubic-bezier(0.12, 0.75, 0.08, 1)`;
  wheel.style.transform = `rotate(${rotation}deg)`;

  let finished = false;
  const onEnd = () => {
    if (finished) return;
    finished = true;
    wheel.removeEventListener('transitionend', onEnd);
    spinning = false;
    spinBtn.disabled = false;
    rouletteResult.textContent = `Выпало: ${chosenTier.label} мута`;
    rouletteResult.className = 'roulette-result is-win';
    rouletteResult.style.setProperty('--win-color', chosenTier.color);
  };
  wheel.addEventListener('transitionend', onEnd);
  setTimeout(onEnd, duration * 1000 + 300);
}

function showResult(raw) {
  const res = window.ChatChecker.checkMessage(raw);
  const verdict = window.ChatChecker.VERDICTS[res.status] || window.ChatChecker.VERDICTS.empty;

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
