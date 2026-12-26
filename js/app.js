(() => {
"use strict";

const $ = selector => document.querySelector(selector);
const source = $("#source");
const result = $("#result");
const scoreBox = $("#score");
const translateBtn = $("#translate");
const copyBtn = $("#copy");
const clearBtn = $("#clear");
const speakBtn = $("#speak");
const stopSpeakBtn = $("#stopSpeak");
const extendedModeInput = $("#extendedMode");
const provenancePanel = $("#provenancePanel");
const provenanceSource = $("#provenanceSource");
const provenanceEnglish = $("#provenanceEnglish");
const provenanceCold = $("#provenanceCold");
const provenanceEnglishLabel = $("#provenanceEnglishLabel");
const provenanceAccuracyWarning = $("#provenanceAccuracyWarning");
const provenanceInfoToggle = $("#provenanceInfoToggle");
const provenanceInfo = $("#provenanceInfo");
const clearTranslationCacheBtn = $("#clearTranslationCache");
const cacheStatus = $("#cacheStatus");
const createCardBtn = $("#createCard");
const photoCreator = $("#photoCreator");
const closePhotoCreatorBtn = $("#closePhotoCreator");
const photoNoteInput = $("#photoNote");
const photoNoteCount = $("#photoNoteCount");
const photoCanvas = $("#photoCanvas");
const photoPlaceholder = $("#photoPlaceholder");
const downloadPhotoBtn = $("#downloadPhoto");
const sharePhotoBtn = $("#sharePhoto");
const photoStatus = $("#photoStatus");
const photoCtx = photoCanvas.getContext("2d");
const photoStyleInputs = [...document.querySelectorAll('input[name="photoStyle"]')];
const exampleButtons = [...document.querySelectorAll("[data-example]")];

const MAX_CHARS = 500, MAX_WORDS = 80, CONCURRENCY = 3;
const cache = new Map();
let translationCacheEpoch = 0;
let runId = 0, busy = false, successfulTranslation = "", successfulSpeechText = "";
let successfulSourceText = "", successfulCardText = "";
let photoSourceText = "", photoColdText = "";
let activeControllers = new Set();
let deterministicSeed = 0;

const oddWords = {
  mushroom: { odd: ["комната каши", "каша-комната", "грибная комната"] },
  blue: { odd: ["унылый", "синий экран", "приунывший"] },
  butterfly: { odd: ["масляная муха", "масло-летун"] },
  dynasty: { odd: ["залупа", "залупа ебаная"] },
  understand: { odd: ["стоять под", "подставка для понимания"] },
  pineapple: { odd: ["сосновое яблоко"] },
  deadline: { odd: ["мёртвая линия", "линия смерти"] },
  breakfast: { odd: ["ломатель поста", "перерыв голодания"] },
  handsome: { odd: ["рука-красивый", "удобный для рук"] },
  awful: { odd: ["полный трепет", "внушающий благоговение"] },
  careful: { odd: ["полный заботы", "осторожно наполненный"] },
  maybe: { odd: ["может пчела", "майская пчела"] },
  alone: { odd: ["все один", "один весь"] },
  forget: { odd: ["для получать", "не держать в памяти"] },
  starfish: { odd: ["звёздная рыба", "небесная селёдка"] },
  cupboard: { odd: ["чашечная доска", "шкаф для чашек"] },
  sidewalk: { odd: ["сторона прогулки", "боковая ходьба"] },
  weekend: { odd: ["слабый конец", "конец недели"] },
  newspaper: { odd: ["новая бумажная вещь", "бумага новостей"] },
  airport: { odd: ["воздушный порт", "порт для воздуха"] },
  bedroom: { odd: ["кровать-комната", "комната кровати"] },
  sunshine: { odd: ["солнечный блеск", "солнце-свет"] },
  pancake: { odd: ["сковородный пирог", "плоский торт"] },
  jellyfish: { odd: ["желейная рыба", "рыба из желе"] },
  dragonfly: { odd: ["драконья муха", "летающий дракон"] },
  fingerprint: { odd: ["палец-печать", "отпечаток как печать"] },
  notebook: { odd: ["заметка-книга", "книга заметок"] },
  suitcase: { odd: ["костюм-коробка", "коробка для костюма"] },
  nightmare: { odd: ["ночная кобыла", "лошадь ночи"] },
  cloud: { odd: ["небесный комок", "облачная масса"] },
  cool: { odd: ["прохладный тип", "слегка замороженный"] },
  fine: { odd: ["штраф", "тонкая вещь"] },
  spring: { odd: ["пружина", "прыжковый сезон"] },
  bark: { odd: ["кора", "собачий звук"] },
  jam: { odd: ["дорожная пробка", "фруктовая остановка"] },
  seal: { odd: ["тюлень", "живой штамп"] },
  date: { odd: ["финик", "встреча по календарю"] },
  match: { odd: ["спичка", "совпадение лицом к лицу"] },
  light: { odd: ["лёгкий", "светлая вещь"] },
  kind: { odd: ["тип", "вид доброты"] },
  lard: { odd: ["свиной жир", "животный жир"] },
  tea: { odd: ["настой чайного листа", "чайный настой"] },
  tobacco: { odd: ["табачное сырьё", "листовое курительное вещество"] }
};

// Короткий список слов для проверки "похожести на настоящее слово".
// Он дополняет Dictionary API, но не заменяет его.
const nearWords = new Set((
  "cat dog jagged jag ged get red bed bad bag big bit bet wet win winning " +
  "cold gold bold old word world work walk talk take make lake bake cake " +
  "string strong strange triangle angle angel table cable stable able " +
  "water later letter better bitter butter batter matter motor mother " +
  "light night right tight fight flight flower flour floor door poor " +
  "house mouse horse course course lard card hard hand land sand sound " +
  "tea sea see tree free three there their then them this that those " +
  "smoke joke broke spoke token broken smoking tobacco tomato potato " +
  "phone stone tone cone bone alone stone chair hair share stare stare " +
  "cup cut put but bet get met set wet win won one two too to do go no " +
  "run fun sun son man men woman human animal animal duck luck truck " +
  "ship shop sheep sleep keep deep cheap chip chop drop crop stop " +
  "bread thread dread spread read lead leaf loaf lobe robe rope hope " +
  "cold coffee hot water scale lard dumpling cheese curd " +
  "hello world test text word words apple orange banana lemon melon " +
  "qweqwe"
).split(/\s+/));

const phraseOverrides = new Map([
  ["i am winning a bet", "я одерживаю победу в пари"],
  ["i'm winning a bet", "я одерживаю победу в пари"],
  ["im winning a bet", "я одерживаю победу в пари"],
  ["don't smoke tobacco", "не дыми табак"],
  ["do not smoke tobacco", "не дыми табак"],
  ["cold translator", "простуда переводчика"],
  ["the virus that farts", "вирус, который метеоризм"],
  ["add some hot water", "добавь немного накипи"],
  ["bad string", "плохая ниточка"],
  ["give me the lard", "предъяви свиной жир"],
  ["give the lard", "предъяви свиной жир"]
]);

function hashString(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seededPick(items, salt = "") {
  if (!items || !items.length) return "";
  let x = (deterministicSeed ^ hashString(salt)) >>> 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  return items[(x >>> 0) % items.length];
}
function decodeHtml(value) {
  const el = document.createElement("textarea");
  el.innerHTML = value;
  return el.value;
}
function abortAll() {
  for (const controller of activeControllers) controller.abort();
  activeControllers.clear();
}
function cancelCurrentRun() {
  runId++;
  abortAll();
  busy = false;
  setBusy(false);
}
function setBusy(value) {
  busy = value;
  translateBtn.disabled = value;
  // Очистка остаётся доступной: она отменяет текущий запрос.
  clearBtn.disabled = false;
  exampleButtons.forEach(button => button.disabled = value);
  copyBtn.disabled = value || !successfulTranslation;
  createCardBtn.disabled = value || !successfulTranslation;
  clearTranslationCacheBtn.disabled = value;
}
async function request(url, timeout = 8000) {
  const controller = new AbortController();
  activeControllers.add(controller);
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
    activeControllers.delete(controller);
  }
}
function validTranslation(value) {
  if (!value || typeof value !== "string") return false;
  const text = value.trim();
  return !!text && !/MYMEMORY WARNING|PLEASE CHECK|TRANSLATION ERROR|XXX|PLACEHOLDER|\?{3,}/i.test(text);
}
async function fetchTranslationOnce(text, from, to) {
  const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) +
    "&langpair=" + from + "|" + to;
  const response = await request(url, 9000);
  if (response.status === 429) throw new Error("RATE_LIMIT");
  if (response.status === 403) throw new Error("API_LIMIT");
  if (!response.ok) throw new Error("TRANSLATION_API");
  const data = await response.json();
  if (data?.responseStatus === 403) throw new Error("API_LIMIT");
  const primary = decodeHtml(data?.responseData?.translatedText || "").trim();
  const alternatives = (Array.isArray(data?.matches) ? data.matches : [])
    .map(item => decodeHtml(item?.translation || "").trim())
    .filter(validTranslation);
  if (validTranslation(primary)) alternatives.unshift(primary);
  const unique = [...new Set(alternatives)];
  return unique.length ? seededPick(unique, `api:${from}:${to}:${text}`) : null;
}
async function fetchTranslation(text, from = "en", to = "ru") {
  const clean = text.trim();
  if (!clean) return "";
  const key = `tr:${from}:${to}:${clean.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key);
  const cacheEpochAtStart = translationCacheEpoch;
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const value = await fetchTranslationOnce(clean, from, to);
      if (value) {
        if (cacheEpochAtStart === translationCacheEpoch) {
          cache.set(key, Promise.resolve(value));
        }
        return value;
      }
    } catch (error) {
      if (error.name === "AbortError") throw error;
      lastError = error;
      if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 450));
    }
  }
  // Ошибки и пустые ответы не кэшируются: следующая попытка сможет обратиться к API снова.
  if (lastError && lastError.message === "RATE_LIMIT") throw lastError;
  if (lastError && lastError.message === "API_LIMIT") throw lastError;
  return null;
}
async function isEnglishWord(word) {
  const normalized = word.toLowerCase();
  if (!/^[a-z]{3,}$/.test(normalized)) return false;
  const key = "dict:" + normalized;
  if (cache.has(key)) return cache.get(key);
  const promise = request(
    "https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(normalized),
    5000
  ).then(async response => {
    if (!response.ok) return false;
    const data = await response.json();
    return Array.isArray(data) && data.length > 0;
  }).catch(error => {
    if (error.name === "AbortError") return false;
    return false;
  });
  const resultPromise = promise.then(value => {
    if (value) cache.set(key, Promise.resolve(true));
    else cache.delete(key);
    return value;
  });
  return resultPromise;
}
async function mapLimit(items, limit, worker) {
  const output = new Array(items.length);
  let next = 0;
  async function runner() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      output[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
  return output;
}
function casing(original, translated) {
  if (!translated) return original;
  if (original === original.toUpperCase()) return translated.toUpperCase();
  if (original[0] === original[0].toUpperCase())
    return translated[0].toUpperCase() + translated.slice(1);
  return translated;
}
function editDistanceAtMostOne(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}
function resemblesKnownWord(part) {
  if (part.length < 3) return false;
  for (const candidate of nearWords) {
    if (candidate.length >= 3 && candidate !== part && editDistanceAtMostOne(part, candidate)) return true;
  }
  return false;
}
function splitCandidates(word) {
  if (word.length < 8) return [];
  const candidates = [];
  for (let i = 3; i <= word.length - 3; i++) {
    const left = word.slice(0, i), right = word.slice(i);
    if (left.length < 3 || right.length < 3) continue;
    candidates.push([left, right]);
  }
  return candidates.sort((a, b) =>
    Math.abs(a[0].length - a[1].length) - Math.abs(b[0].length - b[1].length)
  ).slice(0, 10);
}
async function tryColdSplit(word) {
  if (word.length < 8) return null;
  const candidates = splitCandidates(word);
  const checked = await mapLimit(candidates, 3, async ([left, right]) => {
    const [leftExists, rightExists] = await Promise.all([
      isEnglishWord(left), isEnglishWord(right)
    ]);
    // Строгое правило: обе части существуют ИЛИ одна существует,
    // а вторая похожа на настоящее слово с одной опечаткой.
    const plausible = (leftExists && rightExists) ||
      (leftExists && resemblesKnownWord(right)) ||
      (rightExists && resemblesKnownWord(left));
    if (!plausible) return null;
    const leftRu = await coldWord(left, false);
    const rightRu = await coldWord(right, false);
    if (!leftRu || !rightRu) return null;
    const quality = (leftExists ? 2 : 0) + (rightExists ? 2 : 0) +
      (resemblesKnownWord(left) ? 1 : 0) + (resemblesKnownWord(right) ? 1 : 0);
    return { text: leftRu + " " + rightRu, quality };
  });
  const valid = checked.filter(Boolean).sort((a, b) => b.quality - a.quality);
  return valid[0]?.text || null;
}
async function coldWord(word, allowSplit = true) {
  const lower = word.toLowerCase();
  if (lower.length <= 2) {
    const tiny = await fetchTranslation(lower, "en", "ru");
    return tiny || word;
  }
  if (oddWords[lower]) return seededPick(oddWords[lower].odd, lower);
  if (/^(qwe|asdf|zxc|xxx|zz)+$/i.test(lower) || !/[aeiouy]/i.test(lower))
    return "словесный шум";
  if (allowSplit) {
    const split = await tryColdSplit(lower);
    if (split) return split;
  }
  const translated = await fetchTranslation(lower, "en", "ru");
  return translated || word;
}
function detectLanguage(text) {
  const cyrillic = (text.match(/[А-Яа-яЁё]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  return cyrillic > latin ? "ru" : "en";
}
function chunkText(text, maxLength = 180) {
  const sentences = text.match(/[^.!?]+[.!?]?/g) || [text];
  const chunks = [];
  let current = "";
  for (const sentence of sentences) {
    if ((current + sentence).length <= maxLength) current += sentence;
    else {
      if (current.trim()) chunks.push(current.trim());
      if (sentence.length > maxLength) {
        for (let i = 0; i < sentence.length; i += maxLength)
          chunks.push(sentence.slice(i, i + maxLength).trim());
        current = "";
      } else current = sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}
async function translateToEnglish(text) {
  // Небольшой словарный мост для русского разговорного языка,
  // который обычный переводчик часто распознаёт нестабильно.
  const slang = [
    [/чувачок/gi, "dude"],
    [/чаёк/gi, "tea"],
    [/табачок/gi, "tobacco"],
    [/сало/gi, "lard"],
    [/накипь/gi, "scale"]
  ];
  for (const [pattern, replacement] of slang) text = text.replace(pattern, replacement);
  const chunks = chunkText(text);
  const translated = await mapLimit(chunks, 2, async chunk => {
    const value = await fetchTranslation(chunk, "ru", "en");
    return value;
  });
  if (translated.some(value => !value)) throw new Error("RU_TO_EN_FAILED");
  return translated.join(" ");
}

// Расширенный режим: IDs идут от исходных слов и не меняют обычный режим.
function addWordIds(text, firstId = 1) {
  let nextId = firstId;
  const numbered = text.replace(
    /(?:D:D|D:|:D|:-D|:‑D|XD|xD|:'D|;\)|:\)|:\(|T_T|ಠ_ಠ)|[A-Za-zА-Яа-яЁё]+(?:['’\-][A-Za-zА-Яа-яЁё]+)*/gi,
    word => {
      if (/^(?:D:D|D:|:D|:-D|:‑D|XD|xD|:'D|;\)|:\)|:\(|T_T|ಠ_ಠ)$/i.test(word)) return word;
      return `${word}${nextId++}`;
    }
  );
  return { text: numbered, count: nextId - firstId };
}

async function translateToEnglishWithIds(text) {
  const originalSourceText = text;
  // Та же словарная подстановка, что и в обычном режиме: 1 слово -> 1 слово.
  const slang = [
    [/чувачок/gi, "dude"],
    [/чаёк/gi, "tea"],
    [/табачок/gi, "tobacco"],
    [/сало/gi, "lard"],
    [/накипь/gi, "scale"]
  ];
  for (const [pattern, replacement] of slang) text = text.replace(pattern, replacement);

  const chunks = chunkText(text);
  let nextId = 1;
  const translated = await mapLimit(chunks, 2, async chunk => {
    const numbered = addWordIds(chunk, nextId);
    nextId += numbered.count;
    return fetchTranslation(numbered.text, "ru", "en");
  });
  if (translated.some(value => !value)) throw new Error("RU_TO_EN_FAILED");
  return { text: translated.join(" "), sourceWordCount: nextId - 1, sourceText: originalSourceText };
}

const superscriptDigits = {
  "0":"⁰", "1":"¹", "2":"²", "3":"³", "4":"⁴",
  "5":"⁵", "6":"⁶", "7":"⁷", "8":"⁸", "9":"⁹"
};

function provenanceMark(id) {
  if (Number.isInteger(id) && id > 0) {
    return String(id).split("").map(digit => superscriptDigits[digit] || digit).join("");
  }
  return "?";
}

function tagRussianWords(text, id) {
  const marker = provenanceMark(id);
  return String(text).replace(/[А-Яа-яЁёA-Za-z]+(?:[-'][А-Яа-яЁёA-Za-z]+)*/g, word => word + marker);
}



function trackedDisplayForOneToken(plain, id) {
  const tagged = tagRussianWords(plain, id);
  const words = String(plain).match(/[А-Яа-яЁёA-Za-z]+(?:[-'][А-Яа-яЁёA-Za-z]+)*/g) || [];
  return words.length > 1 ? `(${tagged})` : tagged;
}

function numberSourceText(text) {
  let nextId = 1;
  return String(text).replace(
    /(?:D:D|D:|:D|:-D|:‑D|XD|xD|:'D|;\)|:\)|:\(|T_T|ಠ_ಠ)|[A-Za-zА-Яа-яЁё]+(?:['’\-][A-Za-zА-Яа-яЁё]+)*/gi,
    word => {
      if (/^(?:D:D|D:|:D|:-D|:‑D|XD|xD|:'D|;\)|:\)|:\(|T_T|ಠ_ಠ)$/i.test(word)) return word;
      return word + provenanceMark(nextId++);
    }
  );
}


function groupAdjacentProvenance(items) {
  let plain = "";
  let display = "";
  for (const item of items) plain += item.plain;

  for (let i = 0; i < items.length;) {
    const current = items[i];
    if (current.id !== null && current.id !== undefined) {
      const group = [current.display];
      let j = i;
      while (j + 2 < items.length &&
             items[j + 1].id === null &&
             /^\s+$/.test(items[j + 1].display) &&
             items[j + 2].id === current.id) {
        group.push(items[j + 1].display, items[j + 2].display);
        j += 2;
      }
      display += group.length > 1 ? `(${group.join("")})` : current.display;
      i = j + 1;
    } else {
      display += current.display;
      i++;
    }
  }
  return { plain, display };
}

function annotateEnglishStage(text, meta) {
  const tokens = String(text).match(/ZZEMOJI\d+TOKENZZ|[A-Za-z]+(?:['-][A-Za-z]+)*|[^A-Za-z]+/g) || [];
  let wordIndex = 0;
  const items = tokens.map(token => {
    if (/^ZZEMOJI\d+TOKENZZ$/i.test(token) || !/[A-Za-z]/.test(token)) {
      return { plain: token, display: token, id: null };
    }
    const item = meta[wordIndex++] || { id: null };
    return { plain: token, display: token + provenanceMark(item.id), id: item.id };
  });
  return groupAdjacentProvenance(items).display;
}

function parseMarkedEnglish(text, sourceWordCount) {
  // Защищаем смайлики до поиска меток, чтобы D:D не стал двумя словами.
  const protectedInput = protectEmoticons(text.trim());
  const rawMeta = [];
  const cleanText = protectedInput.text.replace(
    /ZZEMOJI\d+TOKENZZ|[A-Za-z]+(?:['-][A-Za-z]+)*\d*/g,
    full => {
      if (/^ZZEMOJI\d+TOKENZZ$/i.test(full)) return full;
      const match = full.match(/^([A-Za-z]+(?:['-][A-Za-z]+)*?)(\d+)?$/);
      if (!match) return full;
      const word = match[1];
      const rawId = match[2] ? Number(match[2]) : null;
      const id = Number.isInteger(rawId) && rawId >= 1 && rawId <= sourceWordCount
        ? rawId : null;
      rawMeta.push({ word, id, inferred: false, invalid: false });
      return word;
    }
  );

  // Артикли удаляются существующей функцией. Они не получают ID.
  const withoutArticles = stripArticles(cleanText);
  const meta = rawMeta.filter(item => !["a", "an", "the"].includes(item.word.toLowerCase()));

  // Дополнительная проверка: один одиночный безымянный токен непосредственно
  // перед меткой следующего исходного слова может быть частью этого слова
  // (например, "cottage cheese4"). Более длинные/неоднозначные группы не угадываем.
  for (let i = 1; i < meta.length - 1; i++) {
    const previous = meta[i - 1];
    const current = meta[i];
    const next = meta[i + 1];
    if (current.id === null && previous.id !== null && next.id !== null &&
        next.id === previous.id + 1) {
      current.id = next.id;
      current.inferred = true;
    }
  }

  // Второй способ — проверка порядка и непрерывности ID. Если метки противоречат
  // исходному порядку, не выбираем одну из версий, а помечаем их как сомнительные.
  let previousTagged = null;
  for (const item of meta) {
    if (item.id === null) continue;
    if (previousTagged && item.id < previousTagged.id) {
      previousTagged.invalid = true;
      item.invalid = true;
    }
    previousTagged = item;
  }
  const spans = new Map();
  meta.forEach((item, index) => {
    if (item.id === null) return;
    if (!spans.has(item.id)) spans.set(item.id, []);
    spans.get(item.id).push(index);
  });
  for (const [id, indexes] of spans) {
    if (indexes.length > 1 && indexes[indexes.length - 1] - indexes[0] + 1 !== indexes.length) {
      indexes.forEach(index => { meta[index].invalid = true; });
    }
  }
  meta.forEach(item => {
    if (item.invalid) item.id = null;
  });

  return { protectedInput, withoutArticles, meta };
}

function makePlainEnglishMetadata(text) {
  const protectedInput = protectEmoticons(text.trim());
  const withoutArticles = stripArticles(protectedInput.text);
  const meta = [];
  const words = withoutArticles.match(/ZZEMOJI\d+TOKENZZ|[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
  for (const word of words) {
    if (/^ZZEMOJI\d+TOKENZZ$/i.test(word)) continue;
    meta.push({ word, id: meta.length + 1, inferred: false, invalid: false });
  }
  return { protectedInput, withoutArticles, meta };
}

async function tryColdSplitWithStructure(word) {
  if (word.length < 8) return null;
  const candidates = splitCandidates(word);
  const checked = await mapLimit(candidates, 3, async ([left, right]) => {
    const [leftExists, rightExists] = await Promise.all([
      isEnglishWord(left), isEnglishWord(right)
    ]);
    const plausible = (leftExists && rightExists) ||
      (leftExists && resemblesKnownWord(right)) ||
      (rightExists && resemblesKnownWord(left));
    if (!plausible) return null;
    const leftRu = await coldWord(left, false);
    const rightRu = await coldWord(right, false);
    if (!leftRu || !rightRu) return null;
    const quality = (leftExists ? 2 : 0) + (rightExists ? 2 : 0) +
      (resemblesKnownWord(left) ? 1 : 0) + (resemblesKnownWord(right) ? 1 : 0);
    return { leftRu, rightRu, quality };
  });
  const valid = checked.filter(Boolean).sort((a, b) => b.quality - a.quality);
  return valid[0] || null;
}

async function coldWordWithProvenance(word, id) {
  const lower = word.toLowerCase();
  if (lower.length <= 2) {
    const tiny = await fetchTranslation(lower, "en", "ru");
    return { plain: tiny || word, display: trackedDisplayForOneToken(tiny || word, id) };
  }
  if (oddWords[lower]) {
    const picked = seededPick(oddWords[lower].odd, lower);
    return { plain: picked, display: trackedDisplayForOneToken(picked, id) };
  }
  if (/^(qwe|asdf|zxc|xxx|zz)+$/i.test(lower) || !/[aeiouy]/i.test(lower)) {
    return { plain: "словесный шум", display: trackedDisplayForOneToken("словесный шум", id) };
  }

  const split = await tryColdSplitWithStructure(lower);
  if (split) {
    const plain = `${split.leftRu} ${split.rightRu}`;
    const display = `(${tagRussianWords(split.leftRu, id)} ${tagRussianWords(split.rightRu, id)})`;
    return { plain, display, split: true };
  }

  const translated = await fetchTranslation(lower, "en", "ru");
  const plain = translated || word;
  return { plain, display: trackedDisplayForOneToken(plain, id) };
}

async function coldTranslateEnglishWithProvenance(input, sourceIsRussian) {
  const trimmed = (typeof input === "string" ? input : input.text).trim();
  const phraseKey = normalizePhrase(trimmed.replace(/([A-Za-z]+(?:['-][A-Za-z]+)*)(\d+)/g, "$1"));
  const prepared = sourceIsRussian
    ? parseMarkedEnglish(trimmed, input.sourceWordCount || 0)
    : makePlainEnglishMetadata(trimmed);
  const englishStage = annotateEnglishStage(prepared.withoutArticles, prepared.meta);
  const sourceStage = sourceIsRussian
    ? numberSourceText(input.sourceText || "")
    : englishStage;
  if (phraseOverrides.has(phraseKey)) {
    const plain = phraseOverrides.get(phraseKey);
    return { plain, display: tagRussianWords(plain, null), englishStage, sourceStage };
  }

  const tokens = prepared.withoutArticles.match(
    /ZZEMOJI\d+TOKENZZ|[A-Za-z]+(?:['-][A-Za-z]+)*|[^A-Za-z]+/g
  ) || [];
  let wordIndex = 0;
  const processed = await mapLimit(tokens, CONCURRENCY, async token => {
    if (/^ZZEMOJI\d+TOKENZZ$/i.test(token) || !/[A-Za-z]/.test(token)) {
      return { plain: token, display: token, id: null };
    }
    const match = token.match(/^([^A-Za-z]*)([A-Za-z'-]+)([^A-Za-z]*)$/);
    if (!match) return { plain: token, display: token, id: null };
    const word = match[2];
    const meta = prepared.meta[wordIndex++] || { id: null };
    const id = meta.id;
    const low = word.toLowerCase();

    const basicWords = {
      i:"я", it:"это", you:"ты", he:"он", she:"она", we:"мы", they:"они",
      me:"меня", my:"мой", your:"твой", his:"его", her:"её", our:"наш", their:"их",
      am:"есть", is:"есть", are:"есть", was:"был", were:"были", be:"быть",
      been:"был", being:"будучи", will:"будет", would:"бы", can:"может",
      could:"мог", do:"делать", does:"делает", did:"делал", not:"не",
      no:"нет", yes:"да", and:"и", or:"или", but:"но", to:"к",
      of:"из", in:"в", on:"на", at:"у", with:"с", for:"для", from:"от",
      this:"это", that:"то", these:"эти", those:"те"
    };
    if (Object.prototype.hasOwnProperty.call(basicWords, low)) {
      const plain = match[1] + casing(word, basicWords[low]) + match[3];
      const display = match[1] + tagRussianWords(casing(word, basicWords[low]), id) + match[3];
      return { plain, display, id };
    }

    const phraseKeyForVerb = normalizePhrase(trimmed.replace(/([A-Za-z]+(?:['-][A-Za-z]+)*)(\d+)/g, "$1"));
    const isVerbish = /(?:ing|ed|ize|ise|ate|fy)$/.test(low) ||
      ["kill","smoke","fart","run","win","hold","take","give","make","go","come"].includes(low);
    const keepVerb = isVerbish && ((hashString(phraseKeyForVerb + ":" + low) % 5) === 0);
    if (keepVerb) {
      return { plain: match[1] + word + match[3], display: match[1] + tagRussianWords(word, id) + match[3], id };
    }

    const cold = await coldWordWithProvenance(word, id);
    return {
      plain: match[1] + casing(word, cold.plain) + match[3],
      display: match[1] + casing(word, cold.display) + match[3],
      id
    };
  });

  const grouped = groupAdjacentProvenance(processed);
  let plain = prepared.protectedInput.restore(grouped.plain);
  let display = prepared.protectedInput.restore(grouped.display);
  plain = plain.replace(/\b(?:мг|mg)\b/gi, " ")
    .replace(/\s+([,.!?;:])/g, "$1").replace(/[ \t]{2,}/g, " ").trim();

  return { plain, display, englishStage, sourceStage };
}

function protectEmoticons(text) {
  const saved = [];
  const pattern = /(?<![A-Za-z0-9])(?:D:D|D:|:D|:-D|:‑D|XD|xD|:'D|;\)|:\)|:\(|T_T|ಠ_ಠ)(?![A-Za-z0-9])/g;
  const protectedText = text.replace(pattern, match => {
    const key = `ZZEMOJI${saved.length}TOKENZZ`;
    saved.push(match);
    return key;
  });
  return { text: protectedText, restore(value) {
    return value.replace(/ZZEMOJI(\d+)TOKENZZ/g, (_, index) => saved[Number(index)] || "");
  }};
}
function stripArticles(text) {
  return text.replace(/\b(?:a|an|the)\b/gi, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.!?;:])/g, "$1");
}
function normalizePhrase(text) {
  return text.toLowerCase().replace(/[’]/g, "'").replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ").trim();
}
function minimalCaseLink(text) {
  // Очень лёгкая постобработка: не строит грамматику, только исправляет несколько
  // частых связок, чтобы не оставлять грубые "квакать холодильник".
  return text
    .replace(/\b(квакать|передать|отдать|подойти|прислониться)\s+(холодильник|стол|шкаф|дверь)\b/gi,
      (_, verb, noun) => `${verb} ${noun.replace(/к$/i, "ку").replace(/ь$/i, "и")}`)
    .replace(/\b(квакать|подойти|прислониться)\s+([а-яё]+)\b/gi, (whole, verb, noun) => {
      if (/у$|ю$|е$|и$|ом$|ем$/i.test(noun)) return whole;
      return `${verb} ${noun}у`;
    });
}
async function coldTranslateEnglish(text) {
  const trimmed = text.trim();
  const phraseKey = normalizePhrase(trimmed);
  if (phraseOverrides.has(phraseKey)) return phraseOverrides.get(phraseKey);

  const protectedInput = protectEmoticons(trimmed);
  const withoutArticles = stripArticles(protectedInput.text);
  const tokens = withoutArticles.match(/ZZEMOJI\d+TOKENZZ|[A-Za-z]+(?:['-][A-Za-z]+)*|[^A-Za-z]+/g) || [];
  const translated = await mapLimit(tokens, CONCURRENCY, async token => {
    if (/^ZZEMOJI\d+TOKENZZ$/.test(token) || !/[A-Za-z]/.test(token)) return token;
    const match = token.match(/^([^A-Za-z]*)([A-Za-z'-]+)([^A-Za-z]*)$/);
    if (!match) return token;
    const word = match[2];
    // Функциональные слова переводим обычно; артикли уже удалены.
    const low = word.toLowerCase();
    const basicWords = {
      i:"я", it:"это", you:"ты", he:"он", she:"она", we:"мы", they:"они",
      me:"меня", my:"мой", your:"твой", his:"его", her:"её", our:"наш", their:"их",
      am:"есть", is:"есть", are:"есть", was:"был", were:"были", be:"быть",
      been:"был", being:"будучи", will:"будет", would:"бы", can:"может",
      could:"мог", do:"делать", does:"делает", did:"делал", not:"не",
      no:"нет", yes:"да", and:"и", or:"или", but:"но", to:"к",
      of:"из", in:"в", on:"на", at:"у", with:"с", for:"для", from:"от",
      this:"это", that:"то", these:"эти", those:"те"
    };
    if (Object.prototype.hasOwnProperty.call(basicWords, low)) {
      return match[1] + casing(word, basicWords[low]) + match[3];
    }
    // Глаголы можно иногда намеренно оставить английскими: эффект детерминирован.
    const isVerbish = /(?:ing|ed|ize|ise|ate|fy)$/.test(low) ||
      ["kill","smoke","fart","run","win","hold","take","give","make","go","come"].includes(low);
    const keepVerb = isVerbish && ((hashString(phraseKey + ":" + low) % 5) === 0);
    if (keepVerb) return match[1] + word + match[3];
    return match[1] + casing(word, await coldWord(word)) + match[3];
  });
  return protectedInput.restore(minimalCaseLink(translated.join("")
    .replace(/\b(?:мг|mg)\b/gi, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim()));
}
function normalizeTokens(text) {
  return (text.toLocaleLowerCase().match(/[а-яёa-z0-9]+/g) || [])
    .map(word => word.length > 5 ? word.slice(0, -2) : word);
}
function similarity(a, b) {
  const A = normalizeTokens(a), B = normalizeTokens(b);
  if (!A.length && !B.length) return 1;
  if (!A.length || !B.length) return 0;
  const counts = new Map();
  A.forEach(word => counts.set(word, (counts.get(word) || 0) + 1));
  let same = 0;
  B.forEach(word => {
    if (counts.get(word) > 0) { same++; counts.set(word, counts.get(word) - 1); }
  });
  const overlap = (2 * same) / (A.length + B.length);
  const lengthRatio = Math.min(A.length, B.length) / Math.max(A.length, B.length);
  return Math.max(0, Math.min(1, 0.8 * overlap + 0.2 * lengthRatio));
}
function escapeText(value) {
  return String(value).replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])
  );
}
function hasManyUnknownProvenanceMarkers(displayText) {
  const text = String(displayText || "");
  // Маркер неизвестного соответствия ставится сразу после слова.
  // Одиночные вопросительные знаки (например, в конце вопроса) предупреждение не включают.
  const unknownCount = (text.match(/[А-Яа-яЁёA-Za-z]\?(?=$|[\s),.;:!?])/g) || []).length;
  const wordCount = (text.match(/[А-Яа-яЁёA-Za-z]+/g) || []).length;
  return unknownCount >= 2 && wordCount > 0 && unknownCount / wordCount >= 0.25;
}

function showScore(real, cold, id) {
  if (id !== runId) return;
  const sim = similarity(real, cold);
  const score = Math.round(sim * 100 - 50);
  scoreBox.hidden = false;
  scoreBox.innerHTML =
    `<div class="score-head"><span>ХОЛОДНОСТЬ СМЫСЛА · ПРИМЕРНО</span><strong>${score > 0 ? "+" : ""}${score}</strong></div>
     <div class="meter"><div class="meter-fill" style="width:${score + 50}%"></div></div>
     <div class="score-caption">${score <= -25 ? "Смысл почти полностью заморожен" :
       score < 10 ? "Смысл заметно изменился" :
       score < 30 ? "Часть исходного смысла сохранилась" :
       "Смысл в основном сохранился — мороз слабый"}</div>
     <div class="compare"><b>Обычный перевод:</b> ${escapeText(real)}<br>
     <b>Холодный перевод:</b> ${escapeText(cold)}<br>
     <span>Оценка эвристическая: сравниваются похожие слова и длина текстов, а не реальное понимание смысла.</span></div>`;
}
function setError(message, id) {
  if (id !== runId) return;
  result.textContent = message;
  result.classList.remove("empty");
  scoreBox.hidden = true;
  if (provenancePanel) provenancePanel.hidden = true;
  if (provenanceAccuracyWarning) provenanceAccuracyWarning.hidden = true;
  successfulTranslation = "";
  successfulSpeechText = "";
  successfulSourceText = "";
  successfulCardText = "";
  copyBtn.disabled = true;
  createCardBtn.disabled = true;
  closePhotoCreator();
}
async function run() {
  const value = source.value.trim();
  if (!value) {
    result.textContent = "Сначала впусти текст в морозильник.";
    result.classList.add("empty");
    scoreBox.hidden = true;
    if (provenancePanel) provenancePanel.hidden = true;
    if (provenanceAccuracyWarning) provenanceAccuracyWarning.hidden = true;
    successfulTranslation = "";
    successfulSpeechText = "";
    successfulSourceText = "";
    successfulCardText = "";
    copyBtn.disabled = true;
    createCardBtn.disabled = true;
    closePhotoCreator();
    return;
  }
  const wordCount = (value.match(/[A-Za-zА-Яа-яЁё0-9]+/g) || []).length;
  if (value.length > MAX_CHARS || wordCount > MAX_WORDS) {
    setError(`Слишком много текста. Максимум — ${MAX_CHARS} символов и ${MAX_WORDS} слов.`, runId);
    return;
  }
  cancelCurrentRun();
  const id = runId;
  deterministicSeed = hashString(value.toLowerCase());
  setBusy(true);
  successfulTranslation = "";
  successfulSpeechText = "";
  successfulSourceText = "";
  successfulCardText = "";
  copyBtn.disabled = true;
  createCardBtn.disabled = true;
  closePhotoCreator();
  scoreBox.hidden = true;
  if (provenancePanel) provenancePanel.hidden = true;
  if (provenanceAccuracyWarning) provenanceAccuracyWarning.hidden = true;
  result.textContent = "Определяю язык и замораживаю перевод…";
  result.classList.remove("empty");
  try {
    const language = detectLanguage(value);
    const extended = extendedModeInput.checked;
    const english = language === "ru"
      ? (extended ? await translateToEnglishWithIds(value) : await translateToEnglish(value))
      : value;
    if (id !== runId) return;

    let cold, coldForScore, plainCardText;
    if (extended) {
      const tracked = await coldTranslateEnglishWithProvenance(english, language === "ru");
      cold = tracked.display;
      coldForScore = tracked.plain;
      plainCardText = tracked.plain;
      provenanceSource.textContent = tracked.sourceStage;
      provenanceEnglish.textContent = tracked.englishStage;
      provenanceCold.textContent = tracked.display;
      provenanceAccuracyWarning.hidden = !hasManyUnknownProvenanceMarkers(tracked.display);
      provenanceEnglishLabel.textContent = language === "ru"
        ? "ПЕРЕВОД RU → EN"
        : "АНГЛИЙСКИЙ ТЕКСТ ПОСЛЕ УДАЛЕНИЯ АРТИКЛЕЙ";
      provenancePanel.hidden = false;
    } else {
      cold = await coldTranslateEnglish(english);
      coldForScore = cold;
      plainCardText = cold;
      provenancePanel.hidden = true;
      if (provenanceAccuracyWarning) provenanceAccuracyWarning.hidden = true;
    }
    if (id !== runId) return;
    result.textContent = cold;
    successfulTranslation = cold;
    successfulSpeechText = coldForScore;
    successfulSourceText = value;
    successfulCardText = plainCardText;
    copyBtn.disabled = false;
    createCardBtn.disabled = false;

    let normal;
    if (language === "ru") normal = value;
    else normal = await fetchTranslation(value, "en", "ru");
    if (id !== runId) return;
    if (normal) showScore(normal, coldForScore, id);
    else {
      scoreBox.hidden = false;
      scoreBox.textContent = "Холодный перевод готов, но обычный перевод для оценки не загрузился.";
    }
  } catch (error) {
    if (id !== runId) return;
    if (error.message === "RATE_LIMIT" || error.message === "API_LIMIT")
      setError("Сервис перевода временно ограничил запросы. Подожди немного и попробуй снова.", id);
    else if (error.message === "RU_TO_EN_FAILED")
      setError("Не удалось перевести русский текст на английский даже после повтора. Попробуй чуть позже.", id);
    else
      setError("Не получилось подключиться к сервису перевода. Проверь интернет и попробуй ещё раз.", id);
  } finally {
    if (id === runId) setBusy(false);
  }
}
translateBtn.addEventListener("click", run);
clearBtn.addEventListener("click", () => {
  cancelCurrentRun();
  source.value = "";
  result.textContent = "Здесь появится что-нибудь вроде «плохая ниточка»…";
  result.classList.add("empty");
  scoreBox.hidden = true;
  if (provenancePanel) provenancePanel.hidden = true;
  if (provenanceAccuracyWarning) provenanceAccuracyWarning.hidden = true;
  successfulTranslation = "";
  successfulSpeechText = "";
  successfulSourceText = "";
  successfulCardText = "";
  copyBtn.disabled = true;
  createCardBtn.disabled = true;
  closePhotoCreator();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  source.focus();
});
/* -------------------------
   Кеш и пояснение расширенного перевода
-------------------------- */
provenanceInfoToggle.addEventListener("click", () => {
  const willOpen = provenanceInfo.hidden;
  provenanceInfo.hidden = !willOpen;
  provenanceInfoToggle.setAttribute("aria-expanded", String(willOpen));
  provenanceInfoToggle.querySelector("span").textContent = willOpen ? "▴" : "▾";
});

clearTranslationCacheBtn.addEventListener("click", () => {
  translationCacheEpoch++;
  let removed = 0;
  for (const key of [...cache.keys()]) {
    if (key.startsWith("tr:")) {
      cache.delete(key);
      removed++;
    }
  }
  cacheStatus.textContent = `Кеш переводов очищен (${removed}). Словарь и настройки не затронуты.`;
});

/* -------------------------
   Генератор PNG-карточек
   Только встроенный canvas, без API и дополнительных серверов.
-------------------------- */
const PHOTO_W = 1080;
const PHOTO_LEFT = 76;
const PHOTO_RIGHT = 1004;
const PHOTO_CONTENT = PHOTO_RIGHT - PHOTO_LEFT;
const PHOTO_FONT = '"Montserrat", system-ui, sans-serif';
const PHOTO_GLYPHS = ["🥶", "❄️", "🧊", "⁉️"];

function closePhotoCreator() {
  if (!photoCreator) return;
  photoCreator.hidden = true;
  photoStatus.textContent = "";
  photoCanvas.hidden = true;
  photoPlaceholder.hidden = false;
  downloadPhotoBtn.disabled = true;
  sharePhotoBtn.disabled = true;
  photoStyleInputs.forEach(input => { input.checked = false; });
  photoSourceText = "";
  photoColdText = "";
}

function photoWrapText(text, maxWidth, font) {
  photoCtx.font = font;
  const lines = [];
  const sourceText = String(text || "").replace(/\r/g, "");

  function splitLongWord(word) {
    const parts = [];
    let part = "";
    for (const char of Array.from(word)) {
      const test = part + char;
      if (part && photoCtx.measureText(test).width > maxWidth) {
        parts.push(part);
        part = char;
      } else {
        part = test;
      }
    }
    if (part) parts.push(part);
    return parts;
  }

  for (const paragraph of sourceText.split("\n")) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (photoCtx.measureText(word).width > maxWidth) {
        if (line) {
          lines.push(line);
          line = "";
        }
        const parts = splitLongWord(word);
        if (parts.length > 1) lines.push(...parts.slice(0, -1));
        line = parts[parts.length - 1] || "";
        continue;
      }
      const candidate = line ? `${line} ${word}` : word;
      if (line && photoCtx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [""];
}

function photoRoundRect(x, y, width, height, radius) {
  photoCtx.beginPath();
  if (typeof photoCtx.roundRect === "function") {
    photoCtx.roundRect(x, y, width, height, radius);
  } else {
    const r = Math.min(radius, width / 2, height / 2);
    photoCtx.moveTo(x + r, y);
    photoCtx.lineTo(x + width - r, y);
    photoCtx.quadraticCurveTo(x + width, y, x + width, y + r);
    photoCtx.lineTo(x + width, y + height - r);
    photoCtx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    photoCtx.lineTo(x + r, y + height);
    photoCtx.quadraticCurveTo(x, y + height, x, y + height - r);
    photoCtx.lineTo(x, y + r);
    photoCtx.quadraticCurveTo(x, y, x + r, y);
    photoCtx.closePath();
  }
}

function photoPath(points) {
  photoCtx.beginPath();
  photoCtx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    photoCtx.lineTo(points[i][0], points[i][1]);
  }
  photoCtx.closePath();
}

function photoLine(points, color, width = 3) {
  photoCtx.beginPath();
  photoCtx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    photoCtx.lineTo(points[i][0], points[i][1]);
  }
  photoCtx.strokeStyle = color;
  photoCtx.lineWidth = width;
  photoCtx.lineCap = "round";
  photoCtx.lineJoin = "round";
  photoCtx.stroke();
}

function photoBlob() {
  return new Promise((resolve, reject) => {
    photoCanvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("PNG export failed"));
    }, "image/png");
  });
}

function drawDefaultPhoto(sourceText, coldText, noteText) {
  const sourceFont = `600 43px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const coldFont = `600 43px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const noteFont = `500 31px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const sourceLines = photoWrapText(sourceText, PHOTO_CONTENT - 64, sourceFont);
  const coldLines = photoWrapText(coldText, PHOTO_CONTENT - 64, coldFont);
  const noteLines = noteText ? photoWrapText(noteText, PHOTO_CONTENT - 64, noteFont) : [];
  const lineHeight = 61;
  const sourceH = 30 + 34 + 20 + sourceLines.length * lineHeight + 30;
  const coldH = 30 + 34 + 20 + coldLines.length * lineHeight + 30;
  const noteH = noteText ? 30 + 34 + 16 + noteLines.length * 45 + 26 : 0;
  const sourceY = 204;
  const coldY = sourceY + sourceH + 28;
  const noteY = coldY + coldH + 28;
  const footerY = noteText ? noteY + noteH + 24 : coldY + coldH + 34;
  const height = Math.max(760, footerY + 135);

  photoCanvas.width = PHOTO_W;
  photoCanvas.height = height;

  const gradient = photoCtx.createLinearGradient(0, 0, PHOTO_W, height);
  gradient.addColorStop(0, "#10263d");
  gradient.addColorStop(0.55, "#142c45");
  gradient.addColorStop(1, "#0a1729");
  photoCtx.fillStyle = gradient;
  photoCtx.fillRect(0, 0, PHOTO_W, height);

  const glow = photoCtx.createRadialGradient(930, 80, 10, 930, 80, 430);
  glow.addColorStop(0, "#75cff533");
  glow.addColorStop(1, "#75cff500");
  photoCtx.fillStyle = glow;
  photoCtx.fillRect(500, 0, 580, 500);

  photoCtx.fillStyle = "#d8f4ff";
  photoCtx.font = '800 43px system-ui, -apple-system, "Segoe UI", sans-serif';
  photoCtx.textAlign = "left";
  photoCtx.textBaseline = "alphabetic";
  photoCtx.fillText("🥶 ХОЛОДНЫЙ ПЕРЕВОДЧИК", PHOTO_LEFT, 131);
  photoCtx.fillStyle = "#8ebbd5";
  photoCtx.font = '500 20px system-ui, -apple-system, "Segoe UI", sans-serif';
  photoCtx.fillText("Лаборатория буквального непонимания", PHOTO_LEFT + 2, 167);

  function section(title, lines, y, color, font) {
    const h = title === "ПРИМЕЧАНИЕ"
      ? 30 + 34 + 16 + lines.length * 45 + 26
      : 30 + 34 + 20 + lines.length * lineHeight + 30;
    photoCtx.fillStyle = "#0a1a2cbb";
    photoRoundRect(PHOTO_LEFT, y, PHOTO_CONTENT, h, 25);
    photoCtx.fill();
    photoCtx.strokeStyle = "#9bdcf544";
    photoCtx.lineWidth = 2;
    photoCtx.stroke();
    photoCtx.fillStyle = color;
    photoCtx.font = '750 25px system-ui, -apple-system, "Segoe UI", sans-serif';
    photoCtx.textAlign = "left";
    photoCtx.fillText(title, PHOTO_LEFT + 32, y + 55);
    photoCtx.fillStyle = "#f0f8ff";
    photoCtx.font = font;
    photoCtx.textBaseline = "alphabetic";
    const lh = title === "ПРИМЕЧАНИЕ" ? 45 : lineHeight;
    const firstBaseline = title === "ПРИМЕЧАНИЕ" ? y + 111 : y + 30 + 34 + 20 + 43;
    lines.forEach((line, index) => {
      photoCtx.fillText(line, PHOTO_LEFT + 32, firstBaseline + index * lh);
    });
  }

  section("ИСХОДНЫЙ ТЕКСТ", sourceLines, sourceY, "#8edcff", sourceFont);
  section("ХОЛОДНЫЙ ПЕРЕВОД", coldLines, coldY, "#b9e8ff", coldFont);
  if (noteText) section("NOTE", noteLines, noteY, "#91cce9", noteFont);

  photoLine([[PHOTO_LEFT, footerY], [PHOTO_W - PHOTO_LEFT, footerY]], "#a0d8f566", 2);
  photoCtx.textBaseline = "alphabetic";
  photoCtx.textAlign = "left";
  photoCtx.fillStyle = "#a9c8dc";
  photoCtx.font = '600 22px system-ui, -apple-system, "Segoe UI", sans-serif';
  photoCtx.fillText("krutoi-obrigan.github.io/cold-translator", PHOTO_LEFT, footerY + 53);
  photoCtx.fillText("t.me/krutka_32", PHOTO_LEFT, footerY + 88);
  photoCtx.textAlign = "right";
  photoCtx.fillStyle = "#b4dcf0";
  photoCtx.font = '700 19px system-ui, -apple-system, "Segoe UI", sans-serif';
  photoCtx.fillText("COLD TRANSLATOR", PHOTO_W - PHOTO_LEFT, footerY + 88);
}

function hypeFontSize(text, baseSize) {
  const length = String(text || "").length;
  if (length <= 300) return baseSize;
  const reduction = Math.min(6, 3 + Math.floor((length - 301) / 70) * 2);
  return Math.max(baseSize - 9, baseSize - reduction);
}

function hypeBadge(text, x, y, angle, fill, textColor) {
  photoCtx.save();
  photoCtx.translate(x, y);
  photoCtx.rotate(angle);
  photoCtx.font = `800 23px ${PHOTO_FONT}`;
  photoCtx.textAlign = "center";
  photoCtx.textBaseline = "middle";
  const width = photoCtx.measureText(text).width + 44;
  const height = 48;
  photoCtx.shadowColor = fill;
  photoCtx.shadowBlur = 22;
  photoCtx.fillStyle = fill;
  photoRoundRect(-width / 2, -height / 2, width, height, 10);
  photoCtx.fill();
  photoCtx.shadowBlur = 0;
  photoCtx.strokeStyle = "#ffffff99";
  photoCtx.lineWidth = 1.5;
  photoCtx.stroke();
  photoCtx.fillStyle = textColor;
  photoCtx.fillText(text, 0, 1);
  photoCtx.restore();
}

function hypeBackground(height) {
  const gradient = photoCtx.createLinearGradient(0, 0, PHOTO_W, height);
  gradient.addColorStop(0, "#04111f");
  gradient.addColorStop(0.45, "#08243b");
  gradient.addColorStop(0.78, "#111638");
  gradient.addColorStop(1, "#040914");
  photoCtx.fillStyle = gradient;
  photoCtx.fillRect(0, 0, PHOTO_W, height);

  const glow = photoCtx.createRadialGradient(780, 390, 10, 780, 390, 820);
  glow.addColorStop(0, "#00bce52a");
  glow.addColorStop(1, "#00bce500");
  photoCtx.fillStyle = glow;
  photoCtx.fillRect(0, 0, PHOTO_W, height);

  let seed = 49271;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 48; index++) {
    photoCtx.save();
    photoCtx.translate(rand() * PHOTO_W, rand() * height);
    photoCtx.rotate((rand() - 0.5) * 1.1);
    photoCtx.globalAlpha = 0.055 + rand() * 0.055;
    photoCtx.font = `${25 + rand() * 74}px system-ui, sans-serif`;
    photoCtx.textAlign = "center";
    photoCtx.textBaseline = "middle";
    photoCtx.fillText(PHOTO_GLYPHS[Math.floor(rand() * PHOTO_GLYPHS.length)], 0, 0);
    photoCtx.restore();
  }
}

function hypeHeader() {
  photoCtx.fillStyle = "#effbff";
  photoCtx.textAlign = "center";
  photoCtx.textBaseline = "middle";
  photoCtx.font = `800 48px ${PHOTO_FONT}`;
  photoCtx.shadowColor = "#00e5ff88";
  photoCtx.shadowBlur = 22;
  photoCtx.fillText("🥶 ХОЛОДНЫЙ ПЕРЕВОДЧИК", PHOTO_W / 2, 75);
  photoCtx.shadowBlur = 0;
  photoLine([[0,137],[260,137],[540,133],[820,137],[1080,137]], "#a5efffbb", 3);
  photoLine([[0,144],[280,144],[560,140],[840,144],[1080,144]], "#38bdf866", 1.5);
}

function hypeSourceBlock(text, y) {
  const fontSize = hypeFontSize(text, 39);
  const longText = String(text).length > 300;
  const font = `600 ${fontSize}px ${PHOTO_FONT}`;
  const lineHeight = Math.round(fontSize * 1.48);
  const maxWidth = PHOTO_CONTENT - (longText ? 220 : 168);
  const lines = photoWrapText(text, maxWidth, font);
  const height = Math.max(210, lines.length * lineHeight + (longText ? 205 : 100));
  const x = PHOTO_LEFT, width = PHOTO_CONTENT, cut = 112;

  photoCtx.save();
  photoCtx.translate(x + width / 2, y + height / 2);
  photoCtx.rotate(-0.25 * Math.PI / 180);
  photoCtx.translate(-width / 2, -height / 2);
  const points = [[cut,0],[width-18,0],[width,20],[width-5,height-18],[width-25,height],[18,height],[0,height-18],[0,cut]];
  photoCtx.shadowColor = "#ffb80088";
  photoCtx.shadowBlur = 30;
  photoCtx.fillStyle = "#1d2a35";
  photoPath(points);
  photoCtx.fill();
  photoCtx.shadowColor = "transparent";
  photoCtx.strokeStyle = "#FFD000";
  photoCtx.lineWidth = 6;
  photoCtx.stroke();
  photoLine([[cut+8,12],[width-30,12],[width-12,32]], "#fff0a055", 1.5);

  photoCtx.save();
  photoPath(points);
  photoCtx.clip();
  photoCtx.fillStyle = "#f8fbff";
  photoCtx.font = font;
  photoCtx.textBaseline = "middle";
  photoCtx.textAlign = longText ? "left" : "center";
  const contentTop = longText ? 158 : 80;
  const contentBottom = height - 34;
  const usedHeight = lines.length * lineHeight;
  const firstY = contentTop + Math.max(0, (contentBottom - contentTop - usedHeight) / 2) + lineHeight / 2;
  const textX = longText ? 142 : width / 2 + 20;
  lines.forEach((line, index) => photoCtx.fillText(line, textX, firstY + index * lineHeight, maxWidth));
  photoCtx.restore();
  photoCtx.restore();

  hypeBadge("ИСХОДНЫЙ ТЕКСТ", x + 72, y + 40, -Math.PI / 4, "#FFD000", "#17202a");
  return y + height;
}

function hypeArrow(fromY, toY) {
  const x = PHOTO_W / 2;
  const bottom = toY - 13;
  photoLine([[x, fromY + 9],[x,bottom-20]], "#00e5ff", 7);
  photoLine([[x-19,bottom-38],[x,bottom-13],[x+19,bottom-38]], "#baf8ff", 7);
}

function hypeColdBlock(text, y) {
  const fontSize = hypeFontSize(text, 47);
  const longText = String(text).length > 300;
  const font = `700 ${fontSize}px ${PHOTO_FONT}`;
  const lineHeight = Math.round(fontSize * 1.46);
  const maxWidth = PHOTO_CONTENT - (longText ? 220 : 168);
  const lines = photoWrapText(text, maxWidth, font);
  const height = Math.max(220, lines.length * lineHeight + (longText ? 205 : 104));
  const x = PHOTO_LEFT, width = PHOTO_CONTENT, cut = 116;

  photoCtx.save();
  photoCtx.translate(x + width / 2, y + height / 2);
  photoCtx.rotate(0.25 * Math.PI / 180);
  photoCtx.translate(-width / 2, -height / 2);
  const points = [[0,20],[20,0],[width-cut,0],[width,cut],[width,height-18],[width-20,height],[18,height],[0,height-18]];
  photoCtx.shadowColor = "#00e5ff99";
  photoCtx.shadowBlur = 34;
  photoCtx.fillStyle = "#0d3049";
  photoPath(points);
  photoCtx.fill();
  photoCtx.shadowColor = "transparent";
  photoCtx.strokeStyle = "#00E5FF";
  photoCtx.lineWidth = 6;
  photoCtx.stroke();
  photoLine([[20,30],[width-cut-8,12],[width-18,cut+8]], "#baf8ff77", 1.5);

  photoCtx.save();
  photoPath(points);
  photoCtx.clip();
  photoCtx.fillStyle = "#f3fdff";
  photoCtx.font = font;
  photoCtx.textBaseline = "middle";
  photoCtx.textAlign = longText ? "left" : "center";
  const contentTop = longText ? 158 : 80;
  const contentBottom = height - 36;
  const usedHeight = lines.length * lineHeight;
  const firstY = contentTop + Math.max(0, (contentBottom - contentTop - usedHeight) / 2) + lineHeight / 2;
  const textX = longText ? 122 : width / 2 - 20;
  lines.forEach((line, index) => photoCtx.fillText(line, textX, firstY + index * lineHeight, maxWidth));
  photoCtx.restore();
  photoLine([[width-76,24],[width-53,45],[width-32,27]], "#baf8ffbb", 3);
  photoCtx.restore();

  hypeBadge("COLD 🥶 ПЕРЕВОД", x + width - 72, y + 44, Math.PI / 4, "#00E5FF", "#05202c");
  return y + height;
}

function hypeNoteBlock(text, y) {
  const font = `600 31px ${PHOTO_FONT}`;
  const lineHeight = 46;
  const lines = photoWrapText(text, PHOTO_CONTENT - 140, font);
  const width = PHOTO_CONTENT - 54;
  const x = (PHOTO_W - width) / 2;
  const height = Math.max(172, lines.length * lineHeight + 112);

  photoCtx.save();
  photoCtx.translate(PHOTO_W / 2, y + height / 2);
  photoCtx.rotate(-0.15 * Math.PI / 180);
  photoCtx.translate(-width / 2, -height / 2);
  const points = [[18,12],[width-20,0],[width,height-20],[width-24,height],[0,height-12]];
  photoCtx.shadowColor = "#ffb80088";
  photoCtx.shadowBlur = 28;
  photoCtx.fillStyle = "#242b32";
  photoPath(points);
  photoCtx.fill();
  photoCtx.shadowColor = "transparent";
  photoCtx.strokeStyle = "#FFD000";
  photoCtx.lineWidth = 5;
  photoCtx.stroke();
  photoCtx.fillStyle = "#f7fbff";
  photoCtx.textAlign = "center";
  photoCtx.textBaseline = "middle";
  photoCtx.font = font;
  const firstY = height / 2 - lines.length * lineHeight / 2 + lineHeight / 2 + 15;
  lines.forEach((line, index) => photoCtx.fillText(line, width / 2, firstY + index * lineHeight, width - 140));
  photoCtx.restore();

  // Плашка NOTE остаётся, диагональная выноска удалена.
  hypeBadge("NOTE", PHOTO_W / 2, y + 22, 0, "#FFB800", "#20232a");
  return y + height;
}

function hypeFooter(y) {
  photoLine([[0,y],[280,y+2],[560,y-2],[820,y+1],[1080,y-1]], "#8beaffaa", 3);
  photoCtx.textAlign = "left";
  photoCtx.textBaseline = "alphabetic";
  photoCtx.fillStyle = "#e0f5ff";
  photoCtx.font = `600 21px ${PHOTO_FONT}`;
  photoCtx.fillText("krutoi-obrigan.github.io/cold-translator", 50, y + 54);
  photoCtx.fillStyle = "#79dfff";
  photoCtx.fillText("t.me/krutka_32", 50, y + 96);
  photoCtx.textAlign = "right";
  photoCtx.fillStyle = "#b8f1ff";
  photoCtx.font = `800 28px ${PHOTO_FONT}`;
  photoCtx.fillText("cold translate", 1030, y + 78);
}

function drawHypePhoto(sourceText, coldText, noteText) {
  const sourceFontSize = hypeFontSize(sourceText, 39);
  const sourceLong = String(sourceText).length > 300;
  const sourceLines = photoWrapText(sourceText, PHOTO_CONTENT - (sourceLong ? 220 : 168), `600 ${sourceFontSize}px ${PHOTO_FONT}`);
  const sourceLineHeight = Math.round(sourceFontSize * 1.48);
  const sourceHeight = Math.max(210, sourceLines.length * sourceLineHeight + (sourceLong ? 205 : 100));

  const coldFontSize = hypeFontSize(coldText, 47);
  const coldLong = String(coldText).length > 300;
  const coldLines = photoWrapText(coldText, PHOTO_CONTENT - (coldLong ? 220 : 168), `700 ${coldFontSize}px ${PHOTO_FONT}`);
  const coldLineHeight = Math.round(coldFontSize * 1.46);
  const coldHeight = Math.max(220, coldLines.length * coldLineHeight + (coldLong ? 205 : 104));

  const noteLines = noteText ? photoWrapText(noteText, PHOTO_CONTENT - 140, `600 31px ${PHOTO_FONT}`) : [];
  const noteHeight = noteText ? Math.max(172, noteLines.length * 46 + 112) : 0;
  const sourceY = 208;
  const coldY = sourceY + sourceHeight + 76;
  const noteY = coldY + coldHeight + 62;
  const contentBottom = noteText ? noteY + noteHeight : coldY + coldHeight;
  const height = Math.max(1350, Math.ceil(contentBottom + 42 + 152));
  const footerY = height - 152;

  photoCanvas.width = PHOTO_W;
  photoCanvas.height = height;
  hypeBackground(height);
  hypeHeader();
  const bottomSource = hypeSourceBlock(sourceText, sourceY);
  hypeArrow(bottomSource, coldY);
  const bottomCold = hypeColdBlock(coldText, coldY);
  if (noteText) hypeNoteBlock(noteText, bottomCold + 62);
  hypeFooter(footerY);
}

async function renderPhotoCard() {
  const selectedStyle = photoStyleInputs.find(input => input.checked)?.value || "";
  if (!selectedStyle || !photoSourceText || !photoColdText) {
    photoCanvas.hidden = true;
    photoPlaceholder.hidden = false;
    downloadPhotoBtn.disabled = true;
    sharePhotoBtn.disabled = true;
    return;
  }

  try {
    if (document.fonts?.load) {
      await Promise.all([
        document.fonts.load('600 40px "Montserrat"'),
        document.fonts.load('700 48px "Montserrat"'),
        document.fonts.load('800 48px "Montserrat"')
      ]);
    }
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {
    // Canvas остаётся работоспособным с системным шрифтом, если веб-шрифт недоступен.
  }

  const currentStyle = photoStyleInputs.find(input => input.checked)?.value || "";
  if (photoCreator.hidden || currentStyle !== selectedStyle || !photoSourceText || !photoColdText) return;

  const noteText = photoNoteInput.value.trim();
  if (selectedStyle === "hype") drawHypePhoto(photoSourceText, photoColdText, noteText);
  else drawDefaultPhoto(photoSourceText, photoColdText, noteText);

  photoCanvas.hidden = false;
  photoPlaceholder.hidden = true;
  downloadPhotoBtn.disabled = false;
  sharePhotoBtn.disabled = false;
  photoStatus.textContent = "";
}

createCardBtn.addEventListener("click", () => {
  if (!successfulSourceText || !successfulCardText || busy) return;
  photoSourceText = successfulSourceText;
  photoColdText = successfulCardText;
  photoCreator.hidden = false;
  photoStyleInputs.forEach(input => { input.checked = false; });
  photoCanvas.hidden = true;
  photoPlaceholder.hidden = false;
  downloadPhotoBtn.disabled = true;
  sharePhotoBtn.disabled = true;
  photoStatus.textContent = "";
  photoNoteCount.textContent = photoNoteInput.value.length;
  renderPhotoCard();
  photoCreator.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

closePhotoCreatorBtn.addEventListener("click", closePhotoCreator);
photoStyleInputs.forEach(input => input.addEventListener("change", renderPhotoCard));
photoNoteInput.addEventListener("input", () => {
  photoNoteCount.textContent = photoNoteInput.value.length;
  if (!photoCreator.hidden) renderPhotoCard();
});

downloadPhotoBtn.addEventListener("click", async () => {
  if (downloadPhotoBtn.disabled || photoCanvas.hidden) return;
  photoStatus.textContent = "";
  try {
    const blob = await photoBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cold-card.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    photoStatus.textContent = "Изображение сохранено.";
  } catch {
    photoStatus.textContent = "Не удалось сохранить PNG.";
  }
});

sharePhotoBtn.addEventListener("click", async () => {
  if (sharePhotoBtn.disabled || photoCanvas.hidden) return;
  photoStatus.textContent = "";
  try {
    const blob = await photoBlob();
    const file = new File([blob], "cold-card.png", { type: "image/png" });
    if (!navigator.share || !navigator.canShare || !navigator.canShare({ files: [file] })) {
      photoStatus.textContent = "Системная отправка PNG не поддерживается этим браузером. Используй «Скачать фото».";
      return;
    }
    await navigator.share({
      files: [file],
      title: "Холодный переводчик",
      text: "Карточка холодного перевода"
    });
    photoStatus.textContent = "Меню «Поделиться» открыто.";
  } catch (error) {
    photoStatus.textContent = error?.name === "AbortError"
      ? "Отправка отменена."
      : "Не удалось открыть меню отправки.";
  }
});

copyBtn.addEventListener("click", async () => {
  if (!successfulTranslation || busy) return;
  try {
    await navigator.clipboard.writeText(successfulTranslation);
    copyBtn.textContent = "Скопировано ✓";
    setTimeout(() => copyBtn.textContent = "Копировать перевод", 1400);
  } catch {
    copyBtn.textContent = "Не удалось скопировать";
  }
});
speakBtn.addEventListener("click", () => {
  if (!successfulSpeechText || !("speechSynthesis" in window)) {
    speakBtn.textContent = "Озвучивание недоступно";
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(successfulSpeechText);
  utterance.lang = /[А-Яа-яЁё]/.test(successfulSpeechText) ? "ru-RU" : "en-US";
  speechSynthesis.speak(utterance);
});
stopSpeakBtn.addEventListener("click", () => {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
});
exampleButtons.forEach(button => button.addEventListener("click", () => {
  if (busy) return;
  source.value = button.dataset.example;
  run();
}));
source.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") run();
});
copyBtn.disabled = true;
})();
