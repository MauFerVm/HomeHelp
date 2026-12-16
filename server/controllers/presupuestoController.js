// controllers/presupuestoController.js
const db = require('../config/db');
const Notificacion = require('../models/notificacionModel');

/**
 * Crear un nuevo presupuesto
 */
const crearPresupuesto = async (req, res) => {
    try {
        const { solicitud_id, profesional_persona_id, monto, descripcion, duracion, estado = 'enviado' } = req.body;

        // Anti-IDOR: el profesional autenticado no puede enviar presupuestos en nombre de otro
        if (
            req.user.rol !== 'admin' &&
            profesional_persona_id !== undefined &&
            profesional_persona_id !== '' &&
            Number(profesional_persona_id) !== Number(req.user.id) &&
            Number(profesional_persona_id) !== Number(req.user.personaId)
        ) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para enviar presupuestos en nombre de otro profesional'
            });
        }

        const targetUsuarioId = req.user.id;

        // Validaciones
        if (!solicitud_id || !targetUsuarioId || !monto || !descripcion || duracion === undefined || duracion === null || duracion === '') {
            return res.status(400).json({
                success: false,
                message: 'Todos los campos son obligatorios'
            });
        }

        if (monto <= 0) {
            return res.status(400).json({
                success: false,
                message: 'El monto debe ser mayor a 0'
            });
        }

        const duracionMinutos = Number(duracion);
        if (!Number.isInteger(duracionMinutos) || duracionMinutos < 30 || duracionMinutos % 30 !== 0) {
            return res.status(400).json({
                success: false,
                message: 'La duración debe ser de al menos 30 minutos, en intervalos de 30 minutos'
            });
        }

        // Verificar que la solicitud existe
        const solicitudQuery = 'SELECT id FROM solicitud_servicio WHERE id = ?';
        const [solicitudRows] = await db.execute(solicitudQuery, [solicitud_id]);
        
        if (solicitudRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'La solicitud no existe'
            });
        }

        // Verificar que el profesional autenticado existe en BD
        const profesionalQuery = `
            SELECT p.id 
            FROM profesional p 
            JOIN persona per ON p.id = per.id 
            WHERE per.usuario_id = ?
        `;
        const [profesionalRows] = await db.execute(profesionalQuery, [targetUsuarioId]);
        
        if (profesionalRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'El profesional no existe'
            });
        }

        const personaId = profesionalRows[0].id;

        // Verificar que no existe ya un presupuesto del mismo profesional para la misma solicitud
        const presupuestoExistenteQuery = `
            SELECT id FROM presupuesto 
            WHERE solicitud_id = ? AND profesional_persona_id = ?
        `;
        const [presupuestoExistenteRows] = await db.execute(presupuestoExistenteQuery, [solicitud_id, personaId]);
        
        if (presupuestoExistenteRows.length > 0) {
            return res.status(409).json({
                success: false,
                message: 'Ya has enviado un presupuesto para esta solicitud'
            });
        }

        // Insertar el presupuesto
        const insertQuery = `
            INSERT INTO presupuesto (solicitud_id, profesional_persona_id, monto, descripcion, duracion, estado, creado_en)
            VALUES (?, ?, ?, ?, ?, ?, NOW())
        `;
        
        const [result] = await db.execute(insertQuery, [
            solicitud_id,
            personaId,
            monto,
            descripcion,
            duracionMinutos,
            estado
        ]);

        try {
            const [datosNotificacion] = await db.execute(
                `SELECT
                    prof.nombre_apellido AS profesional_nombre,
                    ss.titulo AS titulo_solicitud,
                    cliente.usuario_id AS cliente_usuario_id
                 FROM solicitud_servicio ss
                 JOIN persona cliente ON ss.cliente_persona_id = cliente.id
                 JOIN persona prof ON prof.id = ?
                 WHERE ss.id = ?`,
                [personaId, solicitud_id]
            );

            if (datosNotificacion.length > 0 && datosNotificacion[0].cliente_usuario_id) {
                const { profesional_nombre, titulo_solicitud, cliente_usuario_id } = datosNotificacion[0];
                const montoVisible = Number.isFinite(Number(monto))
                    ? `$ ${Math.round(Number(monto)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`
                    : String(monto);
                const horasDuracion = Math.floor(duracionMinutos / 60);
                const minutosDuracion = duracionMinutos % 60;
                const duracionVisible = `${String(horasDuracion).padStart(2, '0')}:${String(minutosDuracion).padStart(2, '0')}`;

                await Notificacion.crear({
                    usuario_id: cliente_usuario_id,
                    tipo_notificacion: 'oferta',
                    referencia_id: solicitud_id,
                    mensaje: `${profesional_nombre} envió un presupuesto para "${titulo_solicitud}"`,
                    presentacion: {
                        asunto: `${profesional_nombre} te envió un presupuesto`,
                        titulo: 'Tenés un presupuesto nuevo',
                        introduccion: `${profesional_nombre} te envió un presupuesto para "${titulo_solicitud}".`,
                        detalles: [
                            { etiqueta: 'Profesional', valor: profesional_nombre },
                            { etiqueta: 'Trabajo', valor: titulo_solicitud },
                            { etiqueta: 'Monto', valor: montoVisible },
                            { etiqueta: 'Duración', valor: duracionVisible }
                        ],
                        botonTexto: 'Ver presupuesto',
                        seccion: 'mis-presupuestos'
                    }
                });
            }
        } catch (notiError) {
            console.error('Error al notificar el presupuesto al cliente:', notiError);
        }

        res.status(201).json({
            success: true,
            message: 'Presupuesto enviado exitosamente',
            data: {
                id: result.insertId,
                solicitud_id,
                profesional_persona_id: personaId,
                monto,
                descripcion,
                duracion,
                estado,
                creado_en: new Date()
            }
        });

    } catch (error) {
        console.error('Error al crear presupuesto:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Obtener presupuestos por solicitud
 */
const getPresupuestosBySolicitud = async (req, res) => {
    try {
        const { solicitudId } = req.params;

        // Anti-IDOR: validar que la solicitud pertenezca al cliente autenticado (salvo admin)
        const [solRows] = await db.execute(
            'SELECT cliente_persona_id FROM solicitud_servicio WHERE id = ? LIMIT 1',
            [solicitudId]
        );
        if (solRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Solicitud no encontrada'
            });
        }
        if (req.user.rol !== 'admin' && Number(solRows[0].cliente_persona_id) !== Number(req.user.personaId)) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para ver los presupuestos de esta solicitud'
            });
        }

        const query = `
            SELECT 
                p.id,
                p.solicitud_id,
                p.profesional_persona_id,
                p.monto,
                p.descripcion,
                p.duracion,
                p.estado,
                p.creado_en,
                per.nombre_apellido as profesional_nombre,
                per.foto_perfil as profesional_foto,
                prof.presentacion,
                prof.instituto,
                (SELECT GROUP_CONCAT(tp.nombre ORDER BY tp.nombre SEPARATOR ', ')
                 FROM profesional_tipo pt
                 JOIN tipo_profesional tp ON pt.tipo_profesional_id = tp.id
                 WHERE pt.profesional_id = prof.id) as tipo_profesional
            FROM presupuesto p
            JOIN persona per ON p.profesional_persona_id = per.id
            JOIN profesional prof ON p.profesional_persona_id = prof.id
            WHERE p.solicitud_id = ?
            ORDER BY p.creado_en DESC
        `;

        const [rows] = await db.execute(query, [solicitudId]);

        res.json({
            success: true,
            data: rows
        });

    } catch (error) {
        console.error('Error al obtener presupuestos:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Obtener presupuestos por profesional
 */
const getPresupuestosByProfesional = async (req, res) => {
    try {
        const { profesionalId } = req.params;

        if (req.user.rol !== 'admin' && Number(profesionalId) !== Number(req.user.personaId)) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para ver los presupuestos de otro profesional'
            });
        }

        const query = `
            SELECT 
                p.id,
                p.solicitud_id,
                p.profesional_persona_id,
                p.monto,
                p.descripcion,
                p.duracion,
                p.estado,
                p.creado_en,
                ss.titulo as solicitud_titulo,
                ss.descripcion as solicitud_descripcion,
                ss.direccion,
                ss.prioridad,
                ss.creado_en as solicitud_creado_en,
                per.nombre_apellido as cliente_nombre,
                per.foto_perfil as cliente_foto,
                l.nombre as localidad,
                pr.nombre as provincia
            FROM presupuesto p
            JOIN solicitud_servicio ss ON p.solicitud_id = ss.id
            JOIN persona per ON ss.cliente_persona_id = per.id
            JOIN localidad l ON ss.localidad_id = l.id
            JOIN provincia pr ON l.provincia_id = pr.id
            WHERE p.profesional_persona_id = ?
            ORDER BY p.creado_en DESC
        `;

        const [rows] = await db.execute(query, [profesionalId]);

        res.json({
            success: true,
            data: rows
        });

    } catch (error) {
        console.error('Error al obtener presupuestos del profesional:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Actualizar estado de presupuesto
 */
const actualizarEstadoPresupuesto = async (req, res) => {
    try {
        const { presupuestoId } = req.params;
        const { estado } = req.body;

        if (!estado || !['enviado', 'aceptado', 'rechazado'].includes(estado)) {
            return res.status(400).json({
                success: false,
                message: 'Estado inválido. Debe ser: enviado, aceptado o rechazado'
            });
        }

        // Anti-IDOR: validar que el presupuesto pertenezca a una solicitud del cliente autenticado
        const [ownerRows] = await db.execute(
            `SELECT ss.cliente_persona_id
             FROM presupuesto p
             JOIN solicitud_servicio ss ON p.solicitud_id = ss.id
             WHERE p.id = ?
             LIMIT 1`,
            [presupuestoId]
        );
        if (ownerRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Presupuesto no encontrado'
            });
        }
        if (req.user.rol !== 'admin' && Number(ownerRows[0].cliente_persona_id) !== Number(req.user.personaId)) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para modificar este presupuesto'
            });
        }

        const query = 'UPDATE presupuesto SET estado = ? WHERE id = ?';
        const [result] = await db.execute(query, [estado, presupuestoId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Presupuesto no encontrado'
            });
        }

        res.json({
            success: true,
            message: 'Estado del presupuesto actualizado exitosamente'
        });

    } catch (error) {
        console.error('Error al actualizar estado del presupuesto:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * Verificar si un profesional ya presupuestó una solicitud específica
 */
const verificarPresupuestoExistente = async (req, res) => {
    try {
        const { solicitudId, profesionalId } = req.params;

        if (
            req.user.rol !== 'admin' &&
            Number(profesionalId) !== Number(req.user.id) &&
            Number(profesionalId) !== Number(req.user.personaId)
        ) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para consultar presupuestos de otro profesional'
            });
        }

        const targetUsuarioId = req.user.rol === 'admin' ? profesionalId : req.user.id;

        // Primero obtener el ID de la persona correspondiente al usuario
        const personaQuery = 'SELECT id FROM persona WHERE usuario_id = ?';
        const [personaRows] = await db.execute(personaQuery, [targetUsuarioId]);
        
        if (personaRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Profesional no encontrado'
            });
        }

        const personaId = personaRows[0].id;

        const query = `
            SELECT 
                p.id,
                p.estado,
                p.creado_en,
                p.monto
            FROM presupuesto p
            WHERE p.solicitud_id = ? AND p.profesional_persona_id = ?
        `;

        const [rows] = await db.execute(query, [solicitudId, personaId]);

        res.json({
            success: true,
            data: {
                existe: rows.length > 0,
                presupuesto: rows.length > 0 ? rows[0] : null
            }
        });

    } catch (error) {
        console.error('Error al verificar presupuesto existente:', error);
        res.status(500).json({
            success: false,
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

module.exports = {
    crearPresupuesto,
    getPresupuestosBySolicitud,
    getPresupuestosByProfesional,
    actualizarEstadoPresupuesto,
    verificarPresupuestoExistente
};
