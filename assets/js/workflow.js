(function () {
  document.querySelectorAll("[data-tabs]").forEach(function (root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));

    function activate(next) {
      tabs.forEach(function (tab, i) {
        var on = tab === next;
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
        if (panels[i]) panels[i].hidden = !on;
      });
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        activate(tab);
      });
      tab.addEventListener("keydown", function (event) {
        var i = tabs.indexOf(tab);
        var target = null;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") target = tabs[(i + 1) % tabs.length];
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") target = tabs[(i - 1 + tabs.length) % tabs.length];
        if (event.key === "Home") target = tabs[0];
        if (event.key === "End") target = tabs[tabs.length - 1];
        if (!target) return;
        event.preventDefault();
        activate(target);
        target.focus();
      });
    });
  });

  document.querySelectorAll("[data-copy-email]").forEach(function (button) {
    var email = button.getAttribute("data-copy-email");
    var original = button.textContent;
    button.addEventListener("click", function () {
      function done() {
        button.setAttribute("data-copied", "true");
        button.textContent = "복사했습니다";
        window.setTimeout(function () {
          button.removeAttribute("data-copied");
          button.textContent = original;
        }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done).catch(function () {
          window.prompt("이메일 주소", email);
        });
      } else {
        window.prompt("이메일 주소", email);
      }
    });
  });
})();
