// Design-only behaviour for the mockups. Not app code.
//  - In a preview frame (?embed=1), hide the design bar and notes, so the screen looks like the app.
//  - Make segmented controls and filter chips clickable, so the mockups feel real.
(function () {
  if (new URLSearchParams(location.search).has("embed")) {
    document.body.classList.add("embed");
  }

  document.querySelectorAll("[data-tabs]").forEach(function (group) {
    var buttons = group.querySelectorAll("[role=tab]");
    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        buttons.forEach(function (b) {
          var selected = b === button;
          b.setAttribute("aria-selected", String(selected));
          var panel = document.getElementById(b.getAttribute("aria-controls"));
          if (panel) panel.hidden = !selected;
        });
      });
    });
  });

  document.querySelectorAll(".chips").forEach(function (group) {
    group.addEventListener("click", function (event) {
      var chip = event.target.closest(".chip");
      if (!chip) return;
      group.querySelectorAll(".chip").forEach(function (c) {
        c.setAttribute("aria-pressed", String(c === chip));
      });
    });
  });
})();
