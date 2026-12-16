import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import DatePicker from 'react-datepicker';
import { registerLocale, setDefaultLocale } from 'react-datepicker';
import es from 'date-fns/locale/es';
import 'react-datepicker/dist/react-datepicker.css';
import './HomeLayout.css';
import { FaClock, FaExclamationTriangle, FaCheckCircle, FaEye, FaFilter, FaCheck } from 'react-icons/fa';
import { minutosToHHMM } from '../../utils/timeUtils';
import CalendarioHorarios from '../../components/CalendarioHorarios';
import '../../components/HorarioConfirmadoModal.css';
import { STATIC_URL, API_URL } from '../../services/apiConfig';
import { authFetch } from '../../services/api';

// Registrar el locale en español
registerLocale('es', es);
setDefaultLocale('es');

const MisPresupuestos = () => {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [solicitudesConPresupuestos, setSolicitudesConPresupuestos] = useState([]);
    const [solicitudesFiltradas, setSolicitudesFiltradas] = useState([]);
    const [detalleAbierto, setDetalleAbierto] = useState(false);
    const [presupuestoSeleccionado, setPresupuestoSeleccionado] = useState(null);
    const [calendarioAbierto, setCalendarioAbierto] = useState(false);
    const [confirmandoHorario, setConfirmandoHorario] = useState(false);
    const [showHorarioConfirmadoModal, setShowHorarioConfirmadoModal] = useState(false);
    const [filtros, setFiltros] = useState({
        prioridad: '',
        dias: '',
        fechaDesde: '',
        fechaHasta: ''
    });
    const [showFiltros, setShowFiltros] = useState(false);
    const [prioridadesDisponibles, setPrioridadesDisponibles] = useState([]);

    const getPrioridadColor = (prioridad) => {
        switch (prioridad) {
            case 'alta':
                return '#ff4444';
            case 'media':
                return '#ffaa00';
            case 'baja':
                return '#44ff44';
            default:
                return '#666';
        }
    };

    const getPrioridadIcon = (prioridad) => {
        switch (prioridad) {
            case 'alta':
                return <FaExclamationTriangle />;
            case 'media':
                return <FaClock />;
            case 'baja':
                return <FaCheckCircle />;
            default:
                return <FaClock />;
        }
    };

    // Cargar prioridades disponibles desde la base de datos
    useEffect(() => {
        const fetchPrioridadesDisponibles = async () => {
            try {
                const response = await authFetch(`${API_URL}/solicitudes/prioridades`);
                const data = await response.json();
                
                if (data.success) {
                    setPrioridadesDisponibles(data.data);
                } else {
                    console.error('Error al obtener prioridades:', data.message);
                }
            } catch (error) {
                console.error('Error al cargar prioridades:', error);
            }
        };

        fetchPrioridadesDisponibles();
    }, []);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                setError('');

                if (!user?.id) {
                    setError('No se encontraron datos de usuario. Inicie sesión nuevamente.');
                    setLoading(false);
                    return;
                }

                // Obtener persona_id del cliente a partir de usuario.id
                const personaRes = await authFetch(`${API_URL}/auth/persona/${user.id}`);
                const personaJson = await personaRes.json();
                if (!personaJson || personaJson.success === false || !personaJson.data?.id) {
                    setError('No se pudo obtener la persona asociada al usuario.');
                    setLoading(false);
                    return;
                }
                const clientePersonaId = personaJson.data.id;

                // Traer solicitudes del cliente
                const solRes = await authFetch(`${API_URL}/solicitudes/cliente/${clientePersonaId}`);
                const solJson = await solRes.json();
                const solicitudes = Array.isArray(solJson?.data) ? solJson.data : [];

                // Para cada solicitud, traer sus presupuestos
                const solicitudesAgrupadas = await Promise.all(
                    solicitudes.map(async (sol) => {
                        const presuRes = await authFetch(`${API_URL}/presupuestos/solicitud/${sol.id}`);
                        const presuJson = await presuRes.json();
                        const presupuestos = Array.isArray(presuJson?.data) ? presuJson.data : [];
                        return { solicitud: sol, presupuestos };
                    })
                );

                setSolicitudesConPresupuestos(solicitudesAgrupadas);
            } catch (e) {
                console.error('Error al cargar presupuestos:', e);
                setError('Ocurrió un error al cargar los presupuestos.');
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user]);

    // Aplicar filtros cuando cambien los filtros o las solicitudes
    useEffect(() => {
        let resultado = [...solicitudesConPresupuestos];

        // Filtro por prioridad
        if (filtros.prioridad) {
            resultado = resultado.filter(item => 
                item.solicitud.prioridad === filtros.prioridad
            );
        }

        // Filtro por rango de fechas (tiene prioridad sobre el filtro de días)
        if (filtros.fechaDesde || filtros.fechaHasta) {
            resultado = resultado.filter(item => {
                const fechaSolicitud = new Date(item.solicitud.creado_en);
                const fechaSolicitudDate = new Date(
                    fechaSolicitud.getFullYear(),
                    fechaSolicitud.getMonth(),
                    fechaSolicitud.getDate()
                );
                
                if (filtros.fechaDesde) {
                    const fechaDesde = new Date(filtros.fechaDesde);
                    const fechaDesdeDate = new Date(
                        fechaDesde.getFullYear(),
                        fechaDesde.getMonth(),
                        fechaDesde.getDate()
                    );
                    if (fechaSolicitudDate < fechaDesdeDate) {
                        return false;
                    }
                }
                
                if (filtros.fechaHasta) {
                    const fechaHasta = new Date(filtros.fechaHasta);
                    const fechaHastaDate = new Date(
                        fechaHasta.getFullYear(),
                        fechaHasta.getMonth(),
                        fechaHasta.getDate()
                    );
                    if (fechaSolicitudDate > fechaHastaDate) {
                        return false;
                    }
                }
                
                return true;
            });
        } else if (filtros.dias) {
            // Filtro por fecha (últimos X días) - solo si no hay rango de fechas
            const diasAtras = parseInt(filtros.dias);
            const fechaLimite = new Date();
            fechaLimite.setDate(fechaLimite.getDate() - diasAtras);
            
            resultado = resultado.filter(item => 
                new Date(item.solicitud.creado_en) >= fechaLimite
            );
        }

        setSolicitudesFiltradas(resultado);
    }, [filtros, solicitudesConPresupuestos]);

    const handleFiltroChange = (campo, valor) => {
        setFiltros(prev => ({
            ...prev,
            [campo]: valor
        }));
    };

    // Manejar cambio de fecha desde react-datepicker
    const handleFechaChange = (tipoFecha, fecha) => {
        if (fecha) {
            // Normalizar la fecha a medianoche en hora local para evitar problemas de zona horaria
            const año = fecha.getFullYear();
            const mes = fecha.getMonth();
            const dia = fecha.getDate();
            
            // Crear una nueva fecha a medianoche local (sin hora, sin zona horaria)
            const fechaNormalizada = new Date(año, mes, dia, 0, 0, 0, 0);
            
            // Extraer los componentes de la fecha normalizada (por seguridad)
            const añoFormato = fechaNormalizada.getFullYear();
            const mesFormato = String(fechaNormalizada.getMonth() + 1).padStart(2, '0');
            const diaFormato = String(fechaNormalizada.getDate()).padStart(2, '0');
            const fechaFormateada = `${añoFormato}-${mesFormato}-${diaFormato}`;
            
            setFiltros(prev => {
                // Validar que fechaDesde no sea mayor que fechaHasta (comparar strings YYYY-MM-DD)
                if (tipoFecha === 'fechaDesde' && prev.fechaHasta) {
                    if (fechaFormateada > prev.fechaHasta) {
                        return prev;
                    }
                }
                // Validar que fechaHasta no sea menor que fechaDesde (comparar strings YYYY-MM-DD)
                if (tipoFecha === 'fechaHasta' && prev.fechaDesde) {
                    if (fechaFormateada < prev.fechaDesde) {
                        return prev;
                    }
                }
                
                return {
                    ...prev,
                    [tipoFecha]: fechaFormateada
                };
            });
        } else {
            // Si se limpia la fecha
            setFiltros(prev => ({
                ...prev,
                [tipoFecha]: ''
            }));
        }
    };

    // Convertir string de fecha (YYYY-MM-DD) a objeto Date usando hora local (evita problemas de zona horaria)
    const getFechaDate = (fechaString) => {
        if (!fechaString) return null;
        
        // Parsear el string YYYY-MM-DD directamente
        const partes = fechaString.split('-');
        if (partes.length !== 3) return null;
        
        const año = parseInt(partes[0], 10);
        const mes = parseInt(partes[1], 10) - 1; // Los meses en Date son 0-indexed
        const dia = parseInt(partes[2], 10);
        
        // Validar que los valores sean números válidos
        if (isNaN(año) || isNaN(mes) || isNaN(dia)) return null;
        
        // Crear fecha usando hora local a medianoche (0 horas, 0 minutos, 0 segundos, 0 milisegundos)
        const fecha = new Date(año, mes, dia, 0, 0, 0, 0);
        
        // Validar que la fecha sea válida
        if (isNaN(fecha.getTime())) return null;
        
        // Verificar que la fecha parseada coincide con lo que esperamos (evita problemas de desbordamiento)
        if (fecha.getFullYear() !== año || fecha.getMonth() !== mes || fecha.getDate() !== dia) {
            return null;
        }
        
        return fecha;
    };

    const limpiarFiltros = () => {
        setFiltros({
            prioridad: '',
            dias: '',
            fechaDesde: '',
            fechaHasta: ''
        });
    };

    const grupoDelPresupuesto = (presupuesto) => {
        if (!presupuesto) return null;
        return solicitudesConPresupuestos.find(item =>
            item.solicitud.id === presupuesto.solicitud_id
            || item.presupuestos.some(p => p.id === presupuesto.id)
        ) || null;
    };

    const solicitudYaTieneElegido = (presupuesto) => {
        const grupo = grupoDelPresupuesto(presupuesto);
        if (!grupo) return false;
        return grupo.presupuestos.some(p => p.estado === 'aceptado' && p.id !== presupuesto.id);
    };

    // Función para abrir el calendario
    const abrirCalendario = () => {
        if (solicitudYaTieneElegido(presupuestoSeleccionado)) return;
        setCalendarioAbierto(true);
    };

    // Función para cerrar el calendario
    const cerrarCalendario = () => {
        setCalendarioAbierto(false);
    };

    // Función para manejar la selección de horario
    const manejarSeleccionHorario = async (horarioSeleccionado) => {
        try {
            setConfirmandoHorario(true);
            
            const response = await authFetch(
                `${API_URL}/horarios/presupuesto/${presupuestoSeleccionado.id}/confirmar`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        fecha: horarioSeleccionado.fecha,
                        horaInicio: horarioSeleccionado.horaInicio,
                        horaFin: horarioSeleccionado.horaFin
                    })
                }
            );

            const data = await response.json();

            if (data.success) {
                const solicitudId = presupuestoSeleccionado.solicitud_id;
                setSolicitudesConPresupuestos(prev =>
                    prev.map(item => ({
                        ...item,
                        presupuestos: item.presupuestos.map(p => {
                            if (p.id === presupuestoSeleccionado.id) {
                                return { ...p, estado: 'aceptado' };
                            }
                            const mismaSolicitud = p.solicitud_id === solicitudId
                                || item.solicitud.id === solicitudId;
                            if (mismaSolicitud && p.estado === 'enviado') {
                                return { ...p, estado: 'rechazado' };
                            }
                            return p;
                        })
                    }))
                );

                // Cerrar modales
                setCalendarioAbierto(false);
                setDetalleAbierto(false);
                setPresupuestoSeleccionado(null);

                // Mostrar modal de éxito
                setShowHorarioConfirmadoModal(true);
                
                // Cerrar modal después de 3 segundos
                setTimeout(() => {
                    setShowHorarioConfirmadoModal(false);
                }, 3000);
            } else {
                alert('Error al confirmar el horario: ' + (data.message || 'Error desconocido'));
            }
        } catch (error) {
            console.error('Error al confirmar horario:', error);
            alert('Error al confirmar el horario. Por favor, inténtalo nuevamente.');
        } finally {
            setConfirmandoHorario(false);
        }
    };

    return (
        <div className="tab-content">
            <div className="tab-header">
                <h2>Mis presupuestos</h2>
                <p>Los presupuestos para tus solicitudes</p>
            </div>
            {loading && (
                <div className="loading-container">
                    <div className="loading-spinner" />
                    <p>Cargando presupuestos...</p>
                </div>
            )}
            {!loading && error && (
                <div className="error-message" style={{ marginTop: 12 }}>{error}</div>
            )}
            {!loading && !error && (
                <>
                    {/* Filtros */}
                    <div className="filtros-container">
                        <button 
                            className="toggle-filtros-btn"
                            onClick={() => setShowFiltros(!showFiltros)}
                        >
                            <FaFilter />
                            {showFiltros ? 'Ocultar Filtros' : 'Mostrar Filtros'}
                        </button>

                        {showFiltros && (
                            <div className="filtros-content">
                                <div className="filtro-grupo">
                                    <label htmlFor="filtro-prioridad">Prioridad:</label>
                                    <select
                                        id="filtro-prioridad"
                                        value={filtros.prioridad}
                                        onChange={(e) => handleFiltroChange('prioridad', e.target.value)}
                                    >
                                        <option value="">Todas</option>
                                        {prioridadesDisponibles.map((prioridad) => (
                                            <option key={prioridad} value={prioridad}>
                                                {prioridad.charAt(0).toUpperCase() + prioridad.slice(1)}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="filtro-grupo">
                                    <label htmlFor="filtro-dias">Últimos días:</label>
                                    <select
                                        id="filtro-dias"
                                        value={filtros.dias}
                                        onChange={(e) => handleFiltroChange('dias', e.target.value)}
                                    >
                                        <option value="">Todas las fechas</option>
                                        <option value="5">Últimos 5 días</option>
                                        <option value="10">Últimos 10 días</option>
                                        <option value="20">Últimos 20 días</option>
                                    </select>
                                </div>

                                <div className="filtro-grupo filtro-fecha-rango">
                                    <label htmlFor="filtro-fecha-desde">Fecha Desde:</label>
                                    <DatePicker
                                        id="filtro-fecha-desde"
                                        selected={getFechaDate(filtros.fechaDesde)}
                                        onChange={(fecha) => handleFechaChange('fechaDesde', fecha)}
                                        selectsStart
                                        startDate={getFechaDate(filtros.fechaDesde)}
                                        endDate={getFechaDate(filtros.fechaHasta)}
                                        maxDate={filtros.fechaHasta ? getFechaDate(filtros.fechaHasta) : undefined}
                                        dateFormat="dd/MM/yyyy"
                                        placeholderText="Seleccionar fecha"
                                        className="date-picker-input"
                                        wrapperClassName="date-picker-wrapper"
                                        locale="es"
                                        showYearDropdown
                                        showMonthDropdown
                                        dropdownMode="select"
                                        yearDropdownItemNumber={100}
                                        scrollableYearDropdown
                                        isClearable
                                        adjustDateOnChange
                                    />
                                </div>

                                <div className="filtro-grupo filtro-fecha-rango">
                                    <label htmlFor="filtro-fecha-hasta">Fecha Hasta:</label>
                                    <DatePicker
                                        id="filtro-fecha-hasta"
                                        selected={getFechaDate(filtros.fechaHasta)}
                                        onChange={(fecha) => handleFechaChange('fechaHasta', fecha)}
                                        selectsEnd
                                        startDate={getFechaDate(filtros.fechaDesde)}
                                        endDate={getFechaDate(filtros.fechaHasta)}
                                        minDate={filtros.fechaDesde ? getFechaDate(filtros.fechaDesde) : undefined}
                                        dateFormat="dd/MM/yyyy"
                                        placeholderText="Seleccionar fecha"
                                        className="date-picker-input"
                                        wrapperClassName="date-picker-wrapper"
                                        locale="es"
                                        showYearDropdown
                                        showMonthDropdown
                                        dropdownMode="select"
                                        yearDropdownItemNumber={100}
                                        scrollableYearDropdown
                                        isClearable
                                        adjustDateOnChange
                                    />
                                </div>

                                <button 
                                    className="limpiar-filtros-btn"
                                    onClick={limpiarFiltros}
                                >
                                    Limpiar Filtros
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="presupuestos-wrapper">
                        {solicitudesFiltradas.length === 0 ? (
                            <p>
                                {solicitudesConPresupuestos.length === 0 
                                    ? 'No tienes solicitudes creadas aún.' 
                                    : 'No hay solicitudes que coincidan con los filtros seleccionados.'}
                            </p>
                        ) : (
                            solicitudesFiltradas.map(({ solicitud, presupuestos }) => (
                            <div key={solicitud.id} className="presupuesto-group">
                                <div className="presupuesto-group-header">
                                    <div>
                                        <h3 className="presupuesto-solicitud-title">{solicitud.titulo}</h3>
                                        {solicitud.descripcion && (
                                            <p className="presupuesto-solicitud-desc">{solicitud.descripcion}</p>
                                        )}
                                    </div>
                                    <div className="presupuesto-solicitud-meta">
                                        <span>Solicitud #{solicitud.id}</span>
                                        <span className="solicitud-prioridad-badge" style={{ color: getPrioridadColor(solicitud.prioridad) }}>
                                            {getPrioridadIcon(solicitud.prioridad)}
                                            <span className="prioridad-text">{solicitud.prioridad.toUpperCase()}</span>
                                        </span>
                                        <span>{new Date(solicitud.creado_en).toLocaleDateString()}</span>
                                    </div>
                                </div>

                                <div className="presupuesto-group-body">
                                    {presupuestos.length === 0 ? (
                                        <div className="presupuesto-empty">
                                            esta solicitud todavia no recibio ningun presupuesto
                                        </div>
                                    ) : (
                                        <ul className="presupuesto-list presupuesto-grid-2">
                                            {presupuestos.map(p => (
                                                <li key={p.id} className="presupuesto-item presupuesto-card">
                                                    <div className="presupuesto-card-header">
                                                        <div className="presupuesto-pro-info">
                                                            {p.profesional_foto ? (
                                                                <img
                                                                    src={`${STATIC_URL}/uploads/profiles/${p.profesional_foto}`}
                                                                    alt={p.profesional_nombre || 'Profesional'}
                                                                    className="presupuesto-pro-avatar"
                                                                />
                                                            ) : (
                                                                <div className="presupuesto-pro-avatar placeholder" />
                                                            )}
                                                            <div>
                                                                <div className="presupuesto-pro-name">{p.profesional_nombre || 'Profesional'}</div>
                                                            </div>
                                                        </div>
                                                        <div className="presupuesto-date">
                                                            {new Date(p.creado_en).toLocaleString()}
                                                        </div>
                                                    </div>
                                                    <div className={`presupuesto-status ${p.estado}`}>
                                                        {p.estado === 'aceptado' && 'Aceptado'}
                                                        {p.estado === 'rechazado' && 'Rechazado'}
                                                        {p.estado === 'enviado' && 'Enviado'}
                                                    </div>
                                                    <div className="presupuesto-card-actions">
                                                        <button className="ver-detalle-button" onClick={() => { setPresupuestoSeleccionado(p); setDetalleAbierto(true); }}>
                                                            <FaEye />
                                                            Ver Detalles
                                                        </button>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>
                            ))
                        )}
                    </div>
                </>
            )}
            {detalleAbierto && presupuestoSeleccionado && (
                <div className="modal-overlay" onClick={() => { setDetalleAbierto(false); setPresupuestoSeleccionado(null); }}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Detalles del Presupuesto</h2>
                            <button className="close-button" onClick={() => { setDetalleAbierto(false); setPresupuestoSeleccionado(null); }}>×</button>
                        </div>
                        <div className="modal-body">
                            <div className="detalle-section">
                                <h3>Profesional</h3>
                                <div className="presupuesto-pro-info" style={{ marginTop: 8 }}>
                                    {presupuestoSeleccionado.profesional_foto ? (
                                        <img
                                            src={`${STATIC_URL}/uploads/profiles/${presupuestoSeleccionado.profesional_foto}`}
                                            alt={presupuestoSeleccionado.profesional_nombre || 'Profesional'}
                                            className="presupuesto-pro-avatar"
                                        />
                                    ) : (
                                        <div className="presupuesto-pro-avatar placeholder" />
                                    )}
                                    <div>
                                        <div className="presupuesto-pro-name">{presupuestoSeleccionado.profesional_nombre || 'Profesional'}</div>
                                        {presupuestoSeleccionado.tipo_profesional && (
                                            <div className="presupuesto-pro-role">{presupuestoSeleccionado.tipo_profesional}</div>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="detalle-section">
                                <h4>Monto</h4>
                                <div className="presupuesto-amount">${Number(presupuestoSeleccionado.monto).toFixed(2)}</div>
                            </div>
                            {presupuestoSeleccionado.duracion && (
                                <div className="detalle-section">
                                    <h4>Duración Aproximada</h4>
                                    <div className="presupuesto-duracion">
                                        <FaClock style={{ marginRight: '8px', color: '#FF6B35' }} />
                                        {minutosToHHMM(presupuestoSeleccionado.duracion)}
                                    </div>
                                </div>
                            )}
                            {presupuestoSeleccionado.descripcion && (
                                <div className="detalle-section">
                                    <h4>Descripción</h4>
                                    <div className="presupuesto-desc">{presupuestoSeleccionado.descripcion}</div>
                                </div>
                            )}
                            <div className="detalle-section">
                                <h4>Estado</h4>
                                <div className={`presupuesto-status ${presupuestoSeleccionado.estado}`}>Estado: {presupuestoSeleccionado.estado}</div>
                            </div>
                            <div className="detalle-section">
                                <h4>Enviado</h4>
                                <div className="presupuesto-date">{new Date(presupuestoSeleccionado.creado_en).toLocaleString()}</div>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="cancel-button" onClick={() => { setDetalleAbierto(false); setPresupuestoSeleccionado(null); }}>Cerrar</button>
                            {presupuestoSeleccionado.estado === 'enviado' && !solicitudYaTieneElegido(presupuestoSeleccionado) ? (
                                <button 
                                    className="aplicar-button" 
                                    onClick={abrirCalendario}
                                    disabled={confirmandoHorario}
                                >
                                    {confirmandoHorario ? 'Procesando...' : 'Aceptar Presupuesto'}
                                </button>
                            ) : (
                                <button className="aplicar-button" disabled>
                                    {presupuestoSeleccionado.estado === 'aceptado'
                                        ? 'Presupuesto Aceptado'
                                        : solicitudYaTieneElegido(presupuestoSeleccionado)
                                            ? 'Ya elegiste otro presupuesto'
                                            : 'Presupuesto Rechazado'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
            
            {/* Modal del Calendario */}
            {calendarioAbierto && presupuestoSeleccionado && (
                <CalendarioHorarios
                    profesionalId={presupuestoSeleccionado.profesional_persona_id}
                    duracion={presupuestoSeleccionado.duracion}
                    onHorarioSeleccionado={manejarSeleccionHorario}
                    onCerrar={cerrarCalendario}
                />
            )}

            {/* Modal de Horario Confirmado */}
            {showHorarioConfirmadoModal && (
                <div className="horario-confirmado-modal-overlay">
                    <div className="horario-confirmado-modal-content">
                        <div className="horario-confirmado-icon">
                            <FaCheck />
                        </div>
                        <h3>¡Horario confirmado exitosamente!</h3>
                        <p>Se ha creado la orden de trabajo y el profesional ha sido notificado.</p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MisPresupuestos;


