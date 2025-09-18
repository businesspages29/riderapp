const express = require('express');
const routes = express.Router();
const authController = require('../controllers/auth.controller');

routes.get('/', (req, res) => {
  res.json({ message: 'Learning Node JS' });
});

routes.post('/register', authController.register);
routes.post('/request-ride', authController.requestRide);

module.exports = routes;