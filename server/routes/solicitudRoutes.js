// routes/solicitudRoutes.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const solicitudController = require('../controllers/solicitudController');

// Configurar multer para subida de archivos
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '..', 'public', 'uploads', 'solicitudes');
    // Crear directorio si no existe
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    // Generar nombre único para el archivo
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'solicitud-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB máximo
  },
  fileFilter: function (req, file, cb) {
    // Solo permitir imágenes
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos de imagen'), false);
    }
  }
});

const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

/**
 * @route GET /api/solicitudes/tipos-trabajo
 * @desc Obtiene los tipos de trabajo disponibles
 * @access Private
 */
router.get('/tipos-trabajo', verifyToken, solicitudController.getTiposTrabajo);

/**
 * @route GET /api/solicitudes/prioridades
 * @desc Obtiene los valores posibles del enum de prioridad
 * @access Private
 */
router.get('/prioridades', verifyToken, solicitudController.getPrioridades);

/**
 * @route GET /api/solicitudes/estados
 * @desc Obtiene los estados de solicitud disponibles
 * @access Private
 */
router.get('/estados', verifyToken, solicitudController.getEstadosSolicitud);

/**
 * @route POST /api/solicitudes
 * @desc Crea una nueva solicitud de servicio
 * @access Private (solo cliente)
 */
router.post('/', verifyToken, requireRole('cliente'), upload.single('foto'), solicitudController.crearSolicitud);

/**
 * @route GET /api/solicitudes/cliente/:clienteId
 * @desc Obtiene todas las solicitudes de un cliente específico
 * @access Private (cliente dueño o admin)
 */
router.get('/cliente/:clienteId', verifyToken, requireRole('cliente', 'admin'), solicitudController.getSolicitudesByCliente);

/**
 * @route GET /api/solicitudes/disponibles/:usuario_id
 * @desc Obtiene solicitudes disponibles para un profesional específico
 * @access Private (profesional o admin)
 */
router.get('/disponibles/:usuario_id', verifyToken, requireRole('profesional', 'admin'), solicitudController.getSolicitudesDisponibles);

/**
 * @route GET /api/solicitudes/:id
 * @desc Obtiene una solicitud específica con su historial
 * @access Private
 */
router.get('/:id', verifyToken, solicitudController.getSolicitudById);

/**
 * @route GET /api/solicitudes
 * @desc Obtiene todas las solicitudes (para administradores)
 * @access Private (solo admin)
 */
router.get('/', verifyToken, requireRole('admin'), solicitudController.getAllSolicitudes);

module.exports = router;
