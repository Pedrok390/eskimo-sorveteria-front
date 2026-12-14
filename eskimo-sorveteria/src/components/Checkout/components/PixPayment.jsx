
import { useEffect, useState } from "react"

import {

    getPixExitDestination

} from "../../../utils/pixCheckoutNavigation.mjs"

import {
    IoCopyOutline,
    IoTimeOutline,
    IoShieldCheckmarkOutline,
    IoQrCodeOutline,
    IoCheckmarkCircleOutline,
    IoAlertCircleOutline,
    IoCloseCircleOutline
} from "react-icons/io5"

export default function PixPayment({

    checkout,
    onRefresh,
    onCancel,
    onStartNewCheckout,
    refreshing,
    error

}) {

    const [copied, setCopied] = useState(false)
    const [copyError, setCopyError] = useState("")
    const [now, setNow] = useState(Date.now())

    const payment = checkout.payment || {}

    const exitDestination =
        getPixExitDestination(checkout)

    // =====================================
    // SITUAÇÃO DO PEDIDO
    // =====================================

    const approved =
        checkout.paymentStatus === "paid"

    const completed =
        checkout.status === "completed" &&
        approved

    const cancelled =
        checkout.status === "cancelled" &&
        checkout.paymentStatus === "unpaid"

    const needsReview =
        Boolean(checkout.needsReview) ||
        checkout.paymentStatus === "needs_review"

    const deliveryReview =
        approved &&
        checkout.deliveryStatus === "quote_review"

    const requiresRecovery =
        Boolean(checkout.requiresRecovery)

    const terminalPayment =
        ["cancelled", "rejected"].includes(
            payment.status
        )

    // =====================================
    // CONTAGEM REGRESSIVA
    // =====================================

    const expiresAt =
        Date.parse(payment.expiresAt)

    const remainingSeconds =
        Number.isFinite(expiresAt)

            ? Math.max(
                0,
                Math.ceil((expiresAt - now) / 1000)
            )

            : null

    const minutes =
        Math.floor((remainingSeconds || 0) / 60)

    const seconds =
        (remainingSeconds || 0) % 60

    const formattedTime =
        `${String(minutes).padStart(2, "0")}:` +
        `${String(seconds).padStart(2, "0")}`

    const expired =
        remainingSeconds === 0

    // =====================================
    // DISPONIBILIDADE DO PIX
    // =====================================

    const canPay =

        checkout.status === "submitted" &&

        checkout.paymentStatus === "unpaid" &&

        !needsReview &&

        !requiresRecovery &&

        payment.status === "processing" &&

        payment.attemptStatus === "pending" &&

        remainingSeconds !== null &&

        !expired &&

        Boolean(payment.qrCode)

    const canCancel =

        ["open", "submitted"].includes(
            checkout.status
        ) &&

        checkout.paymentStatus === "unpaid" &&

        !needsReview

    // =====================================
    // ATUALIZAR CONTADOR
    // =====================================

    useEffect(() => {

        const timer = setInterval(
            () => setNow(Date.now()),
            1000
        )

        return () => clearInterval(timer)

    }, [])

    useEffect(() => {

        setCopied(false)
        setCopyError("")

    }, [payment.qrCode])

    // =====================================
    // COPIAR PIX
    // =====================================

    async function handleCopyPix() {

        if (
            !canPay ||
            refreshing ||
            Date.now() >= expiresAt
        ) {
            return
        }

        try {

            await navigator.clipboard.writeText(
                payment.qrCode
            )

            setCopied(true)
            setCopyError("")

        } catch {

            setCopied(false)

            setCopyError(
                "Não foi possível copiar automaticamente. " +
                "Selecione e copie o código manualmente."
            )
        }
    }

    // =====================================
    // FORMATAR VALOR
    // =====================================

    const formattedAmount =
        Number(checkout.amount).toLocaleString(
            "pt-BR",
            {
                style: "currency",
                currency: "BRL"
            }
        )

    // =====================================
    // ÍCONE PRINCIPAL
    // =====================================

    const Icon =
        needsReview
            ? IoAlertCircleOutline
            : cancelled
                ? IoCloseCircleOutline
                : approved
                    ? IoCheckmarkCircleOutline
                    : IoQrCodeOutline

    // =====================================
    // RENDERIZAÇÃO
    // =====================================

    return (

        <section className="pix-payment pix-payment--compact">

            <div className="pix-payment__heading">

            <Icon
                className={
                    "pix-payment__icon" +
                    (
                        approved && !needsReview
                            ? " pix-payment__icon--success"
                            : ""
                    )
                }
                aria-hidden="true"
            />

            <strong className="pix-payment__amount">
                {formattedAmount}
            </strong>

            </div>

            {/* FRETE EM ANÁLISE */}

            {deliveryReview ? (

                <div role="status">

                    <h3>
                        Pagamento recebido!
                    </h3>

                    <p className="pix-payment__description">
                        Seu pagamento foi confirmado.
                        Estamos verificando a entrega.
                        Não realize outro pagamento.
                    </p>

                </div>

            ) : needsReview ? (

                <p
                    className="checkout__error"
                    role="alert"
                >
                    Esta compra precisa ser verificada.
                    Não realize outro pagamento.
                </p>

            ) : completed ? (

                <div
                    className="pix-payment__success"
                    role="status"
                >

                    <h3 className="pix-payment__success-title">
                        Pedido confirmado!
                    </h3>

                    <p className="pix-payment__description">
                        Seu pagamento foi recebido e
                        seu pedido foi registrado com sucesso.
                    </p>

                    {checkout.orderId && (

                        <p>
                            Pedido: {checkout.orderId}
                        </p>

                    )}

                </div>

            ) : approved ? (

                <div
                    className="pix-payment__success"
                    role="status"
                >

                    <h3 className="pix-payment__success-title">
                        Pagamento aprovado!
                    </h3>

                    <p className="pix-payment__description">
                        Estamos finalizando seu pedido.
                    </p>

                </div>

            ) : cancelled ? (

                <div role="status">

                    <h3>
                        Compra cancelada
                    </h3>

                    <p className="pix-payment__description">
                        Esta compra foi encerrada.
                    </p>

                </div>

            ) : requiresRecovery ? (

                <p
                    className="checkout__error"
                    role="alert"
                >
                    Não foi possível confirmar a geração
                    da cobrança. Consulte a situação
                    antes de tentar pagar novamente.
                </p>

            ) : terminalPayment ? (

                <p
                    className="checkout__error"
                    role="alert"
                >
                    A cobrança não está disponível.
                    Você pode solicitar o cancelamento
                    desta compra.
                </p>

            ) : expired ? (

                <p
                    className="checkout__error"
                    role="alert"
                >
                    O prazo do Pix terminou.
                    Aguarde a verificação da cobrança
                    ou solicite o cancelamento.
                </p>

            ) : payment.attemptStatus === "processing" ? (

                <p
                    className="pix-payment__description"
                    role="status"
                >
                    Pagamento em processamento.
                    Aguarde a confirmação.
                </p>

            ) : !canPay ? (

                <p
                    className="pix-payment__description"
                    role="status"
                >
                    O código Pix ainda não está disponível.
                    Consulte a situação da compra.
                </p>

            ) : null}

            {/* QR CODE */}

            {canPay && (

                <>

                    <div className="pix-payment__timer">

                        <IoTimeOutline aria-hidden="true" />

                        <span>
                            Pix válido por {formattedTime}
                        </span>

                    </div>

                    <p className="pix-payment__description">
                        Abra o aplicativo do seu banco
                        e escaneie o QR Code ou utilize
                        o Pix Copia e Cola.
                    </p>

                    <div className="pix-payment__methods">

                    {payment.qrCodeBase64 && (

                        <img
                            className="pix-payment__qr-code"
                            src={
                                `data:image/png;base64,${payment.qrCodeBase64}`
                            }
                            alt="QR Code para pagamento Pix"
                        />

                    )}

                    {/* PIX COPIA E COLA */}

                    <div className="pix-payment__copy">

                        <label
                            htmlFor="pix-copy-code"
                            className="pix-payment__label"
                        >
                            Pix Copia e Cola
                        </label>

                        <input
                            type="text"
                            id="pix-copy-code"
                            className="pix-payment__code"
                            value={payment.qrCode}
                            readOnly
                            spellCheck={false}
                            autoComplete="off"
                            onFocus={
                                event => event.target.select()
                            }
                        />

                        <button
                            className="pix-payment__button"
                            type="button"
                            onClick={handleCopyPix}
                            disabled={refreshing}
                        >

                            <IoCopyOutline aria-hidden="true" />

                            {copied
                                ? "Código copiado!"
                                : "Copiar código Pix"}

                        </button>

                        {copied && (

                            <span
                                className="pix-payment__copy-feedback"
                                role="status"
                            >
                                Código copiado para a
                                área de transferência.
                            </span>

                        )}

                        {copyError && (

                            <p
                                className="checkout__error"
                                role="alert"
                            >
                                {copyError}
                            </p>

                        )}

                    </div>

                    </div>

                    <div
                        className="pix-payment__status"
                        role="status"
                    >

                        <span
                            className="pix-payment__status-dot"
                            aria-hidden="true"
                        />

                        Aguardando pagamento...

                        <p className="pix-payment__description">
                            A confirmação do pagamento será
                            realizada automaticamente.
                        </p>

                    </div>

                </>

            )}

            {/* MENSAGENS DE ERRO */}

            {error && (

                <p
                    className="checkout__error"
                    role="alert"
                >
                    {error}
                </p>

            )}

            <div className="pix-payment__actions">

            {/* CONSULTAR PAGAMENTO */}

            {((!completed && !cancelled) || needsReview) && (

                <button
                    className="pix-payment__refresh"
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing}
                >

                    {refreshing
                        ? "Consultando..."
                        : "Atualizar situação do pagamento"}

                </button>

            )}

            {/* CANCELAR COMPRA */}

            {canCancel && (

                <button
                    className="pix-payment__cancel"
                    type="button"
                    onClick={onCancel}
                    disabled={refreshing}
                >
                    Cancelar compra
                </button>

            )}

            </div>

            {/* INICIAR NOVA COMPRA */}

            {exitDestination && (

                <>

                    <button
                        className="pix-payment__button"
                        type="button"
                        onClick={onStartNewCheckout}
                        disabled={refreshing}
                    >
                        {

                            approved

                                ? "Ir para meus pedidos"

                                : "Iniciar nova compra"
                        }
                    </button>

                    <p className="pix-payment__description">
                        {

                            approved

                                ? "Acompanhe a situação do seu pedido pela sua conta."

                                : "Você será redirecionado para a página inicial."
                        }
                    </p>

                </>

            )}

            {!exitDestination && (

                <p className="pix-payment__description">
                    Fechar esta janela não cancela
                    o pagamento.
                </p>

            )}

            {/* SEGURANÇA */}

            <div className="pix-payment__security">

                <IoShieldCheckmarkOutline
                    aria-hidden="true"
                />

                <span>
                    Pagamento processado pelo Mercado Pago
                </span>

            </div>

        </section>
    )
}
