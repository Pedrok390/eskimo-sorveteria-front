import { FiMail, FiLock } from "react-icons/fi"
export default function LoginConfirm({ maskEmail, handleSendEmail, handleUsePassword, loading }) {
    return (
        <div className="login__confirm">
            <h2 className="login__check-title">Como deseja entrar?</h2>
            <p className="login__check-description">Escolha como acessar sua conta.</p>
            <p className="storefront-login__email">{maskEmail}</p>
            <button className="login__check-button" type="button" onClick={handleSendEmail} disabled={loading}><FiMail aria-hidden="true"/> {loading ? "Enviando..." : "Receber código por e-mail"}</button>
            <button className="login__confirm-button" type="button" onClick={handleUsePassword} disabled={loading}><FiLock aria-hidden="true" /> Entrar com senha</button>
        </div>
    )
}
