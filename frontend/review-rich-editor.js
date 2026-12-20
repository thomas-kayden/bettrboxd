(function () {
  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function inlineMarkdownToHtml(value) {
    var text = String(value || "");
    var segments = [];
    var bold = false;
    var italic = false;
    var buffer = "";

    function flush() {
      if (!buffer) return;
      segments.push({ text: buffer, bold: bold, italic: italic });
      buffer = "";
    }

    for (var index = 0; index < text.length;) {
      var character = text[index];
      if (character === "\\" && (text[index + 1] === "\\" || text[index + 1] === "*")) {
        buffer += text[index + 1];
        index += 2;
        continue;
      }
      var delimiter = text.startsWith("**", index) ? "**" : character === "*" ? "*" : null;
      if (!delimiter) {
        buffer += character;
        index += 1;
        continue;
      }
      var active = delimiter === "**" ? bold : italic;
      if (!active && text.indexOf(delimiter, index + delimiter.length) === -1) {
        buffer += character;
        index += 1;
        continue;
      }
      flush();
      if (delimiter === "**") bold = !bold;
      else italic = !italic;
      index += delimiter.length;
    }
    flush();

    return segments.map(function (segment) {
      var html = escapeHtml(segment.text);
      if (segment.italic) html = "<em>" + html + "</em>";
      if (segment.bold) html = "<strong>" + html + "</strong>";
      return html;
    }).join("");
  }

  function markdownToHtml(value) {
    return String(value || "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map(function (line) {
        var quote = line.match(/^\s*>\s?(.*)$/);
        if (quote) {
          return '<blockquote class="review-quote-line">' +
            (inlineMarkdownToHtml(quote[1]) || "<br>") +
            "</blockquote>";
        }
        return "<div>" + (inlineMarkdownToHtml(line) || "<br>") + "</div>";
      })
      .join("");
  }

  function serializeNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.nodeValue.replace(/\u200b/g, "").replace(/\\/g, "\\\\").replace(/\*/g, "\\*");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    var tag = node.tagName.toLowerCase();
    var children = Array.from(node.childNodes).map(serializeNode).join("");
    if (tag === "br") return "\n";
    if (tag === "strong" || tag === "b") return children ? "**" + children + "**" : "";
    if (tag === "em" || tag === "i") return children ? "*" + children + "*" : "";
    if (tag === "blockquote") {
      var quoteLines = children.replace(/\n+$/g, "").split("\n");
      if (quoteLines.length === 1 && quoteLines[0] === "") quoteLines = [""];
      return quoteLines.map(function (line) {
        return "> " + line;
      }).join("\n") + "\n";
    }
    if (tag === "div" || tag === "p") return children + "\n";
    return children;
  }

  function serializeEditor(editor) {
    return Array.from(editor.childNodes)
      .map(function (node) {
        var serialized = serializeNode(node);
        if (node.nodeType === Node.TEXT_NODE) serialized += "\n";
        return serialized;
      })
      .join("")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/^\n+|\n+$/g, "");
  }

  function syncSource(editor) {
    var shell = editor.closest(".edit-review-editor-shell, .quick-review-editor-shell");
    var textarea = shell?.querySelector("textarea.review-editor");
    if (!textarea) return;

    var value = serializeEditor(editor);
    editor.dataset.markdownSource = value;
    editor.dataset.empty = value.trim() ? "false" : "true";
    if (textarea.value === value) return;

    var setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(textarea, value);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function setCaret(range) {
    var selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function unwrap(element) {
    var parent = element.parentNode;
    while (element.firstChild) parent.insertBefore(element.firstChild, element);
    element.remove();
    return parent;
  }

  function toggleInline(editor, tagName) {
    var selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;
    var range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer) && range.commonAncestorContainer !== editor) return;
    var selector = tagName === "strong" ? "strong, b" : "em, i";

    if (range.collapsed) {
      var node = range.startContainer.nodeType === Node.ELEMENT_NODE
        ? range.startContainer
        : range.startContainer.parentElement;
      var existing = node?.closest(selector);
      if (existing && editor.contains(existing)) {
        var parent = existing.parentNode;
        var caretNode = range.startContainer;
        var caretOffset = range.startOffset;
        var parentOffset = caretNode === existing
          ? Array.prototype.indexOf.call(parent.childNodes, existing) + caretOffset
          : -1;
        unwrap(existing);
        var caret = document.createRange();
        if (caretNode === existing) {
          caret.setStart(parent, Math.min(parentOffset, parent.childNodes.length));
        } else {
          try {
            caret.setStart(caretNode, caretOffset);
          } catch (_) {
            caret.selectNodeContents(parent);
            caret.collapse(false);
          }
        }
        caret.collapse(true);
        setCaret(caret);
        return;
      }
      var wrapper = document.createElement(tagName);
      var marker = document.createTextNode("\u200b");
      wrapper.appendChild(marker);
      range.insertNode(wrapper);
      var markerRange = document.createRange();
      markerRange.setStart(marker, 1);
      markerRange.collapse(true);
      setCaret(markerRange);
      return;
    }

    // Let the browser handle splitting, nesting, and removing formatting from
    // arbitrary selections (whole lines, partial words, mixed styles).
    try {
      document.execCommand("styleWithCSS", false, false);
      if (document.execCommand(tagName === "strong" ? "bold" : "italic", false, null)) return;
    } catch (_) {}

    var existingElements = Array.from(editor.querySelectorAll(selector)).filter(function (element) {
      var elementRange = document.createRange();
      elementRange.selectNodeContents(element);
      return range.compareBoundaryPoints(Range.START_TO_END, elementRange) < 0 &&
        range.compareBoundaryPoints(Range.END_TO_START, elementRange) > 0;
    });
    var selectedText = range.toString();
    var allFormatted = selectedText && existingElements.length > 0 && Array.from(
      editor.querySelectorAll(selector)
    ).some(function (element) {
      return element.contains(range.startContainer) && element.contains(range.endContainer);
    });
    if (allFormatted) {
      existingElements.forEach(function (element) { if (element.isConnected) unwrap(element); });
      if (editor.firstChild) placeCaretAtEnd(editor.lastElementChild || editor);
      return;
    }

    var fallbackWrapper = document.createElement(tagName);
    fallbackWrapper.appendChild(range.extractContents());
    Array.from(fallbackWrapper.querySelectorAll(selector)).forEach(unwrap);
    range.insertNode(fallbackWrapper);
    var wrapped = document.createRange();
    wrapped.selectNodeContents(fallbackWrapper);
    setCaret(wrapped);
  }

  function topLevelLine(editor, node) {
    if (!node || node === editor) return null;
    var current = node;
    while (current && current.parentNode !== editor) current = current.parentNode;
    if (!current || current.parentNode !== editor) return null;
    if (current.nodeType === Node.TEXT_NODE) {
      var wrapper = document.createElement("div");
      current.parentNode.insertBefore(wrapper, current);
      wrapper.appendChild(current);
      return wrapper;
    }
    return current.nodeType === Node.ELEMENT_NODE ? current : null;
  }

  function placeCaretAtEnd(element) {
    var caret = document.createRange();
    caret.selectNodeContents(element);
    caret.collapse(false);
    setCaret(caret);
  }

  function boundaryAtStartOfLine(container, offset, line) {
    var before = document.createRange();
    before.selectNodeContents(line);
    before.setEnd(container, offset);
    if (before.toString().length) return false;
    var fragment = before.cloneContents();
    return !fragment.querySelector("br, img, hr");
  }

  function boundaryAtEndOfLine(container, offset, line) {
    var after = document.createRange();
    after.selectNodeContents(line);
    after.setStart(container, offset);
    if (after.toString().length) return false;
    var fragment = after.cloneContents();
    return !fragment.querySelector("br, img, hr");
  }

  function boundaryLine(editor, container, offset, isStart) {
    if (container === editor) {
      var count = editor.childNodes.length;
      if (!count) return null;
      if (isStart) {
        if (offset >= count) {
          var lastLine = topLevelLine(editor, editor.lastChild);
          return lastLine ? { line: lastLine, atStart: false, atEnd: true } : null;
        }
        var nextLine = topLevelLine(editor, editor.childNodes[Math.max(0, offset)]);
        return nextLine ? { line: nextLine, atStart: true, atEnd: false } : null;
      }
      if (offset <= 0) {
        var firstLine = topLevelLine(editor, editor.firstChild);
        return firstLine ? { line: firstLine, atStart: true, atEnd: false } : null;
      }
      var previousLine = topLevelLine(editor, editor.childNodes[Math.min(count - 1, offset - 1)]);
      return previousLine ? { line: previousLine, atStart: false, atEnd: true } : null;
    }

    var line = topLevelLine(editor, container);
    if (!line) return null;
    return {
      line: line,
      atStart: boundaryAtStartOfLine(container, offset, line),
      atEnd: boundaryAtEndOfLine(container, offset, line)
    };
  }

  function toggleQuote(editor) {
    var selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;
    var range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer) && range.commonAncestorContainer !== editor) return;
    var wasCollapsed = range.collapsed;

    var startInfo = boundaryLine(editor, range.startContainer, range.startOffset, true);
    var endInfo = boundaryLine(editor, range.endContainer, range.endOffset, false);
    var startLine = startInfo?.line || null;
    var endLine = endInfo?.line || null;

    if (!range.collapsed && startLine && endLine && startLine !== endLine) {
      if (endInfo.atStart) {
        var lineBefore = endLine.previousElementSibling;
        if (lineBefore) endLine = lineBefore;
      }
      if (startInfo.atEnd && startLine !== endLine) {
        var lineAfter = startLine.nextElementSibling;
        if (lineAfter) startLine = lineAfter;
      }
    }

    if (!startLine) {
      var emptyQuote = document.createElement("blockquote");
      emptyQuote.className = "review-quote-line";
      emptyQuote.appendChild(document.createElement("br"));
      editor.appendChild(emptyQuote);
      placeCaretAtEnd(emptyQuote);
      return;
    }

    var lines = [];
    var collecting = false;
    Array.from(editor.childNodes).forEach(function (child) {
      if (child === startLine) collecting = true;
      if (collecting && (child.nodeType === Node.ELEMENT_NODE)) lines.push(child);
      if (child === endLine) collecting = false;
    });
    if (!lines.length) lines = [startLine];

    var allQuoted = lines.every(function (line) {
      return line.matches && line.matches("blockquote.review-quote-line");
    });
    var targets = new Map();
    lines.forEach(function (line) { targets.set(line, line); });

    lines.forEach(function (line) {
      var current = targets.get(line);
      if (!current || !current.isConnected) return;
      if (!current.matches || !current.matches("blockquote.review-quote-line")) return;
      var plain = document.createElement("div");
      while (current.firstChild) plain.appendChild(current.firstChild);
      if (!plain.firstChild) plain.appendChild(document.createElement("br"));
      current.replaceWith(plain);
      targets.set(line, plain);
    });

    if (!allQuoted) {
      lines.forEach(function (line) {
        var current = targets.get(line);
        if (!current || !current.isConnected) return;
        if (current.matches && current.matches("blockquote.review-quote-line")) return;
        var quote = document.createElement("blockquote");
        quote.className = "review-quote-line";
        while (current.firstChild) quote.appendChild(current.firstChild);
        if (!quote.firstChild) quote.appendChild(document.createElement("br"));
        current.replaceWith(quote);
        targets.set(line, quote);
      });
    }

    var firstTarget = targets.get(lines[0]);
    var lastTarget = targets.get(lines[lines.length - 1]);
    if (firstTarget && lastTarget && firstTarget.isConnected && lastTarget.isConnected) {
      if (wasCollapsed) {
        placeCaretAtEnd(lastTarget);
      } else {
        var resultRange = document.createRange();
        resultRange.setStart(firstTarget, 0);
        resultRange.setEnd(lastTarget, lastTarget.childNodes.length);
        setCaret(resultRange);
      }
      return;
    }

    if (editor.lastChild) {
      placeCaretAtEnd(editor.lastChild.nodeType === Node.ELEMENT_NODE ? editor.lastChild : editor);
    }
  }

  function installEditor(shell) {
    var textarea = shell.querySelector("textarea.review-editor");
    var row = textarea?.closest(".review-editor-input-row");
    if (!textarea || !row) return;

    textarea.classList.add("review-source-textarea");
    textarea.setAttribute("aria-hidden", "true");
    textarea.tabIndex = -1;

    var editor = shell.querySelector(".review-rich-editor");
    if (!editor) {
      editor = document.createElement("div");
      editor.className = "review-rich-editor";
      editor.contentEditable = "true";
      editor.setAttribute("role", "textbox");
      editor.setAttribute("aria-multiline", "true");
      editor.setAttribute("aria-label", textarea.getAttribute("aria-label") || "Review text");
      editor.setAttribute("spellcheck", "true");
      editor.dataset.placeholder = textarea.placeholder || "Write a review...";
      editor.innerHTML = markdownToHtml(textarea.value);
      editor.dataset.markdownSource = textarea.value;
      editor.dataset.empty = textarea.value.trim() ? "false" : "true";
      editor.addEventListener("input", function () { syncSource(editor); });
      row.insertBefore(editor, textarea);
      if (document.activeElement === textarea) editor.focus({ preventScroll: true });
    } else if (editor.dataset.markdownSource !== textarea.value && document.activeElement !== editor) {
      editor.innerHTML = markdownToHtml(textarea.value);
      editor.dataset.markdownSource = textarea.value;
      editor.dataset.empty = textarea.value.trim() ? "false" : "true";
    }
  }

  function installEditors() {
    document.querySelectorAll(".edit-review-editor-shell, .quick-review-editor-shell")
      .forEach(installEditor);
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest?.(".review-format-button");
    if (!button) return;
    var shell = button.closest(".edit-review-editor-shell, .quick-review-editor-shell");
    var editor = shell?.querySelector(".review-rich-editor");
    if (!editor) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    button.closest(".review-format-actions").dataset.markdown = "true";
    editor.focus({ preventScroll: true });
    if (button.dataset.format === "quote") toggleQuote(editor);
    else toggleInline(editor, button.dataset.format === "bold" ? "strong" : "em");
    syncSource(editor);
  }, true);

  installEditors();
  new MutationObserver(installEditors).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("click", function () {
    window.requestAnimationFrame(installEditors);
  }, true);
})();
