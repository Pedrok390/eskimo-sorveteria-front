import { useEffect, useState, useRef } from "react"
import {
    IoCopyOutline,
    IoTimeOutline,
    IoShieldCheckmarkOutline,
    IoQrCodeOutline,
    IoCheckmarkCircleOutline
} from "react-icons/io5"

const PIX_POLLING_INTERVAL = 10000

const PIX_POLLING_ERROR_INTERVAL = 30000

const PIX_POLLING_STATUSES = [
    "creating",
    "awaiting_payment"
]

export default function PixPayment({ checkout, onRefresh, refreshing, error }) {
    const [copied, setCopied] = useState(false)
    const [copyError, setCopyError] = useState("")
    const [now, setNow] = useState(Date.now())

    const payment = checkout.payment || {}
    const expiresAt = Date.parse(payment.expiresAt)
    const remainingSeconds = Number.isFinite(expiresAt)
        ? Math.max(0, Math.ceil((expiresAt - now) / 1000))
        : null

    const minutes = Math.floor((remainingSeconds || 0) / 60)
    const seconds = (remainingSeconds || 0) % 60
    const formattedTime = `${String(minutes).padStart(2, "0")}:` +
        `${String(seconds).padStart(2, "0")}`

    const expired = remainingSeconds === 0
    const approved = checkout.status === "payment_approved" && payment.status === "approved"
    const terminalUnpaid = ["cancelled", "rejected", "refunded", "charged_back"].includes(payment.status)
    const canPay = checkout.status === "awaiting_payment" &&
        payment.status === "pending" &&
        remainingSeconds !== null && !expired && Boolean(payment.qrCode)

    // Contagem regressiva sempre calculada a partir da expiração do servidor.
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
    }, [])

    useEffect(() => {
        setCopied(false)
        setCopyError("")
    }, [payment.qrCode])

    // =====================================
    // REFERÊNCIA DA FUNÇÃO DE CONSULTA
    // =====================================

    const refreshRef = useRef(onRefresh)

    useEffect(() => {
        refreshRef.current = onRefresh
    }, [onRefresh])

    // =====================================
    // POLLING AUTOMÁTICO
    // =====================================

    const checkoutId = checkout.checkoutId
    const checkoutStatus = checkout.status

    useEffect(() => {

        if (
            !checkoutId ||
            !PIX_POLLING_STATUSES.includes(checkoutStatus)
        ) {
            return
        }

        let active = true
        let timeoutId

        async function pollPayment() {

            if (!active) return

            let success = false

            try {
                if (document.visibilityState === "visible") {
                    success = await refreshRef.current()
                } else {
                    success = true
                }
            } catch {
                success = false
            }

            if (!active) return

            timeoutId = setTimeout(
                pollPayment,

                success
                    ? PIX_POLLING_INTERVAL
                    : PIX_POLLING_ERROR_INTERVAL
            )
        }

        timeoutId = setTimeout(
            pollPayment,
            PIX_POLLING_INTERVAL
        )

        return () => {
            active = false
            clearTimeout(timeoutId)
        }

    }, [checkoutId, checkoutStatus])


    async function handleCopyPix() {
        if (!canPay || Date.now() >= expiresAt) return
        try {
            await navigator.clipboard.writeText(payment.qrCode)
            setCopied(true)
            setCopyError("")
        } catch {
            setCopied(false)
            setCopyError(
                "Não foi possível copiar automaticamente. Selecione e copie o código manualmente."
            )
        }
    }

    const formattedAmount = Number(checkout.amount).toLocaleString("pt-BR", {
        style: "currency", currency: "BRL"
    })

    // O título é renderizado pelo Popup existente, sem duplicação.
    return (
        <section className="pix-payment">
            {approved ? (
                <IoCheckmarkCircleOutline
                    className="pix-payment__icon pix-payment__icon--success"
                    aria-hidden="true"
                />
            ) : (
                <IoQrCodeOutline
                    className="pix-payment__icon"
                    aria-hidden="true"
                />
            )}
            <strong className="pix-payment__amount">{formattedAmount}</strong>

            {checkout.status === "needs_review" ? (
                <p className="checkout__error" role="alert">
                    Esta tentativa precisa ser verificada. Não realize outro pagamento.
                </p>
            ) : approved ? (
                <div
                    className="pix-payment__success"
                    role="status"
                >
                    <h3 className="pix-payment__success-title">
                        Pagamento aprovado!
                    </h3>

                    <p className="pix-payment__description">
                        Seu pagamento foi recebido com sucesso.
                    </p>

                    <p className="pix-payment__description">
                        Estamos aguardando a confirmação
                        do seu pedido.
                    </p>
                </div>
            ) : checkout.status === "creating" ? (
                <p className="pix-payment__description" role="status">
                    Seu pagamento está sendo gerado. Consulte novamente em instantes.
                </p>
            ) : terminalUnpaid ? (
                <p className="checkout__error" role="alert">
                    A cobrança não está disponível para pagamento. Verifique a situação antes de pagar novamente.
                </p>
            ) : expired ? (
                <p className="checkout__error" role="alert">
                    O prazo de pagamento terminou. Aguarde a verificação da cobrança antes de realizar outro pagamento.
                </p>
            ) : payment.status === "in_process" ? (
                <p className="pix-payment__description" role="status">
                    Pagamento em processamento. Aguarde a confirmação; não pague novamente.
                </p>
            ) : !canPay ? (
                <p className="pix-payment__description" role="status">
                    O código Pix ainda não está disponível. Consulte novamente a cobrança.
                </p>
            ) : null}

            {canPay && (
                <>
                    <div className="pix-payment__timer">
                        <IoTimeOutline aria-hidden="true" />
                        <span>Pix válido por {formattedTime}</span>
                    </div>
                    <p className="pix-payment__description">
                        Abra o aplicativo do seu banco e escaneie o QR Code ou utilize o Pix Copia e Cola.
                    </p>
                    {payment.qrCodeBase64 && (
                        <img
                            className="pix-payment__qr-code"
                            src={`data:image/png;base64,${payment.qrCodeBase64}`}
                            alt="QR Code para pagamento Pix"
                        />
                    )}
                    <div className="pix-payment__copy">
                        <label htmlFor="pix-copy-code" className="pix-payment__label">Pix Copia e Cola</label>
                        <textarea
                            id="pix-copy-code"
                            className="pix-payment__code"
                            value={payment.qrCode}
                            readOnly
                            onFocus={(event) => event.target.select()}
                        />
                        <button className="pix-payment__button" type="button" onClick={handleCopyPix}>
                            <IoCopyOutline aria-hidden="true" />
                            {copied ? "Código copiado!" : "Copiar código Pix"}
                        </button>
                        {copied && <span className="pix-payment__copy-feedback" role="status">Código copiado para a área de transferência.</span>}
                        {copyError && <p className="checkout__error" role="alert">{copyError}</p>}
                    </div>
                    <div className="pix-payment__status" role="status">
                        <span className="pix-payment__status-dot" aria-hidden="true" />
                        Aguardando pagamento...
                        <p className="pix-payment__description">
                            A confirmação do pagamento será
                            realizada automaticamente.
                        </p>
                    </div>
                </>
            )}

            {error && <p className="checkout__error" role="alert">{error}</p>}

            <button
                className="pix-payment__refresh"
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
            >
                {refreshing ? "Consultando..." : "Consultar situação da cobrança"}
            </button>
            <p className="pix-payment__description">
                Fechar esta janela não cancela o pagamento.
            </p>
            <div className="pix-payment__security">
                <IoShieldCheckmarkOutline aria-hidden="true" />
                <span>Pagamento processado pelo Mercado Pago</span>
            </div>
        </section>
    )
}
