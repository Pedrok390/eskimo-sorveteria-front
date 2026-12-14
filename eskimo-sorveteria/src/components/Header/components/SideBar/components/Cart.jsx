import { CART_HISTORY_REFRESH_MS, canPollDocument } from "../../../../../utils/requestEfficiency.mjs"

import { navigateFromOverlay } from "../../../../../utils/overlayNavigation"
import { useContext, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import CurrentCartContext from "../../../../../contexts/CurrentCartContext"
import CartItems from "./CartItems"

import pixOrderHistoryApi from "../../../../../utils/api"

import OnlineStoreStatus from
    "../../../../OnlineStoreStatus/OnlineStoreStatus"

const formatMoney = (value) =>
    Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    })

export default function Cart({ onCloseSideBar }) {
    const {
        cart,
        cartCalculation,
        cartLoading,

        cartError,

        onlineStoreStatus

    } = useContext(CurrentCartContext)

    const navigate = useNavigate()

    const {

        isLoggedIn: pixOrdersLoggedIn,

        currentClient: pixOrdersClient

    } = useContext(CurrentCartContext)

    const pixOrdersClientId =

        pixOrdersClient?._id ||

        pixOrdersClient?.id

    const pixOrdersCustomerKey =

        pixOrdersLoggedIn && pixOrdersClientId

            ? String(pixOrdersClientId)

            : null

    const [

        pixPaidCustomerKey,

        setPixPaidCustomerKey

    ] = useState(null)

    const pixHasPaidOrder =

        Boolean(pixOrdersCustomerKey) &&

        pixPaidCustomerKey === pixOrdersCustomerKey

    useEffect(() => {

        if (!pixOrdersCustomerKey) {

            return
        }

        const token =
            localStorage.getItem("customerToken")

        if (!token) {

            return
        }

        let active = true

        let timer

        let controller

        function sessionIsCurrent() {

            return (

                active &&

                localStorage.getItem("customerToken") === token
            )
        }

        async function loadPaidOrders() {

            if (!canPollDocument(document.visibilityState)) {

                if (sessionIsCurrent()) {

                    timer = setTimeout(

                        loadPaidOrders,

                        CART_HISTORY_REFRESH_MS
                    )
                }

                return
            }


            if (!sessionIsCurrent()) {

                return
            }

            controller = new AbortController()

            const timeout = setTimeout(

                () => controller.abort(),

                20000
            )

            let found = false

            let retryDelay = 15000

            try {

                const orders = await pixOrderHistoryApi.getMyOrders(

                    token,

                    {

                        signal: controller.signal
                    }
                )

                if (!sessionIsCurrent()) {

                    return
                }

                if (!Array.isArray(orders)) {

                    throw new Error("Historico indisponivel")
                }

                found = orders.some(

                    order => order.paymentStatus === "paid"
                )

                setPixPaidCustomerKey(

                    found

                        ? pixOrdersCustomerKey

                        : null
                )

            } catch (error) {

                if (!sessionIsCurrent()) {

                    return
                }

                setPixPaidCustomerKey(null)

                if (

                    error.status === 401 ||

                    error.status === 403

                ) {

                    active = false

                    return
                }

                if (

                    Number.isFinite(error.retryAfterSeconds) &&

                    error.retryAfterSeconds > 0

                ) {

                    retryDelay = Math.max(

                        retryDelay,

                        error.retryAfterSeconds * 1000
                    )
                }

            } finally {

                clearTimeout(timeout)

                if (

                    sessionIsCurrent() &&

                    !found

                ) {

                    timer = setTimeout(loadPaidOrders, Math.max(CART_HISTORY_REFRESH_MS, retryDelay))
                }
            }
        }

        loadPaidOrders()

        return () => {

            active = false

            clearTimeout(timer)

            controller?.abort()
        }

    }, [pixOrdersCustomerKey])

    function handlePixMyOrders() {

        onCloseSideBar()

        navigate("/minha-conta/pedidos")
    }

    const canContinue =
        cart.length > 0 &&
        !cartLoading &&
        !cartError &&
        Boolean(cartCalculation)

    function handleCheckout() {
        if (!canContinue) {
            return
        }

        navigateFromOverlay(
            navigate,
            "/checkout",
            onCloseSideBar
        )
    }

    return (
        <>
            <div className="cart__header">
                <h2 className="cart__header-title">
                    Seu carrinho
                </h2>

                <button
                    type="button"
                    className="cart__button-close"
                    onClick={onCloseSideBar}
                    aria-label="Fechar carrinho"
                >
                    ×
                </button>
            </div>

            <div className="cart">
                {cart.length === 0 ? (
                    <p className="cart__empty">
                        Seu carrinho está vazio.
                    </p>
                ) : (
                    cart.map((item) => (
                        <CartItems
                            key={item.productId}
                            item={item}
                        />
                    ))
                )}
            </div>

            <div className="cart__finish">

                <OnlineStoreStatus

                    state={onlineStoreStatus}

                    compact

                />

                {cartLoading && (
                    <p
                        className="cart__loading"
                        role="status"
                    >
                        Atualizando valores...
                    </p>
                )}

                {cartError && (
                    <p
                        className="cart__error"
                        role="alert"
                    >
                        {cartError}
                    </p>
                )}

                {cartCalculation && !cartLoading && (
                    <>
                        <p className="cart__subtotal">
                            Subtotal original:
                            <span>
                                {formatMoney(
                                    cartCalculation.originalSubtotal
                                )}
                            </span>
                        </p>

                        {cartCalculation.promotionDiscount > 0 && (
                            <p className="cart__discount">
                                Descontos:
                                <span>
                                    - {formatMoney(
                                        cartCalculation.promotionDiscount
                                    )}
                                </span>
                            </p>
                        )}

                        <p className="cart__subtotal">
                            Subtotal com descontos:
                            <span>
                                {formatMoney(
                                    cartCalculation.subtotal
                                )}
                            </span>
                        </p>

                        {cartCalculation.serviceFee > 0 && (
                            <p className="cart__service-fee">
                                Taxa de serviço:
                                <span>
                                    {formatMoney(
                                        cartCalculation.serviceFee
                                    )}
                                </span>
                            </p>
                        )}

                        <p className="cart__total">
                            Total parcial:
                            <span>
                                {formatMoney(
                                    cartCalculation.total
                                )}
                            </span>
                        </p>

                        <p className="cart__delivery-info">
                            Frete calculado no checkout.
                        </p>
                    </>
                )}

                <button
                    className="cart__finish-button"
                    type="button"
                    onClick={handleCheckout}
                    disabled={!canContinue}
                >
                    Continuar para entrega
                </button>

                {pixHasPaidOrder && (

                    <button

                        type="button"

                        className="cart__orders-button"

                        onClick={handlePixMyOrders}

                    >

                        Acompanhar meus pedidos

                    </button>

                )}

            </div>
        </>
    )
}
