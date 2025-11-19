const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { body, validationResult } = require('express-validator');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Basic Authentication Middleware
const basicAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Basic ')) {
    return res.status(401).json({ error: 'Unauthorized access. Please provide valid credentials.' });
  }

  const base64Credentials = authHeader.split(' ')[1];
  const credentials = Buffer.from(base64Credentials, 'base64').toString('ascii');
  const [username, password] = credentials.split(':');

  if (username !== 'admin' || password !== 'password123') {
    return res.status(401).json({ error: 'Unauthorized access. Please provide valid credentials.' });
  }

  next();
};

// Database setup
const db = new sqlite3.Database('./database.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
    initializeDatabase();
  }
});

function initializeDatabase() {
  // Create tasks table
  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Create audit_logs table
  db.run(`CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    action TEXT NOT NULL,
    taskId INTEGER,
    updatedContent TEXT,
    notes TEXT
  )`);
}

// Validation middleware
const validateTask = [
  body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be 1-100 characters'),
  body('description').trim().isLength({ min: 1, max: 500 }).withMessage('Description must be 1-500 characters'),
];

// Helper function to log audit
function logAudit(action, taskId, updatedContent, notes) {
  const stmt = db.prepare('INSERT INTO audit_logs (action, taskId, updatedContent, notes) VALUES (?, ?, ?, ?)');
  stmt.run(action, taskId, JSON.stringify(updatedContent), notes);
  stmt.finalize();
}

// API Routes
app.get('/api/tasks', basicAuth, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 5;
  const offset = (page - 1) * limit;
  const search = req.query.search || '';

  let query = 'SELECT * FROM tasks WHERE title LIKE ? OR description LIKE ? ORDER BY createdAt DESC LIMIT ? OFFSET ?';
  let params = [`%${search}%`, `%${search}%`, limit, offset];

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as count FROM tasks WHERE title LIKE ? OR description LIKE ?';
    db.get(countQuery, [`%${search}%`, `%${search}%`], (err, countRow) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({
        tasks: rows,
        pagination: {
          page,
          limit,
          total: countRow.count,
          pages: Math.ceil(countRow.count / limit)
        }
      });
    });
  });
});

app.post('/api/tasks', basicAuth, validateTask, (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { title, description } = req.body;

  const stmt = db.prepare('INSERT INTO tasks (title, description) VALUES (?, ?)');
  stmt.run(title, description, function(err) {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    const newTask = {
      id: this.lastID,
      title,
      description,
      createdAt: new Date().toISOString()
    };

    logAudit('CREATE', this.lastID, { title, description }, 'Task created');

    res.status(201).json(newTask);
  });
  stmt.finalize();
});

app.put('/api/tasks/:id', basicAuth, validateTask, (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { title, description } = req.body;

  // Get current task
  db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, currentTask) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!currentTask) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const stmt = db.prepare('UPDATE tasks SET title = ?, description = ? WHERE id = ?');
    stmt.run(title, description, id, function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      const updatedContent = {};
      if (currentTask.title !== title) updatedContent.title = title;
      if (currentTask.description !== description) updatedContent.description = description;

      logAudit('UPDATE', id, updatedContent, 'Task updated');

      res.json({
        id: parseInt(id),
        title,
        description,
        createdAt: currentTask.createdAt
      });
    });
    stmt.finalize();
  });
});

app.delete('/api/tasks/:id', basicAuth, (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, task) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const stmt = db.prepare('DELETE FROM tasks WHERE id = ?');
    stmt.run(id, function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      logAudit('DELETE', id, {}, 'Task deleted');

      res.json({ message: 'Task deleted successfully' });
    });
    stmt.finalize();
  });
});

app.get('/api/logs', basicAuth, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 10; // For logs, maybe more per page
  const offset = (page - 1) * limit;

  db.all('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT ? OFFSET ?', [limit, offset], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Get total count
    db.get('SELECT COUNT(*) as count FROM audit_logs', (err, countRow) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      res.json({
        logs: rows,
        pagination: {
          page,
          limit,
          total: countRow.count,
          pages: Math.ceil(countRow.count / limit)
        }
      });
    });
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed.');
    }
    process.exit(0);
  });
});