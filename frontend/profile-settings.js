(function () {
  function findField(input, form) {
    for (var node = input.parentElement; node && node !== form; node = node.parentElement) {
      if (node.querySelector("label") && node.querySelectorAll("input").length === 1) return node;
    }
    return input.parentElement;
  }

  function makeRow(label, buttonText) {
    var row = document.createElement("div");
    row.className = "settings-preference-row";

    var title = document.createElement("span");
    title.className = "settings-preference-label";
    title.textContent = label;

    var button = document.createElement("button");
    button.className = "settings-preference-action";
    button.type = "button";
    button.textContent = buttonText;
    button.setAttribute("aria-expanded", "false");

    row.append(title, button);
    return { row: row, button: button };
  }

  function enhance(dialog) {
    var title = dialog.querySelector(".settings-header h2");
    var form = dialog.querySelector(".profile-form");
    if (!title || !form) return;

    if (title.textContent !== "General") title.textContent = "General";
    if (dialog.dataset.profileSettingsEnhanced === "true") return;

    var username = form.querySelector('input[name="username"]');
    var displayName = form.querySelector('input[name="displayName"]');
    if (!username || !displayName) return;

    var header = dialog.querySelector(".settings-header");
    var summary = document.createElement("p");
    summary.className = "settings-summary";
    summary.textContent = "Manage your account details and preferences.";

    var preferencesTitle = document.createElement("h3");
    preferencesTitle.className = "settings-preferences-title";
    preferencesTitle.textContent = "Preferences";

    header.after(summary, preferencesTitle);

    var displayNameField = findField(displayName, form);
    var usernameField = findField(username, form);
    var actions = form.querySelector(".profile-form-actions");
    var displayNameRow = makeRow("Display name", "Set display name");
    var usernameRow = makeRow("Username", "Change username");

    displayNameField.before(displayNameRow.row);
    usernameField.before(usernameRow.row);
    displayNameField.hidden = true;
    usernameField.hidden = true;
    if (actions) actions.hidden = true;

    var activeField = null;
    function closeEditor() {
      if (activeField) activeField.row.button.setAttribute("aria-expanded", "false");
      displayNameField.hidden = true;
      usernameField.hidden = true;
      if (actions) actions.hidden = true;
      displayNameRow.button.textContent = "Set display name";
      usernameRow.button.textContent = "Change username";
      activeField = null;
    }

    function openEditor(item, field, otherField) {
      if (activeField === item) {
        closeEditor();
        return;
      }

      closeEditor();
      activeField = item;
      field.hidden = false;
      otherField.hidden = true;
      if (actions) actions.hidden = false;
      item.button.textContent = "Cancel";
      item.button.setAttribute("aria-expanded", "true");
      field.querySelector("input")?.focus();
    }

    displayNameRow.button.addEventListener("click", function () {
      openEditor(displayNameRow, displayNameField, usernameField);
    });
    usernameRow.button.addEventListener("click", function () {
      openEditor(usernameRow, usernameField, displayNameField);
    });

    var cancel = actions?.querySelector('button[type="button"]');
    cancel?.addEventListener("click", function (event) {
      if (!activeField) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      closeEditor();
    }, true);

    var avatarSection = dialog.querySelector(".settings-avatar-section");
    if (avatarSection && !avatarSection.querySelector(".settings-avatar-heading")) {
      var avatarHeading = document.createElement("h3");
      avatarHeading.className = "settings-avatar-heading";
      avatarHeading.textContent = "Profile picture";
      avatarSection.prepend(avatarHeading);
    }

    dialog.dataset.profileSettingsEnhanced = "true";
  }

  var observer = new MutationObserver(function () {
    document.querySelectorAll(".settings-dialog").forEach(enhance);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.querySelectorAll(".settings-dialog").forEach(enhance);
})();
