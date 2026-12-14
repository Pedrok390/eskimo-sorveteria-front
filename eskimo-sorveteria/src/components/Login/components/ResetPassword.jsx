import { useEffect, useState } from "react"
import { FiEye, FiEyeOff } from "react-icons/fi"

import {

    validateResetCode,

    validateNewPassword

} from "../../../utils/passwordResetValidation"

export default function ResetPassword({

    email,

    onSend,

    onVerify,

    onReset,

    loading

}) {

    const [step, setStep] = useState("request")

    const [code, setCode] = useState("")

    const [password, setPassword] = useState("")

    const [confirmation, setConfirmation] = useState("")

    const [showPassword, setShowPassword] = useState(false)

    const [error, setError] = useState("")

    const [authorization, setAuthorization] = useState(null)

    const [resendUntil, setResendUntil] = useState(0)

    const [now, setNow] = useState(Date.now)

    const remaining = Math.max(

        0,

        Math.ceil((resendUntil - now) / 1000)
    )

    const authorizationExpired = Boolean(

        authorization &&

        now >= authorization.expiresAt
    )

    useEffect(() => {

        const timer = setInterval(

            () => setNow(Date.now()),

            1000
        )

        return () => clearInterval(timer)

    }, [])

    function clearPassword() {

        setPassword("")
        setConfirmation("")
        setShowPassword(false)
    }

    async function send() {

        if (loading || remaining > 0) {

            return
        }

        setError("")

        const success = await onSend()

        if (!success) {

            return
        }

        const timestamp = Date.now()

        setCode("")
        clearPassword()
        setAuthorization(null)
        setNow(timestamp)
        setResendUntil(timestamp + 60000)
        setStep("code")
    }

    async function verify(event) {

        event.preventDefault()

        if (loading || step !== "code") {

            return
        }

        const validation =
            validateResetCode(code)

        setError(validation)

        if (validation) {

            return
        }

        const result = await onVerify(code)

        if (!result) {

            return
        }

        const timestamp = Date.now()

        setAuthorization({

            resetToken: result.resetToken,

            expiresAt:

                timestamp +

                result.expiresInSeconds * 1000
        })

        setNow(timestamp)

        // O codigo nao sera mais necessario.

        setCode("")

        clearPassword()

        setStep("password")
    }

    function reset(event) {

        event.preventDefault()

        if (

            loading ||

            step !== "password" ||

            !authorization ||

            authorizationExpired

        ) {

            return
        }

        const validation = validateNewPassword({

            password,

            confirmation
        })

        setError(validation)

        if (validation) {

            return
        }

        onReset({

            resetToken: authorization.resetToken,

            password,

            confirmation
        })
    }

    function restart() {

        setAuthorization(null)

        setCode("")

        clearPassword()

        setError("")

        setStep("request")
    }

    // =================================
    // SOLICITAR CODIGO
    // =================================

    if (step === "request") {

        return (

            <div className="login__check">

                <h2 className="login__check-title">

                    Recupere sua senha

                </h2>

                <p className="storefront-login__email">

                    {email}

                </p>

                <p className="login__check-description">

                    Enviaremos um código de recuperação
                    para seu e-mail.

                </p>

                <button
                    className="login__check-button"
                    type="button"
                    onClick={send}
                    disabled={loading || remaining > 0}
                >

                    {loading

                        ? "Enviando..."

                        : remaining > 0

                            ? "Aguarde " + remaining + "s"

                            : "Enviar código de recuperação"}

                </button>

            </div>
        )
    }

    // =================================
    // CONFIRMAR CODIGO
    // =================================

    if (step === "code") {

        return (

            <form

                className="login__check"

                onSubmit={verify}

            >

                <h2 className="login__check-title">

                    Confirme o código

                </h2>

                <p className="storefront-login__email">

                    {email}

                </p>

                <p className="login__check-description">

                    Digite o código de 6 dígitos enviado
                    para seu e-mail. Ele é válido por
                    5 minutos.

                </p>

                <label

                    className="login__check-label"

                    htmlFor="password-reset-code"

                >

                    Código de recuperação

                </label>

                <input

                    id="password-reset-code"

                    className="login__check-input storefront-login__code"

                    type="text"

                    inputMode="numeric"

                    autoComplete="one-time-code"

                    maxLength={6}

                    pattern="[0-9]{6}"

                    placeholder="000000"

                    value={code}

                    disabled={loading}

                    onChange={event =>

                        setCode(

                            event.target.value

                                .replace(/\D/g, "")

                                .slice(0, 6)
                        )
                    }

                    required

                />

                {error && (

                    <p

                        className="login__check-error"

                        role="alert"

                    >

                        {error}

                    </p>
                )}

                <button

                    className="login__check-button"

                    type="submit"

                    disabled={loading || code.length !== 6}

                >

                    {loading

                        ? "Confirmando..."

                        : "Confirmar código"}

                </button>

                <button

                    className="login__check-resend"

                    type="button"

                    disabled={loading || remaining > 0}

                    onClick={send}

                >

                    {remaining > 0

                        ? "Reenviar código em " + remaining + "s"

                        : "Reenviar código"}

                </button>

            </form>
        )
    }

    // =================================
    // AUTORIZACAO EXPIRADA
    // =================================

    if (authorizationExpired || !authorization) {

        return (

            <div className="login__check">

                <h2 className="login__check-title">

                    Autorização expirada

                </h2>

                <p className="login__check-description">

                    Solicite um novo código para
                    continuar a recuperação.

                </p>

                <button

                    className="login__check-button"

                    type="button"

                    onClick={restart}

                    disabled={loading}

                >

                    Solicitar novo código

                </button>

            </div>
        )
    }

    // =================================
    // NOVA SENHA
    // =================================

    return (

        <form

            className="login__check"

            onSubmit={reset}

        >

            <h2 className="login__check-title">

                Crie uma nova senha

            </h2>

            <p className="storefront-login__email">

                {email}

            </p>

            <p

                className="login__check-description"

                role="status"

            >

                Código confirmado com sucesso!
                Agora você pode criar sua nova senha.

            </p>

            <label

                className="login__check-label"

                htmlFor="password-reset-new"

            >

                Nova senha

            </label>

            <div className="storefront-login__password">

                <input

                    id="password-reset-new"

                    className="login__check-input"

                    type={showPassword ? "text" : "password"}

                    autoComplete="new-password"

                    minLength={8}

                    placeholder="Pelo menos 8 caracteres"

                    value={password}

                    disabled={loading}

                    onChange={event =>

                        setPassword(event.target.value)
                    }

                    required

                />

                <button

                    type="button"

                    aria-label={

                        showPassword

                            ? "Ocultar senha"

                            : "Mostrar senha"
                    }

                    aria-pressed={showPassword}

                    disabled={loading}

                    onClick={() =>

                        setShowPassword(value => !value)
                    }

                >

                    {showPassword

                        ? <FiEyeOff />

                        : <FiEye />}

                </button>

            </div>

            <label

                className="login__check-label"

                htmlFor="password-reset-confirmation"

            >

                Confirmar nova senha

            </label>

            <input

                id="password-reset-confirmation"

                className="login__check-input"

                type={showPassword ? "text" : "password"}

                autoComplete="new-password"

                value={confirmation}

                disabled={loading}

                onChange={event =>

                    setConfirmation(event.target.value)
                }

                required

            />

            {error && (

                <p

                    className="login__check-error"

                    role="alert"

                >

                    {error}

                </p>
            )}

            <button

                className="login__check-button"

                type="submit"

                disabled={

                    loading ||

                    !password ||

                    !confirmation
                }

            >

                {loading

                    ? "Salvando..."

                    : "Salvar nova senha"}

            </button>

            <button

                className="login__check-resend"

                type="button"

                disabled={loading}

                onClick={restart}

            >

                Reiniciar recuperação

            </button>

        </form>
    )
}
