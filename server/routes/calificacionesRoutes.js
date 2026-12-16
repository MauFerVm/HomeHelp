// routes/calificacionesRoutes.js
const express = require('express');
const router = express.Router();
const calificacionesController = require('../controllers/calificacionesController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

// Público: profesionales destacados para el Inicio
router.get('/destacados', calificacionesController.getProfesionalesDestacados);

// Privado: requiere usuario autenticado
router.post('/', verifyToken, requireRole('cliente', 'profesional'), calificacionesController.crearCalificacion);
router.get('/verificar', verifyToken, calificacionesController.verificarCalificacion);
router.get('/solicitud/:solicitud_id', verifyToken, calificacionesController.getCalificacionesBySolicitud);
// Accesible por cualquier usuario autenticado (ej. cliente consultando calificaciones de profesionales)
router.get('/persona/:persona_id', verifyToken, calificacionesController.getCalificacionesByPersona);

module.exports = router;

