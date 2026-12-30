(function () {
  var KEY = "x-news-theme";
  var root = document.documentElement;
  var button = document.getElementById("theme-toggle");
  var media = window.matchMedia("(prefers-color-scheme: dark)");

  function systemTheme() {
    return media.matches ? "dark" : "light";
  }

  function storedTheme() {
    try {
      var value = localStorage.getItem(KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function currentTheme() {
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function syncButton(theme) {
    if (!button) {
      return;
    }
    var nextLabel = theme === "dark" ? "浅色" : "深色";
    button.textContent = nextLabel;
    button.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    button.setAttribute(
      "aria-label",
      theme === "dark" ? "切换到浅色主题" : "切换到深色主题",
    );
  }

  function applyTheme(theme, persist) {
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
    if (persist) {
      try {
        localStorage.setItem(KEY, theme);
      } catch (error) {}
    }
    syncButton(theme);
  }

  var initial = storedTheme() || root.getAttribute("data-theme");
  applyTheme(initial === "light" || initial === "dark" ? initial : systemTheme(), false);

  if (button) {
    button.addEventListener("click", function () {
      applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
    });
  }

  media.addEventListener("change", function () {
    if (!storedTheme()) {
      applyTheme(systemTheme(), false);
    }
  });
})();
