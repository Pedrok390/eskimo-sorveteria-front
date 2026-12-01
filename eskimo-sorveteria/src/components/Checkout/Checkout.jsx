import { useContext, useEffect, useRef, useState, useCallback } from "react"
import { Link, Navigate } from "react-router-dom"
import { IoLocationOutline } from "react-icons/io5"

import CurrentCartContext from "../../contexts/CurrentCartContext"
import AccountAddressForm from "../Account/components/AccountAddressForm"
import Popup from "../Catalog/components/Popup/Popup"
import PaymentMethods from "./components/PaymentMethods"
import PixPayment from "./components/PixPayment"
import { formatCpf, normalizeCpf, isValidCpf } from "../../utils/cpf"

import eskimoLogo from "../../images/eskimo-logo.png"

const formatMoney = (value) =>
    Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    })

// Apenas a interface de testes; não substitui a proteção no backend.
const pixTestEnabled = import.meta.env.VITE_PIX_TEST_ENABLED === "true"
const PIX_POLLING_INTERVAL = 10000

const PIX_POLLING_ERROR_INTERVAL = 30000

const PIX_POLLING_STATUSES = [
    "creating",
    "awaiting_payment"
]
export default function Checkout(props) {
    const { currentClient, storeId, isLoggedIn, isCheckingAuth } =
        useContext(CurrentCartContext)

    if (isCheckingAuth) {
        return (
            <main className="checkout">
                <p>Verificando sua sessão...</p>
            </main>
        )
    }

    if (!isLoggedIn) {
        return <Navigate to="/sign" replace state={{ from: "/checkout" }} />
    }

    const clientId = currentClient?._id || currentClient?.id

    if (!clientId || !storeId) {
        return (
            <main className="checkout">
                <p role="alert" className="checkout__error">
                    Não foi possível identificar o cliente ou a loja.
                </p>
            </main>
        )
    }

    // Reinicia os estados locais quando a sessão ou a loja mudar.
    const pixStorageKey = `pix-checkout:${storeId}:${clientId}`

    return (
        <CheckoutContent
            key={pixStorageKey}
            {...props}
            pixStorageKey={pixStorageKey}
        />
    )
}

function CheckoutContent({
    onSearchAddress,
    onAddAddress,
    onQuoteDelivery,
    enabledPaymentMethods = [],
    paymentMethodsLoading,
    paymentMethodsError,
    onCreatePixCheckout,
    onGetPixCheckout,
    onRecoverPixCheckout,
    pixStorageKey
}) {
    const {
        cart,
        cartCalculation,
        cartLoading,
        cartError,
        products,
        currentClient
    } = useContext(CurrentCartContext)

    // =====================================
    // ENDEREÇOS
    // =====================================
    const [selectedAddressId, setSelectedAddressId] = useState("")
    const [showAddressForm, setShowAddressForm] = useState(false)
    const [savingAddress, setSavingAddress] = useState(false)
    const [addressError, setAddressError] = useState("")
    const addresses = currentClient?.addresses || []

    // =====================================
    // FRETE
    // =====================================
    const [deliveryQuote, setDeliveryQuote] = useState(null)
    const [deliveryLoading, setDeliveryLoading] = useState(false)
    const [deliveryError, setDeliveryError] = useState("")
    const [quoteRefreshKey, setQuoteRefreshKey] = useState(0)

    // =====================================
    // PAGAMENTO E CPF
    // =====================================
    const [paymentMethod, setPaymentMethod] = useState("")
    const [cpf, setCpf] = useState("")
    const [cpfTouched, setCpfTouched] = useState(false)

    const cpfIsValid = isValidCpf(cpf)
    const cpfError = cpfTouched && !cpfIsValid
        ? "Informe um CPF válido."
        : ""

    const [pixCheckout, setPixCheckout] = useState(null)
    const [pixRequestId, setPixRequestId] = useState("")
    const [pixLoading, setPixLoading] = useState(false)
    const [pixRefreshing, setPixRefreshing] = useState(false)
    const [pixError, setPixError] = useState("")
    const [pixReady, setPixReady] = useState(false)
    const [pixRecoveryBlocked, setPixRecoveryBlocked] = useState(true)
    const [pixRecoveryVersion, setPixRecoveryVersion] = useState(0)
    const [isPixPopupOpen, setIsPixPopupOpen] = useState(false)

    const pixSubmittingRef = useRef(false)
    const pixRefreshingRef = useRef(false)
    const mountedRef = useRef(false)

    useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
    }, [])

    const hasPixCheckout = Boolean(pixCheckout)

    // =====================================
    // IDENTIFICAR CARRINHO E COTAÇÃO ATUAL
    // =====================================
    const cartSignature = cart
        .map((item) => `${item.productId}:${item.quantity}`)
        .sort()
        .join("|")

    const activeQuote =
        deliveryQuote?.addressId === selectedAddressId &&
        deliveryQuote?.cartSignature === cartSignature &&
        Date.parse(deliveryQuote.expiresAt) > Date.now() &&
        !deliveryLoading && !cartLoading && !cartError
            ? deliveryQuote
            : null

    const orderSummary = activeQuote?.cartCalculation || cartCalculation
    const calculatedItems = orderSummary?.items || []

    const canGeneratePix = Boolean(
        pixTestEnabled && pixReady && !pixRecoveryBlocked &&
        !pixLoading && !pixRefreshing && !hasPixCheckout &&
        !showAddressForm && !savingAddress &&
        cart.length > 0 && selectedAddressId && activeQuote &&
        !cartLoading && !cartError &&
        !paymentMethodsLoading && !paymentMethodsError &&
        enabledPaymentMethods.includes("pix") &&
        paymentMethod === "pix" && cpfIsValid
    )

    // =====================================
    // SELECIONAR FORMA DE PAGAMENTO
    // =====================================
    useEffect(() => {
        setPaymentMethod((current) => {
            if (enabledPaymentMethods.includes(current)) return current
            return enabledPaymentMethods.length === 1
                ? enabledPaymentMethods[0]
                : ""
        })
    }, [enabledPaymentMethods])

    useEffect(() => {
        if (paymentMethod !== "pix") {
            setCpf("")
            setCpfTouched(false)
        }
    }, [paymentMethod])

    // =====================================
    // SELECIONAR ENDEREÇO AUTOMATICAMENTE
    // =====================================
    useEffect(() => {
        const clientAddresses = currentClient?.addresses || []
        setSelectedAddressId((currentId) => {
            const exists = clientAddresses.some(
                (address) => String(address._id) === currentId
            )
            if (exists) return currentId
            return clientAddresses.length > 0
                ? String(clientAddresses[0]._id)
                : ""
        })
    }, [currentClient])

    // =====================================
    // RECUPERAR TENTATIVA PIX
    // =====================================
    useEffect(() => {
        let active = true
        setPixReady(false)
        setPixRecoveryBlocked(true)
        setPixError("")

        async function recoverCheckout() {
            let savedRequestId = null
            try {
                savedRequestId = localStorage.getItem(pixStorageKey)
                if (!active) return
                setPixRequestId(savedRequestId || "")

                if (!savedRequestId) {
                    setPixRecoveryBlocked(false)
                    return
                }

                const checkout = await onRecoverPixCheckout(savedRequestId)
                if (!active) return
                if (!checkout?.checkoutId) {
                    throw new Error("Resposta inválida ao recuperar o Pix.")
                }

                setPixCheckout(checkout)
                setCpf("")
                setCpfTouched(false)
                setShowAddressForm(false)
                setIsPixPopupOpen(true)
            } catch (error) {
                if (!active) return

                if (savedRequestId && error.status === 404 &&
                    error.code === "CHECKOUT_NOT_FOUND") {
                    // A requisição anterior pode ainda estar em andamento.
                    // Uma nova tentativa deverá reutilizar este requestId.
                    setPixRecoveryBlocked(false)
                    setPixError(
                        "Nenhuma cobrança foi localizada até agora. " +
                        "Caso tente novamente, será utilizado o mesmo identificador."
                    )
                } else {
                    setPixRecoveryBlocked(true)
                    setPixError(
                        "Não foi possível verificar a tentativa Pix. " +
                        "Consulte novamente antes de continuar."
                    )
                }
            } finally {
                if (active) setPixReady(true)
            }
        }

        recoverCheckout()
        return () => { active = false }
    }, [pixStorageKey, onRecoverPixCheckout, pixRecoveryVersion])

    // =====================================
    // CALCULAR FRETE AUTOMATICAMENTE
    // =====================================
    useEffect(() => {
        if (!selectedAddressId || cart.length === 0 || hasPixCheckout) {
            setDeliveryQuote(null)
            setDeliveryLoading(false)
            setDeliveryError("")
            return
        }

        let active = true
        let requestTimer
        let refreshTimer
        setDeliveryQuote(null)
        setDeliveryLoading(true)
        setDeliveryError("")

        function scheduleRetry(seconds = 60) {
            if (!active) return
            const delay = Math.max(
                5000,
                Math.min(Number(seconds) * 1000 || 60000, 300000)
            )
            refreshTimer = setTimeout(() => {
                if (active) setQuoteRefreshKey((current) => current + 1)
            }, delay)
        }

        requestTimer = setTimeout(() => {
            onQuoteDelivery(selectedAddressId)
                .then((result) => {
                    if (!active) return
                    const expiresIn = Date.parse(result.expiresAt) - Date.now()
                    if (!Number.isFinite(expiresIn) || expiresIn <= 5000 ||
                        !result.cartCalculation) {
                        setDeliveryError(
                            "Cotação indisponível. Tentaremos novamente automaticamente."
                        )
                        scheduleRetry()
                        return
                    }
                    setDeliveryQuote({
                        ...result,
                        addressId: selectedAddressId,
                        cartSignature
                    })
                    setDeliveryError("")
                    const refreshIn = Math.max(5000, expiresIn - 15000)
                    refreshTimer = setTimeout(() => {
                        if (active) setQuoteRefreshKey((current) => current + 1)
                    }, refreshIn)
                })
                .catch((error) => {
                    if (!active) return
                    setDeliveryQuote(null)
                    setDeliveryError(error.message || "Não foi possível calcular o frete.")
                    scheduleRetry(error.retryAfterSeconds || 60)
                })
                .finally(() => {
                    if (active) setDeliveryLoading(false)
                })
        }, 500)

        return () => {
            active = false
            clearTimeout(requestTimer)
            clearTimeout(refreshTimer)
        }
    }, [selectedAddressId, onQuoteDelivery, quoteRefreshKey, cartSignature,
        cart.length, hasPixCheckout])

    // =====================================
    // MODAL DE ENDEREÇO
    // =====================================
    function handleOpenAddressForm() {
        if (pixLoading || hasPixCheckout) return
        setAddressError("")
        setShowAddressForm(true)
    }

    function handleCloseAddressForm() {
        if (savingAddress) return
        setShowAddressForm(false)
        setAddressError("")
    }

    function handleSaveAddress(data) {
        if (savingAddress) return
        setSavingAddress(true)
        setAddressError("")
        const previousIds = new Set(addresses.map((address) => String(address._id)))
        return onAddAddress(data)
            .then((updatedClient) => {
                const updatedAddresses = updatedClient?.addresses || []
                const newAddress = updatedAddresses.find(
                    (address) => !previousIds.has(String(address._id))
                )
                if (newAddress) setSelectedAddressId(String(newAddress._id))
                setShowAddressForm(false)
            })
            .catch((error) => setAddressError(error.message))
            .finally(() => setSavingAddress(false))
    }

    function handleCpfChange(event) {
        const formattedCpf = formatCpf(event.target.value)
        setCpf(formattedCpf)
        if (normalizeCpf(formattedCpf).length === 11) setCpfTouched(true)
    }

    function handlePaymentMethodChange(method) {
        setPaymentMethod(method)
        if (method !== "pix") {
            setCpf("")
            setCpfTouched(false)
        }
    }

    // =====================================
    // GERAR PIX COM O MESMO REQUEST ID
    // =====================================
    async function handleGeneratePix() {
        setCpfTouched(true)
        if (pixSubmittingRef.current || !canGeneratePix) return
        if (Date.parse(activeQuote.expiresAt) <= Date.now()) {
            setPixError("Aguarde uma cotação de entrega válida.")
            setDeliveryQuote(null)
            setQuoteRefreshKey((current) => current + 1)
            return
        }

        const expectedAmountInCents = Math.round(
            Number(activeQuote.cartCalculation.total) * 100
        )
        if (!Number.isSafeInteger(expectedAmountInCents) || expectedAmountInCents <= 0) {
            setPixError("Valor do pedido inválido.")
            return
        }

        pixSubmittingRef.current = true
        setPixLoading(true)
        setPixError("")

        try {
            let requestId = localStorage.getItem(pixStorageKey)
            // Se outra tela alterou o identificador, recupere antes de enviar.
            if ((requestId || "") !== pixRequestId) {
                setPixRecoveryBlocked(true)
                setPixRecoveryVersion((current) => current + 1)
                return
            }
            if (!requestId) {
                requestId = crypto.randomUUID()
                localStorage.setItem(pixStorageKey, requestId)
            }
            setPixRequestId(requestId)

            const checkout = await onCreatePixCheckout({
                addressId: selectedAddressId,
                cpf: normalizeCpf(cpf),
                requestId,
                expectedAmountInCents
            })
            if (!mountedRef.current) return
            if (!checkout?.checkoutId) {
                throw new Error("Resposta inválida ao gerar o Pix.")
            }
            setPixCheckout(checkout)
            setPixRecoveryBlocked(true)
            setCpf("")
            setCpfTouched(false)
            setIsPixPopupOpen(true)
        } catch (error) {
            if (!mountedRef.current) return
            if (error.code === "CHECKOUT_AMOUNT_CHANGED") {
                // O servidor recusou a cobrança antes de criar o checkout.
                // Manter o identificador, atualizar preço e exigir novo clique.
                setPixError(
                    "O valor do pedido foi atualizado. " +
                    "Confira o novo total antes de continuar."
                )
                setDeliveryQuote(null)
                setQuoteRefreshKey((current) => current + 1)
            } else {
                // Não liberar outro identificador após uma resposta ambígua.
                setPixRecoveryBlocked(true)
                setPixError(error.message ||
                    "Não foi possível gerar o Pix. Verifique a tentativa antes de continuar.")
            }
        } finally {
            pixSubmittingRef.current = false
            if (mountedRef.current) setPixLoading(false)
        }
    }

    // =====================================
    // MODAL PIX (POPUP ORIGINAL)
    // =====================================
    function handleOpenPixPopup() {
        if (pixCheckout) setIsPixPopupOpen(true)
    }

    function handleClosePixPopup() {
        // Fechar a janela não cancela a cobrança nem apaga o requestId.
        setIsPixPopupOpen(false)
    }

    
    const pixCheckoutId = pixCheckout?.checkoutId

    const handleRefreshPixCheckout = useCallback(
        async () => {

            if (
                !pixCheckoutId ||
                pixRefreshingRef.current
            ) {
                return false
            }

            pixRefreshingRef.current = true

            setPixRefreshing(true)
            setPixError("")

            try {

                const checkout = await onGetPixCheckout(
                    pixCheckoutId
                )

                if (!mountedRef.current) {
                    return false
                }

                if (
                    !checkout?.checkoutId ||
                    checkout.checkoutId !== pixCheckoutId
                ) {
                    throw new Error(
                        "Resposta inválida ao consultar o Pix."
                    )
                }

                setPixCheckout(checkout)

                return true

            } catch (error) {

                if (mountedRef.current) {
                    setPixError(
                        error.message ||
                        "Não foi possível consultar o pagamento."
                    )
                }

                return false

            } finally {

                pixRefreshingRef.current = false

                if (mountedRef.current) {
                    setPixRefreshing(false)
                }
            }
        },

        [
            pixCheckoutId,
            onGetPixCheckout
        ]
    )

    // =====================================
    // CONSULTA AUTOMÁTICA DO PAGAMENTO PIX
    // =====================================

    const pixCheckoutStatus = pixCheckout?.status

    useEffect(() => {

        if (
            !isPixPopupOpen ||
            !pixReady ||
            !pixCheckoutId ||
            !PIX_POLLING_STATUSES.includes(
                pixCheckoutStatus
            )
        ) {
            return
        }

        let active = true

        let timeoutId

        async function pollPayment() {

            if (!active) {
                return
            }

            const success =
                await handleRefreshPixCheckout()

            if (!active) {
                return
            }

            const nextInterval = success
                ? PIX_POLLING_INTERVAL
                : PIX_POLLING_ERROR_INTERVAL

            timeoutId = setTimeout(
                pollPayment,
                nextInterval
            )
        }

        timeoutId = setTimeout(
            pollPayment,
            PIX_POLLING_INTERVAL
        )

        // Interromper o polling quando:
        // - A modal for fechada;
        // - O pagamento mudar de status;
        // - O componente for desmontado.

        return () => {

            active = false

            clearTimeout(timeoutId)
        }

    }, [
        isPixPopupOpen,
        pixReady,
        pixCheckoutId,
        pixCheckoutStatus,
        handleRefreshPixCheckout
    ])



    function handleRecoverPixCheckout() {
        if (pixLoading || !pixReady) return
        setPixRecoveryVersion((current) => current + 1)
    }

    // =====================================
    // VERIFICAR TENTATIVA E CARRINHO VAZIO
    // =====================================
    if (!pixReady) {
        return (
            <main className="checkout">
                <p role="status">Verificando tentativas de pagamento...</p>
            </main>
        )
    }

    if (cart.length === 0 && !pixCheckout && !pixRequestId && !pixRecoveryBlocked) {
        return (
            <main className="checkout">
                <section className="checkout__card">
                    <h1 className="checkout__title">Seu carrinho está vazio</h1>
                    <p>Adicione produtos antes de continuar com seu pedido.</p>
                    <Link className="checkout__button" to="/catalog">
                        Ver catálogo
                    </Link>
                </section>
            </main>
        )
    }

    // =====================================
    // RENDERIZAÇÃO DO CHECKOUT
    // =====================================
    return (
        <main className="checkout">
            <div className="checkout__header">
                <h1 className="checkout__title">Finalizar pedido</h1>
                <p className="checkout__description">
                    Confira seu endereço de entrega e os produtos selecionados.
                </p>
            </div>

            <div className="checkout__container">
                <div className="checkout__content">
                    {/* ENDEREÇO DE ENTREGA */}
                    <section className="checkout__card">
                        <div className="checkout__section-header">
                            <div>
                                <h2 className="checkout__subtitle">Endereço de entrega</h2>
                                <p className="checkout__description">
                                    Selecione onde deseja receber seu pedido.
                                </p>
                            </div>
                        </div>

                        {hasPixCheckout ? (
                            <p className="checkout__notice">
                                O endereço da cobrança existente já foi registrado pelo servidor.
                            </p>
                        ) : addresses.length === 0 ? (
                            <p className="checkout__empty">
                                Você ainda não cadastrou nenhum endereço de entrega.
                            </p>
                        ) : (
                            <div className="checkout__addresses">
                                {addresses.map((address) => (
                                    <label
                                        key={address._id}
                                        className={"checkout__address" + (
                                            selectedAddressId === String(address._id)
                                                ? " checkout__address--selected" : ""
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            className="checkout__radio"
                                            name="deliveryAddress"
                                            value={address._id}
                                            checked={selectedAddressId === String(address._id)}
                                            disabled={pixLoading}
                                            onChange={() => setSelectedAddressId(String(address._id))}
                                        />
                                        <IoLocationOutline className="checkout__address-icon" />
                                        <div className="checkout__address-info">
                                            <strong>{address.label || "Endereço"}</strong>
                                            <p>
                                                {address.street}, {address.number}
                                                {address.complement ? ` - ${address.complement}` : ""}
                                            </p>
                                            <p>{address.neighborhood}{" - "}{address.city}/{address.state}</p>
                                            <p>CEP: {address.zipCode}</p>
                                            {address.reference && <p>Referência: {address.reference}</p>}
                                        </div>
                                    </label>
                                ))}
                            </div>
                        )}

                        {!hasPixCheckout && (
                            <button
                                className="checkout__add-address"
                                type="button"
                                onClick={handleOpenAddressForm}
                                disabled={pixLoading}
                            >
                                + Adicionar novo endereço
                            </button>
                        )}
                    </section>

                    {/* ENTREGA */}
                    <section className="checkout__card">
                        <h2 className="checkout__subtitle">Entrega</h2>
                        <div className="checkout__delivery">
                            <IoLocationOutline className="checkout__delivery-icon" />
                            <div>
                                <strong>Entrega no endereço selecionado</strong>
                                <p>O valor e a disponibilidade da entrega são calculados automaticamente.</p>
                            </div>
                        </div>

                        {hasPixCheckout ? (
                            <div className="checkout__delivery-result">
                                <p><strong>Frete da cobrança:</strong>{" "}{formatMoney(pixCheckout.deliveryFee)}</p>
                            </div>
                        ) : (
                            <>
                                {deliveryLoading && (
                                    <p className="checkout__delivery-status" role="status">
                                        Consultando valor e disponibilidade da entrega...
                                    </p>
                                )}
                                {deliveryError && (
                                    <p className="checkout__error" role="alert">{deliveryError}</p>
                                )}
                                {activeQuote && (
                                    <div className="checkout__delivery-result">
                                        <p><strong>Frete:</strong>{" "}{formatMoney(activeQuote.deliveryFee)}</p>
                                        {Number.isFinite(activeQuote.durationMinutes) && (
                                            <p><strong>Prazo estimado:</strong>{" "}{activeQuote.durationMinutes} minutos</p>
                                        )}
                                        <p>
                                            Cotação válida até{" "}
                                            {new Date(activeQuote.expiresAt).toLocaleTimeString("pt-BR", {
                                                hour: "2-digit", minute: "2-digit"
                                            })}
                                        </p>
                                    </div>
                                )}
                            </>
                        )}
                    </section>

                    {/* FORMA DE PAGAMENTO */}
                    <section className="checkout__card">
                        <div className="checkout__section-header">
                            <div>
                                <h2 className="checkout__subtitle">Forma de pagamento</h2>
                                <p className="checkout__description">Escolha como deseja pagar seu pedido.</p>
                            </div>
                        </div>

                        {hasPixCheckout ? (
                            <p className="checkout__notice">Pix — cobrança já gerada.</p>
                        ) : paymentMethodsLoading ? (
                            <p>Carregando formas de pagamento...</p>
                        ) : paymentMethodsError ? (
                            <p className="checkout__error" role="alert">{paymentMethodsError}</p>
                        ) : (
                            <>
                                <fieldset className="checkout-pix-methods" disabled={pixLoading}>
                                    <PaymentMethods
                                        enabledMethods={enabledPaymentMethods}
                                        value={paymentMethod}
                                        onChange={handlePaymentMethodChange}
                                    />
                                </fieldset>
                                {paymentMethod === "pix" && (
                                    <div className="checkout-payment__cpf">
                                        <label className="checkout-payment__cpf-label" htmlFor="checkout-cpf">
                                            CPF do comprador *
                                        </label>
                                        <input
                                            id="checkout-cpf"
                                            className={"checkout-payment__cpf-input" + (
                                                cpfError ? " checkout-payment__cpf-input--error" : ""
                                            )}
                                            type="text"
                                            inputMode="numeric"
                                            autoComplete="off"
                                            placeholder="000.000.000-00"
                                            maxLength={14}
                                            value={cpf}
                                            disabled={pixLoading}
                                            onChange={handleCpfChange}
                                            onBlur={() => setCpfTouched(true)}
                                            aria-invalid={Boolean(cpfError)}
                                            aria-describedby={cpfError
                                                ? "checkout-cpf-error checkout-cpf-notice"
                                                : "checkout-cpf-notice"}
                                            required
                                        />
                                        {cpfError && (
                                            <p id="checkout-cpf-error" className="checkout__error" role="alert">
                                                {cpfError}
                                            </p>
                                        )}
                                        <p id="checkout-cpf-notice" className="checkout-payment__cpf-notice">
                                            Seu CPF será utilizado para processar o pagamento
                                            e não será salvo no seu cadastro.
                                        </p>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </div>

                {/* RESUMO DO PEDIDO */}
                <aside className="checkout__card checkout__summary">
                    <h2 className="checkout__subtitle">Resumo do pedido</h2>

                    {hasPixCheckout ? (
                        <>
                            <p className="checkout__notice">
                                Existe uma cobrança vinculada a esta tentativa. O valor abaixo é o da
                                cobrança registrada, mesmo que o carrinho tenha sido alterado.
                            </p>
                            <div className="checkout__totals">
                                <div className="checkout__total-row checkout__total-row--final">
                                    <strong>Total da cobrança</strong>
                                    <strong>{formatMoney(pixCheckout.amount)}</strong>
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="checkout__items">
                                {cart.map((item) => {
                                    const product = products.find((p) => p._id === item.productId)
                                    const calculatedItem = calculatedItems.find(
                                        (calculated) => String(calculated.product) === item.productId
                                    )
                                    return (
                                        <div className="checkout__item" key={item.productId}>
                                            <div className="checkout__image-container">
                                                <img
                                                    className="checkout__image"
                                                    src={product?.image?.url || eskimoLogo}
                                                    alt={product?.name || "Produto"}
                                                />
                                            </div>
                                            <div className="checkout__item-info">
                                                <strong>{product?.name || calculatedItem?.name || "Produto"}</strong>
                                                <p>Quantidade: {item.quantity}</p>
                                                {calculatedItem?.promotion && (
                                                    <p className="checkout__promotion">{calculatedItem.promotion.name}</p>
                                                )}
                                            </div>
                                            <strong className="checkout__price">
                                                {calculatedItem ? formatMoney(calculatedItem.subtotal) : "—"}
                                            </strong>
                                        </div>
                                    )
                                })}
                            </div>
                            {cartLoading && <p role="status">Atualizando valores...</p>}
                            {cartError && <p className="checkout__error" role="alert">{cartError}</p>}
                            {orderSummary && !cartLoading && !cartError && (
                                <div className="checkout__totals">
                                    <div className="checkout__total-row">
                                        <span>Subtotal</span><span>{formatMoney(orderSummary.subtotal)}</span>
                                    </div>
                                    <div className="checkout__total-row">
                                        <span>Taxa de serviço</span><span>{formatMoney(orderSummary.serviceFee)}</span>
                                    </div>
                                    <div className="checkout__total-row">
                                        <span>Entrega</span>
                                        <span>{activeQuote ? formatMoney(activeQuote.deliveryFee) : "A calcular"}</span>
                                    </div>
                                    <div className="checkout__total-row checkout__total-row--final">
                                        <strong>{activeQuote ? "Total com entrega" : "Total parcial"}</strong>
                                        <strong>{formatMoney(orderSummary.total)}</strong>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* PAGAMENTO PIX */}
                    {pixError && (
                        <p className="checkout__error" role="alert">{pixError}</p>
                    )}
                    {!hasPixCheckout && pixRecoveryBlocked && (
                        <button
                            className="pix-payment__refresh"
                            type="button"
                            disabled={pixLoading || !pixReady}
                            onClick={handleRecoverPixCheckout}
                        >
                            Verificar tentativa de pagamento
                        </button>
                    )}
                    {hasPixCheckout ? (
                        <button className="checkout__button" type="button" onClick={handleOpenPixPopup}>
                            Visualizar pagamento Pix
                        </button>
                    ) : (
                        <button
                            className="checkout__button"
                            type="button"
                            onClick={handleGeneratePix}
                            disabled={!canGeneratePix}
                        >
                            {pixLoading ? "Gerando pagamento..."
                                : !pixTestEnabled ? "Pagamento em fase de testes"
                                : pixRecoveryBlocked ? "Verifique a tentativa de pagamento"
                                : !activeQuote ? "Aguardando cálculo do frete"
                                : paymentMethod !== "pix" ? "Selecione o Pix"
                                : !cpfIsValid ? "Informe um CPF válido"
                                : "Gerar pagamento Pix"}
                        </button>
                    )}
                    <p className="checkout__notice">
                        A confirmação automática do pedido ainda depende da integração do pagamento.
                    </p>
                    <Link to="/catalog" className="checkout__back">Continuar comprando</Link>
                </aside>
            </div>

            {/* MODAL DE NOVO ENDEREÇO */}
            {showAddressForm && !hasPixCheckout && (
                <AccountAddressForm
                    address={null}
                    onSearch={onSearchAddress}
                    onSave={handleSaveAddress}
                    onCancel={handleCloseAddressForm}
                    loading={savingAddress}
                    error={addressError}
                />
            )}

            {/* MODAL PIX: reaproveita o Popup sem alterá-lo */}
            {isPixPopupOpen && pixCheckout && (
                <Popup
                    onClose={handleClosePixPopup}
                    popup={{
                        title: "Pagamento via Pix",
                        children: (
                            <PixPayment
                                key={pixCheckout.checkoutId}
                                checkout={pixCheckout}
                                refreshing={pixRefreshing}
                                onRefresh={handleRefreshPixCheckout}
                                error={pixError}
                            />
                        )
                    }}
                />
            )}
        </main>
    )
}
