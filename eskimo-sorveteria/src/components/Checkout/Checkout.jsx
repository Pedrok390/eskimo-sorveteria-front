
import { useContext, useEffect, useState } from "react"
import { Link, Navigate } from "react-router-dom"
import { IoLocationOutline } from "react-icons/io5"

import CurrentCartContext from "../../contexts/CurrentCartContext"
import AccountAddressForm from "../Account/components/AccountAddressForm"
import PaymentMethods from "./components/PaymentMethods"

import eskimoLogo from "../../images/eskimo-logo.png"

// =====================================
// FORMATAR VALORES EM REAIS
// =====================================

const formatMoney = (value) =>
    Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    })

export default function Checkout(props) {
    const {
        onSearchAddress,
        onAddAddress,
        onQuoteDelivery,
        enabledPaymentMethods,
        paymentMethodsLoading,
        paymentMethodsError
    } = props

    // =====================================
    // DADOS DO CONTEXTO
    // =====================================

    const {
        cart,
        cartCalculation,
        cartLoading,
        cartError,
        products,
        currentClient,
        isLoggedIn,
        isCheckingAuth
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

    const [paymentMethod, setPaymentMethod] = useState("")
    // =====================================
    // IDENTIFICAR O CARRINHO ATUAL
    // =====================================

    const cartSignature = cart
        .map((item) => `${item.productId}:${item.quantity}`)
        .sort()
        .join("|")

    // =====================================
    // VALIDAR COTAÇÃO ATUAL
    // =====================================

    const activeQuote =
        deliveryQuote?.addressId === selectedAddressId &&
        deliveryQuote?.cartSignature === cartSignature &&
        Date.parse(deliveryQuote.expiresAt) > Date.now() &&
        !deliveryLoading &&
        !cartLoading &&
        !cartError
            ? deliveryQuote
            : null

    // =====================================
    // RESUMO DO PEDIDO
    // =====================================

    const orderSummary =
        activeQuote?.cartCalculation || cartCalculation

    const calculatedItems = orderSummary?.items || []

    useEffect(() => {
        setPaymentMethod((current) => {
            if (enabledPaymentMethods.includes(current)) {
                return current;
            }

            return enabledPaymentMethods.length === 1
                ? enabledPaymentMethods[0]
                : "";
        });
    }, [enabledPaymentMethods]);
    // =====================================
    // SELECIONAR ENDEREÇO AUTOMATICAMENTE
    // =====================================

    useEffect(() => {
        const clientAddresses = currentClient?.addresses || []

        setSelectedAddressId((currentId) => {
            const addressExists = clientAddresses.some(
                (address) =>
                    String(address._id) === currentId
            )

            if (addressExists) {
                return currentId
            }

            return clientAddresses.length > 0
                ? String(clientAddresses[0]._id)
                : ""
        })
    }, [currentClient])

    // =====================================
    // CALCULAR FRETE AUTOMATICAMENTE
    // =====================================

        
    useEffect(() => {
        if (
            !isLoggedIn ||
            !selectedAddressId ||
            cart.length === 0
        ) {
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

        // Agenda outra tentativa em caso de erro.
        function scheduleRetry(seconds = 60) {
            if (!active) {
                return
            }

            const delay = Math.max(
                5000,
                Math.min(Number(seconds) * 1000 || 60000, 300000)
            )

            refreshTimer = setTimeout(() => {
                if (active) {
                    setQuoteRefreshKey(
                        (current) => current + 1
                    )
                }
            }, delay)
        }

        // Evita solicitações a cada alteração rápida.
        requestTimer = setTimeout(() => {
            onQuoteDelivery(selectedAddressId)
                .then((result) => {
                    if (!active) return

                    const expiresIn =
                        Date.parse(result.expiresAt) - Date.now()

                    if (
                        !Number.isFinite(expiresIn) ||
                        expiresIn <= 5000 ||
                        !result.cartCalculation
                    ) {
                        setDeliveryError(
                            "Cotação indisponível. Tentaremos novamente automaticamente."
                        )

                        scheduleRetry()
                        return
                    }

                    // Associa a cotação ao endereço e
                    // aos produtos que foram consultados.
                    setDeliveryQuote({
                        ...result,
                        addressId: selectedAddressId,
                        cartSignature
                    })

                    setDeliveryError("")

                    // Renova aproximadamente 15 segundos
                    // antes de a cotação expirar.
                    const refreshIn = Math.max(
                        5000,
                        expiresIn - 15000
                    )

                    refreshTimer = setTimeout(() => {
                        if (active) {
                            setQuoteRefreshKey(
                                (current) => current + 1
                            )
                        }
                    }, refreshIn)
                })
                .catch((error) => {
                    if (!active) return

                    setDeliveryQuote(null)

                    setDeliveryError(
                        error.message ||
                        "Não foi possível calcular o frete."
                    )

                    scheduleRetry(error.retryAfterSeconds || 60)
                })
                .finally(() => {
                    if (active) {
                        setDeliveryLoading(false)
                    }
                })
        }, 500)

        return () => {
            active = false

            clearTimeout(requestTimer)
            clearTimeout(refreshTimer)
        }
    }, [
        isLoggedIn,
        selectedAddressId,
        onQuoteDelivery,
        quoteRefreshKey,
        cartSignature
    ])


    // =====================================
    // ABRIR MODAL DE ENDEREÇO
    // =====================================

    function handleOpenAddressForm() {
        setAddressError("")
        setShowAddressForm(true)
    }

    // =====================================
    // FECHAR MODAL DE ENDEREÇO
    // =====================================

    function handleCloseAddressForm() {
        if (savingAddress) {
            return
        }

        setShowAddressForm(false)
        setAddressError("")
    }

    // =====================================
    // SALVAR NOVO ENDEREÇO
    // =====================================

    function handleSaveAddress(data) {
        if (savingAddress) {
            return
        }

        setSavingAddress(true)
        setAddressError("")

        const previousIds = new Set(
            addresses.map((address) =>
                String(address._id)
            )
        )

        return onAddAddress(data)
            .then((updatedClient) => {
                const updatedAddresses =
                    updatedClient?.addresses || []

                const newAddress = updatedAddresses.find(
                    (address) =>
                        !previousIds.has(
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
            .catch((error) => {
                setAddressError(error.message)
            })
            .finally(() => {
                setSavingAddress(false)
            })
    }


    // =====================================
    // VERIFICAR AUTENTICAÇÃO
    // =====================================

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

    // =====================================
    // CARRINHO VAZIO
    // =====================================

    if (cart.length === 0) {
        return (
            <main className="checkout">
                <section className="checkout__card">
                    <h1 className="checkout__title">
                        Seu carrinho está vazio
                    </h1>

                    <p>
                        Adicione produtos antes de continuar
                        com seu pedido.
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
    // RENDERIZAÇÃO DO CHECKOUT
    // =====================================

    return (
        <main className="checkout">

            {/* CABEÇALHO */}

            <div className="checkout__header">
                <h1 className="checkout__title">
                    Finalizar pedido
                </h1>

                <p className="checkout__description">
                    Confira seu endereço de entrega
                    e os produtos selecionados.
                </p>
            </div>

            <div className="checkout__container">

                <div className="checkout__content">

                    {/* =============================
                        ENDEREÇO DE ENTREGA
                    ============================= */}

                    <section className="checkout__card">

                        <div className="checkout__section-header">
                            <div>
                                <h2 className="checkout__subtitle">
                                    Endereço de entrega
                                </h2>

                                <p className="checkout__description">
                                    Selecione onde deseja
                                    receber seu pedido.
                                </p>
                            </div>
                        </div>

                        {addresses.length === 0 ? (
                            <p className="checkout__empty">
                                Você ainda não cadastrou
                                nenhum endereço de entrega.
                            </p>
                        ) : (
                            <div className="checkout__addresses">

                                {addresses.map((address) => (
                                    <label
                                        key={address._id}
                                        className={
                                            "checkout__address" +
                                            (
                                                selectedAddressId ===
                                                String(address._id)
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
                                                selectedAddressId ===
                                                String(address._id)
                                            }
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

                        <button
                            className="checkout__add-address"
                            type="button"
                            onClick={handleOpenAddressForm}
                        >
                            + Adicionar novo endereço
                        </button>

                    </section>

                    {/* =============================
                        ENTREGA
                    ============================= */}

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
                                    O valor e a disponibilidade
                                    da entrega são calculados
                                    automaticamente.
                                </p>
                            </div>

                        </div>

                        {/* CARREGANDO FRETE */}

                        {deliveryLoading && (
                            <p
                                className="checkout__delivery-status"
                                role="status"
                            >
                                Consultando valor e disponibilidade
                                da entrega...
                            </p>
                        )}

                        {/* ERRO DE FRETE */}

                        {deliveryError && (
                            <p
                                className="checkout__error"
                                role="alert"
                            >
                                {deliveryError}
                            </p>
                        )}

                        {/* RESULTADO DA COTAÇÃO */}

                        {activeQuote && (
                            <div className="checkout__delivery-result">

                                <p>
                                    <strong>Frete:</strong>{" "}
                                    {formatMoney(
                                        activeQuote.deliveryFee
                                    )}
                                </p>

                                {Number.isFinite(
                                    activeQuote.durationMinutes
                                ) && (
                                    <p>
                                        <strong>
                                            Prazo estimado:
                                        </strong>{" "}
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

                    </section>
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

                        {paymentMethodsLoading ? (
                            <p>Carregando formas de pagamento...</p>
                        ) : paymentMethodsError ? (
                            <p className="checkout__error" role="alert">
                                {paymentMethodsError}
                            </p>
                        ) : (
                            <PaymentMethods
                                enabledMethods={enabledPaymentMethods}
                                value={paymentMethod}
                                onChange={setPaymentMethod}
                            />
                        )}

                    </section>

                </div>

                {/* =============================
                    RESUMO DO PEDIDO
                ============================= */}

                <aside className="checkout__card checkout__summary">

                    <h2 className="checkout__subtitle">
                        Resumo do pedido
                    </h2>

                    {/* PRODUTOS */}

                    <div className="checkout__items">

                        {cart.map((item) => {
                            const product = products.find(
                                (product) =>
                                    product._id === item.productId
                            )

                            const calculatedItem =
                                calculatedItems.find(
                                    (calculated) =>
                                        String(calculated.product) ===
                                        item.productId
                                )

                            return (
                                <div
                                    className="checkout__item"
                                    key={item.productId}
                                >

                                    <div className="checkout__image-container">
                                        <img
                                            className="checkout__image"
                                            src={
                                                product?.image?.url ||
                                                eskimoLogo
                                            }
                                            alt={
                                                product?.name ||
                                                "Produto"
                                            }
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
                                            ? formatMoney(
                                                calculatedItem.subtotal
                                            )
                                            : "—"}
                                    </strong>

                                </div>
                            )
                        })}

                    </div>

                    {/* ATUALIZAÇÃO DO CARRINHO */}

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

                    {/* VALORES */}

                    {orderSummary && !cartLoading && !cartError && (
                        <div className="checkout__totals">

                            <div className="checkout__total-row">
                                <span>Subtotal</span>

                                <span>
                                    {formatMoney(
                                        orderSummary.subtotal
                                    )}
                                </span>
                            </div>

                            <div className="checkout__total-row">
                                <span>Taxa de serviço</span>

                                <span>
                                    {formatMoney(
                                        orderSummary.serviceFee
                                    )}
                                </span>
                            </div>

                            <div className="checkout__total-row">
                                <span>Entrega</span>

                                <span>
                                    {activeQuote
                                        ? formatMoney(
                                            activeQuote.deliveryFee
                                        )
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
                                    {formatMoney(
                                        orderSummary.total
                                    )}
                                </strong>

                            </div>

                        </div>
                    )}

                    {/* PAGAMENTO AINDA NÃO INTEGRADO */}

                    <button
                        className="checkout__button"
                        type="button"
                        disabled
                    >
                        {activeQuote
                            ? "Aguardando integração do pagamento"
                            : "Aguardando cálculo do frete"}
                    </button>

                    <p className="checkout__notice">
                        Nenhum pedido será registrado nesta etapa.
                        A confirmação dependerá da integração
                        do pagamento.
                    </p>

                    <Link
                        to="/catalog"
                        className="checkout__back"
                    >
                        Continuar comprando
                    </Link>

                </aside>

            </div>

            {/* =============================
                MODAL DE NOVO ENDEREÇO
            ============================= */}

            {showAddressForm && (
                <AccountAddressForm
                    address={null}
                    onSearch={onSearchAddress}
                    onSave={handleSaveAddress}
                    onCancel={handleCloseAddressForm}
                    loading={savingAddress}
                    error={addressError}
                />
            )}

        </main>
    )
}
