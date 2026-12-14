import { useState } from "react"
import { FiEye, FiEyeOff } from "react-icons/fi"
export default function LoginPassword({ email, handlePasswordLogin, handleForgotPassword, loading }) {
    const [password, setPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    return (
        <form className="login__check" onSubmit={event => { event.preventDefault(); if (!loading && password) handlePasswordLogin(password) }}>
            <h2 className="login__check-title">Entre com sua senha</h2>
            <p className="storefront-login__email">{email}</p>
            <label className="login__check-label" htmlFor="login-password">Senha</label>
            <div className="storefront-login__password"><input id="login-password" className="login__check-input" type={showPassword ? "text" : "password"} placeholder="Digite sua senha" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} disabled={loading} required /><button type="button" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} disabled={loading}>{showPassword ? <FiEyeOff /> : <FiEye />}</button></div>
            <button className="login__check-button" type="submit" disabled={loading || !password}>{loading ? "Entrando..." : "Entrar"}</button>
            <button className="login__check-resend" type="button" onClick={handleForgotPassword} disabled={loading}>Esqueci minha senha</button>
        </form>
    )
}
