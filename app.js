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

// Границы слов по буквам/цифрам: обычный \b не работает с кириллицей.
const word = (body) => new RegExp(`(^|[^\\p{L}\\p{N}])(${body})(?![\\p{L}\\p{N}])`, 'u');

const PATTERNS = {
  spoiler: [
    [word('спойлер[а-я]*'), 3, 'Прямо называешь спойлер'],
    [word('босс[а-я]*|финал[а-я]*|концовк[а-я]*|развязк[а-я]*|эпилог|последн[а-я]+ (?:уровен[а-я]*|глава|босс[а-я]*)'), 2, 'Сюжетный момент, который ещё не показывали'],
    [word('умр[а-я]+|погиб[а-я]+|убь[а-я]+|убил[а-я]*|убий[а-я]*|убивают|убит(?!ь)[а-я]*|смерть|воскрес[а-я]+|ожив[а-я]+'), 3, 'Судьба персонажа'],
    [word('побед[а-я]+|проигра[а-я]+|выигра[а-я]+|поражени[а-я]*'), 2, 'Исход ещё не известен'],
    [word('код|пароль|рецепт|координат[а-я]*|секрет[а-я]*|пасхалк[а-я]*|тайн[а-я]*'), 2, 'Скрытая информация'],
    [word('найд[а-я]+|получишь|откроешь|добуд[а-я]+'), 1, 'Раскрываешь, что будет найдено'],
    [word('битв[а-я]*|сражен[а-я]*|схватк[а-я]*|поединок[а-я]*|дуэл[а-я]*|бой|драк[а-я]*'), 2, 'Битва, которая ещё не показана'],
    [word('злоде[а-я]*|антагонист[а-я]*|главн[а-я]+ (?:злоде[а-я]*|босс[а-я]*)'), 3, 'Главный злодей или антагонист'],
    [word('будет (?:битва|босс|сражение|схватка|дуэль|злоде[а-я]*|антагонист[а-я]*)|в конце будет|в финале будет|там будет'), 2, 'Прямо говоришь, что будет дальше'],
    [word('там (?:ща|щас|сейчас|скоро|потом|дальше)? ?(?:такое|такой|такая|такие) будет|ща(?:с)? (?:будет|такое будет)|сейчас (?:будет|такое будет)|скоро (?:будет|увидишь|узнаешь)|дальше будет|потом будет|вот увидишь|ты (?:офигеешь|удивишься|ахнеешь)'), 3, 'Заинтриговал будущим событием'],
    [word('дальше|потом|в конце|в финале|после этого'), 1, 'Отсылка к тому, что впереди'],
  ],
  hint: [
    [word('подсказк[а-я]*|подскаж[а-я]+|намек[а-я]*|совет[а-я]*|рекоменд[а-я]+'), 3, 'Просьба или совет'],
    [word('помог[а-я]+|помощь'), 2, 'Предлагаешь помощь'],
    [word('попробуй[а-я]*'), 1, 'Мягкое предложение, что сделать'],
    [word('нажми[а-я]*|нажм[а-я]+|нажать[а-я]*|кликни[а-я]*|выбери[а-я]*|сделай[а-я]*|найди[а-я]*|иди[а-я]*|зайди[а-я]*|бери[а-я]*|поставь[а-я]*|установи[а-я]*|покрути[а-я]*|прыгай[а-я]*|прыгни[а-я]*|лезь[а-я]*|залезь[а-я]*|спрыгни[а-я]*|используй[а-я]*|примени[а-я]*|активируй[а-я]*|открой[а-я]*|включи[а-я]*|выключи[а-я]*|стреляй[а-я]*|атакуй[а-я]*|ударь[а-я]*'), 2, 'Прямое указание, что делать'],
    [word('как (?:сделать|пройти|найти|получить)|где (?:найти|взять)|что (?:делать|нужно)'), 2, 'Вопрос-инструкция'],
    [word('тебе надо|ты должен|тебе нужно|сначала|решение|правильн[а-я]+ ответ'), 1, 'Намёк на решение'],
  ],
  game: [
    [word('игра[а-я]*|гейм[а-я]*|катк[а-я]*|матч|уровен[а-я]*|босс[а-я]*|квест[а-я]*|этаж[а-я]*|глава|персонаж[а-я]*|герой[а-я]*|оружи[а-я]+|предмет[а-я]*|ключ[а-я]*|карта|урон|броня|магазин|крафт[а-я]*|скилл[а-я]*|прокачк[а-я]*|прохожден[а-я]*|ранг[а-я]*|рейд[а-я]*|гараж[а-я]*|подвал[а-я]*|чердак[а-я]*|коридор[а-я]*|склад[а-я]*|ангар[а-я]*|сарай[а-я]*|кабинет[а-я]*|кухн[а-я]*|пещер[а-я]*|тоннел[а-я]*|туннел[а-я]*|крыш[а-я]*|комнат[а-я]*|камер[а-я]*|сектор[а-я]*|бункер[а-я]*|элеватор[а-я]*|лифт[а-я]*|лестниц[а-я]*|ящик[а-я]*|сундук[а-я]*|шкаф[а-я]*|двер[а-я]*|рычаг[а-я]*|кнопк[а-я]*'), 1, 'Разговор по игре'],
  ],
};

const PERMISSION = word('по просьбе|по твоей просьбе|по вашей просьбе|ты просил|вы просили|ты попросил|вы попросили|андрюша попросил|андрюша разрешил|стример попросил|разрешил|теперь можно|можно уже');
const SHIELD = word('не спойлер[а-я]*|без спойлер[а-я]*|не буду спойлерить|не подсказк[а-я]*|без подсказк[а-я]*|не помогаю');

const VIEWER_ASK = word('можно подсказку|подскажи|подскажите|дай подсказку|можно узнать|можно ли узнать');

// Косвенные подсказки: «надо идти в гараж, там голова».
const LOCATION = word('гараж[а-я]*|подвал[а-я]*|чердак[а-я]*|коридор[а-я]*|склад[а-я]*|ангар[а-я]*|сарай[а-я]*|кабинет[а-я]*|кухн[а-я]*|пещер[а-я]*|тоннел[а-я]*|туннел[а-я]*|крыш[а-я]*|комнат[а-я]*|камер[а-я]*|сектор[а-я]*|бункер[а-я]*|элеватор[а-я]*|лифт[а-я]*|лестниц[а-я]*|люк[а-я]*|двер[а-я]*|проход[а-я]*|дыр[а-я]*|отверсти[а-я]*|ловушк[а-я]*');
const OBJECT = word('голов[ауе]*|ключ[а-я]*|карт[а-я]*|код[а-я]*|записк[а-я]*|документ[а-я]*|флешк[а-я]*|диск[а-я]*|аптечк[а-я]*|патрон[а-я]*|монет[а-я]*|батарейк[а-я]*|предмет[а-я]*|вещ[а-я]*|рычаг[а-я]*|кнопк[а-я]*|босс[а-я]*|враг[а-я]*|ящик[а-я]*|сундук[а-я]*|шкаф[а-я]*|палк[а-я]*|меч[а-я]*|оружи[а-я]*|пистолет[а-я]*|щит[а-я]*');
const DIRECTION = word('надо|нужно|надо идти|нужно идти|надо пойти|нужно пойти|пойди[а-я]*|пойдем|пойдём|двигайся|направляйся|иди[а-я]*|зайди[а-я]*|заходи[а-я]*|иди туда|иди сюда');
const THERE = word('там|тут|здесь');

function collect(regex, text) {
  const globalRegex = new RegExp(regex.source, `${regex.flags}g`);
  return [...text.matchAll(globalRegex)].map((match) => match[2]);
}

const VERDICTS = {
  ok: {
    title: 'МОЖНО',
    summary: 'Чисто. Отправляй.',
    advice: 'Ни спойлера, ни подсказки. Правила чата соблюдены.',
  },
  spoiler: {
    title: 'СПОЙЛЕР',
    summary: 'Не спойлеришь. Даже тонко.',
    advice: 'Убери сюжет, исход и то, что ещё не показали на стриме.',
  },
  hint: {
    title: 'ПОДСКАЗКА',
    summary: 'Не помогай и не подсказывай.',
    advice: 'Без указаний, что делать, куда идти и что искать.',
  },
  game: {
    title: 'ПО ИГРЕ',
    summary: 'Про игру — только если тебя лично попросили.',
    advice: 'Либо убери тему игры, либо дождись просьбы от Андруши.',
  },
  empty: {
    title: 'ПУСТО',
    summary: 'Напиши сообщение, которое хочешь отправить в чат.',
    advice: 'Проверка работает по правилам чата andrusha_wav.',
  },
};

function normalize(text) {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function checkMessage(raw) {
  const text = normalize(raw);

  if (!text) return { status: 'empty', hits: [], notes: [] };

  const scores = { spoiler: 0, hint: 0, game: 0 };
  const hits = [];
  const seenFragments = new Set();

  for (const [category, rules] of Object.entries(PATTERNS)) {
    for (const [regex, weight, reason] of rules) {
      const globalRegex = new RegExp(regex.source, `${regex.flags}g`);
      const matches = [...text.matchAll(globalRegex)].slice(0, 4);
      if (!matches.length) continue;

      scores[category] += weight;

      for (const match of matches) {
        const fragment = match[2];
        const key = `${category}|${fragment}`;
        if (seenFragments.has(key)) continue;

        seenFragments.add(key);
        hits.push({ category, reason, fragment });
      }
    }
  }

  // Косвенные намёки не обязаны содержать слова «подсказка» или «найди».
  const locations = collect(LOCATION, text);
  const objects = collect(OBJECT, text);
  let comboReason = null;

  if (locations.length && objects.length) {
    comboReason = 'Место и предмет — готовый намёк';
  } else if (DIRECTION.test(text) && locations.length) {
    comboReason = 'Указание, куда идти';
  } else if (THERE.test(text) && objects.length) {
    comboReason = 'Указано, что где-то лежит';
  }

  if (comboReason) {
    scores.hint += 2;

    const fragment = [...locations, ...objects].slice(0, 2).join(' + ') || 'там';
    const key = `hint|${fragment}`;

    if (!seenFragments.has(key)) {
      seenFragments.add(key);
      hits.push({ category: 'hint', reason: comboReason, fragment });
    }
  }

  const notes = [];
  const permission = PERMISSION.test(text);
  const shield = SHIELD.test(text);

  if (shield) {
    scores.spoiler = Math.max(0, scores.spoiler - 3);
    scores.hint = Math.max(0, scores.hint - 3);
    notes.push('Ты прямо говоришь, что не нарушаешь, — упоминания не считаются.');
  }

  if (permission) {
    scores.hint = 0;
    scores.game = 0;
    notes.push('Просьба стримера есть — подсказку и разговор по игре пропускаем.');
  } else if (VIEWER_ASK.test(text)) {
    notes.push('Просьба зрителя не считается: нужно, чтобы попросил стример.');
  }

  let status = 'ok';
  if (scores.spoiler >= 1) status = 'spoiler';
  else if (scores.hint >= 2) status = 'hint';
  else if (scores.game >= 1) status = 'game';

  const shownHits = hits.filter((hit) => scores[hit.category] > 0 && hit.category === status);

  return { status, hits: shownHits, notes };
}

function render({ status }) {
  const verdict = VERDICTS[status];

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
  render(checkMessage(input.value));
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
