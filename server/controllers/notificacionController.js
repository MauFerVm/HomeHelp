// controllers/notificacionController.js
const Notificacion = require('../models/notificacionModel');

const getByUsuario = async (req, res) => {
  try {
    const { usuario_id } = req.params;
    if (req.user.rol !== 'admin' && Number(usuario_id) !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para ver las notificaciones de otro usuario'
      });
    }
    const data = await Notificacion.getByUsuario(usuario_id);
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error getByUsuario:', error);
    res.status(500).json({ success: false, message: 'Error interno', error: error.message });
  }
};

const marcarLeido = async (req, res) => {
  try {
    const { id } = req.params;
    const noti = await Notificacion.getByid(id);
    if (!noti) {
      return res.status(404).json({ success: false, message: 'Notificación no encontrada' });
    }
    if (req.user.rol !== 'admin' && Number(noti.usuario_id) !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para modificar notificaciones de otro usuario'
      });
    }
    const ok = await Notificacion.marcarLeida(id, req.user.rol === 'admin' ? null : req.user.id);
    res.json({ success: ok });
  } catch (error) {
    console.error('Error marcarLeido:', error);
    res.status(500).json({ success: false, message: 'Error interno', error: error.message });
  }
};

const marcarTodas = async (req, res) => {
  try {
    const { usuario_id } = req.params;
    if (req.user.rol !== 'admin' && Number(usuario_id) !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para modificar notificaciones de otro usuario'
      });
    }
    const ok = await Notificacion.marcarTodasLeidas(usuario_id);
    res.json({ success: ok });
  } catch (error) {
    console.error('Error marcarTodas:', error);
    res.status(500).json({ success: false, message: 'Error interno', error: error.message });
  }
};

module.exports = { getByUsuario, marcarLeido, marcarTodas };


