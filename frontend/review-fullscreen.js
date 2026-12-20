(function () {
  function configureReviewPage() {
    var dialog = document.querySelector(".review-overlay .review-dialog");
    if (!dialog) return false;
    dialog.setAttribute("role", "region");
    dialog.removeAttribute("aria-modal");
    return true;
  }

  function applyFormatting(textarea, action) {
    var value = textarea.value;
    var start = textarea.selectionStart;
    var end = textarea.selectionEnd;
    var next = value;
    var selectionStart = start;
    var selectionEnd = end;
    var bar = textarea.closest(".edit-review-editor-shell, .quick-review-editor-shell")
      ?.querySelector(".review-format-actions");

    if (action === "bold" || action === "italic") {
      var opening = action === "bold" ? "**" : "*";
      var closing = opening;
      var selected = value.slice(start, end);
      if (selected && selected.startsWith(opening) && selected.endsWith(closing)) {
        selected = selected.slice(opening.length, selected.length - closing.length);
        next = value.slice(0, start) + selected + value.slice(end);
        selectionEnd = start + selected.length;
      } else {
        next = value.slice(0, start) + opening + selected + closing + value.slice(end);
        if (selected) {
          selectionStart = start + opening.length;
          selectionEnd = selectionStart + selected.length;
        } else {
          selectionStart = selectionEnd = start + opening.length;
        }
      }
    } else {
      var lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      if (start === end) {
        var alreadyQuoted = value.slice(lineStart, lineStart + 2) === "> ";
        next = alreadyQuoted
          ? value.slice(0, lineStart) + value.slice(lineStart + 2)
          : value.slice(0, lineStart) + "> " + value.slice(lineStart);
        selectionStart = selectionEnd = start + (alreadyQuoted ? -2 : 2);
      } else {
        var effectiveEnd = end;
        if (effectiveEnd > start) {
          var endLineStart = value.lastIndexOf("\n", effectiveEnd - 1) + 1;
          if (effectiveEnd === endLineStart && endLineStart > 0) effectiveEnd -= 1;
        }
        var lineEnd = value.indexOf("\n", effectiveEnd);
        if (lineEnd < 0) lineEnd = value.length;
        var block = value.slice(lineStart, lineEnd);
        var lines = block.split("\n");
        var unquote = lines.every(function (line) { return line.startsWith("> "); });
        var formatted = lines.map(function (line) {
          return unquote ? line.slice(2) : "> " + line;
        }).join("\n");
        next = value.slice(0, lineStart) + formatted + value.slice(lineEnd);
        selectionStart = lineStart;
        selectionEnd = lineStart + formatted.length;
      }
    }

    if (bar) bar.dataset.markdown = "true";
    var setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(textarea, next);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    window.requestAnimationFrame(function () {
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(selectionStart, selectionEnd);
    });
  }

  function addFormattingTools() {
    document.querySelectorAll(".edit-review-editor-shell, .quick-review-editor-shell").forEach(function (shell) {
      var textarea = shell.querySelector("textarea.review-editor");
      if (!textarea || shell.querySelector(".review-format-actions")) return;
      var tools = document.createElement("div");
      tools.className = "review-format-actions";
      tools.setAttribute("role", "toolbar");
      tools.setAttribute("aria-label", "Review formatting");
      tools.innerHTML =
        '<button type="button" class="review-format-button" data-format="bold" aria-label="Bold" title="Bold">' +
          '<svg class="review-format-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"><path d="M178.48,115.7A44,44,0,0,0,148,40H80a8,8,0,0,0-8,8V200a8,8,0,0,0,8,8h80a48,48,0,0,0,18.48-92.3ZM88,56h60a28,28,0,0,1,0,56H88Zm72,136H88V128h72a32,32,0,0,1,0,64Z"/></svg>' +
        '</button>' +
        '<button type="button" class="review-format-button" data-format="italic" aria-label="Italic" title="Italic">' +
          '<svg class="review-format-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"><path d="M200,56a8,8,0,0,1-8,8H157.77L115.1,192H144a8,8,0,0,1,0,16H64a8,8,0,0,1,0-16H98.23L140.9,64H112a8,8,0,0,1,0-16h80A8,8,0,0,1,200,56Z"/></svg>' +
        '</button>' +
        '<button type="button" class="review-format-button review-format-quote-button" data-format="quote" aria-label="Insert quote" title="Insert quote">' +
          '<svg class="review-format-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"><path d="M100,56H40A16,16,0,0,0,24,72v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,100,56Zm0,80H40V72h60ZM216,56H156a16,16,0,0,0-16,16v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,216,56Zm0,80H156V72h60Z"/></svg>' +
        '</button>';
      tools.addEventListener("mousedown", function (event) {
        if (event.target.closest(".review-format-button")) event.preventDefault();
      });
      tools.addEventListener("click", function (event) {
        var button = event.target.closest(".review-format-button");
        if (!button) return;
        event.preventDefault();
        applyFormatting(textarea, button.dataset.format);
      });
      var inputRow = textarea.closest(".review-editor-input-row");
      if (inputRow) shell.insertBefore(tools, inputRow);
    });
  }

  var originalFetch = window.fetch;
  window.fetch = function (input, init) {
    if (init && typeof init.body === "string" && String(input).includes("/graphql")) {
      try {
        var payload = JSON.parse(init.body);
        var marked = document.querySelector('.review-format-actions[data-markdown="true"]');
        var text = payload.variables?.input?.text || "";
        var hasMarkdown = /\*\*[^*]+\*\*|(^|\n)\s*>\s+\S|(^|[^\\])\*[^*\n]+\*/m.test(text);
        if (
          (marked || hasMarkdown) &&
          /mutation\s+(?:CreateReview|UpdateReview)\b/.test(payload.query || "") &&
          payload.variables?.input
        ) {
          payload.variables.input.textFormat = "markdown";
          init = Object.assign({}, init, { body: JSON.stringify(payload) });
        }
      } catch (_) {}
    }
    return originalFetch.call(this, input, init);
  };

  function syncOwnComments() {
    document.querySelectorAll(".review-dialog .dialog-comments").forEach(function (section) {
      var hasComments = !!section.querySelector(".comment-item");
      var hasComposer = !!section.querySelector(".comment-form");
      section.classList.toggle("comments-empty-hidden", !hasComments && !hasComposer);
    });
  }

  function sync() {
    configureReviewPage();
    addFormattingTools();
    syncOwnComments();
  }

  sync();
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("click", function () {
    window.requestAnimationFrame(sync);
  }, true);
  document.addEventListener("mousedown", function (event) {
    if (
      event.target.closest?.(".review-overlay") &&
      !event.target.closest?.(".review-dialog")
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  var retryCount = 0;
  var retry = window.setInterval(function () {
    sync();
    retryCount++;
    if (document.querySelector(".review-dialog") || retryCount >= 40) {
      window.clearInterval(retry);
    }
  }, 300);
})();
