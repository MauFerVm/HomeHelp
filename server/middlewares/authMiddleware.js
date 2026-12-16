// server/middlewares/authMiddleware.js
const jwt = require('jsonwebtoken');
const db = require('../config/db');

/**
 * Obtiene el secreto JWT desde las variables de entorno.
 * Lanza un error explícito si no está definido (nunca usa un secreto hardcodeado).
 */
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || String(secret).trim() === '') {
    throw new Error(
      'Configuración crítica faltante: debe definir JWT_SECRET en las variables de entorno del servidor (server/.env).'
    );
  }
  return secret;
};

/**
 * Obtiene el tiempo de expiración del JWT (por defecto 8h).
 */
const getJwtExpiresIn = () => {
  const expires = process.env.JWT_EXPIRES_IN;
  return expires && String(expires).trim() !== '' ? String(expires).trim() : '8h';
};

/**
 * Firma un token JWT con el payload mínimo de sesión.
 */
const signUserToken = ({ id, rol, personaId = null }) => {
  return jwt.sign(
    {
      id: Number(id),
      rol,
      personaId: personaId != null ? Number(personaId) : null
    },
    getJwtSecret(),
    { expiresIn: getJwtExpiresIn() }
  );
};

/**
 * Middleware verifyToken:
 * - Lee Authorization: Bearer <token>
 * - Verifica firma y expiración del JWT
 * - Verifica en BD que el usuario exista y siga activo
 * - Adjunta { id, rol, personaId } en req.user
 */
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'No autenticado: token no proporcionado'
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No autenticado: formato de token inválido'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch (jwtError) {
      const msg = jwtError.name === 'TokenExpiredError'
        ? 'La sesión ha expirado. Iniciá sesión nuevamente.'
        : 'Token inválido o corrupto';
      return res.status(401).json({
        success: false,
        message: msg
      });
    }

    if (!decoded || !decoded.id) {
      return res.status(401).json({
        success: false,
        message: 'Payload de token inválido'
      });
    }

    // Verificar en BD que el usuario exista, siga activo y obtener su rol/persona_id actualizados
    const [rows] = await db.query(
      `SELECT u.id, u.rol, u.activo, p.id AS persona_id
       FROM usuario u
       LEFT JOIN persona p ON u.id = p.usuario_id
       WHERE u.id = ?
       LIMIT 1`,
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    const userRow = rows[0];
    if (Number(userRow.activo) !== 1) {
      return res.status(401).json({
        success: false,
        message: 'La cuenta se encuentra inactiva'
      });
    }

    req.user = {
      id: Number(userRow.id),
      rol: userRow.rol,
      personaId: userRow.persona_id != null ? Number(userRow.persona_id) : null
    };

    return next();
  } catch (error) {
    console.error('Error en verifyToken:', error);
    return res.status(500).json({
      success: false,
      message: 'Error interno al verificar autenticación'
    });
  }
};

/**
 * Middleware requireRole(...rolesPermitidos):
 * Verifica que req.user.rol pertenezca a los roles autorizados.
 */
const requireRole = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'No autenticado'
      });
    }

    if (!rolesPermitidos.includes(req.user.rol)) {
      return res.status(403).json({
        success: false,
        message: 'Acceso denegado: no tienes permisos para este recurso'
      });
    }

    return next();
  };
};

module.exports = {
  getJwtSecret,
  getJwtExpiresIn,
  signUserToken,
  verifyToken,
  requireRole
};
