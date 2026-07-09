const STORAGE_KEYS = {
  best: "lucky-math-7-best-score",
  session: "lucky-math-7-session-v2",
  collection: "lucky-math-7-collection",
  selectedMonster: "lucky-math-7-selected-monster",
};

const MONSTERS = [
  { id: "sun", name: "Sunny", className: "monster-sun" },
  { id: "mint", name: "Minty", className: "monster-mint" },
  { id: "cloud", name: "Cloudy", className: "monster-cloud" },
];

const SETTINGS = {
  table: 7,
  totalRounds: 12,
  catchGoal: 8,
  learnRounds: 3,
  catchRounds: 6,
  bossRounds: 3,
  minFactor: 1,
  maxFactor: 12,
};

const POSITIVE_FEEDBACK = ["Yes!", "Great!", "Nice!", "Awesome!"];
const SOFT_FEEDBACK = ["Almost!", "Good try!", "Later again!", "Try another one!"];
const SUPER_FEEDBACK = ["Super throw!", "Mega catch!", "Power throw!"];

const els = {
  chooserScreen: document.getElementById("chooser-screen"),
  monsterChoices: document.getElementById("monster-choices"),
  collectionCount: document.getElementById("collection-count"),
  collectionList: document.getElementById("collection-list"),
  startSession: document.getElementById("start-session"),
  gameScreen: document.getElementById("game-screen"),
  bestScore: document.getElementById("best-score"),
  roundLabel: document.getElementById("round-label"),
  caughtCount: document.getElementById("caught-count"),
  phaseBadge: document.getElementById("phase-badge"),
  streakBadge: document.getElementById("streak-badge"),
  activeMonster: document.getElementById("active-monster"),
  captureRing: document.getElementById("capture-ring"),
  captureFill: document.getElementById("capture-fill"),
  sessionFill: document.getElementById("session-fill"),
  bossFill: document.getElementById("boss-fill"),
  modeChip: document.getElementById("mode-chip"),
  questionText: document.getElementById("question-text"),
  playQuestion: document.getElementById("play-question"),
  feedback: document.getElementById("feedback"),
  answers: Array.from(document.querySelectorAll(".answer-button")),
  rewardScreen: document.getElementById("reward-screen"),
  rewardMonster: document.getElementById("reward-monster"),
  rewardScore: document.getElementById("reward-score"),
  playAgain: document.getElementById("play-again"),
  changeBuddy: document.getElementById("change-buddy"),
};

const state = {
  session: null,
  selectedMonsterId: loadSelectedMonsterId(),
};

function shuffle(list) {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function loadSelectedMonsterId() {
  const saved = localStorage.getItem(STORAGE_KEYS.selectedMonster);
  return MONSTERS.some((monster) => monster.id === saved) ? saved : MONSTERS[0].id;
}

function saveSelectedMonsterId(id) {
  localStorage.setItem(STORAGE_KEYS.selectedMonster, id);
}

function loadBestScore() {
  const raw = localStorage.getItem(STORAGE_KEYS.best);
  const value = Number.parseInt(raw || "0", 10);
  return Number.isFinite(value) ? value : 0;
}

function saveBestScore(score) {
  const normalizedScore = Math.min(score, SETTINGS.catchGoal);
  if (normalizedScore > loadBestScore()) {
    localStorage.setItem(STORAGE_KEYS.best, String(normalizedScore));
  }
}

function loadCollection() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.collection) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveCollection(collection) {
  localStorage.setItem(STORAGE_KEYS.collection, JSON.stringify(collection));
}

function addToCollection(monsterId) {
  const collection = loadCollection();
  if (!collection.includes(monsterId)) {
    collection.push(monsterId);
    saveCollection(collection);
  }
}

function loadSession() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.session) || "null");
    if (!parsed || parsed.finished || !Array.isArray(parsed.queue)) {
      return null;
    }
    return parsed;
  } catch (error) {
    return null;
  }
}

function saveSession() {
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(state.session));
}

function createQuestion(factor, phase, type, boss = false) {
  return {
    factor,
    phase,
    type,
    boss,
    attempts: 0,
  };
}

function buildQuestionSet() {
  const factors = shuffle(
    Array.from(
      { length: SETTINGS.maxFactor - SETTINGS.minFactor + 1 },
      (_, index) => SETTINGS.minFactor + index,
    ),
  );

  const learn = factors.slice(0, SETTINGS.learnRounds).map((factor) => createQuestion(factor, "learn", "product"));
  const catchPhase = factors.slice(SETTINGS.learnRounds, SETTINGS.learnRounds + SETTINGS.catchRounds).map((factor, index) =>
    createQuestion(factor, "catch", index % 2 === 0 ? "product" : "missing"),
  );
  const boss = factors
    .slice(SETTINGS.learnRounds + SETTINGS.catchRounds, SETTINGS.totalRounds)
    .map((factor, index) => createQuestion(factor, "boss", index === 2 ? "compare" : index === 1 ? "missing" : "product", true));

  return [...learn, ...catchPhase, ...boss];
}

function buildNewSession() {
  return {
    totalRounds: SETTINGS.totalRounds,
    catchGoal: SETTINGS.catchGoal,
    queue: buildQuestionSet(),
    history: [],
    completed: 0,
    streak: 0,
    bossWins: 0,
    finished: false,
    selectedMonsterId: state.selectedMonsterId,
  };
}

function getCurrentQuestion() {
  return state.session.queue[0] || null;
}

function getMonsterMarkup(className) {
  return `
    <div class="monster ${className}">
      <div class="monster-ear monster-ear-left"></div>
      <div class="monster-ear monster-ear-right"></div>
      <div class="monster-body">
        <div class="monster-eye monster-eye-left"></div>
        <div class="monster-eye monster-eye-right"></div>
        <div class="monster-mouth"></div>
        <div class="monster-belly"></div>
      </div>
    </div>
  `;
}

function renderMonsterChoices() {
  els.monsterChoices.innerHTML = "";
  MONSTERS.forEach((monster) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `choice-card${monster.id === state.selectedMonsterId ? " selected" : ""}`;
    button.innerHTML = `
      <div class="monster-icon">${getMonsterMarkup(monster.className)}</div>
      <div class="choice-card-name">${monster.name}</div>
    `;
    button.addEventListener("click", () => {
      state.selectedMonsterId = monster.id;
      saveSelectedMonsterId(monster.id);
      renderMonsterChoices();
      renderCollection();
    });
    els.monsterChoices.appendChild(button);
  });
}

function renderCollection() {
  const collection = loadCollection();
  els.collectionCount.textContent = String(collection.length);
  els.collectionList.innerHTML = "";

  collection.forEach((monsterId) => {
    const monster = MONSTERS.find((item) => item.id === monsterId);
    if (!monster) {
      return;
    }
    const badge = document.createElement("div");
    badge.className = "collection-badge";
    badge.innerHTML = getMonsterMarkup(monster.className);
    els.collectionList.appendChild(badge);
  });
}

function showScreen(screen) {
  els.chooserScreen.classList.toggle("is-hidden", screen !== "chooser");
  els.gameScreen.classList.toggle("is-hidden", screen !== "game");
  els.rewardScreen.classList.toggle("is-hidden", screen !== "reward");
}

function setMonsterVisual(target, monsterId) {
  const monster = MONSTERS.find((item) => item.id === monsterId) || MONSTERS[0];
  target.className = `monster ${monster.className}`;
}

function getQuestionModeLabel(question) {
  if (question.type === "missing") {
    return `? x ${SETTINGS.table}`;
  }
  if (question.type === "compare") {
    return "Bigger";
  }
  return `${SETTINGS.table} x ?`;
}

function getQuestionPrompt(question) {
  const product = SETTINGS.table * question.factor;
  if (question.type === "missing") {
    return `? x ${SETTINGS.table} = ${product}`;
  }
  if (question.type === "compare") {
    return `Which is bigger?`;
  }
  return `${SETTINGS.table} x ${question.factor}`;
}

function getVoiceText(question) {
  const product = SETTINGS.table * question.factor;
  if (question.type === "missing") {
    return `What number times ${SETTINGS.table} is ${product}?`;
  }
  if (question.type === "compare") {
    const rivalFactor = Math.max(1, Math.min(12, question.factor + (question.factor < 11 ? 1 : -1)));
    return `Which is bigger? ${SETTINGS.table} times ${question.factor}, or ${SETTINGS.table} times ${rivalFactor}?`;
  }
  return `What is ${SETTINGS.table} times ${question.factor}?`;
}

function buildChoices(question) {
  const correct = question.type === "missing" ? question.factor : SETTINGS.table * question.factor;

  if (question.type === "compare") {
    const rivalFactor = Math.max(1, Math.min(12, question.factor + (question.factor < 11 ? 1 : -1)));
    const leftText = `${SETTINGS.table} x ${question.factor}`;
    const rightText = `${SETTINGS.table} x ${rivalFactor}`;
    const correctText = SETTINGS.table * question.factor > SETTINGS.table * rivalFactor ? leftText : rightText;
    const wrongText = correctText === leftText ? rightText : leftText;
    return shuffle([
      { value: correctText, label: correctText, correct: true },
      { value: wrongText, label: wrongText, correct: false },
      { value: "same", label: "Same", correct: false },
    ]);
  }

  const pool = new Set([correct]);
  while (pool.size < 3) {
    const delta = pickRandom([1, 2, 3, -1, -2, -3]);
    const candidate = question.type === "missing"
      ? Math.max(1, Math.min(12, question.factor + delta))
      : SETTINGS.table * Math.max(1, Math.min(12, question.factor + delta));
    pool.add(candidate);
  }

  return shuffle([...pool]).map((value) => ({
    value: String(value),
    label: String(value),
    correct: value === correct,
  }));
}

function updateProgress() {
  const total = state.session.totalRounds;
  const catchPercent = (state.session.completed / state.session.catchGoal) * 100;
  const sessionPercent = (state.session.history.length / total) * 100;
  const bossPercent = (state.session.bossWins / SETTINGS.bossRounds) * 100;
  const questionIndex = Math.min(state.session.history.length + 1, total);
  const currentQuestion = getCurrentQuestion();

  els.bestScore.textContent = String(loadBestScore());
  els.roundLabel.textContent = `${questionIndex} / ${total}`;
  els.caughtCount.textContent = String(state.session.completed);
  els.phaseBadge.textContent = currentQuestion ? currentQuestion.phase : "Done";
  els.streakBadge.textContent = state.session.streak >= 3 ? "Super" : String(state.session.streak);
  els.captureFill.style.width = `${Math.min(catchPercent, 100)}%`;
  els.sessionFill.style.width = `${Math.min(sessionPercent, 100)}%`;
  els.bossFill.style.width = `${Math.min(bossPercent, 100)}%`;
}

function renderQuestion() {
  const question = getCurrentQuestion();
  if (!question) {
    finishSession();
    return;
  }

  setMonsterVisual(els.activeMonster, state.session.selectedMonsterId);
  const choices = buildChoices(question);
  els.modeChip.textContent = getQuestionModeLabel(question);
  els.questionText.textContent = getQuestionPrompt(question);
  els.feedback.textContent = "Tap play. Tap the answer.";
  els.feedback.className = "feedback";

  els.answers.forEach((button, index) => {
    const choice = choices[index];
    button.disabled = false;
    button.classList.remove("is-correct", "is-wrong");
    button.dataset.value = choice.value;
    button.dataset.correct = String(choice.correct);
    button.textContent = choice.label;
  });

  updateProgress();
}

function pickBestVoice(prefix) {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix.toLowerCase()) && /female|samantha|zira|aria|google us english/i.test(voice.name)) ||
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix.toLowerCase())) ||
    null
  );
}

function speak(text) {
  if (!("speechSynthesis" in window)) {
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  utterance.pitch = 1.02;
  const voice = pickBestVoice("en");
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  window.speechSynthesis.speak(utterance);
}

function speakQuestion() {
  const question = getCurrentQuestion();
  if (question) {
    speak(getVoiceText(question));
  }
}

function queueQuestionAgain(question) {
  const insertAt = Math.min(state.session.queue.length, 2);
  state.session.queue.splice(insertAt, 0, {
    factor: question.factor,
    phase: question.phase,
    type: question.type,
    boss: question.boss,
    attempts: question.attempts,
  });
}

function lockAnswers(locked) {
  els.answers.forEach((button) => {
    button.disabled = locked;
  });
}

function animateRing(mode) {
  els.captureRing.classList.remove("pop", "super");
  void els.captureRing.offsetWidth;
  els.captureRing.classList.add(mode);
}

function applyCorrectAnswer(button, question) {
  state.session.completed += question.boss ? 2 : 1;
  state.session.streak += 1;
  if (question.boss) {
    state.session.bossWins += 1;
  }
  button.classList.add("is-correct");

  if (state.session.streak >= 3) {
    els.feedback.textContent = pickRandom(SUPER_FEEDBACK);
    els.feedback.className = "feedback super";
    animateRing("super");
    speak("Super throw!");
  } else {
    els.feedback.textContent = pickRandom(POSITIVE_FEEDBACK);
    els.feedback.className = "feedback good";
    animateRing("pop");
    speak(els.feedback.textContent);
  }
}

function applyWrongAnswer(button, question) {
  state.session.streak = 0;
  button.classList.add("is-wrong");
  els.feedback.textContent = pickRandom(SOFT_FEEDBACK);
  els.feedback.className = "feedback soft";
  queueQuestionAgain(question);
  speak(els.feedback.textContent);
}

function finishSession() {
  state.session.finished = true;
  saveSession();
  saveBestScore(state.session.completed);
  addToCollection(state.session.selectedMonsterId);
  renderCollection();
  setMonsterVisual(els.rewardMonster, state.session.selectedMonsterId);
  els.rewardScore.textContent = `${Math.min(state.session.completed, state.session.catchGoal)} / ${state.session.catchGoal}`;
  showScreen("reward");
  speak("Monster caught!");
}

function answerQuestion(button) {
  const question = getCurrentQuestion();
  if (!question) {
    return;
  }

  question.attempts += 1;
  state.session.history.push({
    factor: question.factor,
    type: question.type,
    ok: button.dataset.correct === "true",
  });
  lockAnswers(true);

  if (button.dataset.correct === "true") {
    applyCorrectAnswer(button, question);
  } else {
    applyWrongAnswer(button, question);
  }

  state.session.queue.shift();
  saveSession();
  updateProgress();

  window.setTimeout(() => {
    if (state.session.history.length >= state.session.totalRounds || state.session.completed >= state.session.catchGoal) {
      finishSession();
      return;
    }
    renderQuestion();
    speakQuestion();
  }, 900);
}

function startSession(fresh = true) {
  state.session = fresh ? buildNewSession() : loadSession() || buildNewSession();
  state.session.selectedMonsterId = state.selectedMonsterId;
  saveSession();
  showScreen("game");
  renderQuestion();
  speakQuestion();
}

function resetForChooser() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  state.session = null;
  localStorage.removeItem(STORAGE_KEYS.session);
  renderMonsterChoices();
  renderCollection();
  showScreen("chooser");
}

function init() {
  renderMonsterChoices();
  renderCollection();
  els.bestScore.textContent = String(loadBestScore());

  els.startSession.addEventListener("click", () => startSession(true));
  els.playQuestion.addEventListener("click", speakQuestion);
  els.answers.forEach((button) => {
    button.addEventListener("click", () => answerQuestion(button));
  });
  els.playAgain.addEventListener("click", () => startSession(true));
  els.changeBuddy.addEventListener("click", resetForChooser);

  const savedSession = loadSession();
  if (savedSession) {
    state.session = savedSession;
    state.selectedMonsterId = savedSession.selectedMonsterId || state.selectedMonsterId;
    showScreen("game");
    renderQuestion();
  } else {
    showScreen("chooser");
  }
}

init();
