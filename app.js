const form = document.querySelector('#check-form');
const input = document.querySelector('#message');
const counter = document.querySelector('#counter');
const result = document.querySelector('#result');

const sounds = typeof Audio !== 'undefined'
  ? {
      ok: new Audio('./sound/succes.mp3'),
      bad: new Audio('./sound/error.mp3'),
    }
  : null;

function playSound(status) {
  if (!sounds) return;
  const audio = status === 'ok' ? sounds.ok : sounds.bad;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function render({ status }) {
  const verdict = window.ChatChecker.VERDICTS[status] || window.ChatChecker.VERDICTS.empty;
  result.dataset.status = status;
  result.innerHTML = `
    <span class="result__label">вердикт</span>
    <p class="result__title">${verdict.title}</p>
    <p class="result__summary">${verdict.summary}</p>
  `;
  result.hidden = false;
  playSound(status);
}

function autoResize() {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
}

function updateCounter() {
  counter.textContent = `${input.value.length}/${input.maxLength}`;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  render(window.ChatChecker.checkMessage(input.value));
});

input.addEventListener('input', () => {
  updateCounter();
  autoResize();
  result.hidden = true;
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

updateCounter();
autoResize();
