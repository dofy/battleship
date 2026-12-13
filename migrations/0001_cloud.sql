CREATE TABLE rooms (id TEXT PRIMARY KEY, host TEXT NOT NULL, public INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE seats (player TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE);
CREATE INDEX seats_by_room ON seats(room);
CREATE INDEX public_rooms ON rooms(public,created);
CREATE TABLE results (game TEXT NOT NULL, subject TEXT NOT NULL, won INTEGER NOT NULL, PRIMARY KEY(subject,game));
CREATE TABLE sessions (digest TEXT PRIMARY KEY, subject TEXT NOT NULL, name TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE logins (digest TEXT PRIMARY KEY, state TEXT NOT NULL, verifier TEXT NOT NULL, nonce TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX login_expiry ON logins(expires);
