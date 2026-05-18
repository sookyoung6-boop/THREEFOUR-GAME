const screenImage = document.getElementById("photoStudioScreen");
const screenToggle = document.querySelector(".screen-toggle");
const screens = ["assets/screen-1.jpg", "assets/screen-2.jpg"];
let currentScreen = 0;

screenToggle.addEventListener("click", () => {
  currentScreen = (currentScreen + 1) % screens.length;
  screenImage.src = screens[currentScreen];
});
