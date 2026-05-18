const field = document.getElementById("bathbombField");
const screenImage = document.getElementById("bathbombScreen");
const mixVideo = document.getElementById("mixVideo");
const mixButton = document.getElementById("mixButton");
const fadeCover = document.getElementById("fadeCover");
const items = Array.from(document.querySelectorAll(".drag-item"));
const mixFallbackScreen = "assets/screen-1.jpg";
const defaultResultScreen = "assets/result-default.jpg";
const resultScreens = {
  chocolate: "assets/result-chocolate.jpg",
  lavender: "assets/result-lavender.jpg",
  lemon: "assets/result-lemon.jpg",
  melon: "assets/result-melon.jpg",
  plants: "assets/result-plants.jpg",
};

const dropZone = {
  centerX: 0.5,
  centerY: 0.43,
  radiusX: 0.19,
  radiusY: 0.28,
};

let activeDrag = null;
let isMixing = false;
let selectedResultScreen = defaultResultScreen;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const wait = (duration) => new Promise((resolve) => {
  window.setTimeout(resolve, duration);
});

const loadScreen = async (src) => {
  screenImage.src = src;

  if (screenImage.decode) {
    await screenImage.decode().catch(() => {});
  }
};

const preloadImage = (src) => {
  const image = new Image();
  image.src = src;
};

const showImage = async (src) => {
  mixVideo.pause();
  field.classList.remove("is-video");
  await loadScreen(src);
};

const prepareMixVideo = () => new Promise((resolve) => {
  let isResolved = false;
  let timeoutId = null;

  const finish = (isReady) => {
    if (isResolved) {
      return;
    }

    isResolved = true;
    window.clearTimeout(timeoutId);
    mixVideo.removeEventListener("playing", onReady);
    mixVideo.removeEventListener("canplay", onReady);
    mixVideo.removeEventListener("loadeddata", onReady);
    mixVideo.removeEventListener("error", onError);
    resolve(isReady);
  };

  const onReady = () => finish(true);
  const onError = () => finish(false);

  mixVideo.pause();
  try {
    mixVideo.currentTime = 0;
  } catch (error) {
    // Some mobile browsers reject seeking before metadata is ready.
  }

  mixVideo.load();
  field.classList.add("is-video");
  mixVideo.addEventListener("playing", onReady);
  mixVideo.addEventListener("canplay", onReady);
  mixVideo.addEventListener("loadeddata", onReady);
  mixVideo.addEventListener("error", onError);

  const playPromise = mixVideo.play();
  if (playPromise) {
    playPromise.catch(() => finish(false));
  }

  timeoutId = window.setTimeout(() => {
    finish(mixVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !mixVideo.paused);
  }, 2600);
});

const getItemPosition = (item, fieldRect) => {
  const rect = item.getBoundingClientRect();

  return {
    left: ((rect.left - fieldRect.left) / fieldRect.width) * 100,
    top: ((rect.top - fieldRect.top) / fieldRect.height) * 100,
    width: (rect.width / fieldRect.width) * 100,
    height: (rect.height / fieldRect.height) * 100,
  };
};

const setItemPosition = (item, left, top) => {
  item.style.left = `${left}%`;
  item.style.top = `${top}%`;
};

const isInsideDropZone = (x, y) => {
  const dx = (x - dropZone.centerX) / dropZone.radiusX;
  const dy = (y - dropZone.centerY) / dropZone.radiusY;

  return dx * dx + dy * dy <= 1;
};

const returnItemToPreviousPlace = (item) => {
  if (item.dataset.placed === "true") {
    setItemPosition(item, item.dataset.placedLeft, item.dataset.placedTop);
    item.classList.add("is-placed");
    return;
  }

  item.style.left = "";
  item.style.top = "";
};

const startDrag = (event) => {
  const item = event.currentTarget;
  const fieldRect = field.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const position = getItemPosition(item, fieldRect);

  activeDrag = {
    item,
    offsetX: event.clientX - itemRect.left,
    offsetY: event.clientY - itemRect.top,
    width: position.width,
    height: position.height,
  };

  setItemPosition(item, position.left, position.top);
  item.classList.add("is-dragging");
  item.classList.remove("is-placed");
  item.setPointerCapture(event.pointerId);
  event.preventDefault();
};

const moveDrag = (event) => {
  if (!activeDrag) {
    return;
  }

  const { item, offsetX, offsetY, width, height } = activeDrag;
  const fieldRect = field.getBoundingClientRect();
  const left = ((event.clientX - offsetX - fieldRect.left) / fieldRect.width) * 100;
  const top = ((event.clientY - offsetY - fieldRect.top) / fieldRect.height) * 100;

  setItemPosition(
    item,
    clamp(left, 0, 100 - width),
    clamp(top, 0, 100 - height),
  );
};

const finishDrag = (event) => {
  if (!activeDrag) {
    return;
  }

  const { item } = activeDrag;
  const fieldRect = field.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const centerX = ((itemRect.left + itemRect.width / 2 - fieldRect.left) / fieldRect.width);
  const centerY = ((itemRect.top + itemRect.height / 2 - fieldRect.top) / fieldRect.height);
  const position = getItemPosition(item, fieldRect);

  item.classList.remove("is-dragging");

  if (isInsideDropZone(centerX, centerY)) {
    const resultKey = item.dataset.result;
    const resultScreen = resultScreens[resultKey];

    if (resultScreen) {
      selectedResultScreen = resultScreen;
      preloadImage(selectedResultScreen);
    }

    item.dataset.placed = "true";
    item.dataset.placedLeft = (parseFloat(item.style.left) || position.left).toString();
    item.dataset.placedTop = (parseFloat(item.style.top) || position.top).toString();
    item.classList.add("is-placed");
  } else {
    returnItemToPreviousPlace(item);
  }

  if (item.hasPointerCapture(event.pointerId)) {
    item.releasePointerCapture(event.pointerId);
  }

  activeDrag = null;
};

items.forEach((item) => {
  item.addEventListener("pointerdown", startDrag);
  item.addEventListener("pointermove", moveDrag);
  item.addEventListener("pointerup", finishDrag);
  item.addEventListener("pointercancel", finishDrag);
});

mixButton.addEventListener("click", async () => {
  if (isMixing) {
    return;
  }

  isMixing = true;
  mixButton.disabled = true;
  fadeCover.classList.add("is-visible");
  field.classList.add("is-result");
  const videoReady = prepareMixVideo();
  await wait(560);

  if (!await videoReady) {
    await showImage(mixFallbackScreen);
  }

  fadeCover.classList.remove("is-visible");
  await wait(1300);

  fadeCover.classList.add("is-visible");
  await wait(560);
  await showImage(selectedResultScreen);
  fadeCover.classList.remove("is-visible");
});
