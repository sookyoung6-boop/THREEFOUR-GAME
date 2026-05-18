const screenImage = document.getElementById("bathbombScreen");
const screenToggle = document.querySelector(".screen-toggle");
const screens = ["assets/screen.jpg", "assets/screen-1.jpg", "assets/screen-2.jpg"];
let currentScreen = 0;

screenToggle.addEventListener("click", () => {
  currentScreen = (currentScreen + 1) % screens.length;
  screenImage.src = screens[currentScreen];
});
