const routeButtons = document.querySelectorAll("[data-route]");

routeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const route = button.dataset.route;

    if (route) {
      window.location.href = route;
    }
  });
});
