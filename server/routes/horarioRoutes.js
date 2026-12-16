// routes/horarioRoutes.js
const express = require('express');
const router = express.Router();
const horarioController = require('../controllers/horarioController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

/**
 * @route GET /api/horarios/profesional/:profesionalId/disponibles
 * @desc Obtener horarios disponibles de un profesional para una semana
 * @access Private
 */
router.get('/profesional/:profesionalId/disponibles', verifyToken, horarioController.getHorariosDisponibles);

/**
 * @route POST /api/horarios/presupuesto/:presupuestoId/confirmar
 * @desc Confirmar horario seleccionado para un presupuesto
 * @access Private (solo cliente dueño de la solicitud)
 */
router.post('/presupuesto/:presupuestoId/confirmar', verifyToken, requireRole('cliente'), horarioController.confirmarHorario);

/**
 * @route GET /api/horarios/profesional/:profesionalId/configuracion
 * @desc Obtener configuración de horarios de un profesional
 * @access Private
 */
router.get('/profesional/:profesionalId/configuracion', verifyToken, horarioController.getConfiguracionHorarios);

module.exports = router;


