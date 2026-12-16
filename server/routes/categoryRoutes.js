// routes/categoryRoutes.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const router = express.Router();
const {
  getActiveCategories,
  getAllCategories,
  getGestion,
  crearCategoria,
  modificarCategoria,
  cambiarEstadoCategoria
} = require('../controllers/categoryController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '..', 'public', 'uploads', 'categorias');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `categoria-${unique}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos de imagen'));
    }
  }
});

const subirImagen = (req, res, next) => {
  upload.single('imagen')(req, res, (error) => {
    if (!error) return next();
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'La imagen no puede superar los 5 MB'
      : (error.message || 'No se pudo subir la imagen');
    res.status(400).json({ success: false, message });
  });
};

// Público: catálogo de categorías activas para Inicio
router.get('/active', getActiveCategories);

// Privado (solo Administrador): verifyToken y requireRole antes de Multer
router.get('/gestion', verifyToken, requireRole('admin'), getGestion);
router.get('/', verifyToken, requireRole('admin'), getAllCategories);
router.post('/', verifyToken, requireRole('admin'), subirImagen, crearCategoria);
router.put('/:id', verifyToken, requireRole('admin'), subirImagen, modificarCategoria);
router.patch('/:id/estado', verifyToken, requireRole('admin'), cambiarEstadoCategoria);

module.exports = router;
