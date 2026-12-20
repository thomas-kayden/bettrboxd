(function () {
  function normalizeSearchCopy() {
    document.querySelectorAll([
      'input[type="search"]',
      'input[placeholder*="search" i]',
      'input[aria-label*="search" i]',
      ".search-field input",
      ".watchlist-search input",
      ".watchlist-add-search input",
      ".friends-find input",
      ".friends-feed-search input",
      ".friends-filters input",
      ".review-search input",
      ".review-controls input"
    ].join(",")).forEach(function (input) {
      if (input.placeholder !== "Search") input.placeholder = "Search";
    });
  }

  new MutationObserver(normalizeSearchCopy).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["placeholder"]
  });
  normalizeSearchCopy();
})();
