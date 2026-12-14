import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { FiArrowLeft, FiMail, FiShield } from "react-icons/fi"
import logo from "../../images/eskimo-logo.png"
import LoginConfirm from "./components/LoginConfirm"
import LoginCode from "./components/LoginCode"
import VerifiedRegister from "./components/VerifiedRegister"
import LoginPassword from "./components/LoginPassword"
import ResetPassword from "./components/ResetPassword"
import api from "../../utils/api"
import { normalizeCustomerEmail, isCustomerEmail, resolveCustomerStep, customerReturnPath } from "../../utils/customerLoginView"

export default function Login({ handleCheckEmail, handleRegister, handleSendEmail, handleVerifyCode, handleLoginPassword }) {
    const navigate = useNavigate()
    const location = useLocation()
    const returnTo = customerReturnPath(location.state?.from)
    const [email, setEmail] = useState("")
    const [maskEmail, setMaskEmail] = useState("")
    const [step, setStep] = useState("check")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [passwordResetSuccess, setPasswordResetSuccess] = useState(false)
    const [resendUntil, setResendUntil] = useState(0)
    const running = useRef(false)
    const mounted = useRef(true)
    useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

    async function execute(action) {
        if (running.current) return false
        running.current = true
        setLoading(true)
        setError("")
        try { await action(); return true }
        catch (err) {
            if (mounted.current) setError(err?.message || "Não foi possível concluir. Tente novamente.")
            return false
        } finally {
            running.current = false
            if (mounted.current) setLoading(false)
        }
    }
    function checkEmail(event) {
        event.preventDefault()
        const normalized = normalizeCustomerEmail(email)
        if (!isCustomerEmail(normalized)) { setError("Informe um e-mail válido."); return }
        return execute(async () => {
            const response = await handleCheckEmail(normalized)
            const next = resolveCustomerStep(response)
            if (!mounted.current) return
            setEmail(normalized)
            setMaskEmail(response?.customer?.email || normalized)
            setStep(next)
        })
    }
    function sendCode() {
        if (Date.now() < resendUntil) { setStep("code"); return }
        return execute(async () => {
            await handleSendEmail(email)
            if (!mounted.current) return
            setResendUntil(Date.now() + 60000)
            setStep("code")
        })
    }
    function register(data) {
        return execute(async () => {
            await handleRegister(data)
            if (!mounted.current) return
            setEmail(data.email)
            setMaskEmail(data.email)
            setStep("method")
        })
    }
    function authenticate(action) {
        return execute(async () => {
            await action()
            if (mounted.current) navigate(returnTo, { replace: true })
        })
    }
    function sendPasswordReset() {

        return execute(async () => {
            await api.requestPasswordReset(email)
        })
    }

    async function verifyPasswordResetCode(code) {

        let authorization = null

        const success = await execute(async () => {

            const response =
                await api.verifyPasswordReset(email, code)

            if (

                typeof response?.resetToken !== "string" ||

                !/^[a-f0-9]{64}$/.test(response.resetToken)

            ) {

                throw new Error(
                    "Não foi possível confirmar o código."
                )
            }

            authorization = {

                resetToken: response.resetToken,

                expiresInSeconds:
                    response.expiresInSeconds
            }
        })

        return success ? authorization : null
    }

    function confirmPasswordReset(data) {

        return execute(async () => {

            await api.resetPassword({
                email,
                ...data
            })

            if (!mounted.current) return

            setPasswordResetSuccess(true)
            setStep("password")

            // Nao autenticar automaticamente.
            // Nao armazenar JWT.
        })
    }

    function goBack() {
        if (running.current) return
        setError("")
        setPasswordResetSuccess(false)

        if (step === "reset") setStep("password")
        else if (step === "code" || step === "password") setStep("method")
        else { setStep("check"); setResendUntil(0) }
    }
    return (
        <main className="login storefront-login">
            <aside className="storefront-login__intro">
                <img src={logo} alt="Eskimó Sorveteria" />
                <span>MINHA CONTA</span>
                <h1>Seu próximo momento gelado está aqui.</h1>
                <p>Acesse sua conta para acompanhar pedidos, gerenciar endereços e comprar seus favoritos.</p>
                <div className="storefront-login__intro-note"><FiShield aria-hidden="true" /> Acesso com senha ou código por e-mail.</div>
                <Link to="/catalog" className="storefront-login__catalog-link"><FiArrowLeft /> Voltar ao catálogo</Link>
            </aside>
            <section className="storefront-login__panel" aria-label="Acesso à conta">
                <div className="storefront-login__panel-inner" aria-busy={loading}>
                    <span className="storefront-login__eyebrow">ESKIMÓ • CAMPINHO</span>
                    {step === "check" && <form className="login__check" onSubmit={checkEmail}>
                        <h2 className="login__check-title">Bem-vindo!</h2>
                        <p className="login__check-description">Informe seu e-mail para entrar ou criar uma conta.</p>
                        <label className="login__check-label" htmlFor="login-email">E-mail</label>
                        <div className="storefront-login__input-icon"><FiMail aria-hidden="true" /><input id="login-email" className="login__check-input" type="email" autoComplete="email" maxLength={254} placeholder="seu@email.com" value={email} disabled={loading} onChange={event => setEmail(event.target.value)} required /></div>
                        <button className="login__check-button" type="submit" disabled={loading}>{loading ? "Verificando..." : "Continuar"}</button>
                    </form>}
                    {step === "method" && <LoginConfirm maskEmail={maskEmail} handleSendEmail={sendCode} handleUsePassword={() => { setError(""); setStep("password") }} loading={loading} />}
                    {step === "password" && <LoginPassword email={email} handlePasswordLogin={password => authenticate(() => handleLoginPassword(email, password))} handleForgotPassword={() => {
                        setError("")
                        setPasswordResetSuccess(false)
                        setStep("reset")
                    }} loading={loading} />}
                    {step === "reset" && (

                        <ResetPassword
                            email={email}
                            onSend={sendPasswordReset}
                            onVerify={verifyPasswordResetCode}
                            onReset={confirmPasswordReset}
                            loading={loading}
                        />

                    )}

                    {step === "password" && passwordResetSuccess && (

                        <p
                            className="login__check-description"
                            role="status"
                        >
                            Senha alterada com sucesso!
                            Entre com sua nova senha.
                        </p>

                    )}

                    {step === "code" && <LoginCode email={email} handleVerifyCode={code => authenticate(() => handleVerifyCode(email, code))} handleSendEmail={sendCode} resendUntil={resendUntil} loading={loading} />}
                    {step === "register" && <VerifiedRegister key={email} email={email} handleRegister={register} loading={loading} />}
                    {error && <p className="login__check-error storefront-login__error" role="alert">{error}</p>}
                    {step !== "check" && <button className="storefront-login__back" type="button" disabled={loading} onClick={goBack}><FiArrowLeft aria-hidden="true" /> {step === "method" || step === "register" ? "Alterar e-mail" : "Voltar"}</button>}
                </div>
            </section>
        </main>
    )
}
