// routes/estadisticasRoutes.js
const express = require('express');
const router = express.Router();
const estadisticasController = require('../controllers/estadisticasController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

router.get(
    '/comparacion-presupuestos/:profesionalPersonaId',
    verifyToken,
    requireRole('profesional', 'admin'),
    estadisticasController.getComparacionPresupuestos
);

router.get(
    '/calificaciones/:profesionalPersonaId',
    verifyToken,
    requireRole('profesional', 'admin'),
    estadisticasController.getCalificacionesReputacion
);

router.get(
    '/ingresos/:profesionalPersonaId',
    verifyToken,
    requireRole('profesional', 'admin'),
    estadisticasController.getIngresosAcumulados
);

router.get(
    '/gastos/:clientePersonaId',
    verifyToken,
    requireRole('cliente', 'admin'),
    estadisticasController.getGastosCliente
);

router.get(
    '/solicitudes/:clientePersonaId',
    verifyToken,
    requireRole('cliente', 'admin'),
    estadisticasController.getSolicitudesCliente
);

module.exports = router;
