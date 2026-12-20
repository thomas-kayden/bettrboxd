(function () {
  var STAR_PATH =
    "M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z";
  var reviewsByMovie = new Map();
  var pendingByMovie = new Map();
  var scheduled = false;

  function graphQL(query, variables) {
    return fetch("/graphql", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: query, variables: variables || {} })
    }).then(function (response) {
      return response.json().then(function (payload) {
        if (!response.ok || payload.errors?.length) {
          throw new Error(payload.errors?.[0]?.message || "Could not load friends.");
        }
        return payload.data;
      });
    });
  }

  function loadFriendReviews(movieId) {
    if (reviewsByMovie.has(movieId)) return Promise.resolve(reviewsByMovie.get(movieId));
    if (pendingByMovie.has(movieId)) return pendingByMovie.get(movieId);
    var request = graphQL(
      "query MovieFriendReviews($movieId: ID!) { movieFriendReviews(movieId: $movieId) { id rating user { id username displayName avatar } } }",
      { movieId: movieId }
    )
      .then(function (data) {
        var reviews = Array.isArray(data?.movieFriendReviews) ? data.movieFriendReviews : [];
        reviewsByMovie.set(movieId, reviews);
        pendingByMovie.delete(movieId);
        return reviews;
      })
      .catch(function () {
        pendingByMovie.delete(movieId);
        reviewsByMovie.set(movieId, []);
        return [];
      });
    pendingByMovie.set(movieId, request);
    return request;
  }

  function formatRating(rating) {
    return Number(rating || 0).toFixed(1).replace(/\.0$/, "");
  }

  function createStar(pathData, className) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 256 256");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", pathData);
    svg.append(path);
    return svg;
  }

  function buildStars(rating) {
    var value = Math.max(0, Math.min(5, Number(rating || 0)));
    var stars = document.createElement("div");
    stars.className = "stars compact watched-by-stars";
    stars.setAttribute("aria-hidden", "true");
    for (var index = 0; index < 5; index += 1) {
      var shell = document.createElement("span");
      shell.className = "star-shell";
      var empty = createStar(STAR_PATH, "star-empty");
      var fill = document.createElement("span");
      fill.className = "star-fill";
      fill.style.width = Math.round(Math.max(0, Math.min(1, value - index)) * 100) + "%";
      fill.append(createStar(STAR_PATH));
      shell.append(empty, fill);
      stars.append(shell);
    }
    return stars;
  }

  function buildAvatar(user) {
    var displayName = user.displayName || user.username || "?";
    var initials = displayName
      .split(/\s+/)
      .map(function (part) { return part[0] || ""; })
      .join("")
      .slice(0, 2)
      .toUpperCase();
    var isBatman =
      user.avatar && String(user.username || "").toLowerCase() === "kaydenthomas";
    var avatar = document.createElement("span");
    avatar.className =
      "account-avatar-image watched-by-avatar" +
      (user.avatar ? " has-custom-avatar" : "") +
      (isBatman ? " is-batman-avatar" : "");
    avatar.setAttribute("aria-hidden", "true");
    if (user.avatar) {
      var image = document.createElement("img");
      image.src = user.avatar;
      image.alt = "";
      image.loading = "lazy";
      avatar.append(image);
    } else {
      avatar.textContent = initials;
    }
    return avatar;
  }

  function buildItem(review) {
    var user = review.user || {};
    var username = user.username || "";
    var displayName = user.displayName || username || "Friend";
    var ratingText = formatRating(review.rating) + " out of 5 stars";
    var item = document.createElement("li");
    item.className = "watched-by-item";
    if (username) {
      item.setAttribute("data-profile-username", username);
      item.setAttribute("data-profile-trigger", "");
      item.setAttribute("role", "link");
      item.setAttribute("tabindex", "0");
    }
    item.setAttribute("aria-label", displayName + " rated " + ratingText);
    item.title = (username ? "@" + username + " · " : "") + ratingText;
    item.append(buildAvatar(user), buildStars(review.rating));
    return item;
  }

  function buildSection(movieId, reviews) {
    var section = document.createElement("section");
    section.className = "dialog-watched-by";
    section.setAttribute("data-movie-id", movieId);
    section.setAttribute("aria-labelledby", "dialog-watched-by-title");
    var heading = document.createElement("h3");
    heading.id = "dialog-watched-by-title";
    heading.textContent = "Watched by";
    var list = document.createElement("ul");
    list.className = "watched-by-list";
    reviews.forEach(function (review) {
      list.append(buildItem(review));
    });
    section.append(heading, list);
    return section;
  }

  function filterReviews(reviews, reviewerUsername) {
    var reviewer = String(reviewerUsername || "").toLowerCase();
    var seen = new Set();
    return (Array.isArray(reviews) ? reviews : []).filter(function (review) {
      var user = review.user || {};
      var username = String(user.username || "").toLowerCase();
      var key = String(user.id || username || "").toLowerCase();
      if (!key || seen.has(key)) return false;
      if (reviewer && username === reviewer) return false;
      seen.add(key);
      return true;
    });
  }

  function sync() {
    var dialog = document.querySelector(".review-overlay .review-dialog");
    if (!dialog) return;
    var body = dialog.querySelector(".dialog-body");
    if (!body) return;
    var movieId = dialog.getAttribute("data-movie-id") || "";
    if (!movieId) return;

    dialog.querySelectorAll(".dialog-watched-by").forEach(function (node) {
      if (node.getAttribute("data-movie-id") !== movieId) node.remove();
    });
    if (dialog.querySelector(".dialog-watched-by")) return;

    if (!reviewsByMovie.has(movieId)) {
      loadFriendReviews(movieId).then(function () {
        schedule();
      });
      return;
    }

    var reviewer = dialog.getAttribute("data-reviewer-username") || "";
    var reviews = filterReviews(reviewsByMovie.get(movieId), reviewer);
    if (!reviews.length) return;

    var section = buildSection(movieId, reviews);
    dialog.insertBefore(section, body);
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(function () {
      scheduled = false;
      sync();
    });
  }

  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-movie-id", "data-reviewer-username"]
  });
  sync();
})();
