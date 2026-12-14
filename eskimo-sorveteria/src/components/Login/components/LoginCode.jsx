import { useEffect, useState } from "react"
import { normalizeCode } from "../../../utils/customerLoginView"
export default function LoginCode({ email, handleVerifyCode, handleSendEmail, resendUntil, loading }) {
    const [code, setCode] = useState("")
    const [now, setNow] = useState(Date.now)
    const remaining = Math.max(0, Math.ceil((resendUntil - now) / 1000))
    useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
    return (
        <form className="login__check" onSubmit={event => { event.preventDefault(); if (!loading && code.length === 6) handleVerifyCode(code) }}>
            <h2 className="login__check-title">Confira seu e-mail</h2>
            <p className="login__check-description">Digite o código de seis dígitos enviado para <strong>{email}</strong>.</p>
            <label className="login__check-label" htmlFor="login-code">Código de acesso</label>
            <input id="login-code" className="login__check-input storefront-login__code" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={6} pattern="[0-9]{6}" value={code} onChange={event => setCode(normalizeCode(event.target.value))} disabled={loading} required />
            <button className="login__check-button" type="submit" disabled={loading || code.length !== 6}>{loading ? "Verificando..." : "Entrar"}</button>
            <button className="login__check-resend" type="button" disabled={loading || remaining > 0} onClick={() => { setCode(""); handleSendEmail() }}>{remaining > 0 ? `Reenviar em ${remaining}s` : "Reenviar código"}</button>
        </form>
    )
}
