(function () {
  function simplifyHomeHeading() {
    var heading = document.querySelector(".intro h1");
    var match = heading?.textContent.match(/^What did you watch, (.+)\?$/);
    if (heading && match && [...match[1]].length > 15) heading.textContent = "What did you watch?";
  }

  var observer = new MutationObserver(simplifyHomeHeading);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  simplifyHomeHeading();
})();
