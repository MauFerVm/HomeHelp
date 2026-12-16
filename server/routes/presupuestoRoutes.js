// routes/presupuestoRoutes.js
const express = require('express');
const router = express.Router();
const presupuestoController = require('../controllers/presupuestoController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

/**
 * @route POST /api/presupuestos
 * @desc Crear un nuevo presupuesto
 * @access Private (solo profesional)
 */
router.post('/', verifyToken, requireRole('profesional'), presupuestoController.crearPresupuesto);

/**
 * @route GET /api/presupuestos/solicitud/:solicitudId
 * @desc Obtener presupuestos por solicitud
 * @access Private (cliente dueño de la solicitud o admin)
 */
router.get('/solicitud/:solicitudId', verifyToken, requireRole('cliente', 'admin'), presupuestoController.getPresupuestosBySolicitud);

/**
 * @route GET /api/presupuestos/profesional/:profesionalId
 * @desc Obtener presupuestos por profesional
 * @access Private (profesional dueño o admin)
 */
router.get('/profesional/:profesionalId', verifyToken, requireRole('profesional', 'admin'), presupuestoController.getPresupuestosByProfesional);

/**
 * @route PUT /api/presupuestos/:presupuestoId/estado
 * @desc Actualizar estado de presupuesto
 * @access Private (cliente dueño de la solicitud o admin)
 */
router.put('/:presupuestoId/estado', verifyToken, requireRole('cliente', 'admin'), presupuestoController.actualizarEstadoPresupuesto);

/**
 * @route GET /api/presupuestos/verificar/:solicitudId/:profesionalId
 * @desc Verificar si un profesional ya presupuestó una solicitud específica
 * @access Private (profesional o admin)
 */
router.get('/verificar/:solicitudId/:profesionalId', verifyToken, requireRole('profesional', 'admin'), presupuestoController.verificarPresupuestoExistente);

module.exports = router;
