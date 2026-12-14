import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"

import AccountOrderDetails, {

    formatDate,

    formatPrice,

    getStage,

    getStatusClass,

    trackingLabels

} from "./AccountOrderDetails"

export default function AccountOrders({

    orders = [],

    loading,

    error

}) {

    const [selectedId, setSelectedId] =
        useState(null)

    const selectedOrder = orders.find(

        order => order._id === selectedId
    )

    const closeDetails = useCallback(() => {

        setSelectedId(null)

    }, [])

    useEffect(() => {

        if (selectedId && !selectedOrder) {

            setSelectedId(null)
        }

    }, [selectedId, selectedOrder])

    return (

        <main className="account-page">

            <div className="account-orders__heading">

                <h1 className="account-page__title">

                    Meus pedidos

                </h1>

                <p>

                    Consulte seus pedidos e acompanhe

                    suas entregas.

                </p>

            </div>

            {loading && orders.length === 0 && (

                <p role="status">

                    Carregando pedidos...

                </p>
            )}

            {error && (

                <p

                    className="account-page__error"

                    role="status"

                >

                    {error}

                </p>
            )}

            {!loading && !error && orders.length === 0 && (

                <div className="account-page__card">

                    <p>

                        Você ainda não possui pedidos online.

                    </p>

                    <Link to="/catalog">

                        Conhecer nossos produtos

                    </Link>

                </div>
            )}

            <div className="account-orders">

                {orders.map(order => {

                    const stage = getStage(order)

                    return (

                        <article

                            className="account-order-card"

                            key={order._id}

                        >

                            <div className="account-order-card__header">

                                <div>

                                    <h2>

                                        Pedido #{

                                            order._id

                                                .slice(-6)

                                                .toUpperCase()
                                        }

                                    </h2>

                                    <p>

                                        {formatDate(
                                            order.createdAt
                                        )}

                                    </p>

                                    {order.paymentEnvironment ===
                                        "test" && (

                                        <small>Pedido de teste</small>

                                    )}

                                </div>

                                <span

                                    className={

                                        "account-order-badge " +

                                        "account-order-badge--" +

                                        getStatusClass(stage)
                                    }

                                >

                                    {trackingLabels[stage] ||

                                        "Situação indisponível"}

                                </span>

                            </div>

                            <ul className="account-order-products">

                                {(order.items || []).map(

                                    (item, index) => (

                                        <li key={item._id || index}>

                                            <span>

                                                {item.quantity}x {item.name}

                                            </span>

                                            <span>

                                                {formatPrice(
                                                    item.subtotal
                                                )}

                                            </span>

                                        </li>
                                    )
                                )}

                            </ul>

                            <div className="account-order-card__footer">

                                <div>

                                    <small>Total do pedido</small>

                                    <strong>

                                        {formatPrice(order.total)}

                                    </strong>

                                </div>

                                <button

                                    type="button"

                                    className="account-order-button"

                                    aria-label={

                                        "Ver detalhes do pedido " +

                                        order._id.slice(-6).toUpperCase()
                                    }

                                    onClick={() =>

                                        setSelectedId(order._id)
                                    }

                                >

                                    Ver detalhes

                                </button>

                            </div>

                        </article>
                    )
                })}

            </div>

            {selectedOrder && (

                <AccountOrderDetails

                    key={selectedOrder._id}

                    order={selectedOrder}

                    onClose={closeDetails}

                    stale={Boolean(error)}

                />
            )}

        </main>
    )
}
