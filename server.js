'use strict';

const express = require('express');
const { greet, add } = require('./index');
const { version } = require('./package.json');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.json({
    message: greet(req.query.name),
    version,
    env: process.env.NODE_ENV || 'development',
  });
});

app.get('/add', (req, res) => {
  try {
    res.json({ result: add(Number(req.query.a), Number(req.query.b)) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

if (require.main === module) {
  app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
}

module.exports = app;
