import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { setApiAuthToken, setUnauthorizedHandler } from '../services/api';

// ---------------------------------------------------------------------------
// Helpers para leer el estado inicial de localStorage de forma segura
// (AuthContext es el único archivo del frontend que interactúa con localStorage)
// ---------------------------------------------------------------------------
const readToken = () => {
    try {
        const raw = localStorage.getItem('token');
        return raw && raw.trim() !== '' ? raw.trim() : null;
    } catch {
        return null;
    }
};

const readUserData = () => {
    try {
        const token = readToken();
        const raw = localStorage.getItem('userData');
        if (!token || !raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.id ? parsed : null;
    } catch {
        return null;
    }
};

const readUserType = () => {
    try {
        if (!readToken()) return null;
        return localStorage.getItem('userType') || null;
    } catch {
        return null;
    }
};

// ---------------------------------------------------------------------------
// Contexto
// ---------------------------------------------------------------------------
const AuthContext = createContext(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------
export const AuthProvider = ({ children }) => {
    const navigate = useNavigate();

    const [token, setToken] = useState(() => {
        const initialUser = readUserData();
        const initialToken = initialUser ? readToken() : null;
        setApiAuthToken(initialToken);
        return initialToken;
    });
    const [user, setUser] = useState(() => readUserData());
    const [userType, setUserType] = useState(() => readUserType());

    /** `isAuthenticated` requiere tanto un usuario válido como un JWT presente */
    const isAuthenticated = Boolean(user && token);

    /**
     * login(userData, explicitToken)
     * Persiste usuario, rol y JWT en localStorage y sincroniza el interceptor HTTP.
     */
    const login = useCallback((userData, explicitToken) => {
        const jwt = explicitToken || userData?.token || null;
        if (!userData || !userData.id || !jwt) {
            return;
        }
        const { token: _embeddedToken, ...cleanUser } = userData;
        const rol = cleanUser?.rol || 'cliente';

        localStorage.setItem('token', jwt);
        localStorage.setItem('userData', JSON.stringify(cleanUser));
        localStorage.setItem('userType', rol);

        setApiAuthToken(jwt);
        setToken(jwt);
        setUser(cleanUser);
        setUserType(rol);
    }, []);

    /**
     * logout()
     * Limpia estado en memoria, elimina token/sesión de localStorage y redirige a "/".
     */
    const logout = useCallback(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('userData');
        localStorage.removeItem('userType');
        setApiAuthToken(null);
        setToken(null);
        setUser(null);
        setUserType(null);
        navigate('/', { replace: true });
    }, [navigate]);

    // Registrar handler global para respuestas 401 (token expirado/inválido/cuenta dada de baja)
    useEffect(() => {
        setUnauthorizedHandler(() => {
            logout();
        });
        return () => setUnauthorizedHandler(null);
    }, [logout]);

    /**
     * updateUser(partialData)
     * Fusiona cambios parciales del perfil en el estado y en localStorage.
     */
    const updateUser = useCallback((partialData) => {
        setUser((prev) => {
            if (!prev) return prev;
            const merged = { ...prev, ...partialData };
            localStorage.setItem('userData', JSON.stringify(merged));
            return merged;
        });
    }, []);

    const value = {
        user,
        token,
        userType,
        isAuthenticated,
        login,
        logout,
        updateUser,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// ---------------------------------------------------------------------------
// Hook personalizado
// ---------------------------------------------------------------------------
export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth debe usarse dentro de <AuthProvider>');
    }
    return ctx;
};

export default AuthContext;
