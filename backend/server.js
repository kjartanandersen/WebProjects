import Database from 'better-sqlite3';
import express from 'express';
import cors from 'cors';

// helper: robust timestamp conversion
function toEpochMs(createdAt) {
  // if you store INTEGER epoch ms in sqlite, this will just work
  if (typeof createdAt === "number") return createdAt;

  // if you store TEXT like ISO string, convert it
  if (typeof createdAt === "string") {
    const t = Date.parse(createdAt);
    return Number.isFinite(t) ? t : Date.now();
  }

  return Date.now();
}



const app = express();

const hostname = '127.0.0.1';
const port = 3000;

// CORS options to allow requests from the frontend's origin
const corsOptions = {
  origin: 'http://localhost:5173', // Match frontend's address
  methods: ['GET', 'POST', 'PUT', 'DELETE'], // Specify allowed methods
  allowedHeaders: ['Content-Type', 'Authorization'] // Specify allowed headers
};

app.use(express.json());
app.use(cors(corsOptions));


const db = new Database('db/todo.db', { verbose: console.log });
db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 10000');
db.pragma('foreign_keys = on');


const cardsStmt = `

  SELECT
      col.id AS column_id,
      col.title AS column_title,
      card.id AS card_id,
      card.task as task,
      card.description as description,
      card.created_at as created_at
    FROM "Column" col
    LEFT JOIN card ON card.column_id = col.id
    ORDER BY col.id, card.created_at ASC

`;


/***********************************
 *                                 *
 *        REST Operations          *
 *                                 *
 ***********************************/

app.get('/api/cards', (req, res) => {

  try {
    const stmt = db.prepare(cardsStmt).all();


    const colStmt = db.prepare('SELECT ID FROM Column').all().map(row => row.ID);


    const columns = {};
    const cards = {};

    for (const r of stmt) {
      if (!columns[r.column_id]) {
        columns[r.column_id] = {
          id: r.column_id,
          title: r.column_title,
          cardIds: [],
        };
      }

      // LEFT JOIN: card may be null for empty columns
      if (r.card_id) {
        cards[r.card_id] = {
          id: r.card_id,
          task: r.task,
          description: r.description ?? "",
          createdAt: toEpochMs(r.created_at),
        };
        columns[r.column_id].cardIds.push(r.card_id);
      }
  }

    
    
    res.status(200).json({columns, cards});

  } catch (error) {
    res.status(500).json({"error": error});
  }

  

});

app.post('/api/cards', (req, res) => {
  const card = {
    id: req.body.id,
    task: req.body.task,
    description: req.body.description,
    columnName: req.body.columnName
  };


  try {
    const stmt = db.prepare('INSERT INTO Card (ID, TASK, DESCRIPTION, COLUMN_ID, CREATED_AT) VALUES (?, ?, ?,?, CURRENT_TIMESTAMP)');
    const info = stmt.run(card.id, card.task, card.description, card.columnName);

    res.status(201).json(card);
  } catch (error) {
    
    res.status(500).json({"error": error});
  }
  
});

const deleteCardStmt = `DELETE FROM Card WHERE ID = ?`;

app.delete('/api/cards/:id', (req, res) => {
  try {
    const cardId = req.params.id;
    const info = db.prepare(deleteCardStmt).run(cardId);

    res.status(200).json({"status": "Deleted Successfully!"});
    
  } catch (error) {
    res.status(500).json({"error": error});
  }


}); 

const updateCardStmt = `UPDATE Card SET COLUMN_ID = ? WHERE ID = ?`;

app.put('/api/cards/:id', (req, res) => {

  const cardId = req.params.id;
  const updatedData = req.body;

  try {
    
    const info = db.prepare(updateCardStmt).run(updatedData.columnId, cardId);

    res.status(200).json(updatedData);

  } catch (error) {
    
    console.error(error);
    res.status(500).json({"message": error});
  }

});

/***********************************
 *                                 *
 *  Listen and shutdown functions  *
 *                                 *
 ***********************************/

var server = app.listen(port, hostname, () => {
  console.log(`Listening on PORT: ${port} with HOSTNAME: ${hostname}`);
});

const shutdown = () => {
  console.log('Received shutdown signal!');

  console.log('Closing DB Connection');
  db.close();

  server.close((error) => {
    console.log('Closing Server!');

    
    process.exit(error ? 1 : 0);

});  
}


process.on('SIGINT',  shutdown);
process.on('SIGTERM', shutdown);
