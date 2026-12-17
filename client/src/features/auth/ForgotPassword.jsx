import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './Login.css';
import api from '../../services/api';
import video from '../../assets/video.mp4';
import logo from '../../assets/logo.png';
import { MdEmail } from 'react-icons/md';
import { AiOutlineSwapRight } from 'react-icons/ai';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      setErrorMsg('Por favor ingresá un correo electrónico válido.');
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/auth/forgot-password', {
        email: normalizedEmail,
      });

      setSuccessMsg(
        res.data?.message ||
          'Si el correo está registrado en la plataforma, recibirás un enlace para restablecer tu contraseña'
      );
      setEmail('');
    } catch (err) {
      if (err.response?.status === 400) {
        setErrorMsg(err.response?.data?.message || 'Por favor ingresá un correo electrónico válido.');
      } else {
        setErrorMsg('No se pudo procesar la solicitud. Intentá nuevamente más tarde.');
      }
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
            <h2 className='title'>Recuperá el acceso a tu cuenta</h2>
            <p>Te enviaremos un enlace seguro a tu correo</p>
          </div>
          <div className='footerDiv flex'>
            <span className='text'>¿Recordaste tu contraseña?</span>
            <Link to={'/'}>
              <button type='button' className='btn'>Iniciar Sesión</button>
            </Link>
          </div>
        </div>

        <div className='formDiv flex'>
          <div className='headerDiv'>
            <img src={logo} alt='Logo' />
            <h3>¿Olvidó su contraseña?</h3>
          </div>

          {errorMsg && <div className='showMessage authFeedback'>{errorMsg}</div>}
          {successMsg && <div className='showSuccessMessage authFeedback'>{successMsg}</div>}

          <form className='form grid' onSubmit={handleSubmit} noValidate>
            <p className='authHelperText'>
              Ingresá el correo electrónico asociado a tu cuenta. El enlace tendrá una validez de 15 minutos.
            </p>

            <div className='inputDiv'>
              <label htmlFor='forgot-email'>Correo Electrónico</label>
              <div className='input flex'>
                <MdEmail className='icon' />
                <input
                  type='email'
                  id='forgot-email'
                  placeholder='ejemplo@correo.com'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  autoComplete='email'
                  required
                />
              </div>
            </div>

            <button type='submit' className='btn flex' disabled={loading}>
              <span>{loading ? 'Enviando...' : 'Enviar enlace'}</span>
              {!loading && <AiOutlineSwapRight className='icon' />}
            </button>

            <span className='forgotPassword'>
              <Link to='/'>Volver al inicio de sesión</Link>
            </span>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
