// Define la clase User y encapsula toda la lógica de acceso a la tabla `users`
const db = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/password');

class Usuario {
  constructor({ id = null, correo, nombre_usuario, contraseña, fecha_creacion = null, activo = true, rol = 'cliente', foto_perfil = null, nombre_apellido = null, persona_id = null }) {
    this.id = id;
    this.correo = correo;
    this.nombre_usuario = nombre_usuario;
    this.contraseña = contraseña;
    this.fecha_creacion = fecha_creacion;
    this.activo = activo;
    this.rol = rol;
    this.foto_perfil = foto_perfil;
    this.nombre_apellido = nombre_apellido;
    this.persona_id = persona_id;
  }

  static async crearUsuario({ correo, nombre_usuario, contraseña, rol = 'cliente' }) {
    const hash = await hashPassword(contraseña);
    const [result] = await db.query(
      // IMPORTANTE: hay 6 columnas, por eso 4 valores + NOW()/TRUE + ? para rol
      'INSERT INTO usuario (correo, nombre_usuario, contraseña, fecha_creacion, activo, rol) VALUES (?,?,?, NOW(), TRUE, ?)',
      [correo, nombre_usuario, hash, rol]
    );
    return new Usuario({ id: result.insertId, correo, nombre_usuario, contraseña: hash, rol });
  }

  static async buscarPorCredenciales(nombre_usuario, contraseña) {
    const [rows] = await db.query(
      `SELECT u.*, p.id AS persona_id, p.foto_perfil, p.nombre_apellido 
       FROM usuario u 
       LEFT JOIN persona p ON u.id = p.usuario_id 
       WHERE u.nombre_usuario = ?`,
      [nombre_usuario]
    );
    if (rows.length === 0) return null;

    const ok = await comparePassword(contraseña, rows[0].contraseña);
    if (!ok) return null;

    return new Usuario(rows[0]);
  }

  static async buscarActivoPorCorreo(correoNormalizado) {
    const [rows] = await db.query(
      `SELECT u.id, u.correo, u.nombre_usuario, u.contraseña, u.activo, p.nombre_apellido
       FROM usuario u
       LEFT JOIN persona p ON u.id = p.usuario_id
       WHERE LOWER(TRIM(u.correo)) = ? AND u.activo = 1
       LIMIT 1`,
      [correoNormalizado]
    );
    return rows[0] || null;
  }

  static async buscarActivoPorIdConHash(id) {
    const [rows] = await db.query(
      `SELECT id, correo, nombre_usuario, contraseña, activo
       FROM usuario
       WHERE id = ? AND activo = 1
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async actualizarContrasena(id, nuevoHash) {
    const [result] = await db.query(
      'UPDATE usuario SET contraseña = ? WHERE id = ? AND activo = 1',
      [nuevoHash, id]
    );
    return result.affectedRows > 0;
  }

  toJSON() {
    return {
      id: this.id,
      correo: this.correo,
      nombre_usuario: this.nombre_usuario,
      fecha_creacion: this.fecha_creacion,
      activo: this.activo,
      rol: this.rol,
      foto_perfil: this.foto_perfil,
      nombre_apellido: this.nombre_apellido,
      persona_id: this.persona_id
    };
  }
}

module.exports = Usuario;
