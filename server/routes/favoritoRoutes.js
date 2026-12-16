const express = require('express');
const router = express.Router();
const favoritoController = require('../controllers/favoritoController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

router.post('/', verifyToken, requireRole('cliente'), favoritoController.crearFavorito);
router.get('/cliente/:cliente_persona_id', verifyToken, requireRole('cliente', 'admin'), favoritoController.getFavoritosByCliente);

module.exports = router;
