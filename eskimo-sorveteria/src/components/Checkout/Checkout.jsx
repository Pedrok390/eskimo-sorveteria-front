import { createVisibleScheduler, getQuoteRetryDelay } from "../../utils/requestEfficiency.mjs"


import {
    useContext,
    useEffect,
    useRef,
    useState,
    useCallback
} from "react"

import { Link, Navigate, useNavigate } from "react-router-dom"
import { IoLocationOutline } from "react-icons/io5"

import api from "../../utils/api"

import { recoverLegacyPix } from "../../utils/legacyPixRecovery.mjs"

import CurrentCartContext from "../../contexts/CurrentCartContext"
import AccountAddressForm from "../Account/components/AccountAddressForm"
import Popup from "../Catalog/components/Popup/Popup"
import PaymentMethods from "./components/PaymentMethods"
import PixPayment from "./components/PixPayment"

import {

    canRequestPixCancellation,

    getPixExitDestination,

    canReleasePixRequest

} from "../../utils/pixCheckoutNavigation.mjs"

import OnlineStoreStatus from
    "../OnlineStoreStatus/OnlineStoreStatus"

import {

    canStartOnlineCheckout,

    getCheckoutAvailabilityMessage

} from "../../utils/onlineStoreStatus"

import {
    formatCpf,
    normalizeCpf,
    isValidCpf,
    resolveFiscalRecipientCpf
} from "../../utils/cpf"

import eskimoLogo from "../../images/eskimo-logo.png"

const formatMoney = value =>
    Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    })

const checkoutV2Enabled =
    import.meta.env.VITE_CHECKOUT_V2_ENABLED === "true"

const pixTestEnabled =
    checkoutV2Enabled &&
    import.meta.env.VITE_PIX_TEST_ENABLED === "true"

const PIX_POLLING_INTERVAL = 10000
const PIX_POLLING_ERROR_INTERVAL = 30000

const PIX_POLLING_STATUSES = [
    "open",
    "submitted"
]

export default function Checkout(props) {

    const {
        currentClient,
        storeId,
        isLoggedIn,
        isCheckingAuth
    } = useContext(CurrentCartContext)

    if (isCheckingAuth) {
        return (
            <main className="checkout">
                <p>Verificando sua sessão...</p>
            </main>
        )
    }

    if (!isLoggedIn) {
        return (
            <Navigate
                to="/sign"
                replace
                state={{ from: "/checkout" }}
            />
        )
    }

    const clientId =
        currentClient?._id || currentClient?.id

    if (!clientId || !storeId) {

        return (
            <main className="checkout">
                <p role="alert" className="checkout__error">
                    Não foi possível identificar o cliente ou a loja.
                </p>
            </main>
        )
    }

    const legacyPixStorageKey =
        `pix-checkout:${storeId}:${clientId}`

    const pixStorageKey =
        `checkout-v2:${storeId}:${clientId}`

    return (
        <CheckoutContent
            key={pixStorageKey}
            {...props}
            pixStorageKey={pixStorageKey}
            legacyPixStorageKey={legacyPixStorageKey}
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
    onRefreshPixCheckout,
    onCancelPixCheckout,

    pixStorageKey,
    legacyPixStorageKey

}) {

    const {
        cart,
        cartCalculation,
        cartLoading,
        cartError,
        products,

        currentClient,

        onlineStoreStatus

    } = useContext(CurrentCartContext)

    // =====================================
    // ENDEREÇOS
    // =====================================

    const navigate = useNavigate()

    const [selectedAddressId, setSelectedAddressId] = useState("")
    const [showAddressForm, setShowAddressForm] = useState(false)
    const [savingAddress, setSavingAddress] = useState(false)
    const [addressError, setAddressError] = useState("")

    const addresses =
        currentClient?.addresses || []

    // =====================================
    // FRETE
    // =====================================

    const [deliveryQuote, setDeliveryQuote] = useState(null)
    const [deliveryLoading, setDeliveryLoading] = useState(false)
    const [deliveryError, setDeliveryError] = useState("")

    const [manualQuoteRetry, setManualQuoteRetry] = useState(false)
    const [quoteRefreshKey, setQuoteRefreshKey] = useState(0)

    // =====================================
    // PAGAMENTO E CPF
    // =====================================

    const [paymentMethod, setPaymentMethod] = useState("")
    const [cpf, setCpf] = useState("")
    const [cpfTouched, setCpfTouched] = useState(false)

    const [
        useDifferentFiscalCpf,
        setUseDifferentFiscalCpf
    ] = useState(false)

    const [
        fiscalRecipientCpf,
        setFiscalRecipientCpf
    ] = useState("")

    const [
        fiscalRecipientTouched,
        setFiscalRecipientTouched
    ] = useState(false)

    const effectiveFiscalCpf =
        resolveFiscalRecipientCpf(
            cpf,
            fiscalRecipientCpf,
            useDifferentFiscalCpf
        )

    const fiscalRecipientIsValid =
        !useDifferentFiscalCpf ||
        isValidCpf(fiscalRecipientCpf)

    const fiscalRecipientError =
        useDifferentFiscalCpf &&
        fiscalRecipientTouched &&
        !fiscalRecipientIsValid
            ? "Informe um CPF fiscal v\u00e1lido."
            : ""

    const cpfIsValid = isValidCpf(cpf)

    const cpfError =
        cpfTouched && !cpfIsValid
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

    const [

        isCancelConfirmationOpen,

        setIsCancelConfirmationOpen

    ] = useState(false)

    const showCancelConfirmation =

        isCancelConfirmationOpen &&

        canRequestPixCancellation(pixCheckout)

    const pixSubmittingRef = useRef(false)
    const pixRefreshingRef = useRef(false)
    const mountedRef = useRef(false)

    useEffect(() => {

        mountedRef.current = true

        return () => {
            mountedRef.current = false
        }

    }, [])

    const hasPixCheckout =
        Boolean(pixCheckout)

    // =====================================
    // IDENTIFICAR CARRINHO E COTAÇÃO
    // =====================================

    const cartSignature = cart
        .map(item => `${item.productId}:${item.quantity}`)
        .sort()
        .join("|")

    const activeQuote =

        deliveryQuote?.addressId === selectedAddressId &&

        deliveryQuote?.cartSignature === cartSignature &&

        Date.parse(deliveryQuote.expiresAt) > Date.now() &&

        !deliveryLoading &&
        !cartLoading &&
        !cartError

            ? deliveryQuote
            : null

    const orderSummary =
        activeQuote?.cartCalculation || cartCalculation

    const calculatedItems =
        orderSummary?.items || []

    const storeAcceptingOrders =
        canStartOnlineCheckout(onlineStoreStatus)

    const storeAvailabilityMessage =
        getCheckoutAvailabilityMessage(
            onlineStoreStatus
        )

    const canGeneratePix = Boolean(

        activeQuote?.previewOnly !== true &&

        storeAcceptingOrders &&

        pixTestEnabled &&
        pixReady &&
        !pixRecoveryBlocked &&

        !pixLoading &&
        !pixRefreshing &&
        !hasPixCheckout &&

        !showAddressForm &&
        !savingAddress &&

        cart.length > 0 &&
        selectedAddressId &&
        activeQuote &&

        !cartLoading &&
        !cartError &&

        !paymentMethodsLoading &&
        !paymentMethodsError &&

        enabledPaymentMethods.includes("pix") &&

        paymentMethod === "pix" &&
        cpfIsValid &&
        fiscalRecipientIsValid &&
        Boolean(effectiveFiscalCpf)
    )

    // =====================================
    // SELECIONAR FORMA DE PAGAMENTO
    // =====================================

    useEffect(() => {

        setPaymentMethod(current => {

            if (enabledPaymentMethods.includes(current)) {
                return current
            }

            return enabledPaymentMethods.length === 1
                ? enabledPaymentMethods[0]
                : ""
        })

    }, [enabledPaymentMethods])

    useEffect(() => {

        if (paymentMethod !== "pix") {

            setCpf("")
            setCpfTouched(false)
            setFiscalRecipientCpf("")
            setFiscalRecipientTouched(false)
            setUseDifferentFiscalCpf(false)
        }

    }, [paymentMethod])

    // =====================================
    // SELECIONAR ENDEREÇO AUTOMATICAMENTE
    // =====================================

    useEffect(() => {

        const clientAddresses =
            currentClient?.addresses || []

        setSelectedAddressId(currentId => {

            const exists = clientAddresses.some(
                address => String(address._id) === currentId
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

                // Não ignorar pagamentos da versão antiga.

                const legacyIdentifier =
                    localStorage.getItem(legacyPixStorageKey)

                if (legacyIdentifier) {

                    setPixRecoveryBlocked(true)

                    setPixError(
                        "Verificando pagamento anterior..."
                    )

                    const result =
                        await recoverLegacyPix({

                            identifier: legacyIdentifier,

                            token: localStorage.getItem("customerToken"),

                            api

                        })

                    if (!active) return

                    setPixError(result.message)

                    // Nao criar pagamento ou apagar
                    // o identificador da tentativa antiga.

                    return
                }

                savedRequestId =
                    localStorage.getItem(pixStorageKey)

                if (!active) return

                setPixRequestId(savedRequestId || "")

                if (!savedRequestId) {

                    setPixRecoveryBlocked(false)

                    return
                }

                const checkout =
                    await onRecoverPixCheckout(savedRequestId)

                if (!active) return

                if (!checkout?.checkoutId) {

                    throw new Error(
                        "Resposta inválida ao recuperar o Pix."
                    )
                }

                setPixCheckout(checkout)
                setCpf("")
                setCpfTouched(false)
                setFiscalRecipientCpf("")
                setFiscalRecipientTouched(false)
                setUseDifferentFiscalCpf(false)
                setShowAddressForm(false)
                setIsPixPopupOpen(true)

            } catch (error) {

                if (!active) return

                if (
                    savedRequestId &&
                    error.status === 404 &&
                    error.code === "CHECKOUT_NOT_FOUND"
                ) {

                    // Reutilizar o mesmo identificador.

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

                if (active) {
                    setPixReady(true)
                }
            }
        }

        recoverCheckout()

        return () => {
            active = false
        }

    }, [
        pixStorageKey,
        legacyPixStorageKey,
        onRecoverPixCheckout,
        pixRecoveryVersion
    ])

    // =====================================
    // CALCULAR FRETE AUTOMATICAMENTE
    // =====================================

    useEffect(() => {

        if (
            !selectedAddressId ||
            cart.length === 0 ||
            hasPixCheckout
        ) {

            setDeliveryQuote(null)
            setDeliveryLoading(false)
            setDeliveryError("")

            return
        }

        let active = true
        const scheduler = createVisibleScheduler()

        setManualQuoteRetry(false)

        setDeliveryQuote(null)
        setDeliveryLoading(true)
        setDeliveryError("")

        function scheduleRetry(seconds = 60) {

            if (!active) return

            const delay = Math.max(

                60000,

                Number(seconds) * 1000 || 60000
            )

            scheduler.schedule(() => {

                if (active) {

                    setQuoteRefreshKey(current => current + 1)
                }

            }, delay)
        }

        scheduler.schedule(() => {

            onQuoteDelivery(selectedAddressId)
                .then(result => {

                    if (!active) return

                    const expiresIn =
                        Date.parse(result.expiresAt) - Date.now()

                    if (
                        !Number.isFinite(expiresIn) ||
                        expiresIn <= 5000 ||
                        !result.cartCalculation
                    ) {

                        setDeliveryError(
                            "Cotação indisponível. " +
                            "Tentaremos novamente automaticamente."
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

                    const refreshIn =
                        Math.max(5000, expiresIn - 15000)

                    scheduler.schedule(() => {

                        if (active) {

                            setQuoteRefreshKey(
                                current => current + 1
                            )
                        }

                    }, refreshIn)
                })
                .catch(error => {

                    if (!active) return

                    setDeliveryQuote(null)

                    setDeliveryError(
                        error.message ||
                        "Não foi possível calcular o frete."
                    )

                    const retryDelay = getQuoteRetryDelay(error)

                    if (retryDelay === null) {

                        setManualQuoteRetry(true)

                    } else {

                        scheduleRetry(retryDelay / 1000)
                    }
                })
                .finally(() => {

                    if (active) {
                        setDeliveryLoading(false)
                    }
                })

        }, 500)

        return () => {

            active = false

            scheduler.dispose()
        }

    }, [
        selectedAddressId,
        onQuoteDelivery,
        quoteRefreshKey,
        cartSignature,
        cart.length,
        hasPixCheckout
    ])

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

        const previousIds = new Set(
            addresses.map(address => String(address._id))
        )

        return onAddAddress(data)
            .then(updatedClient => {

                const updatedAddresses =
                    updatedClient?.addresses || []

                const newAddress = updatedAddresses.find(
                    address => !previousIds.has(
                        String(address._id)
                    )
                )

                if (newAddress) {

                    setSelectedAddressId(
                        String(newAddress._id)
                    )
                }

                setShowAddressForm(false)
            })
            .catch(error => {

                setAddressError(error.message)
            })
            .finally(() => {

                setSavingAddress(false)
            })
    }

    // =====================================
    // CPF E FORMA DE PAGAMENTO
    // =====================================

    function handleCpfChange(event) {

        const formattedCpf =
            formatCpf(event.target.value)

        setCpf(formattedCpf)

        if (normalizeCpf(formattedCpf).length === 11) {

            setCpfTouched(true)
        }
    }

    function handlePaymentMethodChange(method) {

        setPaymentMethod(method)

        if (method !== "pix") {

            setCpf("")
            setCpfTouched(false)
            setFiscalRecipientCpf("")
            setFiscalRecipientTouched(false)
            setUseDifferentFiscalCpf(false)
        }
    }

    // =====================================
    // GERAR PIX COM O MESMO REQUEST ID
    // =====================================

    async function handleGeneratePix() {

        setCpfTouched(true)

        if (useDifferentFiscalCpf) {

            setFiscalRecipientTouched(true)
        }

        if (
            pixSubmittingRef.current ||
            !canGeneratePix
        ) {

            return
        }

        if (
            Date.parse(activeQuote.expiresAt) <= Date.now()
        ) {

            setPixError(
                "Aguarde uma cotação de entrega válida."
            )

            setDeliveryQuote(null)

            setQuoteRefreshKey(
                current => current + 1
            )

            return
        }

        const expectedAmountInCents = Math.round(
            Number(activeQuote.cartCalculation.total) * 100
        )

        if (
            !Number.isSafeInteger(expectedAmountInCents) ||
            expectedAmountInCents <= 0
        ) {

            setPixError("Valor do pedido inválido.")

            return
        }

        pixSubmittingRef.current = true

        setPixLoading(true)
        setPixError("")

        try {

            if (localStorage.getItem(legacyPixStorageKey)) {

                setPixRecoveryBlocked(true)

                setPixRecoveryVersion(
                    current => current + 1
                )

                return
            }

            let requestId =
                localStorage.getItem(pixStorageKey)

            if ((requestId || "") !== pixRequestId) {

                setPixRecoveryBlocked(true)

                setPixRecoveryVersion(
                    current => current + 1
                )

                return
            }

            if (!requestId) {

                requestId = crypto.randomUUID()

                localStorage.setItem(
                    pixStorageKey,
                    requestId
                )
            }

            setPixRequestId(requestId)

            const checkout =
                await onCreatePixCheckout({

                    addressId: selectedAddressId,

                    cpf: normalizeCpf(cpf),

                    fiscalRecipientCpf:
                        effectiveFiscalCpf,

                    requestId,

                    expectedAmountInCents

                })

            if (!mountedRef.current) return

            if (!checkout?.checkoutId) {

                throw new Error(
                    "Resposta inválida ao gerar o Pix."
                )
            }

            setPixCheckout(checkout)
            setPixRecoveryBlocked(true)

            setCpf("")
            setCpfTouched(false)
            setFiscalRecipientCpf("")
            setFiscalRecipientTouched(false)
            setUseDifferentFiscalCpf(false)

            setIsPixPopupOpen(true)

        } catch (error) {

            if (!mountedRef.current) return

            if (error.code === "ONLINE_STORE_CLOSED") {

                // Preservar o identificador da tentativa
                // e verificar seu estado antes de repetir.

                setPixRecoveryBlocked(true)

                setPixError(

                    error.message ||

                    "A loja fechou antes da conclusao do pedido."
                )

            } else if (error.code === "CHECKOUT_AMOUNT_CHANGED") {

                setPixError(
                    "O valor do pedido foi atualizado. " +
                    "Confira o novo total antes de continuar."
                )

                setDeliveryQuote(null)

                setQuoteRefreshKey(
                    current => current + 1
                )

            } else {

                setPixRecoveryBlocked(true)

                setPixError(
                    error.message ||
                    "Não foi possível gerar o Pix. " +
                    "Verifique a tentativa antes de continuar."
                )
            }

        } finally {

            pixSubmittingRef.current = false

            if (mountedRef.current) {

                setPixLoading(false)
            }
        }
    }

    // =====================================
    // MODAL PIX
    // =====================================

    function handleOpenPixPopup() {

        if (pixCheckout) {

            setIsPixPopupOpen(true)
        }
    }

    function handleClosePixPopup() {

        if (getPixExitDestination(pixCheckout)) {

            handleStartNewCheckout()

            return
        }

        if (showCancelConfirmation) {

            setIsCancelConfirmationOpen(false)

            return
        }

        // Fechar uma compra pendente nao cancela
        // nem remove a tentativa financeira.

        setIsCancelConfirmationOpen(false)

        setIsPixPopupOpen(false)
    }

    // =====================================
    // IDENTIFICAR CHECKOUT
    // =====================================

    const pixCheckoutId =
        pixCheckout?.checkoutId

    const pixCheckoutStatus =
        pixCheckout?.status

    // =====================================
    // ATUALIZAR CHECKOUT
    // =====================================

    const handleUpdatePixCheckout = useCallback(

        async (action = "read") => {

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

                let checkout

                switch (action) {

                    case "refresh":

                        checkout =
                            await onRefreshPixCheckout(
                                pixCheckoutId
                            )

                        break

                    case "cancel":

                        checkout =
                            await onCancelPixCheckout(
                                pixCheckoutId
                            )

                        break

                    default:

                        checkout =
                            await onGetPixCheckout(
                                pixCheckoutId
                            )
                }

                if (!mountedRef.current) {

                    return false
                }

                if (
                    !checkout?.checkoutId ||
                    checkout.checkoutId !== pixCheckoutId
                ) {

                    throw new Error(
                        "Resposta inválida do checkout."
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
            onGetPixCheckout,
            onRefreshPixCheckout,
            onCancelPixCheckout
        ]
    )

    // =====================================
    // SINCRONIZAÇÃO MANUAL
    // =====================================

    function handleRefreshPixCheckout() {

        return handleUpdatePixCheckout("refresh")
    }

    // =====================================
    // CANCELAR COMPRA
    // =====================================

    function handleAskCancelPixCheckout() {

        if (

            pixSubmittingRef.current ||

            pixRefreshingRef.current ||

            !canRequestPixCancellation(pixCheckout)

        ) {

            return
        }

        setIsCancelConfirmationOpen(true)
    }

    async function handleCancelPixCheckout() {

        if (
            pixRefreshingRef.current ||
            !pixCheckout ||
            pixCheckout.paymentStatus !== "unpaid" ||
            pixCheckout.needsReview ||
            !["open", "submitted"].includes(
                pixCheckout.status
            )
        ) {

            return false
        }

        if (!showCancelConfirmation) {

            return false
        }

        setIsCancelConfirmationOpen(false)

        return handleUpdatePixCheckout("cancel")
    }

    // =====================================
    // POLLING AUTOMÁTICO
    // =====================================

    useEffect(() => {

        if (
            !pixReady ||
            !pixCheckoutId ||
            !PIX_POLLING_STATUSES.includes(pixCheckoutStatus)
        ) {

            return
        }

        let active = true
        let timeoutId

        async function pollPayment() {

            if (!active) return

            let success = true

            try {

                if (document.visibilityState === "visible") {

                    success =
                        await handleUpdatePixCheckout("read")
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

    }, [
        pixReady,
        pixCheckoutId,
        pixCheckoutStatus,
        handleUpdatePixCheckout
    ])

    // =====================================
    // INICIAR NOVA COMPRA
    // =====================================

    function handleStartNewCheckout() {

        if (pixSubmittingRef.current) {

            return
        }

        const destination =
            getPixExitDestination(pixCheckout)

        if (!destination) {

            return
        }

        try {

            const storedRequestId =
                localStorage.getItem(pixStorageKey)

            // Remover somente a tentativa correspondente,
            // quando definitivamente encerrada.

            if (

                canReleasePixRequest(

                    pixCheckout,

                    storedRequestId
                )

            ) {

                localStorage.removeItem(
                    pixStorageKey
                )
            }

        } catch {

            // Preservar a tentativa caso o armazenamento
            // esteja indisponivel. Nao iniciar nova cobranca.
        }

        setIsCancelConfirmationOpen(false)

        setIsPixPopupOpen(false)

        navigate(

            destination,

            {

                replace: true
            }
        )
    }

    // =====================================
    // RECUPERAR TENTATIVA
    // =====================================

    function handleRecoverPixCheckout() {

        if (
            pixLoading ||
            pixRefreshingRef.current ||
            !pixReady
        ) {

            return
        }

        setPixRecoveryVersion(
            current => current + 1
        )
    }

    // =====================================
    // VERIFICAR TENTATIVA E CARRINHO VAZIO
    // =====================================

    if (!pixReady) {

        return (
            <main className="checkout">
                <p role="status">
                    Verificando tentativas de pagamento...
                </p>
            </main>
        )
    }

    if (
        cart.length === 0 &&
        !pixCheckout &&
        !pixRequestId &&
        !pixRecoveryBlocked
    ) {

        return (

            <main className="checkout">

                <section className="checkout__card">

                    <h1 className="checkout__title">
                        Seu carrinho está vazio
                    </h1>

                    <p>
                        Adicione produtos antes de continuar com seu pedido.
                    </p>

                    <Link
                        className="checkout__button"
                        to="/catalog"
                    >
                        Ver catálogo
                    </Link>

                </section>

            </main>
        )
    }

    // =====================================
    // RENDERIZAÇÃO
    // =====================================

    return (

        <main className="checkout">

            <div className="checkout__header">

                <h1 className="checkout__title">
                    Finalizar pedido
                </h1>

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

                                <h2 className="checkout__subtitle">
                                    Endereço de entrega
                                </h2>

                                <p className="checkout__description">
                                    Selecione onde deseja receber seu pedido.
                                </p>

                            </div>

                        </div>

                        {hasPixCheckout ? (

                            <p className="checkout__notice">
                                O endereço da compra existente já foi registrado pelo servidor.
                            </p>

                        ) : addresses.length === 0 ? (

                            <p className="checkout__empty">
                                Você ainda não cadastrou nenhum endereço de entrega.
                            </p>

                        ) : (

                            <div className="checkout__addresses">

                                {addresses.map(address => (

                                    <label

                                        key={address._id}

                                        className={
                                            "checkout__address" +
                                            (
                                                selectedAddressId === String(address._id)
                                                    ? " checkout__address--selected"
                                                    : ""
                                            )
                                        }

                                    >

                                        <input

                                            type="radio"

                                            className="checkout__radio"

                                            name="deliveryAddress"

                                            value={address._id}

                                            checked={
                                                selectedAddressId === String(address._id)
                                            }

                                            disabled={pixLoading}

                                            onChange={() =>
                                                setSelectedAddressId(
                                                    String(address._id)
                                                )
                                            }

                                        />

                                        <IoLocationOutline
                                            className="checkout__address-icon"
                                        />

                                        <div className="checkout__address-info">

                                            <strong>
                                                {address.label || "Endereço"}
                                            </strong>

                                            <p>
                                                {address.street}, {address.number}
                                                {address.complement
                                                    ? ` - ${address.complement}`
                                                    : ""}
                                            </p>

                                            <p>
                                                {address.neighborhood}
                                                {" - "}
                                                {address.city}/{address.state}
                                            </p>

                                            <p>
                                                CEP: {address.zipCode}
                                            </p>

                                            {address.reference && (

                                                <p>
                                                    Referência: {address.reference}
                                                </p>

                                            )}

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

                        <h2 className="checkout__subtitle">
                            Entrega
                        </h2>

                        <div className="checkout__delivery">

                            <IoLocationOutline
                                className="checkout__delivery-icon"
                            />

                            <div>

                                <strong>
                                    Entrega no endereço selecionado
                                </strong>

                                <p>
                                    O valor e a disponibilidade da entrega
                                    são calculados automaticamente.
                                </p>

                            </div>

                        </div>

                        {hasPixCheckout ? (

                            <div className="checkout__delivery-result">

                                <p>
                                    <strong>Frete da compra:</strong>
                                    {" "}
                                    {formatMoney(pixCheckout.deliveryFee)}
                                </p>

                            </div>

                        ) : (

                            <>

                                {deliveryLoading && (

                                    <p
                                        className="checkout__delivery-status"
                                        role="status"
                                    >
                                        Consultando valor e disponibilidade da entrega...
                                    </p>

                                )}

                                {deliveryError && (

                                    <p
                                        className="checkout__error"
                                        role="alert"
                                    >
                                        {deliveryError}
                                    </p>

                                )}

                                {deliveryError &&

                                    manualQuoteRetry &&

                                    !deliveryLoading &&

                                    !hasPixCheckout && (

                                        <button

                                            type="button"

                                            className="checkout__button"

                                            onClick={() => {

                                                setManualQuoteRetry(false)

                                                setQuoteRefreshKey(

                                                    current => current + 1
                                                )
                                            }}

                                        >

                                            Tentar calcular frete novamente

                                        </button>
                                    )}

                                {activeQuote && (

                                    <div className="checkout__delivery-result">

                                        {activeQuote.provider === "lalamove" &&

                                            activeQuote.previewOnly === false && (

                                                <p role="status">

                                                    <strong>

                                                        Lalamove - ambiente de teste

                                                    </strong>

                                                    <br />

                                                    Cotação de homologação.

                                                    Pagamento exclusivamente de teste.

                                                </p>
                                            )}

                                        {activeQuote.previewOnly === true && (

                                            <p role="status">

                                                <strong>
                                                    {activeQuote.provider === "lalamove"
                                                        ? "Lalamove - ambiente de teste"
                                                        : activeQuote.provider === "ifood"
                                                            ? "iFood - ambiente de teste"
                                                            : "Entrega - ambiente de teste"}
                                                </strong>

                                                <br />

                                                {activeQuote.provider === "lalamove"
                                                    ? "Cotacao experimental para o endereco selecionado."
                                                    : "Frete experimental para um endereco simulado."}
                                                Nao representa o valor de entrega no seu
                                                endereco. Pagamento desabilitado.

                                            </p>

                                        )}

                                        <p>
                                            <strong>Frete:</strong>
                                            {" "}
                                            {formatMoney(activeQuote.deliveryFee)}
                                        </p>

                                        {Number.isFinite(activeQuote.durationMinutes) && (

                                            <p>
                                                <strong>Prazo estimado:</strong>
                                                {" "}
                                                {activeQuote.durationMinutes} minutos
                                            </p>

                                        )}

                                        <p>

                                            Cotação válida até{" "}

                                            {new Date(
                                                activeQuote.expiresAt
                                            ).toLocaleTimeString("pt-BR", {
                                                hour: "2-digit",
                                                minute: "2-digit"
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

                                <h2 className="checkout__subtitle">
                                    Forma de pagamento
                                </h2>

                                <p className="checkout__description">
                                    Escolha como deseja pagar seu pedido.
                                </p>

                            </div>

                        </div>

                        {hasPixCheckout ? (

                            <p className="checkout__notice">
                                Pix — tentativa de compra registrada.
                            </p>

                        ) : paymentMethodsLoading ? (

                            <p>
                                Carregando formas de pagamento...
                            </p>

                        ) : paymentMethodsError ? (

                            <p className="checkout__error" role="alert">
                                {paymentMethodsError}
                            </p>

                        ) : (

                            <>

                                <fieldset
                                    className="checkout-pix-methods"
                                    disabled={pixLoading}
                                >

                                    <PaymentMethods
                                        enabledMethods={enabledPaymentMethods}
                                        value={paymentMethod}
                                        onChange={handlePaymentMethodChange}
                                    />

                                </fieldset>

                                {paymentMethod === "pix" && (

                                    <div className="checkout-payment__cpf">

                                        <label

                                            className="checkout-payment__cpf-label"

                                            htmlFor="checkout-cpf"

                                        >
                                            CPF do comprador *
                                        </label>

                                        <input

                                            id="checkout-cpf"

                                            className={
                                                "checkout-payment__cpf-input" +
                                                (
                                                    cpfError
                                                        ? " checkout-payment__cpf-input--error"
                                                        : ""
                                                )
                                            }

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

                                            aria-describedby={
                                                cpfError
                                                    ? "checkout-cpf-error checkout-cpf-notice"
                                                    : "checkout-cpf-notice"
                                            }

                                            required

                                        />

                                        {cpfError && (

                                            <p
                                                id="checkout-cpf-error"
                                                className="checkout__error"
                                                role="alert"
                                            >
                                                {cpfError}
                                            </p>

                                        )}

                                        <p
                                            id="checkout-cpf-notice"
                                            className="checkout-payment__cpf-notice"
                                        >
                                            Seu CPF ser&aacute; utilizado para
                                            processar o pagamento e identificar
                                            o comprador na nota fiscal.
                                            Os dados fiscais ser&atilde;o
                                            registrados nesta compra.
                                        </p>

                                        <label
                                            className="checkout-payment__cpf-label"
                                            htmlFor="checkout-different-fiscal-cpf"
                                        >
                                            <input
                                                id="checkout-different-fiscal-cpf"
                                                type="checkbox"

                                                checked={
                                                    useDifferentFiscalCpf
                                                }

                                                disabled={pixLoading}

                                                onChange={event => {

                                                    setUseDifferentFiscalCpf(
                                                        event.target.checked
                                                    )

                                                    setFiscalRecipientCpf("")

                                                    setFiscalRecipientTouched(false)
                                                }}
                                            />

                                            {" "}
                                            Informar outro CPF para a nota fiscal
                                        </label>

                                        {useDifferentFiscalCpf && (

                                            <>

                                                <label
                                                    className="checkout-payment__cpf-label"
                                                    htmlFor="checkout-fiscal-cpf"
                                                >
                                                    CPF do destinat&aacute;rio da nota fiscal *
                                                </label>

                                                <input
                                                    id="checkout-fiscal-cpf"

                                                    className={
                                                        "checkout-payment__cpf-input" +
                                                        (
                                                            fiscalRecipientError
                                                                ? " checkout-payment__cpf-input--error"
                                                                : ""
                                                        )
                                                    }

                                                    type="text"

                                                    inputMode="numeric"

                                                    autoComplete="off"

                                                    placeholder="000.000.000-00"

                                                    maxLength={14}

                                                    value={fiscalRecipientCpf}

                                                    disabled={pixLoading}

                                                    required

                                                    onChange={event => {

                                                        const value =
                                                            formatCpf(
                                                                event.target.value
                                                            )

                                                        setFiscalRecipientCpf(
                                                            value
                                                        )

                                                        if (
                                                            normalizeCpf(value).length === 11
                                                        ) {

                                                            setFiscalRecipientTouched(
                                                                true
                                                            )
                                                        }
                                                    }}

                                                    onBlur={() =>
                                                        setFiscalRecipientTouched(
                                                            true
                                                        )
                                                    }

                                                    aria-invalid={
                                                        Boolean(
                                                            fiscalRecipientError
                                                        )
                                                    }

                                                    aria-describedby={
                                                        fiscalRecipientError

                                                            ? "checkout-fiscal-cpf-error checkout-fiscal-cpf-notice"

                                                            : "checkout-fiscal-cpf-notice"
                                                    }
                                                />

                                                {fiscalRecipientError && (

                                                    <p
                                                        id="checkout-fiscal-cpf-error"
                                                        className="checkout__error"
                                                        role="alert"
                                                    >
                                                        {fiscalRecipientError}
                                                    </p>

                                                )}

                                                <p
                                                    id="checkout-fiscal-cpf-notice"
                                                    className="checkout-payment__cpf-notice"
                                                >
                                                    Este CPF ser&aacute; utilizado
                                                    na nota fiscal, sem alterar
                                                    o CPF do pagamento.
                                                </p>

                                            </>

                                        )}

                                    </div>

                                )}

                            </>

                        )}

                    </section>

                </div>

                {/* RESUMO DO PEDIDO */}

                <aside className="checkout__card checkout__summary">

                    <h2 className="checkout__subtitle">
                        Resumo do pedido
                    </h2>

                    {hasPixCheckout ? (

                        <>

                            <p className="checkout__notice">
                                Existe uma tentativa de compra registrada.
                                O valor abaixo é o valor registrado pelo servidor,
                                mesmo que o carrinho tenha sido alterado.
                            </p>

                            <div className="checkout__totals">

                                <div className="checkout__total-row checkout__total-row--final">

                                    <strong>Total da compra</strong>

                                    <strong>
                                        {formatMoney(pixCheckout.amount)}
                                    </strong>

                                </div>

                            </div>

                        </>

                    ) : (

                        <>

                            <div className="checkout__items">

                                {cart.map(item => {

                                    const product = products.find(
                                        p => p._id === item.productId
                                    )

                                    const calculatedItem =
                                        calculatedItems.find(
                                            calculated =>
                                                String(calculated.product) === item.productId
                                        )

                                    return (

                                        <div
                                            className="checkout__item"
                                            key={item.productId}
                                        >

                                            <div className="checkout__image-container">

                                                <img
                                                    className="checkout__image"
                                                    src={product?.image?.url || eskimoLogo}
                                                    alt={product?.name || "Produto"}
                                                />

                                            </div>

                                            <div className="checkout__item-info">

                                                <strong>
                                                    {product?.name ||
                                                        calculatedItem?.name ||
                                                        "Produto"}
                                                </strong>

                                                <p>
                                                    Quantidade: {item.quantity}
                                                </p>

                                                {calculatedItem?.promotion && (

                                                    <p className="checkout__promotion">
                                                        {calculatedItem.promotion.name}
                                                    </p>

                                                )}

                                            </div>

                                            <strong className="checkout__price">

                                                {calculatedItem
                                                    ? formatMoney(calculatedItem.subtotal)
                                                    : "—"}

                                            </strong>

                                        </div>

                                    )
                                })}

                            </div>

                            {cartLoading && (

                                <p role="status">
                                    Atualizando valores...
                                </p>

                            )}

                            {cartError && (

                                <p
                                    className="checkout__error"
                                    role="alert"
                                >
                                    {cartError}
                                </p>

                            )}

                            {orderSummary && !cartLoading && !cartError && (

                                <div className="checkout__totals">

                                    <div className="checkout__total-row">

                                        <span>Subtotal</span>

                                        <span>
                                            {formatMoney(orderSummary.subtotal)}
                                        </span>

                                    </div>

                                    <div className="checkout__total-row">

                                        <span>Taxa de serviço</span>

                                        <span>
                                            {formatMoney(orderSummary.serviceFee)}
                                        </span>

                                    </div>

                                    <div className="checkout__total-row">

                                        <span>Entrega</span>

                                        <span>

                                            {activeQuote
                                                ? formatMoney(activeQuote.deliveryFee)
                                                : "A calcular"}

                                        </span>

                                    </div>

                                    <div className="checkout__total-row checkout__total-row--final">

                                        <strong>

                                            {activeQuote
                                                ? "Total com entrega"
                                                : "Total parcial"}

                                        </strong>

                                        <strong>
                                            {formatMoney(orderSummary.total)}
                                        </strong>

                                    </div>

                                </div>

                            )}

                        </>

                    )}

                    {/* PAGAMENTO PIX */}

                    {!hasPixCheckout && (

                        <>

                            <OnlineStoreStatus

                                state={onlineStoreStatus}

                                compact

                            />

                            {!storeAcceptingOrders && (

                                <p className="checkout__online-hours-notice">

                                    Seu carrinho sera preservado.
                                    Voce podera realizar o pagamento
                                    quando a loja voltar a aceitar pedidos.

                                </p>

                            )}

                        </>

                    )}

                    {pixError && (

                        <p className="checkout__error" role="alert">
                            {pixError}
                        </p>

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

                        <button

                            className="checkout__button"

                            type="button"

                            onClick={

                                pixCheckout?.paymentStatus === "paid" &&

                                getPixExitDestination(pixCheckout)

                                    ? handleStartNewCheckout

                                    : handleOpenPixPopup
                            }

                        >

                            {

                                pixCheckout?.paymentStatus === "paid" &&

                                getPixExitDestination(pixCheckout)

                                    ? "Ir para meus pedidos"

                                    : "Visualizar pagamento Pix"
                            }
                        </button>

                    ) : (

                        <button

                            className="checkout__button"

                            type="button"

                            onClick={handleGeneratePix}

                            disabled={!canGeneratePix}

                        >

                            {activeQuote?.previewOnly === true
                                ? "Cotacao de teste - pagamento desabilitado"
                                : pixLoading
                                ? "Gerando pagamento..."
                                : !pixTestEnabled
                                    ? "Pagamento em fase de testes"
                                    : pixRecoveryBlocked
                                        ? "Verifique a tentativa de pagamento"
                                        : !storeAcceptingOrders
                                            ? storeAvailabilityMessage
                                            : !activeQuote
                                            ? "Aguardando cálculo do frete"
                                            : paymentMethod !== "pix"
                                                ? "Selecione o Pix"
                                                : !cpfIsValid
                                                    ? "Informe um CPF válido"
                                                    : !fiscalRecipientIsValid
                                                        ? "Confira o CPF fiscal"
                                                        : "Gerar pagamento Pix"}

                        </button>

                    )}

                    <p className="checkout__notice">
                        Seu pedido será confirmado após a validação
                        do pagamento e das informações de entrega.
                    </p>

                    <Link
                        to="/catalog"
                        className="checkout__back"
                    >
                        Continuar comprando
                    </Link>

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

            {/* MODAL PIX */}

            {isPixPopupOpen && pixCheckout && (

                <Popup

                    onClose={handleClosePixPopup}

                    containerClassName="pix-payment-popup"

                    popup={{

                        title:

                            showCancelConfirmation

                                ? "Cancelar compra"

                                : "Pagamento via Pix",

                        children: showCancelConfirmation ? (

                            <section className="pix-cancel-confirmation">

                                <span

                                    className="pix-cancel-confirmation__icon"

                                    aria-hidden="true"

                                >

                                    !

                                </span>

                                <h3 className="pix-cancel-confirmation__title">

                                    Deseja cancelar esta compra?

                                </h3>

                                <p className="pix-cancel-confirmation__description">

                                    O sistema verificará a situação do pagamento

                                    antes de cancelar seu pedido.

                                </p>

                                <p className="pix-cancel-confirmation__notice">

                                    Se o pagamento já tiver sido confirmado,

                                    a compra não será cancelada automaticamente.

                                </p>

                                <div className="pix-cancel-confirmation__actions">

                                    <button

                                        type="button"

                                        className="pix-cancel-confirmation__back"

                                        onClick={() =>

                                            setIsCancelConfirmationOpen(false)
                                        }

                                    >

                                        Continuar pagamento

                                    </button>

                                    <button

                                        type="button"

                                        className="pix-cancel-confirmation__confirm"

                                        onClick={handleCancelPixCheckout}

                                        disabled={pixRefreshing}

                                    >

                                        Confirmar cancelamento

                                    </button>

                                </div>

                            </section>

                        ) : (

                            <PixPayment

                                key={pixCheckout.checkoutId}

                                checkout={pixCheckout}

                                refreshing={pixRefreshing}

                                onRefresh={handleRefreshPixCheckout}

                                onCancel={handleAskCancelPixCheckout}

                                onStartNewCheckout={handleStartNewCheckout}

                                error={pixError}

                            />

                        )

                    }}

                />

            )}

        </main>
    )
}
