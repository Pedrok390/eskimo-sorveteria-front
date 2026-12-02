
import { Link } from "react-router-dom"

const statusLabels = {

    pending: "Pendente",

    confirmed: "Confirmado",

    preparing: "Em preparação",

    out_for_delivery: "Saiu para entrega",

    completed: "Concluído",

    cancelled: "Cancelado"

}

const paymentStatusLabels = {

    unpaid: "Aguardando pagamento",

    partially_paid: "Pagamento parcial",

    paid: "Pagamento aprovado",

    partially_refunded: "Parcialmente estornado",

    refunded: "Estornado",

    needs_review: "Pagamento em análise"

}

function formatPrice(value) {

    return Number(value).toLocaleString(

        "pt-BR",

        {
            style: "currency",
            currency: "BRL"
        }

    )
}

function formatDate(value) {

    return new Date(value).toLocaleString(

        "pt-BR",

        {

            day: "2-digit",

            month: "2-digit",

            year: "numeric",

            hour: "2-digit",

            minute: "2-digit"

        }

    )
}

function getOrderDescription(order) {

    if (order.paymentStatus === "needs_review") {

        return "Estamos verificando o pagamento. " +
            "Não realize outro pagamento."
    }

    if (order.deliveryStatus === "quote_review") {

        return "As informações da entrega estão sendo verificadas."
    }

    if (order.status === "cancelled") {

        return "Este pedido foi cancelado."
    }

    if (
        order.paymentStatus === "refunded" ||
        order.paymentStatus === "partially_refunded"
    ) {

        return "O pagamento possui um estorno registrado."
    }

    if (

        order.paymentStatus === "paid" &&

        order.status === "pending"

    ) {

        return "Pagamento recebido. " +
            "Estamos finalizando seu pedido."
    }

    if (order.paymentStatus === "unpaid") {

        return "Consulte a situação do pagamento no checkout."
    }

    switch (order.status) {

        case "confirmed":

            return "Seu pedido foi confirmado."

        case "preparing":

            return "Estamos preparando seus produtos."

        case "out_for_delivery":

            return "Seu pedido está a caminho."

        case "completed":

            return "Seu pedido foi concluído."

        default:

            return null

    }
}

export default function AccountOrders({

    orders = [],

    loading,

    error

}) {

    return (

        <main className="account-page">

            <h1 className="account-page__title">

                Meus pedidos

            </h1>

            {loading && (

                <p role="status">

                    Carregando pedidos...

                </p>

            )}

            {error && (

                <p
                    className="account-page__error"
                    role="alert"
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

            {!loading && !error && orders.map(order => {

                const isV2 =
                    order.paymentSchemaVersion === 2

                const description =
                    getOrderDescription(order)

                return (

                    <div

                        className="account-page__card"

                        key={order._id}

                    >

                        <h2>

                            Pedido #{
                                order._id.slice(-6).toUpperCase()
                            }

                        </h2>

                        {order.paymentEnvironment === "test" && (

                            <p>

                                Pedido de teste

                            </p>

                        )}

                        <p>

                            <strong>Data: </strong>

                            {formatDate(order.createdAt)}

                        </p>

                        <p>

                            <strong>Status do pedido: </strong>

                            {
                                statusLabels[order.status] ||
                                order.status
                            }

                        </p>

                        {isV2 && order.paymentStatus && (

                            <p>

                                <strong>Pagamento: </strong>

                                {
                                    paymentStatusLabels[
                                        order.paymentStatus
                                    ] ||
                                    order.paymentStatus
                                }

                            </p>

                        )}

                        {order.paidAt && (

                            <p>

                                <strong>Pago em: </strong>

                                {formatDate(order.paidAt)}

                            </p>

                        )}

                        {description && (

                            <p>

                                {description}

                            </p>

                        )}

                        <h3>

                            Produtos

                        </h3>

                        <ul>

                            {(order.items || []).map((item, index) => (

                                <li key={item._id || index}>

                                    {item.quantity}x {item.name}

                                    {item.subtotal !== undefined && (

                                        <span>

                                            {" — "}

                                            {formatPrice(item.subtotal)}

                                        </span>

                                    )}

                                </li>

                            ))}

                        </ul>

                        <p>

                            <strong>

                                Total: {formatPrice(order.total)}

                            </strong>

                        </p>

                        {isV2 &&

                            order.paymentStatus === "unpaid" &&

                            order.status === "pending" && (

                                <Link to="/checkout">

                                    Abrir checkout

                                </Link>

                            )}

                    </div>

                )
            })}

        </main>
    )
}
