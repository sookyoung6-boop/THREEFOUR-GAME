const SCRUB_GAIN = 0.055;
const MAX_DISTANCE_GAIN = 28;
const TOTAL_STEPS = 4;

const stage = document.getElementById("cleaningStage");
const characterFrame = document.getElementById("characterFrame");
const characterImage = document.getElementById("characterImage");
const cleanlinessMeter = document.querySelector(".cleanliness-meter");
const cleanlinessProgress = document.getElementById("cleanlinessProgress");
const tools = Array.from(document.querySelectorAll(".clean-tool"));

const characterStates = {
  veryDirty: "assets/character-very-dirty.png",
  dirty: "assets/character-dirty.png",
  normal: "assets/character-normal.png",
  veryClean: "assets/character-very-clean.png",
};

const steps = [
  {
    state: "veryDirty",
    tool: "soap",
    required: 100,
  },
  {
    tool: "sponge",
    required: 100,
    nextState: "dirty",
  },
  {
    tool: "towel",
    required: 100,
    nextState: "normal",
  },
  {
    tool: "brush",
    required: 100,
    nextState: "veryClean",
  },
];

const state = {
  running: false,
  completed: false,
  step: 0,
  toolProgress: {},
  activeDrag: null,
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const getToolPosition = (tool, stageRect) => {
  const rect = tool.getBoundingClientRect();

  return {
    left: ((rect.left - stageRect.left) / stageRect.width) * 100,
    top: ((rect.top - stageRect.top) / stageRect.height) * 100,
    width: (rect.width / stageRect.width) * 100,
    height: (rect.height / stageRect.height) * 100,
  };
};

const setToolPosition = (tool, left, top) => {
  tool.style.left = `${left}%`;
  tool.style.top = `${top}%`;
};

const isPointOnCharacter = (x, y) => {
  const rect = characterFrame.getBoundingClientRect();
  const padX = rect.width * 0.04;
  const padY = rect.height * 0.06;

  return (
    x >= rect.left - padX &&
    x <= rect.right + padX &&
    y >= rect.top - padY &&
    y <= rect.bottom + padY
  );
};

const getCurrentStep = () => steps[state.step];

const isToolValidForPhase = (toolName) => {
  const step = getCurrentStep();
  return step?.tool === toolName;
};

const getStepProgress = (stepIndex) => {
  const step = steps[stepIndex];

  if (!step) {
    return 100;
  }

  return clamp(((state.toolProgress[step.tool] || 0) / step.required) * 100, 0, 100);
};

const getTotalProgress = () => {
  const completedProgress = state.step * 100;
  const currentProgress = state.completed ? 100 : getStepProgress(state.step);

  return clamp((completedProgress + currentProgress) / TOTAL_STEPS, 0, 100);
};

const updateProgressBar = () => {
  const totalProgress = getTotalProgress();
  cleanlinessProgress.style.transform = `scaleY(${totalProgress / 100})`;
  cleanlinessMeter.setAttribute("aria-valuenow", Math.round(totalProgress));
};

const setCharacterState = (stateName) => {
  characterImage.src = characterStates[stateName];
  characterFrame.className = `character-frame is-state-${stateName}`;
  characterFrame.offsetHeight;
  characterFrame.classList.add("is-clean-pop");
};

const updateGuidedTool = () => {
  const currentTool = getCurrentStep()?.tool;

  tools.forEach((tool) => {
    tool.classList.toggle(
      "is-guided",
      state.running && !state.completed && tool.dataset.tool === currentTool,
    );
  });
};

const completeStep = () => {
  const step = getCurrentStep();
  state.step += 1;

  if (step.nextState) {
    setCharacterState(step.nextState);
  }

  if (state.step >= steps.length) {
    state.completed = true;
    state.running = false;
    stage.classList.add("is-ended");
  }

  updateGuidedTool();
  updateProgressBar();
};

const addScrubProgress = (toolName, distance) => {
  const step = getCurrentStep();

  if (!state.running || state.completed || !isToolValidForPhase(toolName)) {
    return;
  }

  const nextValue = clamp(
    (state.toolProgress[toolName] || 0) + distance * SCRUB_GAIN,
    0,
    step.required,
  );

  if (nextValue === state.toolProgress[toolName]) {
    return;
  }

  state.toolProgress[toolName] = nextValue;
  updateProgressBar();

  if (getStepProgress(state.step) >= 100) {
    completeStep();
  }
};

const startDrag = (event) => {
  if (!state.running || state.completed) {
    return;
  }

  const tool = event.currentTarget;
  const stageRect = stage.getBoundingClientRect();
  const toolRect = tool.getBoundingClientRect();
  const position = getToolPosition(tool, stageRect);

  state.activeDrag = {
    tool,
    toolName: tool.dataset.tool,
    offsetX: event.clientX - toolRect.left,
    offsetY: event.clientY - toolRect.top,
    width: position.width,
    height: position.height,
    lastX: event.clientX,
    lastY: event.clientY,
  };

  setToolPosition(tool, position.left, position.top);
  tool.classList.add("is-dragging");
  tool.setPointerCapture(event.pointerId);
  event.preventDefault();
};

const moveDrag = (event) => {
  if (!state.activeDrag) {
    return;
  }

  const { tool, toolName, offsetX, offsetY, width, height } = state.activeDrag;
  const stageRect = stage.getBoundingClientRect();
  const left = ((event.clientX - offsetX - stageRect.left) / stageRect.width) * 100;
  const top = ((event.clientY - offsetY - stageRect.top) / stageRect.height) * 100;
  const distance = Math.hypot(
    event.clientX - state.activeDrag.lastX,
    event.clientY - state.activeDrag.lastY,
  );

  setToolPosition(
    tool,
    clamp(left, 0, 100 - width),
    clamp(top, 0, 100 - height),
  );

  if (distance > 2 && isPointOnCharacter(event.clientX, event.clientY)) {
    addScrubProgress(toolName, Math.min(distance, MAX_DISTANCE_GAIN));
  }

  state.activeDrag.lastX = event.clientX;
  state.activeDrag.lastY = event.clientY;
};

const finishDrag = (event) => {
  if (!state.activeDrag) {
    return;
  }

  const { tool } = state.activeDrag;

  tool.classList.remove("is-dragging");
  tool.style.left = "";
  tool.style.top = "";

  if (tool.hasPointerCapture(event.pointerId)) {
    tool.releasePointerCapture(event.pointerId);
  }

  state.activeDrag = null;
};

const startGame = () => {
  state.running = true;
  state.completed = false;
  state.step = 0;
  state.toolProgress = {};
  state.activeDrag = null;
  stage.classList.remove("is-ended");
  setCharacterState(steps[0].state);
  updateGuidedTool();
  updateProgressBar();
};

tools.forEach((tool) => {
  tool.addEventListener("pointerdown", startDrag);
  tool.addEventListener("pointermove", moveDrag);
  tool.addEventListener("pointerup", finishDrag);
  tool.addEventListener("pointercancel", finishDrag);
});

startGame();
