// src/app.js
const express = require('express');
const dotEnv = require('dotenv');
const app = express();
dotEnv.config();
const indexRoutes = require('./routes/index');

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

global.app = express();

// Routes
app.use("/", indexRoutes);

module.exports = app;