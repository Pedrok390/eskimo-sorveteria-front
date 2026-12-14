import { useState } from "react"
import { FiEye, FiEyeOff } from "react-icons/fi"
import { normalizePhone, formatPhone, validateCustomerRegistration, customerRegistrationPayload } from "../../../utils/customerLoginView"
export default function Register({ email, handleRegister, loading }) {
    const [form, setForm] = useState({ name: "", email, password: "", confirmation: "", tel: "" })
    const [submitted, setSubmitted] = useState(false)
    const [visible, setVisible] = useState(false)
    const errors = validateCustomerRegistration(form)
    function update(key, value) { setForm(current => ({ ...current, [key]: value })) }
    const error = key => submitted && errors[key] ? <small className="login__check-error" role="alert">{errors[key]}</small> : null
    return (
        <form className="login__check storefront-login__register" onSubmit={event => { event.preventDefault(); if (loading) return; setSubmitted(true); if (!Object.keys(errors).length) handleRegister(customerRegistrationPayload(form)) }}>
            <h2 className="login__check-title">Crie sua conta</h2>
            <p className="login__check-description">Preencha seus dados para começar.</p>
            <label className="login__check-label" htmlFor="register-name">Nome completo</label><input id="register-name" className="login__check-input" type="text" autoComplete="name" maxLength={120} value={form.name} onChange={event => update("name", event.target.value)} disabled={loading} required />{error("name")}
            <label className="login__check-label" htmlFor="register-email">E-mail</label><input id="register-email" className="login__check-input" type="email" autoComplete="email" value={email} readOnly required />{error("email")}
            <label className="login__check-label" htmlFor="register-phone">Celular com DDD</label><input id="register-phone" className="login__check-input" type="tel" autoComplete="tel-national" placeholder="(21) 99999-9999" value={formatPhone(form.tel)} onChange={event => update("tel", normalizePhone(event.target.value))} disabled={loading} required />{error("tel")}
            <label className="login__check-label" htmlFor="register-password">Senha</label><div className="storefront-login__password"><input id="register-password" className="login__check-input" type={visible ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={event => update("password", event.target.value)} disabled={loading} required /><button type="button" aria-label={visible ? "Ocultar senhas" : "Mostrar senhas"} aria-pressed={visible} disabled={loading} onClick={() => setVisible(value => !value)}>{visible ? <FiEyeOff /> : <FiEye />}</button></div><small className="storefront-login__hint">Pelo menos 8 caracteres.</small>{error("password")}
            <label className="login__check-label" htmlFor="register-confirm">Confirme sua senha</label><input id="register-confirm" className="login__check-input" type={visible ? "text" : "password"} autoComplete="new-password" value={form.confirmation} onChange={event => update("confirmation", event.target.value)} disabled={loading} required />{error("confirmation")}
            <button className="login__check-button" type="submit" disabled={loading}>{loading ? "Criando conta..." : "Criar conta"}</button>
        </form>
    )
}
