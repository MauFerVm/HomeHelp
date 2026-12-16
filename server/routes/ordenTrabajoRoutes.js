// routes/ordenTrabajoRoutes.js
const express = require('express');
const router = express.Router();
const ordenTrabajoController = require('../controllers/ordenTrabajoController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

router.get('/profesional/:profesionalId', verifyToken, requireRole('profesional', 'admin'), ordenTrabajoController.getOrdenesByProfesional);
router.get('/cliente/:clienteId', verifyToken, requireRole('cliente', 'admin'), ordenTrabajoController.getOrdenesByCliente);
router.get('/:ordenId/historial', verifyToken, ordenTrabajoController.getHistorialOrden);
router.get('/:ordenId', verifyToken, ordenTrabajoController.getOrdenTrabajoById);
router.put('/:ordenId/estado', verifyToken, ordenTrabajoController.actualizarEstadoOrden);
router.put('/:ordenId/reprogramar', verifyToken, requireRole('cliente'), ordenTrabajoController.reprogramarHorarioOrden);
router.put('/:ordenId/cancelar', verifyToken, requireRole('profesional'), ordenTrabajoController.cancelarOrdenProfesional);
router.put('/:ordenId/cancelar-cliente', verifyToken, requireRole('cliente'), ordenTrabajoController.cancelarOrdenCliente);

module.exports = router;


