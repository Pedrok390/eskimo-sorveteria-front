import { useEffect, useRef, useState } from "react"

import Register from "./Register"

import api from "../../../utils/api"

export default function VerifiedRegister({

    email,

    handleRegister,

    loading

}) {

    const [step, setStep] = useState("request")

    const [code, setCode] = useState("")

    const [error, setError] = useState("")

    const [busy, setBusy] = useState(false)

    const [authorization, setAuthorization] = useState(null)

    const [resendUntil, setResendUntil] = useState(0)

    const [now, setNow] = useState(Date.now)

    const running = useRef(false)

    const mounted = useRef(true)

    const pending = loading || busy

    const remaining = Math.max(

        0,

        Math.ceil((resendUntil - now) / 1000)
    )

    const expired = Boolean(

        authorization &&

        now >= authorization.expiresAt
    )

    useEffect(() => {

        mounted.current = true

        const timer = setInterval(

            () => setNow(Date.now()),

            1000
        )

        return () => {

            mounted.current = false

            clearInterval(timer)
        }

    }, [])

    async function execute(action) {

        if (running.current || loading) {

            return
        }

        running.current = true

        setBusy(true)

        setError("")

        try {

            await action()

        } catch (requestError) {

            if (!mounted.current) {

                return
            }

            setError(

                requestError.message ||

                "Não foi possível continuar. Tente novamente."
            )

            if (requestError.status === 429) {

                const seconds = Number(

                    requestError.retryAfterSeconds
                )

                const timestamp = Date.now()

                setNow(timestamp)

                setResendUntil(

                    timestamp +

                    (seconds > 0 && Number.isFinite(seconds)
                        ? seconds
                        : 60) * 1000
                )
            }

        } finally {

            running.current = false

            if (mounted.current) {

                setBusy(false)
            }
        }
    }

    // =================================
    // SOLICITAR CODIGO
    // =================================

    function sendCode() {

        if (pending || remaining > 0) {

            return
        }

        return execute(async () => {

            await api.requestRegistrationCode(email)

            if (!mounted.current) {

                return
            }

            const timestamp = Date.now()

            setCode("")

            setAuthorization(null)

            setNow(timestamp)

            setResendUntil(timestamp + 60000)

            setStep("code")
        })
    }

    // =================================
    // CONFIRMAR CODIGO
    // =================================

    function verifyCode(event) {

        event.preventDefault()

        if (

            pending ||

            step !== "code" ||

            !/^\d{6}$/.test(code)

        ) {

            return
        }

        return execute(async () => {

            const result =

                await api.verifyRegistrationCode(

                    email,

                    code
                )

            if (!mounted.current) {

                return
            }

            if (

                typeof result?.registrationToken !== "string" ||

                !/^[a-f0-9]{64}$/.test(result.registrationToken) ||

                result.expiresInSeconds !== 600

            ) {

                throw new Error(

                    "Não foi possível confirmar seu e-mail."
                )
            }

            const timestamp = Date.now()

            setAuthorization({

                token: result.registrationToken,

                expiresAt:

                    timestamp + result.expiresInSeconds * 1000
            })

            setCode("")

            setNow(timestamp)

            setStep("register")
        })
    }

    // =================================
    // FINALIZAR CADASTRO
    // =================================

    function finishRegistration(data) {

        if (

            pending ||

            step !== "register" ||

            !authorization ||

            Date.now() >= authorization.expiresAt

        ) {

            setNow(Date.now())

            return
        }

        return handleRegister({

            ...data,

            email,

            registrationToken: authorization.token
        })
    }

    function restart() {

        setAuthorization(null)

        setCode("")

        setError("")

        setStep("request")
    }

    // =================================
    // TELA DE ENVIO
    // =================================

    if (step === "request") {

        return (

            <div className="login__check">

                <h2 className="login__check-title">

                    Confirme seu e-mail

                </h2>

                <p className="storefront-login__email">

                    {email}

                </p>

                <p className="login__check-description">

                    Antes de criar sua conta, precisamos
                    confirmar seu endereço de e-mail.

                </p>

                {error && (

                    <p className="login__check-error" role="alert">

                        {error}

                    </p>
                )}

                <button

                    className="login__check-button"

                    type="button"

                    disabled={pending || remaining > 0}

                    onClick={sendCode}

                >

                    {pending

                        ? "Enviando..."

                        : remaining > 0

                            ? "Aguarde " + remaining + "s"

                            : "Enviar código de confirmação"}

                </button>

            </div>
        )
    }

    // =================================
    // TELA DE CONFIRMACAO
    // =================================

    if (step === "code") {

        return (

            <form

                className="login__check"

                onSubmit={verifyCode}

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

                    htmlFor="registration-email-code"

                >

                    Código de confirmação

                </label>

                <input

                    id="registration-email-code"

                    className="login__check-input storefront-login__code"

                    type="text"

                    inputMode="numeric"

                    autoComplete="one-time-code"

                    maxLength={6}

                    pattern="[0-9]{6}"

                    placeholder="000000"

                    value={code}

                    disabled={pending}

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

                    <p className="login__check-error" role="alert">

                        {error}

                    </p>
                )}

                <button

                    className="login__check-button"

                    type="submit"

                    disabled={pending || code.length !== 6}

                >

                    {pending

                        ? "Confirmando..."

                        : "Confirmar código"}

                </button>

                <button

                    className="login__check-resend"

                    type="button"

                    disabled={pending || remaining > 0}

                    onClick={sendCode}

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

    if (expired || !authorization) {

        return (

            <div className="login__check">

                <h2 className="login__check-title">

                    Confirmação expirada

                </h2>

                <p className="login__check-description">

                    Confirme seu e-mail novamente
                    para concluir o cadastro.

                </p>

                <button

                    className="login__check-button"

                    type="button"

                    disabled={pending}

                    onClick={restart}

                >

                    Solicitar novo código

                </button>

            </div>
        )
    }

    // =================================
    // FORMULARIO ORIGINAL DE CADASTRO
    // =================================

    return (

        <>

            <p

                className="login__check-description"

                role="status"

            >

                E-mail confirmado com sucesso!
                Complete seus dados para criar sua conta.

            </p>

            <Register

                email={email}

                handleRegister={finishRegistration}

                loading={pending}

            />

            <button

                className="login__check-resend"

                type="button"

                disabled={pending}

                onClick={restart}

            >

                Reiniciar confirmação de e-mail

            </button>

        </>
    )
}
