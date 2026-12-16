// controllers/calificacionesController.js
const calificacionesModel = require('../models/calificacionesModel');
const ordenTrabajoModel = require('../models/ordenTrabajoModel');
const Notificacion = require('../models/notificacionModel');
const db = require('../config/db');

/**
 * Crear una nueva calificación
 */
const crearCalificacion = async (req, res) => {
    try {
        const {
            solicitud_id,
            calificador_persona_id: bodyCalificadorId,
            calificado_persona_id,
            puntuacion,
            comentario
        } = req.body;

        if (
            req.user.rol !== 'admin' &&
            bodyCalificadorId !== undefined &&
            bodyCalificadorId !== '' &&
            Number(bodyCalificadorId) !== Number(req.user.personaId)
        ) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para calificar en nombre de otra persona'
            });
        }

        const calificador_persona_id = Number(req.user.personaId);

        // Validaciones
        if (!solicitud_id || !calificador_persona_id || !calificado_persona_id || !puntuacion) {
            return res.status(400).json({
                success: false,
                message: 'Faltan campos requeridos: solicitud_id, calificador_persona_id, calificado_persona_id, puntuacion'
            });
        }

        if (puntuacion < 1 || puntuacion > 5) {
            return res.status(400).json({
                success: false,
                message: 'La puntuación debe estar entre 1 y 5'
            });
        }

        if (Number(calificador_persona_id) === Number(calificado_persona_id)) {
            return res.status(400).json({
                success: false,
                message: 'No puedes calificarte a ti mismo'
            });
        }

        // Validar que el calificador y el calificado formen parte de la orden asociada a la solicitud
        const orden = await ordenTrabajoModel.getOrdenActivaBySolicitud(solicitud_id);
        if (!orden) {
            return res.status(404).json({
                success: false,
                message: 'No existe una orden de trabajo activa para esta solicitud'
            });
        }

        const parValido =
            (Number(calificador_persona_id) === Number(orden.cliente_persona_id) &&
             Number(calificado_persona_id) === Number(orden.profesional_id)) ||
            (Number(calificador_persona_id) === Number(orden.profesional_id) &&
             Number(calificado_persona_id) === Number(orden.cliente_persona_id));

        if (!parValido) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para emitir una calificación en esta solicitud'
            });
        }

        // Verificar si ya existe una calificación
        const existe = await calificacionesModel.existeCalificacion(
            solicitud_id,
            calificador_persona_id,
            calificado_persona_id
        );

        if (existe) {
            return res.status(400).json({
                success: false,
                message: 'Ya has calificado a esta persona para esta solicitud'
            });
        }

        // Crear la calificación
        const calificacionId = await calificacionesModel.crearCalificacion({
            solicitud_id,
            calificador_persona_id,
            calificado_persona_id,
            puntuacion,
            comentario: comentario || null,
            activo: 1
        });

        if (orden && orden.estado === 'completado') {
            const clienteCalifico = await calificacionesModel.existeCalificacion(
                solicitud_id,
                orden.cliente_persona_id,
                orden.profesional_id
            );
            const profesionalCalifico = await calificacionesModel.existeCalificacion(
                solicitud_id,
                orden.profesional_id,
                orden.cliente_persona_id
            );

            if (clienteCalifico && profesionalCalifico) {
                await ordenTrabajoModel.actualizarEstadoOrden(orden.id, 'calificada');
                await ordenTrabajoModel.crearHistorialOrden(
                    orden.id,
                    'completado',
                    'calificada',
                    'Ambas partes calificaron el servicio'
                );

                const [estadoCerrada] = await db.execute(
                    'SELECT id FROM estado_sol_servicio WHERE nombre = ? LIMIT 1',
                    ['cerrada']
                );
                if (estadoCerrada.length > 0) {
                    const [solicitudActual] = await db.execute(
                        'SELECT estado_id FROM solicitud_servicio WHERE id = ? LIMIT 1',
                        [solicitud_id]
                    );
                    if (solicitudActual.length > 0 && Number(solicitudActual[0].estado_id) !== Number(estadoCerrada[0].id)) {
                        await db.execute(
                            `INSERT INTO historial_servicio
                             (solicitud_id, fecha_creacion, fecha_vencimiento, estado_id, notas)
                             VALUES (?, NOW(), NULL, ?, ?)`,
                            [solicitud_id, estadoCerrada[0].id, 'Ambas partes calificaron. La solicitud quedó cerrada']
                        );
                        await db.execute(
                            'UPDATE solicitud_servicio SET estado_id = ? WHERE id = ?',
                            [estadoCerrada[0].id, solicitud_id]
                        );
                    }
                }
            }
        }

        try {
            const [datosNotificacion] = await db.execute(
                `SELECT
                    ss.titulo AS titulo_solicitud,
                    calificador.nombre_apellido AS calificador_nombre,
                    calificado.usuario_id AS calificado_usuario_id,
                    u.rol AS calificado_rol
                 FROM solicitud_servicio ss
                 JOIN persona calificador ON calificador.id = ?
                 JOIN persona calificado ON calificado.id = ?
                 LEFT JOIN usuario u ON u.id = calificado.usuario_id
                 WHERE ss.id = ?`,
                [calificador_persona_id, calificado_persona_id, solicitud_id]
            );

            if (datosNotificacion.length > 0 && datosNotificacion[0].calificado_usuario_id) {
                const { titulo_solicitud, calificador_nombre, calificado_usuario_id, calificado_rol } = datosNotificacion[0];
                const faltaCalificar = !(await calificacionesModel.existeCalificacion(
                    solicitud_id,
                    calificado_persona_id,
                    calificador_persona_id
                ));
                const mensaje = faltaCalificar
                    ? `${calificador_nombre} te calificó el servicio "${titulo_solicitud}". Todavía te falta dejar tu calificación.`
                    : `${calificador_nombre} te calificó el servicio "${titulo_solicitud}".`;

                await Notificacion.crear({
                    usuario_id: calificado_usuario_id,
                    tipo_notificacion: 'sistema',
                    referencia_id: solicitud_id,
                    mensaje,
                    presentacion: {
                        asunto: `${calificador_nombre} te calificó "${titulo_solicitud}"`,
                        titulo: 'Recibiste una calificación',
                        introduccion: mensaje,
                        detalles: [
                            { etiqueta: 'Quién calificó', valor: calificador_nombre },
                            { etiqueta: 'Servicio', valor: titulo_solicitud },
                            { etiqueta: 'Puntaje', valor: `${puntuacion} de 5` }
                        ],
                        nota: faltaCalificar ? 'Todavía podés dejar tu calificación desde HomeHelp.' : '',
                        botonTexto: 'Ver calificación',
                        seccion: calificado_rol === 'profesional' ? 'trabajos-asignados' : 'mis-servicios'
                    }
                });
            }
        } catch (notiError) {
            console.error('Error al notificar la calificación:', notiError);
        }

        res.status(201).json({
            success: true,
            message: 'Calificación creada exitosamente',
            data: { id: calificacionId }
        });

    } catch (error) {
        console.error('Error al crear calificación:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Verificar si existe una calificación
 */
const verificarCalificacion = async (req, res) => {
    try {
        const { solicitud_id, calificador_persona_id, calificado_persona_id } = req.query;

        if (!solicitud_id || !calificador_persona_id || !calificado_persona_id) {
            return res.status(400).json({
                success: false,
                message: 'Faltan parámetros requeridos'
            });
        }

        if (req.user.rol !== 'admin' && Number(calificador_persona_id) !== Number(req.user.personaId)) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para verificar calificaciones de otro usuario'
            });
        }

        const existe = await calificacionesModel.existeCalificacion(
            solicitud_id,
            calificador_persona_id,
            calificado_persona_id
        );

        res.json({
            success: true,
            data: { existe }
        });

    } catch (error) {
        console.error('Error al verificar calificación:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Obtener calificaciones por solicitud
 */
const getCalificacionesBySolicitud = async (req, res) => {
    try {
        const { solicitud_id } = req.params;

        const calificaciones = await calificacionesModel.getCalificacionesBySolicitud(solicitud_id);

        res.json({
            success: true,
            data: calificaciones
        });

    } catch (error) {
        console.error('Error al obtener calificaciones:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Obtener calificaciones por persona
 */
const getCalificacionesByPersona = async (req, res) => {
    try {
        const { persona_id } = req.params;

        const calificaciones = await calificacionesModel.getCalificacionesByPersona(persona_id);

        res.json({
            success: true,
            data: calificaciones
        });

    } catch (error) {
        console.error('Error al obtener calificaciones:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Obtener los 5 profesionales destacados ordenados por calificación.
 * Acepta ?tipo_profesional_id para filtrar por categoría.
 */
const getProfesionalesDestacados = async (req, res) => {
    try {
        const rawId = req.query.tipo_profesional_id;
        let tipoProfesionalId = null;

        if (rawId !== undefined && rawId !== '') {
            tipoProfesionalId = Number(rawId);
            if (!Number.isInteger(tipoProfesionalId) || tipoProfesionalId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'tipo_profesional_id inválido'
                });
            }
        }

        const profesionales = await calificacionesModel.getProfesionalesDestacados(tipoProfesionalId);

        res.json({
            success: true,
            data: profesionales
        });
    } catch (error) {
        console.error('Error al obtener profesionales destacados:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

module.exports = {
    crearCalificacion,
    verificarCalificacion,
    getCalificacionesBySolicitud,
    getCalificacionesByPersona,
    getProfesionalesDestacados
};

