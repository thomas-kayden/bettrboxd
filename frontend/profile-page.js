(function () {
  var favoriteMovieFields = "id title year director poster tmdbId mediaType";
  var reviewFields = "id rating text textFormat spoilers watchedAt createdAt likeCount viewerLiked user { id username displayName avatar } movie { " + favoriteMovieFields + " }";
  var profileFields =
    "id username displayName avatar isFollowing " +
    "profileStats { filmsWatched filmsThisYear following followers } " +
    "favoriteFilms { slot movie { " + favoriteMovieFields + " } } " +
    "reviews(limit: 4) { " + reviewFields + " }";
  var PLUS_PATH = "M224,128a8,8,0,0,1-8,8H136v80a8,8,0,0,1-16,0V136H40a8,8,0,0,1,0-16h80V40a8,8,0,0,1,16,0v80h80A8,8,0,0,1,224,128Z";
  var TRASH_PATH = "M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM96,40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96Zm96,168H64V64H192ZM112,104v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Z";
  var STAR_PATH = "M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z";
  var SHARE_PATH = "M216,112v96a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V112A16,16,0,0,1,56,96H80a8,8,0,0,1,0,16H56v96H200V112H176a8,8,0,0,1,0-16h24A16,16,0,0,1,216,112ZM93.66,69.66,120,43.31V136a8,8,0,0,0,16,0V43.31l26.34,26.35a8,8,0,0,0,11.32-11.32l-40-40a8,8,0,0,0-11.32,0l-40,40A8,8,0,0,0,93.66,69.66Z";
  var REVIEW_LINES_PATH = "M32,64a8,8,0,0,1,8-8H216a8,8,0,0,1,0,16H40A8,8,0,0,1,32,64Zm8,48H168a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16Zm176,24H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Zm-48,40H40a8,8,0,0,0,0,16H168a8,8,0,0,0,0-16Z";
  var KUMO_ICON_BUTTON_CLASS = "group flex shrink-0 font-medium select-none border-0 shadow-xs focus:ring-kumo-focus/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-kumo-brand cursor-pointer disabled:cursor-not-allowed disabled:text-kumo-subtle gap-1.5 text-base items-center justify-center p-0 rounded-full size-9 bg-kumo-base !text-kumo-default ring not-disabled:hover:bg-kumo-tint disabled:bg-kumo-base/50 disabled:!text-kumo-default/70 ring-kumo-line animated-share-main";

  var favorites = [];
  var profileLayer = null;
  var picker = null;
  var searchTimer = 0;
  var selectedSlot = null;
  var profileUser = null;
  var viewerUser = null;
  var ownProfile = true;
  var loadToken = 0;

  function graphQL(query, variables) {
    return fetch("/graphql", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: query, variables: variables || {} })
    }).then(function (response) {
      return response.json().then(function (payload) {
        if (!response.ok || payload.errors?.length) {
          throw new Error(payload.errors?.[0]?.message || "The profile could not be loaded.");
        }
        return payload.data;
      });
    });
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function svgIcon(pathData, className) {
    var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 256 256");
    icon.setAttribute("fill", "currentColor");
    icon.setAttribute("aria-hidden", "true");
    if (className) icon.setAttribute("class", className);
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", pathData);
    icon.append(path);
    return icon;
  }

  function heartIcon() {
    var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    icon.setAttribute("width", "24");
    icon.setAttribute("height", "24");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "2");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    icon.setAttribute("class", "lucide lucide-heart");
    icon.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5");
    icon.append(path);
    return icon;
  }

  function closeProfile() {
    if (!profileLayer) return;
    loadToken += 1;
    profileLayer.remove();
    profileLayer = null;
    picker = null;
    selectedSlot = null;
    profileUser = null;
    viewerUser = null;
    document.body.classList.remove("has-profile-page");
  }

  function closeMenu() {
    var trigger = document.querySelector('button[aria-label="User menu"]');
    if (trigger?.getAttribute("aria-expanded") === "true") trigger.click();
  }

  function navigateToPrimaryTab(label) {
    var target = Array.from(document.querySelectorAll(".page header .primary-nav-cluster button")).find(function (button) {
      return button.textContent.trim() === label;
    });
    closeProfile();
    target?.click();
  }

  function navigateToFriendsTab(label) {
    navigateToPrimaryTab("Friends");
    window.setTimeout(function () {
      var tab = Array.from(document.querySelectorAll(".friends-tabs [role='tab']")).find(function (button) {
        return button.textContent.trim() === label;
      });
      tab?.click();
    }, 120);
  }

  function navigateToYearReviews() {
    function chooseThisYearSort(attempt) {
      var trigger = document.querySelector('.review-controls [aria-label="Sort and filter reviews"]');
      if (!trigger) {
        if (attempt < 20) window.setTimeout(function () { chooseThisYearSort(attempt + 1); }, 40);
        return;
      }
      if (trigger.textContent.trim() === "This year") return;
      trigger.click();
      window.setTimeout(function () {
        var option = Array.from(document.querySelectorAll('[role="option"]')).find(function (item) {
          return item.textContent.trim() === "This year";
        });
        if (option) {
          option.click();
        } else if (attempt < 20) {
          chooseThisYearSort(attempt + 1);
        }
      }, 40);
    }

    navigateToPrimaryTab("Reviews");
    window.setTimeout(function () { chooseThisYearSort(0); }, 60);
  }

  function activateStat(key) {
    if (!ownProfile || !profileUser || !viewerUser || profileUser.id !== viewerUser.id) return;
    if (key === "followers") {
      navigateToFriendsTab("Followers");
    } else if (key === "following") {
      navigateToFriendsTab("Following");
    } else if (key === "filmsWatched") {
      navigateToPrimaryTab("Reviews");
    } else if (key === "filmsThisYear") {
      navigateToYearReviews();
    }
  }

  function statItem(value, label) {
    var item = element("button", "profile-stat");
    item.type = "button";
    item.dataset.rawValue = String(value || 0);
    item.addEventListener("click", function () { activateStat(item.dataset.stat); });
    item.append(element("strong", "profile-stat-value", new Intl.NumberFormat().format(value || 0)));
    item.append(element("span", "profile-stat-label", label));
    return item;
  }

  function updateStat(key, delta) {
    if (!profileLayer || !delta) return;
    var stat = profileLayer.querySelector('[data-stat="' + key + '"]');
    var value = stat?.querySelector(".profile-stat-value");
    if (!stat || !value) return;
    var current = parseInt(stat.dataset.rawValue || "0", 10) || 0;
    var next = Math.max(0, current + delta);
    stat.dataset.rawValue = String(next);
    value.textContent = new Intl.NumberFormat().format(next);
    stat.setAttribute("aria-label", value.textContent + " " + stat.querySelector(".profile-stat-label").textContent);
  }

  function makeSeeAllButton() {
    var existing = document.querySelector(".recent .cards .see-all-reviews");
    if (existing) {
      var clone = existing.cloneNode(true);
      clone.removeAttribute("style");
      return clone;
    }

    var button = element("button", "see-all-reviews");
    button.type = "button";
    button.append(element("span", "", "See all"));
    var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 256 256");
    icon.setAttribute("fill", "currentColor");
    icon.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z");
    icon.append(path);
    button.append(icon);
    return button;
  }

  function createProfileLayer() {
    var layer = element("div", "profile-page-layer");
    layer.classList.add("top-nav-layout");
    layer.setAttribute("role", "region");
    layer.setAttribute("aria-label", "Profile");

    var topbar = element("header", "profile-page-topbar");
    var originalBrand = document.querySelector(".page header .logo");
    var brand = originalBrand ? originalBrand.cloneNode(true) : element("a", "logo profile-page-brand");
    brand.classList.add("profile-page-brand");
    brand.href = "#";
    brand.addEventListener("click", function (event) {
      event.preventDefault();
      closeProfile();
    });

    var originalNav = document.querySelector(".page header .primary-nav-cluster");
    var nav = originalNav ? originalNav.cloneNode(true) : element("nav", "primary-nav-cluster profile-page-nav");
    nav.classList.add("profile-page-nav");
    Array.from(nav.querySelectorAll("button")).forEach(function (button) {
      button.addEventListener("click", function (event) {
        event.preventDefault();
        var label = button.textContent.trim();
        closeProfile();
        Array.from(document.querySelectorAll(".page header .primary-nav-cluster button")).find(function (original) {
          return original.textContent.trim() === label;
        })?.click();
      });
    });

    var originalAccount = document.querySelector(".page header .account");
    var account = originalAccount ? originalAccount.cloneNode(true) : element("button", "account profile-page-account");
    account.classList.add("profile-page-account");
    account.type = "button";
    account.setAttribute("aria-label", "User menu");
    account.setAttribute("aria-expanded", "false");
    account.removeAttribute("data-popup-open");
    account.addEventListener("click", function (event) {
      event.preventDefault();
      closeProfile();
      window.setTimeout(function () {
        document.querySelector(".page header .account")?.click();
      }, 0);
    });
    topbar.append(brand, nav, account);

    var content = element("div", "profile-page-content");
    var hero = element("section", "profile-page-hero");
    hero.setAttribute("aria-label", "Profile overview");
    var identity = element("div", "profile-page-identity");
    var avatar = element("div", "profile-page-avatar");
    avatar.setAttribute("aria-hidden", "true");
    var identityCopy = element("div", "profile-page-identity-copy");
    identityCopy.append(element("h1", "profile-page-name", "Profile"));
    identityCopy.querySelector("h1").tabIndex = -1;
    identityCopy.append(element("p", "profile-page-username", ""));
    var followButton = element("button", "profile-follow-button");
    followButton.type = "button";
    followButton.hidden = true;
    followButton.append(element("span", "", "Follow"));
    followButton.addEventListener("click", toggleFollow);
    identityCopy.append(followButton);
    identity.append(avatar, identityCopy);
    var stats = element("div", "profile-page-stats");
    stats.setAttribute("aria-label", "Film and network stats");
    [
      ["filmsWatched", "Films"],
      ["filmsThisYear", "This year"],
      ["following", "Following"],
      ["followers", "Followers"]
    ].forEach(function (item) {
      var stat = statItem(0, item[1]);
      stat.dataset.stat = item[0];
      stats.append(stat);
    });
    hero.append(identity, stats);

    var favoritesSection = element("section", "profile-page-section profile-favorites-section");
    var favoritesHeading = element("div", "section-heading profile-page-section-heading");
    favoritesHeading.append(element("h2", "", "Favorite films"));
    var favoritesGrid = element("div", "profile-favorites-grid");
    favoritesGrid.setAttribute("aria-label", "Favorite films");
    favoritesSection.append(favoritesHeading, favoritesGrid);

    var reviewsSection = element("section", "profile-page-section profile-reviews-section");
    var reviewsHeading = element("div", "section-heading profile-page-section-heading profile-reviews-heading");
    reviewsHeading.append(element("h2", "", "Your recent reviews"));
    reviewsHeading.querySelector("h2").id = "profile-reviews-heading";
    var reviewsGrid = element("div", "cards profile-recent-grid");
    reviewsGrid.setAttribute("aria-label", "Recent reviews");
    var seeAllFooter = element("div", "profile-see-all-footer");
    var seeReviews = makeSeeAllButton();
    seeReviews.type = "button";
    seeReviews.addEventListener("click", function () {
      closeProfile();
      window.__bettrboxdFriendsSeeAll = true;
      navigateToFriendsTab("Reviews");
      window.setTimeout(function () {
        window.dispatchEvent(new Event("bettrboxd:show-all-friends"));
      }, 300);
    });
    seeAllFooter.append(seeReviews);
    reviewsSection.append(reviewsHeading, reviewsGrid, seeAllFooter);
    content.append(hero, favoritesSection, reviewsSection);

    var message = element("p", "profile-page-message");
    message.hidden = true;
    var heading = element("div", "profile-page-shell");
    heading.append(message, content);
    layer.append(topbar, heading);
    document.body.append(layer);
    document.body.classList.add("has-profile-page");

    layer.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (picker && !picker.hidden) {
          closePicker();
          event.stopPropagation();
        } else {
          closeProfile();
        }
      }
    });

    profileLayer = layer;
    return {
      layer: layer,
      avatar: avatar,
      name: identityCopy.querySelector("h1"),
      username: identityCopy.querySelector("p"),
      followButton: followButton,
      stats: stats,
      favoritesGrid: favoritesGrid,
      reviewsGrid: reviewsGrid,
      message: message
    };
  }

  function setMessage(message, isError) {
    if (!profileLayer) return;
    var node = profileLayer.querySelector(".profile-page-message");
    if (!node) return;
    node.textContent = message || "";
    node.hidden = !message;
    node.classList.toggle("is-error", !!isError);
  }

  function updateFollowButton() {
    if (!profileLayer || !profileUser) return;
    var button = profileLayer.querySelector(".profile-follow-button");
    if (!button) return;
    var isFollowing = !!profileUser.isFollowing;
    button.hidden = ownProfile;
    button.dataset.following = isFollowing ? "true" : "false";
    var label = button.querySelector("span");
    if (label) label.textContent = isFollowing ? "Unfollow" : "Follow";
    button.setAttribute("aria-label", (isFollowing ? "Unfollow @" : "Follow @") + profileUser.username);
  }

  async function toggleFollow() {
    if (!profileLayer || !profileUser || ownProfile) return;
    var button = profileLayer.querySelector(".profile-follow-button");
    if (!button || button.disabled) return;
    var wasFollowing = !!profileUser.isFollowing;
    var token = loadToken;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      var data = await graphQL(
        wasFollowing
          ? "mutation FollowProfile($userId: ID!) { unfollowUser(userId: $userId) { id isFollowing } }"
          : "mutation FollowProfile($userId: ID!) { followUser(userId: $userId) { id isFollowing } }",
        { userId: profileUser.id }
      );
      if (token !== loadToken || !profileLayer) return;
      var updated = wasFollowing ? data.unfollowUser : data.followUser;
      var nowFollowing = updated ? !!updated.isFollowing : !wasFollowing;
      profileUser.isFollowing = nowFollowing;
      updateFollowButton();
      updateStat("followers", (nowFollowing ? 1 : 0) - (wasFollowing ? 1 : 0));
    } catch (error) {
      if (token === loadToken && profileLayer) {
        setMessage(error.message || "Follow status could not be updated.", true);
      }
    } finally {
      if (token === loadToken && profileLayer) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
      }
    }
  }

  function showUser(user, stats, isOwn) {
    profileUser = user;
    if (!profileLayer) return;
    profileLayer.setAttribute("aria-label", "Profile for @" + user.username);
    var avatar = profileLayer.querySelector(".profile-page-avatar");
    avatar.replaceChildren();
    if (user.avatar) {
      var image = element("img", "", "");
      image.src = user.avatar;
      image.alt = "";
      avatar.append(image);
    } else {
      var initials = (user.displayName || user.username || "?")
        .split(/\s+/)
        .map(function (part) { return part[0] || ""; })
        .join("")
        .slice(0, 2)
        .toUpperCase();
      avatar.textContent = initials;
    }
    profileLayer.querySelector(".profile-page-name").textContent = user.displayName || user.username;
    profileLayer.querySelector(".profile-page-username").textContent = "@" + user.username;
    Object.keys(stats || {}).forEach(function (key) {
      var stat = profileLayer.querySelector('[data-stat="' + key + '"]');
      var value = stat?.querySelector(".profile-stat-value");
      if (value) {
        stat.dataset.rawValue = String(stats[key] || 0);
        value.textContent = new Intl.NumberFormat().format(stats[key] || 0);
        stat.setAttribute("aria-label", value.textContent + " " + stat.querySelector(".profile-stat-label").textContent);
      }
    });
    profileLayer.querySelectorAll(".profile-stat").forEach(function (stat) {
      stat.classList.toggle("is-static", !isOwn);
      if (isOwn) {
        stat.removeAttribute("aria-disabled");
        stat.removeAttribute("tabindex");
      } else {
        stat.setAttribute("aria-disabled", "true");
        stat.setAttribute("tabindex", "-1");
      }
    });
    updateFollowButton();
  }

  function createFavoriteTile(slot, movie, editable) {
    var tile = element("div", "profile-favorite-tile");
    if (!movie) {
      if (!editable) return null;
      var add = element("button", "profile-favorite-add");
      add.type = "button";
      add.setAttribute("aria-label", "Add favorite film " + (slot + 1));
      var plus = element("span", "profile-favorite-plus");
      plus.append(svgIcon(PLUS_PATH));
      add.append(plus);
      add.addEventListener("click", function () { openPicker(slot); });
      tile.append(add);
      return tile;
    }

    tile.classList.add("has-film");
    if (movie.poster) {
      var image = element("img", "profile-favorite-poster");
      image.src = movie.poster;
      image.alt = movie.title + " poster";
      image.loading = "lazy";
      tile.append(image);
    } else {
      var placeholder = element("div", "profile-favorite-placeholder");
      placeholder.setAttribute("aria-hidden", "true");
      tile.append(placeholder);
    }
    tile.setAttribute("aria-label", movie.title + " favorite film");
    tile.setAttribute("role", "group");
    if (editable) {
      var remove = element("button", "profile-favorite-remove");
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + movie.title + " from favorites");
      remove.title = "Remove favorite";
      remove.append(svgIcon(TRASH_PATH));
      remove.addEventListener("click", async function () {
        if (!ownProfile) return;
        remove.disabled = true;
        try {
          await graphQL("mutation RemoveFavorite($slot: Int!) { removeFavoriteFilm(slot: $slot) }", { slot: slot });
          favorites = favorites.filter(function (favorite) { return favorite.slot !== slot; });
          renderFavorites();
        } catch (error) {
          setMessage(error.message || "That favorite could not be removed.", true);
          remove.disabled = false;
        }
      });
      tile.append(remove);
    }
    return tile;
  }

  function renderFavorites() {
    if (!profileLayer) return;
    var grid = profileLayer.querySelector(".profile-favorites-grid");
    if (!grid) return;
    grid.replaceChildren();
    if (ownProfile) {
      for (var slot = 0; slot < 4; slot += 1) {
        var favorite = favorites.find(function (item) { return item.slot === slot; });
        var tile = createFavoriteTile(slot, favorite?.movie || null, true);
        if (tile) grid.append(tile);
      }
      return;
    }
    var filled = favorites
      .filter(function (favorite) { return favorite && favorite.movie; })
      .sort(function (a, b) { return a.slot - b.slot; });
    if (!filled.length) {
      grid.append(element("p", "profile-reviews-empty", "No favorite films yet."));
      return;
    }
    filled.forEach(function (favorite) {
      var otherTile = createFavoriteTile(favorite.slot, favorite.movie, false);
      if (otherTile) grid.append(otherTile);
    });
  }

  function openPicker(slot) {
    if (!profileLayer || !ownProfile) return;
    selectedSlot = slot;
    if (!picker) createPicker();
    picker.hidden = false;
    var input = picker.querySelector("input");
    input.value = "";
    input.focus();
    renderSearchResults([], "");
  }

  function closePicker() {
    if (picker) picker.hidden = true;
    selectedSlot = null;
  }

  function renderSearchResults(movies, emptyMessage) {
    if (!picker) return;
    var results = picker.querySelector(".profile-favorite-search-results");
    results.replaceChildren();
    if (!movies.length) {
      if (emptyMessage) results.append(element("p", "profile-favorite-search-empty", emptyMessage));
      return;
    }
    movies.forEach(function (movie) {
      var row = element("div", "profile-favorite-search-result");
      if (movie.poster) {
        var image = element("img", "");
        image.src = movie.poster;
        image.alt = "";
        image.loading = "lazy";
        row.append(image);
      } else {
        row.append(element("span", "profile-favorite-search-placeholder", "✦"));
      }
      var info = element("span", "profile-favorite-search-copy");
      info.append(element("strong", "", movie.title));
      if (movie.year) info.append(element("small", "", String(movie.year)));
      row.append(info);
      var alreadyAdded = favorites.some(function (favorite) {
        return favorite.movie.id === movie.id ||
          (favorite.movie.tmdbId && favorite.movie.tmdbId === movie.tmdbId &&
            favorite.movie.mediaType === movie.mediaType);
      });
      var add = element("button", "profile-favorite-search-add", alreadyAdded ? "Added" : "Add");
      add.type = "button";
      add.disabled = alreadyAdded;
      add.addEventListener("click", function () { saveFavorite(movie, add); });
      row.append(add);
      results.append(row);
    });
  }

  async function searchFavorites(value) {
    var query = value.trim();
    if (query.length < 2) {
      renderSearchResults([], "");
      return;
    }
    renderSearchResults([], "Searching…");
    try {
      var data = await graphQL(
        "query FavoriteSearch($query: String!) { searchMovies(query: $query, page: 1, limit: 8) { items { " +
          favoriteMovieFields + " } } }",
        { query: query }
      );
      if (!picker || picker.hidden || picker.querySelector("input").value.trim() !== query) return;
      renderSearchResults(data.searchMovies.items, "No films found. Try another title.");
    } catch (error) {
      renderSearchResults([], error.message || "Film search is unavailable.");
    }
  }

  async function saveFavorite(movie, button) {
    if (selectedSlot == null || !ownProfile) return;
    button.disabled = true;
    button.textContent = "Adding…";
    var input = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(movie.id)
      ? { movieId: movie.id }
      : {
          title: movie.title,
          year: movie.year,
          director: movie.director,
          poster: movie.poster,
          tmdbId: movie.tmdbId,
          mediaType: movie.mediaType || "movie"
        };
    try {
      var data = await graphQL(
        "mutation SetFavorite($slot: Int!, $input: WatchlistMovieInput!) { setFavoriteFilm(slot: $slot, input: $input) { slot movie { " +
          favoriteMovieFields + " } } }",
        { slot: selectedSlot, input: input }
      );
      favorites = favorites.filter(function (favorite) { return favorite.slot !== selectedSlot; });
      favorites.push(data.setFavoriteFilm);
      renderFavorites();
      closePicker();
    } catch (error) {
      button.disabled = false;
      button.textContent = "Add";
      renderSearchResults([], error.message || "That film could not be added.");
    }
  }

  function createPicker() {
    var overlay = element("div", "profile-favorite-picker");
    overlay.hidden = true;
    var backdrop = element("div", "profile-favorite-picker-backdrop");
    backdrop.dataset.closePicker = "";
    var dialog = element("section", "profile-favorite-picker-dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Search favorites");
    var close = element("button", "profile-favorite-picker-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close search");
    var search = element("label", "search-field profile-favorite-search");
    var existingIcon = document.querySelector(".intro .search-field svg");
    if (existingIcon) {
      var searchIcon = existingIcon.cloneNode(true);
      searchIcon.setAttribute("aria-hidden", "true");
      search.append(searchIcon);
    }
    var input = element("input");
    input.type = "search";
    input.placeholder = "Search";
    input.setAttribute("aria-label", "Search");
    input.autocomplete = "off";
    search.append(input);
    var results = element("div", "profile-favorite-search-results");
    results.setAttribute("aria-live", "polite");
    dialog.append(close, search, results);
    overlay.append(backdrop, dialog);
    profileLayer.append(overlay);
    picker = overlay;
    backdrop.addEventListener("click", closePicker);
    close.addEventListener("click", closePicker);
    input.addEventListener("input", function (event) {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () { searchFavorites(event.target.value); }, 220);
    });
  }

  function flattenReview(review) {
    var movie = review.movie || {};
    var user = review.user || {};
    return Object.assign({}, movie, review, {
      title: movie.title || review.title || "",
      year: movie.year != null ? movie.year : review.year,
      director: movie.director || review.director || "",
      poster: movie.poster || review.poster || "",
      friend: user.displayName || user.username || review.friend || "Reviewer",
      username: user.username || review.username || "",
      avatar: user.avatar || review.avatar || ""
    });
  }

  function formatLikeCount(count) {
    var value = Number(count || 0);
    if (value >= 1000) {
      return (value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k";
    }
    return String(value);
  }

  function shareReview(review) {
    var url = "https://bettrboxd.com/?review=" + encodeURIComponent(review.id);
    var text = (review.title || "Review") + (review.rating != null ? " - " + review.rating + "/5" : "");
    if (navigator.share) {
      navigator.share({ title: review.title || "Bettrboxd review", text: text, url: url }).catch(function (error) {
        if (error && error.name !== "AbortError") setMessage("That review could not be shared.", true);
      });
      return;
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        if (!profileLayer) return;
        setMessage("Review link copied.", false);
        window.setTimeout(function () {
          if (profileLayer) setMessage("", false);
        }, 1600);
      }).catch(function () {
        if (profileLayer) setMessage("That review could not be shared.", true);
      });
      return;
    }
    if (profileLayer) setMessage(url, false);
  }

  function openReview(review, editable) {
    var flat = flattenReview(review);
    closeProfile();
    if (typeof window.__bettrboxdOpenProfileReview === "function") {
      window.__bettrboxdOpenProfileReview(flat, !!editable);
    }
  }

  async function toggleLike(review, button, countNode) {
    var wasLiked = !!review.viewerLiked;
    var previousCount = Number(review.likeCount || 0);
    var nextLiked = !wasLiked;
    var nextCount = Math.max(0, previousCount + (nextLiked ? 1 : -1));

    function apply(liked, count) {
      review.viewerLiked = liked;
      review.likeCount = count;
      button.classList.toggle("is-liked", liked);
      button.setAttribute("aria-pressed", String(liked));
      button.setAttribute("aria-label", (liked ? "Unlike " : "Like ") + (review.movie?.title || review.title || "film") + " review");
      if (countNode) countNode.textContent = formatLikeCount(count);
    }

    apply(nextLiked, nextCount);
    try {
      var data = await graphQL(
        "mutation LikeProfileReview($id: ID!, $liked: Boolean!) { setReviewLiked(id: $id, liked: $liked) { id viewerLiked likeCount } }",
        { id: review.id, liked: nextLiked }
      );
      if (data.setReviewLiked) {
        apply(!!data.setReviewLiked.viewerLiked, Number(data.setReviewLiked.likeCount || 0));
      }
    } catch (error) {
      apply(wasLiked, previousCount);
      if (profileLayer) setMessage(error.message || "That like could not be saved.", true);
    }
  }

  function createStars(rating) {
    var wrap = element("div", "stars compact");
    wrap.setAttribute("role", "img");
    wrap.setAttribute("aria-label", Number(rating || 0).toFixed(1).replace(/\.0$/, "") + " out of 5 stars");
    for (var index = 0; index < 5; index += 1) {
      var shell = element("span", "star-shell");
      var empty = svgIcon(STAR_PATH, "star-empty");
      var fill = element("span", "star-fill");
      fill.style.width = Math.round(Math.max(0, Math.min(1, Number(rating || 0) - index)) * 100) + "%";
      fill.append(svgIcon(STAR_PATH));
      shell.append(empty, fill);
      wrap.append(shell);
    }
    return wrap;
  }

  function createReviewCard(review, editable) {
    var movie = review.movie || {};
    var flat = flattenReview(review);
    var title = movie.title || review.title || "Untitled";
    var year = movie.year != null ? movie.year : review.year;
    var poster = movie.poster || review.poster || "";
    var article = element("article", "kumo-review-card profile-review-fallback");

    var posterWrap = element("div", "review-poster-wrap group");
    if (poster) {
      var image = element("img", "poster film-poster");
      image.src = poster;
      image.alt = title + " poster";
      image.loading = "lazy";
      posterWrap.append(image);
    } else {
      var placeholder = element("span", "poster film-poster review-poster-placeholder");
      placeholder.append(svgIcon(STAR_PATH));
      placeholder.append(element("small", "", title));
      posterWrap.append(placeholder);
    }

    var openButton = element("button", "review-card-open");
    openButton.type = "button";
    openButton.setAttribute("aria-label", "Read review of " + title);
    openButton.addEventListener("click", function () { openReview(review, editable); });
    if (review.text?.trim() || review.spoilers) {
      var overlay = element("span", "review-hover-overlay " + (review.spoilers ? "is-spoiler" : ""));
      overlay.setAttribute("aria-hidden", "true");
      if (review.spoilers) {
        var spoilerPreview = element("span", "review-spoiler-preview");
        var warning = element("span", "review-spoiler-warning");
        warning.append(element("strong", "", "Contains spoilers"));
        spoilerPreview.append(warning);
        overlay.append(spoilerPreview);
      } else {
        overlay.append(element("span", "review-hover-text", review.text.trim()));
        overlay.append(element("span", "review-hover-more", "Read more..."));
      }
      openButton.append(overlay);
    }
    posterWrap.append(openButton);

    var actionStack = element("div", "poster-action-stack");
    var shareWrap = element("div", "animated-share ");
    var shareButton = element("button", KUMO_ICON_BUTTON_CLASS);
    shareButton.type = "button";
    shareButton.dataset.kumoComponent = "Button";
    shareButton.dataset.kumoPart = "button";
    shareButton.setAttribute("aria-label", "Share");
    shareButton.setAttribute("aria-haspopup", "menu");
    shareButton.setAttribute("aria-expanded", "false");
    shareButton.append(svgIcon(SHARE_PATH));
    shareButton.addEventListener("click", function (event) {
      event.stopPropagation();
      shareReview(review);
    });
    shareWrap.append(shareButton);
    actionStack.append(shareWrap);
    posterWrap.append(actionStack);
    article.append(posterWrap);

    var body = element("div", "card-body");
    body.append(element("h3", "", title));
    var meta = element("p", "meta", year != null ? String(year) : "");
    body.append(meta);
    var footer = element("div", "review-card-footer");
    footer.append(createStars(review.rating || 0));

    var likeButton = element("button", "review-card-like " + (review.viewerLiked ? "is-liked" : ""));
    likeButton.type = "button";
    likeButton.setAttribute("aria-label", (review.viewerLiked ? "Unlike " : "Like ") + title + " review");
    likeButton.setAttribute("aria-pressed", String(!!review.viewerLiked));
    var countNode = element("span", "", formatLikeCount(review.likeCount || 0));
    likeButton.append(heartIcon(), countNode);
    likeButton.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleLike(review, likeButton, countNode);
    });
    footer.append(likeButton);

    if (review.text?.trim()) {
      var writtenButton = element("button", "written-review-button");
      writtenButton.type = "button";
      writtenButton.setAttribute("aria-label", "Review");
      writtenButton.append(svgIcon(REVIEW_LINES_PATH), element("span", "", "Review"));
      writtenButton.addEventListener("click", function (event) {
        event.stopPropagation();
        openReview(review, editable);
      });
      footer.append(writtenButton);
    }

    body.append(footer);
    article.append(body);
    return article;
  }

  function findHomeReview(review) {
    return Array.from(document.querySelectorAll(".recent .cards > article")).find(function (article) {
      var title = article.querySelector(".card-body h3")?.textContent.trim();
      var year = article.querySelector(".card-body .meta")?.textContent.trim();
      return title === review.movie?.title && (!review.movie?.year || year === String(review.movie.year));
    });
  }

  function renderReviews(reviews, isOwn) {
    if (!profileLayer) return;
    var grid = profileLayer.querySelector(".profile-recent-grid");
    grid.replaceChildren();
    if (!reviews.length) {
      var name = profileUser?.displayName || profileUser?.username || "This user";
      grid.append(element(
        "p",
        "profile-reviews-empty",
        isOwn ? "Your recent reviews will appear here." : name + " hasn't posted any reviews yet."
      ));
      return;
    }
    reviews.slice(0, 4).forEach(function (review) {
      if (isOwn) {
        var original = findHomeReview(review);
        if (original) {
          var clone = original.cloneNode(true);
          clone.classList.add("profile-review-clone");
          clone.addEventListener("click", function (event) {
            var target = event.target.closest("button");
            if (!target) return;
            var clonedButtons = Array.from(clone.querySelectorAll("button"));
            var originalButtons = Array.from(original.querySelectorAll("button"));
            var index = clonedButtons.indexOf(target);
            if (index < 0 || !originalButtons[index]) return;
            event.preventDefault();
            closeProfile();
            originalButtons[index].click();
          });
          grid.append(clone);
          return;
        }
      }
      grid.append(createReviewCard(review, isOwn));
    });
  }

  async function loadProfile(username) {
    var token = ++loadToken;
    closePicker();
    setMessage(username ? "Loading @" + username + "’s profile…" : "Loading your profile…", false);
    try {
      var data;
      if (username) {
        data = await graphQL(
          "query ProfilePage($username: String!) { me { id username displayName avatar } user(username: $username) { " +
            profileFields + " } }",
          { username: username }
        );
      } else {
        data = await graphQL("query ProfilePage { me { " + profileFields + " } }");
      }
      if (token !== loadToken || !profileLayer) return;
      viewerUser = data.me;
      var user = username ? data.user : data.me;
      if (!user) {
        ownProfile = false;
        setMessage("That profile could not be found.", true);
        return;
      }
      ownProfile = !!(viewerUser && user.id === viewerUser.id);
      profileLayer.classList.toggle("is-own-profile", ownProfile);
      profileLayer.classList.toggle("is-other-profile", !ownProfile);
      showUser(user, user.profileStats || {}, ownProfile);
      profileLayer.querySelector(".profile-reviews-heading h2").textContent = ownProfile ? "Your recent reviews" : "Recent reviews";
      profileLayer.querySelector(".profile-see-all-footer").hidden = !ownProfile;
      favorites = (user.favoriteFilms || []).filter(function (favorite) {
        return favorite && favorite.movie;
      });
      renderFavorites();
      renderReviews(user.reviews || [], ownProfile);
      setMessage("", false);
    } catch (error) {
      if (token !== loadToken || !profileLayer) return;
      setMessage(
        error.message || (username ? "That profile could not be loaded." : "Your profile could not be loaded."),
        true
      );
    }
  }

  function openProfile(username) {
    var requested = typeof username === "string" ? username.trim().replace(/^@/, "") : "";
    if (profileLayer) closeProfile();
    closeMenu();
    favorites = [];
    profileUser = null;
    viewerUser = null;
    ownProfile = !requested;
    var refs = createProfileLayer();
    if (!requested) renderFavorites();
    loadProfile(requested || null);
    refs.name.focus({ preventScroll: true });
  }

  function addProfileMenuItem(menu) {
    if (!menu || menu.querySelector("[data-profile-menu-item]")) return;
    var settings = Array.from(menu.querySelectorAll('[role="menuitem"]')).find(function (item) {
      return item.textContent.trim() === "Settings";
    });
    if (!settings) return;

    var item = element("div", "profile-menu-profile", "Profile");
    item.setAttribute("role", "menuitem");
    item.setAttribute("tabindex", "-1");
    item.setAttribute("data-profile-menu-item", "");
    item.setAttribute("data-kumo-component", "DropdownMenu");
    item.setAttribute("data-kumo-part", "item");
    item.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      openProfile();
    });
    item.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openProfile();
      }
    });
    settings.before(item);
  }

  function decorateProfileTriggers() {
    document.querySelectorAll(".friends-person-card, .friends-find-row").forEach(function (card) {
      if (card.hasAttribute("data-profile-trigger")) return;
      card.setAttribute("data-profile-trigger", "");
      card.setAttribute("tabindex", "0");
    });
    document.querySelectorAll("[data-profile-username]").forEach(function (node) {
      if (node.hasAttribute("data-profile-trigger") || node.closest(".profile-page-layer")) return;
      node.setAttribute("data-profile-trigger", "");
      if (!node.querySelector("button, a, input, textarea, select")) {
        node.setAttribute("tabindex", "0");
        node.setAttribute("role", "link");
      }
    });
  }

  function usernameFromCard(card) {
    var small = card.querySelector("small");
    return small ? small.textContent.trim().replace(/^@/, "") : "";
  }

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("button, a, input, textarea, select")) return;
    var marked = target.closest("[data-profile-username]");
    if (marked && !marked.closest(".profile-page-layer")) {
      var markedUsername = marked.getAttribute("data-profile-username");
      if (!markedUsername) return;
      event.preventDefault();
      event.stopPropagation();
      openProfile(markedUsername);
      return;
    }
    var card = target.closest(".friends-person-card, .friends-find-row");
    if (!card || card.closest(".profile-page-layer")) return;
    var username = usernameFromCard(card);
    if (!username) return;
    event.preventDefault();
    event.stopPropagation();
    openProfile(username);
  }, true);

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.defaultPrevented) return;
    var target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("button, a, input, textarea, select")) return;
    var marked = target.closest("[data-profile-username]");
    if (marked && !marked.closest(".profile-page-layer") && !event.target.closest("button, a")) {
      event.preventDefault();
      openProfile(marked.getAttribute("data-profile-username"));
      return;
    }
    if (target.matches(".friends-person-card[data-profile-trigger], .friends-find-row[data-profile-trigger]")) {
      var username = usernameFromCard(target);
      if (!username) return;
      event.preventDefault();
      openProfile(username);
    }
  });

  window.openUserProfile = function (username) { openProfile(username || null); };

  var observer = new MutationObserver(function () {
    addProfileMenuItem(document.querySelector(".profile-menu"));
    decorateProfileTriggers();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  addProfileMenuItem(document.querySelector(".profile-menu"));
  decorateProfileTriggers();
})();
