import { gameConfig, resultMessages, routeOptions } from "./data.js";
import { playResultFeedback, pulseFallbackSticker, triggerReactionFeedback, wait } from "./effects.js";

const totalTurns = 6;
const startingBufferMinutes = 5;
const defaultEtaMinutes = 42;
const sheetCloseDuration = 320;
const sheetReturnDelay = 1100;
let mapFeedbackTimer = null;

function createInitialState() {
  return {
    totalTurns,
    currentTurn: 1,
    bufferMinutes: startingBufferMinutes,
    gameStarted: false,
    gameEnded: false,
    isResolvingChoice: false,
    consecutiveDelays: 0,
    lastResult: "출발 준비 완료",
    reactionText: "...",
  };
}

function formatBufferMinutes(value) {
  return `${value >= 0 ? "+" : ""}${value}분`;
}

function formatOutcomeMinutes(value) {
  if (value === 0) {
    return "±0분";
  }

  return `${value > 0 ? "+" : ""}${value}분`;
}

function getRandomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function getRemainingTurns(state) {
  return state.totalTurns - (state.currentTurn - 1);
}

function getViewName(state) {
  if (!state.gameStarted) {
    return "start";
  }

  if (state.gameEnded) {
    return "result";
  }

  return "game";
}

function getBufferStateMeta(bufferMinutes) {
  if (bufferMinutes >= 6) {
    return { key: "safe", title: "현재 여유", status: "안전권" };
  }

  if (bufferMinutes >= 1) {
    return { key: "warning", title: "현재 여유", status: "아슬아슬" };
  }

  if (bufferMinutes === 0) {
    return { key: "warning", title: "현재 여유", status: "딱 맞음" };
  }

  if (bufferMinutes >= -5) {
    return { key: "danger", title: "지각 예상", status: "지각 예상" };
  }

  return { key: "critical", title: "지각 예상", status: "거의 끝남" };
}

function pickWeightedOutcome(outcomes) {
  const totalWeight = outcomes.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * totalWeight;

  for (const outcome of outcomes) {
    roll -= outcome.weight;

    if (roll < 0) {
      return outcome;
    }
  }

  return outcomes[outcomes.length - 1];
}

function getRouteByLabel(choiceLabel) {
  return routeOptions.find((route) => route.label === choiceLabel) ?? routeOptions[0];
}

function applyRouteLayout(elements, routeId) {
  const mapCards = document.querySelectorAll("[data-map-card]");

  mapCards.forEach((card) => {
    card.dataset.routeLayout = routeId;
  });
}

function getOutcomeMessage(minutes) {
  if (minutes < 0) {
    return `갑자기 길이 뚫렸습니다 ${formatOutcomeMinutes(minutes)}`;
  }

  if (minutes > 0) {
    return `도착 예정 시간이 밀렸습니다 ${formatOutcomeMinutes(minutes)}`;
  }

  return `아무 일도 일어나지 않았습니다 ${formatOutcomeMinutes(minutes)}`;
}

function getOutcomeType(minutes) {
  if (minutes > 0) {
    return "delay";
  }

  if (minutes < 0) {
    return "gain";
  }

  return "neutral";
}

function getReactionStateForOutcome(outcomeType, consecutiveDelays) {
  if (outcomeType === "delay") {
    if (consecutiveDelays >= 3) {
      return { text: "키드밀리 자꾸차가밀리;;", intensity: 3 };
    }

    if (consecutiveDelays === 2) {
      return { text: "키드밀리 자꾸 차가 밀리", intensity: 2 };
    }

    return { text: "자꾸 차가 밀리", intensity: 1 };
  }

  if (outcomeType === "gain") {
    return { text: getRandomItem(["뚫렸네", "오"]), intensity: 1 };
  }

  return { text: "...", intensity: 1 };
}

function getMapStatus(minutes) {
  if (minutes < 0) {
    return {
      eta: `ETA 18:${String(defaultEtaMinutes + minutes).padStart(2, "0")}`,
      status: "예상보다 빨라졌습니다",
    };
  }

  if (minutes > 0) {
    return {
      eta: `ETA 18:${String(defaultEtaMinutes + minutes).padStart(2, "0")}`,
      status: "정체가 더 심해졌습니다",
    };
  }

  return {
    eta: "ETA 18:42",
    status: "변화 없음",
  };
}

function getResultSummary(bufferMinutes) {
  if (bufferMinutes > 0) {
    return `최종 여유 ${formatBufferMinutes(bufferMinutes)}`;
  }

  if (bufferMinutes === 0) {
    return "정각 도착";
  }

  return `최종 지각 ${Math.abs(bufferMinutes)}분`;
}

function getResultMeta(state) {
  const { bufferMinutes, consecutiveDelays } = state;

  if (bufferMinutes <= -9 && consecutiveDelays >= 3) {
    return {
      grade: "SPECIAL",
      title: "야차의 세계행",
      message: getRandomItem(resultMessages.special),
      type: "special",
    };
  }

  if (bufferMinutes >= 6) {
    return { grade: "S", title: "녹화장 도착", message: getRandomItem(resultMessages.success), type: "success" };
  }

  if (bufferMinutes >= 1) {
    return { grade: "A", title: "녹화장 도착", message: getRandomItem(resultMessages.success), type: "success" };
  }

  if (bufferMinutes === 0) {
    return { grade: "B", title: "녹화장 도착", message: getRandomItem(resultMessages.success), type: "success" };
  }

  if (bufferMinutes >= -3) {
    return { grade: "C", title: "지각 확정", message: getRandomItem(resultMessages.failure), type: "failure" };
  }

  if (bufferMinutes >= -8) {
    return { grade: "D", title: "지각 확정", message: getRandomItem(resultMessages.failure), type: "failure" };
  }

  return { grade: "F", title: "지각 확정", message: getRandomItem(resultMessages.failure), type: "failure" };
}

async function copyResultToClipboard(state, elements) {
  const resultMeta = getResultMeta(state);
  const text = [
    "자꾸 차가 밀리 결과",
    getResultSummary(state.bufferMinutes),
    `등급 ${resultMeta.grade}`,
    resultMeta.message,
  ].join("\n");

  try {
    await navigator.clipboard.writeText(text);
    elements.copyResultButton.textContent = "복사 완료";
    window.setTimeout(() => {
      if (elements.copyResultButton) {
        elements.copyResultButton.textContent = "결과 복사하기";
      }
    }, 1200);
  } catch {
    elements.copyResultButton.textContent = "복사 실패";
    window.setTimeout(() => {
      if (elements.copyResultButton) {
        elements.copyResultButton.textContent = "결과 복사하기";
      }
    }, 1200);
  }
}

function setMapFeedback(elements, mood) {
  if (!elements.mapCard) {
    return;
  }

  elements.mapCard.dataset.mapMood = mood;
  elements.mapCard.classList.remove("is-flashing-clear", "is-flashing-jam");

  if (!mood) {
    return;
  }

  elements.mapCard.classList.add(mood === "clear" ? "is-flashing-clear" : "is-flashing-jam");

  if (mapFeedbackTimer) {
    window.clearTimeout(mapFeedbackTimer);
  }

  mapFeedbackTimer = window.setTimeout(() => {
    elements.mapCard?.classList.remove("is-flashing-clear", "is-flashing-jam");
  }, 560);
}

function setVisibleView(viewName, viewPanels) {
  viewPanels.forEach((panel) => {
    panel.hidden = panel.dataset.view !== viewName;
  });
}

function setChoiceSheetState(elements, sheetState) {
  if (!elements.choiceSheet) {
    return;
  }

  elements.choiceSheet.dataset.sheetState = sheetState;
  const isInteractive = sheetState === "open";

  elements.choiceButtons.forEach((button) => {
    button.disabled = !isInteractive;
  });
}

function updateReactionBubble(state, reactionBubble) {
  reactionBubble.textContent = state.reactionText || "...";
}

function updateGameScreen(state, elements) {
  const bufferMeta = getBufferStateMeta(state.bufferMinutes);

  elements.currentTurn.textContent = `${state.currentTurn}턴`;
  elements.remainingTurns.textContent = String(getRemainingTurns(state));
  elements.bufferMinutes.textContent = formatBufferMinutes(state.bufferMinutes);
  elements.lastResult.textContent = state.lastResult;
  elements.bufferLabel.textContent = bufferMeta.title;
  elements.bufferState.textContent = bufferMeta.status;
  elements.screen.dataset.bufferState = bufferMeta.key;
  elements.bufferCard.dataset.bufferState = bufferMeta.key;
}

function updateResultScreen(state, elements) {
  const resultMeta = getResultMeta(state);

  elements.finalBuffer.textContent = getResultSummary(state.bufferMinutes);
  elements.resultBadge.textContent = resultMeta.grade;
  elements.resultTitle.textContent = resultMeta.title;
  elements.resultCopy.textContent = resultMeta.message;
  elements.resultGradeText.textContent = `등급 ${resultMeta.grade}`;
}

function render(state, elements) {
  const viewName = getViewName(state);

  setVisibleView(viewName, elements.viewPanels);
  elements.screen.dataset.activeView = viewName;
  updateGameScreen(state, elements);
  updateResultScreen(state, elements);
  updateReactionBubble(state, elements.reactionBubble);
}

function startGame(state, elements) {
  state.gameStarted = true;
  state.gameEnded = false;
  state.isResolvingChoice = false;
  state.currentTurn = 1;
  state.bufferMinutes = startingBufferMinutes;
  state.consecutiveDelays = 0;
  state.lastResult = "출발합니다";
  state.reactionText = "...";
  elements.mapEta.textContent = "ETA 18:42";
  elements.mapStatus.textContent = "정체 주의";
  applyRouteLayout(elements, "main-road");
  setMapFeedback(elements, "");
  setChoiceSheetState(elements, "open");
  triggerReactionFeedback({
    area: elements.reactionArea,
    bubble: elements.reactionBubble,
    avatar: elements.reactionAvatar,
    type: "neutral",
    intensity: 1,
    text: "...",
  });
  render(state, elements);
  elements.copyResultButton.textContent = "결과 복사하기";
}

async function applyChoice(state, elements, choiceLabel) {
  if (!state.gameStarted || state.gameEnded || state.isResolvingChoice) {
    return;
  }

  state.isResolvingChoice = true;
  setChoiceSheetState(elements, "closing");
  await wait(sheetCloseDuration);

  const route = getRouteByLabel(choiceLabel);
  const outcome = pickWeightedOutcome(route.outcomes);
  const mapStatus = getMapStatus(outcome.minutes);
  const outcomeType = getOutcomeType(outcome.minutes);
  const outcomeMessage = getOutcomeMessage(outcome.minutes);

  state.bufferMinutes -= outcome.minutes;
  state.lastResult = outcomeMessage;

  if (outcomeType === "delay") {
    state.consecutiveDelays += 1;
  } else if (outcomeType === "gain") {
    state.consecutiveDelays = 0;
  }

  const reactionState = getReactionStateForOutcome(outcomeType, state.consecutiveDelays);
  state.reactionText = reactionState.text;

  elements.mapEta.textContent = mapStatus.eta;
  elements.mapStatus.textContent = mapStatus.status;
  applyRouteLayout(elements, route.id);
  setMapFeedback(elements, outcome.minutes < 0 ? "clear" : outcome.minutes > 0 ? "jam" : "");
  triggerReactionFeedback({
    area: elements.reactionArea,
    bubble: elements.reactionBubble,
    avatar: elements.reactionAvatar,
    type: outcomeType,
    intensity: reactionState.intensity,
    text: reactionState.text,
  });
  await playResultFeedback({
    screen: elements.screen,
    mapCard: elements.mapCard,
    overlay: elements.fxOverlay,
    panel: elements.fxPanel,
    label: elements.fxLabel,
    value: elements.fxValue,
    type: outcomeType,
    minutesText: formatOutcomeMinutes(outcome.minutes),
    message:
      outcomeType === "delay"
        ? "도착 예정 시간이 밀렸습니다"
        : outcomeType === "gain"
          ? "갑자기 길이 뚫렸습니다"
          : "아무 일도 일어나지 않았습니다",
  });

  if (state.currentTurn >= state.totalTurns) {
    state.gameEnded = true;
  } else {
    state.currentTurn += 1;
  }

  render(state, elements);

  if (state.gameEnded) {
    await wait(700);
    state.isResolvingChoice = false;
    return;
  }

  setChoiceSheetState(elements, "closed");
  await wait(sheetReturnDelay);
  setChoiceSheetState(elements, "opening");
  await wait(60);
  setChoiceSheetState(elements, "open");
  state.isResolvingChoice = false;
}

function restartGame(state, elements) {
  Object.assign(state, createInitialState());
  elements.mapEta.textContent = "ETA 18:42";
  elements.mapStatus.textContent = "정체 주의";
  applyRouteLayout(elements, "main-road");
  setMapFeedback(elements, "");
  setChoiceSheetState(elements, "open");
  triggerReactionFeedback({
    area: elements.reactionArea,
    bubble: elements.reactionBubble,
    avatar: elements.reactionAvatar,
    type: "neutral",
    intensity: 1,
    text: "...",
  });
  render(state, elements);
  elements.copyResultButton.textContent = "결과 복사하기";
}

function setupAvatarFallback() {
  const avatarImage = document.querySelector(".reaction-area__image");
  const fallbackSticker = document.querySelector(".reaction-area__fallback");

  if (fallbackSticker) {
    pulseFallbackSticker(fallbackSticker);
  }

  if (avatarImage && fallbackSticker) {
    avatarImage.addEventListener("load", () => {
      fallbackSticker.hidden = true;
    });

    avatarImage.addEventListener("error", () => {
      fallbackSticker.hidden = false;
    });

    if (avatarImage.complete && avatarImage.naturalWidth > 0) {
      fallbackSticker.hidden = true;
    } else {
      fallbackSticker.hidden = false;
    }
  }
}

function bootstrapGame() {
  const state = createInitialState();
  const elements = {
    screen: document.querySelector(".screen"),
    fxOverlay: document.querySelector("[data-fx-overlay]"),
    fxPanel: document.querySelector("[data-fx-panel]"),
    fxLabel: document.querySelector("[data-fx-label]"),
    fxValue: document.querySelector("[data-fx-value]"),
    bufferCard: document.querySelector(".buffer-card"),
    bufferLabel: document.querySelector("[data-buffer-label]"),
    bufferState: document.querySelector("[data-buffer-state]"),
    viewPanels: document.querySelectorAll(".view-panel"),
    choiceSheet: document.querySelector(".choice-sheet"),
    currentTurn: document.querySelector("[data-current-turn]"),
    remainingTurns: document.querySelector("[data-remaining-turns]"),
    bufferMinutes: document.querySelector("[data-buffer-minutes]"),
    lastResult: document.querySelector("[data-last-result]"),
    finalBuffer: document.querySelector("[data-final-buffer]"),
    resultGradeText: document.querySelector("[data-result-grade-text]"),
    resultBadge: document.querySelector("[data-result-badge]"),
    resultTitle: document.querySelector("[data-result-title]"),
    resultCopy: document.querySelector("[data-result-copy]"),
    reactionArea: document.querySelector("[data-reaction-area]"),
    reactionBubble: document.querySelector("[data-reaction-bubble]"),
    reactionAvatar: document.querySelector("[data-reaction-avatar]"),
    mapCard: document.querySelector("[data-map-card]"),
    mapEta: document.querySelector("[data-map-eta]"),
    mapStatus: document.querySelector("[data-map-status]"),
    startButton: document.querySelector('[data-action="start"]'),
    restartButton: document.querySelector('[data-action="restart"]'),
    copyResultButton: document.querySelector('[data-action="copy-result"]'),
    choiceButtons: document.querySelectorAll(".choice-button"),
  };

  setupAvatarFallback();

  elements.startButton?.addEventListener("click", () => {
    startGame(state, elements);
  });

  elements.restartButton?.addEventListener("click", () => {
    restartGame(state, elements);
  });

  elements.copyResultButton?.addEventListener("click", async () => {
    await copyResultToClipboard(state, elements);
  });

  elements.choiceButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      await applyChoice(state, elements, button.dataset.choice || button.textContent?.trim() || "경로 선택");
    });
  });

  setChoiceSheetState(elements, "open");
  render(state, elements);

  console.info("kidmilli-traffic-game bootstrapped", gameConfig);
}

bootstrapGame();
