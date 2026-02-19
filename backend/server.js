const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// Connect to SQLite database file
const db = new sqlite3.Database("./clients.db");

// Create table if it doesn't exist
db.run(`
  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    age INTEGER,
    car TEXT,
    lastService TEXT,
    lat REAL,
    lng REAL
  )
`);

// API route: get all clients
app.get("/clients", (req, res) => {
  db.all("SELECT * FROM clients", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// API route: add a client
app.post("/clients", (req, res) => {
  const { name, age, car, lastService, lat, lng } = req.body;

  db.run(
    `INSERT INTO clients (name, age, car, lastService, lat, lng)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name, age, car, lastService, lat, lng],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      res.json({ id: this.lastID });
    }
  );
});

app.listen(3001, () => {
  console.log("Backend running on http://localhost:3001");
});