CREATE TABLE profile_favorite_films (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 3),
  movie_id TEXT NOT NULL REFERENCES movies(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, slot),
  UNIQUE (user_id, movie_id)
);
