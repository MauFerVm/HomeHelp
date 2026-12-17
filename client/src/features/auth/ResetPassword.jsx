import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import './Login.css';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import video from '../../assets/video.mp4';
import logo from '../../assets/logo.png';
import { BsFillShieldLockFill } from 'react-icons/bs';
import { AiOutlineSwapRight, AiOutlineEye, AiOutlineEyeInvisible } from 'react-icons/ai';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();

  const token = (searchParams.get('token') || '').trim();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const resetCompletedRef = useRef(false);
  const isAuthenticatedRef = useRef(isAuthenticated);
  const logoutRef = useRef(logout);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
    logoutRef.current = logout;
  }, [isAuthenticated, logout]);

  const finishAndGoToLogin = useCallback(() => {
    if (isAuthenticatedRef.current) {
      // Cerrar cualquier sesión activa previa para que ingrese con la nueva contraseña
      logoutRef.current();
    } else {
      navigate('/', { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (!successMsg) return undefined;
    const timer = setTimeout(() => {
      finishAndGoToLogin();
    }, 2800);
    return () => clearTimeout(timer);
  }, [successMsg, finishAndGoToLogin]);

  // Si el usuario sale de la vista tras haber restablecido con éxito teniendo sesión activa, limpiarla
  useEffect(() => {
    return () => {
      if (resetCompletedRef.current && isAuthenticatedRef.current) {
        logoutRef.current();
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!token) {
      setErrorMsg('El enlace de recuperación es inválido o ha expirado');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Las contraseñas ingresadas no coinciden.');
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/auth/reset-password', {
        token,
        newPassword,
      });

      resetCompletedRef.current = true;
      setSuccessMsg(
        res.data?.message ||
          'Tu contraseña se restableció correctamente. Redirigiendo al inicio de sesión...'
      );
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          'El enlace de recuperación es inválido o ha expirado'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='loginPage flex'>
      <div className='container flex'>
        <div className='videoDiv'>
          <video src={video} autoPlay muted loop></video>
          <div className='textDiv'>
            <h2 className='title'>Creá tu nueva contraseña</h2>
            <p>Protegé el acceso a tu cuenta en Home Help</p>
          </div>
          <div className='footerDiv flex'>
            <span className='text'>¿Querés volver al acceso?</span>
            <button type='button' className='btn' onClick={finishAndGoToLogin}>
              Iniciar Sesión
            </button>
          </div>
        </div>

        <div className='formDiv flex'>
          <div className='headerDiv'>
            <img src={logo} alt='Logo' />
            <h3>Nueva Contraseña</h3>
          </div>

          {!token ? (
            <div className='form grid'>
              <div className='showMessage authFeedback'>
                El enlace de recuperación es inválido o no contiene un código de verificación.
              </div>
              <Link to='/forgot-password' style={{ width: '100%' }}>
                <button type='button' className='btn flex'>
                  <span>Solicitar nuevo enlace</span>
                  <AiOutlineSwapRight className='icon' />
                </button>
              </Link>
              <span className='forgotPassword'>
                <Link to='/'>Ir al inicio de sesión</Link>
              </span>
            </div>
          ) : successMsg ? (
            <div className='form grid'>
              <div className='showSuccessMessage authFeedback'>{successMsg}</div>
              <button type='button' className='btn flex' onClick={finishAndGoToLogin}>
                <span>Ir a Iniciar Sesión</span>
                <AiOutlineSwapRight className='icon' />
              </button>
            </div>
          ) : (
            <>
              {errorMsg && <div className='showMessage authFeedback'>{errorMsg}</div>}

              <form className='form grid' onSubmit={handleSubmit} noValidate>
                <div className='inputDiv'>
                  <label htmlFor='new-password'>Nueva Contraseña</label>
                  <div className='input flex'>
                    <BsFillShieldLockFill className='icon' />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      id='new-password'
                      placeholder='Mínimo 6 caracteres'
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={loading}
                      autoComplete='new-password'
                      required
                    />
                    <button
                      type='button'
                      className='password-toggle-btn'
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label='Mostrar u ocultar nueva contraseña'
                    >
                      {showNewPassword ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
                    </button>
                  </div>
                </div>

                <div className='inputDiv'>
                  <label htmlFor='confirm-password'>Confirmar Nueva Contraseña</label>
                  <div className='input flex'>
                    <BsFillShieldLockFill className='icon' />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      id='confirm-password'
                      placeholder='Repetí tu contraseña'
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={loading}
                      autoComplete='new-password'
                      required
                    />
                    <button
                      type='button'
                      className='password-toggle-btn'
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label='Mostrar u ocultar confirmación de contraseña'
                    >
                      {showConfirmPassword ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
                    </button>
                  </div>
                </div>

                <button type='submit' className='btn flex' disabled={loading}>
                  <span>{loading ? 'Guardando...' : 'Restablecer contraseña'}</span>
                  {!loading && <AiOutlineSwapRight className='icon' />}
                </button>

                <span className='forgotPassword'>
                  <Link to='/'>Volver al inicio de sesión</Link>
                </span>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
