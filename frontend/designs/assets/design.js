// Design-only behaviour for the mockups. Not app code.
//  - Draw the icons: <i data-icon="search"></i>, with the same shapes as the app.
//  - In a preview frame (?embed=1), hide the design bar and notes, so the screen looks like the app.
//  - Make segmented controls and filter chips clickable, so the mockups feel real.
(function () {
  // A copy of frontend/src/components/ui/icon-shapes.ts.
  var ICONS = {
    arrowRight: ["M5 12h14", "m13 6 6 6-6 6"],
    check: ["M20 6 9 17l-5-5"],
    chevronLeft: ["m15 18-6-6 6-6"],
    chevronRight: ["m9 18 6-6-6-6"],
    close: ["M18 6 6 18", "m6 6 12 12"],
    exclamation: ["M12 4v10", "M12 19.5h.01"],
    file: [
      "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
      "M14 2v4a2 2 0 0 0 2 2h4",
      "M10 9H8",
      "M16 13H8",
      "M16 17H8",
    ],
    info: ["M12 10v10", "M12 4.5h.01"],
    lines: ["M4 6h16", "M4 12h16", "M4 18h10"],
    mail: [
    "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    "m22 7-8.97 5.7a2 2 0 0 1-2.06 0L2 7",
  ],
    missing: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z", "m4.9 4.9 14.2 14.2"],
    more: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
    package: [
      "M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z",
      "m3.3 7 8.7 5 8.7-5",
      "M12 22V12",
    ],
    pencil: [
      "M21.17 6.81a2.82 2.82 0 0 0-3.98-3.98L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5Z",
      "m15 5 4 4",
    ],
    plus: ["M12 5v14", "M5 12h14"],
    question: ["M7.5 8a4.5 4.5 0 1 1 6.6 4c-1.4.8-2.1 1.5-2.1 3", "M12 19.5h.01"],
    search: ["M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z", "m21 21-4.35-4.35"],
    trash: [
      "M3 6h18",
      "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
      "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
    ],
    upload: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m17 8-5-5-5 5", "M12 3v12"],
  };
  document.querySelectorAll("[data-icon]").forEach(function (icon) {
    var paths = ICONS[icon.dataset.icon].map(function (d) { return '<path d="' + d + '"/>'; });
    icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths.join("") + "</svg>";
  });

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
