
import { useContext, useEffect, useState } from "react"
import { Link, Navigate } from "react-router-dom"
import { IoLocationOutline } from "react-icons/io5"

import CurrentCartContext from "../../contexts/CurrentCartContext"
import AccountAddressForm from "../Account/components/AccountAddressForm"
import eskimoLogo from "../../images/eskimo-logo.png"

const formatMoney = (value) =>
    Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    })

export default function Checkout(props) {
    const {
        onSearchAddress,
        onAddAddress,
        onQuoteDelivery
    } = props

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

    const [selectedAddressId, setSelectedAddressId] = useState("")
    const [showAddressForm, setShowAddressForm] = useState(false)
    const [savingAddress, setSavingAddress] = useState(false)
    const [addressError, setAddressError] = useState("")

    const addresses = currentClient?.addresses || []

    const [deliveryQuote, setDeliveryQuote] = useState(null)
    const [deliveryLoading, setDeliveryLoading] = useState(false)
    const [deliveryError, setDeliveryError] = useState("")
    const [quoteRefreshKey, setQuoteRefreshKey] = useState(0)
    // Selecionar automaticamente o primeiro endereço válido
    useEffect(() => {
        const clientAddresses = currentClient?.addresses || []

        setSelectedAddressId((currentId) => {
            const stillExists = clientAddresses.some(
                (address) => String(address._id) === currentId
            )

            if (stillExists) {
                return currentId
            }

            return clientAddresses.length > 0
                ? String(clientAddresses[0]._id)
                : ""
        })
    }, [currentClient])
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
        let expirationTimer

        setDeliveryQuote(null)
        setDeliveryLoading(true)
        setDeliveryError("")

        // Pequena espera para evitar uma cotação
        // para cada clique rápido no carrinho.
        const timeout = setTimeout(() => {
            onQuoteDelivery(selectedAddressId)
                .then((result) => {
                    if (!active) return

                    const expiresIn =
                        new Date(result.expiresAt).getTime() -
                        Date.now()

                    if (expiresIn <= 0) {
                        setDeliveryError(
                            "A cotação expirou. Atualize o frete."
                        )
                        return
                    }

                    setDeliveryQuote(result)

                    expirationTimer = setTimeout(() => {
                        if (!active) return

                        setDeliveryQuote(null)
                        setDeliveryError(
                            "A cotação expirou. Atualize o frete."
                        )
                    }, expiresIn)
                })
                .catch((error) => {
                    if (active) {
                        setDeliveryError(error.message)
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
            clearTimeout(timeout)
            clearTimeout(expirationTimer)
        }
    }, [
        isLoggedIn,
        selectedAddressId,
        onQuoteDelivery,
        quoteRefreshKey
    ])
    function handleOpenAddressForm() {
        setAddressError("")
        setShowAddressForm(true)
    }

    function handleCloseAddressForm() {
        if (savingAddress) return

        setShowAddressForm(false)
        setAddressError("")
    }

    function handleSaveAddress(data) {
        setSavingAddress(true)
        setAddressError("")

        const previousIds = new Set(
            addresses.map((address) => String(address._id))
        )

        return onAddAddress(data)
            .then((updatedClient) => {
                const updatedAddresses =
                    updatedClient?.addresses || []

                const newAddress = updatedAddresses.find(
                    (address) =>
                        !previousIds.has(String(address._id))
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
    // AUTENTICAÇÃO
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
                <div className="checkout__card">
                    <h1 className="checkout__title">
                        Seu carrinho está vazio
                    </h1>

                    <p>
                        Adicione produtos antes de continuar
                        com o pedido.
                    </p>

                    <Link
                        className="checkout__button"
                        to="/catalog"
                    >
                        Ver catálogo
                    </Link>
                </div>
            </main>
        )
    }

    // =====================================
    // DADOS CALCULADOS
    // =====================================

    const orderSummary =
    deliveryQuote?.cartCalculation || cartCalculation

    const calculatedItems = orderSummary?.items || []

    return (
        <main className="checkout">

            <div className="checkout__header">
                <h1 className="checkout__title">
                    Finalizar pedido
                </h1>

                <p className="checkout__description">
                    Confira     seu endereço de entrega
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

                        {/* CARREGANDO COTAÇÃO */}

                        {deliveryLoading && (
                            <p
                                className="checkout__delivery-status"
                                role="status"
                            >
                                Consultando valor e disponibilidade
                                da entrega...
                            </p>
                        )}

                        {/* ERRO DA COTAÇÃO */}

                        {deliveryError && (
                            <p
                                className="checkout__error"
                                role="alert"
                            >
                                {deliveryError}
                            </p>
                        )}

                        {/* RESULTADO DA COTAÇÃO */}

                        {activeQuote && !deliveryLoading && (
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

                        {/* ATUALIZAR FRETE */}

                        {selectedAddressId && (
                            <button
                                className="checkout__add-address"
                                type="button"
                                disabled={deliveryLoading}
                                onClick={handleRefreshQuote}
                            >
                                {activeQuote
                                    ? "Atualizar frete"
                                    : "Tentar novamente"}
                            </button>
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
                                            ? formatMoney(
                                                calculatedItem.subtotal
                                            )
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

                    {orderSummary && !cartLoading && (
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
                                    {deliveryQuote
                                        ? formatMoney(deliveryQuote.deliveryFee)
                                        : "A calcular"}
                                </span>
                            </div>

                            <div className="checkout__total-row checkout__total-row--final">
                                <strong>
                                    {deliveryQuote
                                        ? "Total com entrega"
                                        : "Total parcial"}
                                </strong>

                                <strong>
                                    {formatMoney(orderSummary.total)}
                                </strong>
                            </div>

                        </div>
                    )}

                    <button
                        className="checkout__button"
                        type="button"
                        disabled
                    >
                        Aguardando integração do frete
                    </button>

                    <p className="checkout__notice">
                        Nenhum pedido será registrado nesta etapa.
                        O valor final dependerá do frete.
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
