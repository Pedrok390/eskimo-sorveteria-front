import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"

import Popup from "../../Catalog/components/Popup/Popup"

export const trackingLabels = {

    received: "Pedido recebido",

    awaiting_payment: "Aguardando pagamento",

    payment_confirmed: "Pagamento recebido",

    confirmed: "Pedido confirmado",

    preparing: "Preparando seu pedido",

    requesting_driver: "Solicitando entregador",

    searching_driver: "Procurando entregador",

    driver_assigned: "Entregador a caminho da loja",

    on_way: "Seu pedido está a caminho",

    completed: "Concluído",

    cancelled: "Cancelado",

    delivery_review: "Entrega em análise",

    payment_review: "Pagamento em análise",

    payment_refunded: "Pagamento com estorno",

    unknown: "Situação indisponível"
}

const paymentLabels = {

    unpaid: "Aguardando pagamento",

    partially_paid: "Pagamento parcial",

    paid: "Pagamento aprovado",

    partially_refunded: "Parcialmente estornado",

    refunded: "Estornado",

    needs_review: "Pagamento em análise"
}

const methodLabels = {

    pix: "Pix",

    cash: "Dinheiro",

    credit: "Cartão de crédito",

    debit: "Cartão de débito",

    voucher: "Vale"
}

const fallbackStages = {

    pending: "received",

    confirmed: "confirmed",

    preparing: "preparing",

    out_for_delivery: "on_way",

    completed: "completed",

    cancelled: "cancelled"
}

export function getStage(order) {

    return order.trackingStage ||

        fallbackStages[order.status] ||

        "unknown"
}

export function formatPrice(value) {

    if (

        typeof value !== "number" ||

        !Number.isFinite(value)

    ) {

        return "Não informado"
    }

    return value.toLocaleString(

        "pt-BR",

        {

            style: "currency",

            currency: "BRL"
        }
    )
}

export function formatDate(value) {

    if (!value) return "Não informado"

    const date = new Date(value)

    if (!Number.isFinite(date.getTime())) {

        return "Não informado"
    }

    return date.toLocaleString(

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

export function getStatusClass(stage) {

    if (stage === "completed") {

        return "completed"
    }

    if (stage === "cancelled") {

        return "cancelled"
    }

    if ([

        "payment_review",

        "payment_refunded",

        "delivery_review",

        "awaiting_payment",

        "unknown"

    ].includes(stage)) {

        return "warning"
    }

    return "active"
}

function OrderTimeline({ order }) {

    const stage = getStage(order)

    const isDelivery =
        order.fulfillmentMethod === "delivery"

    const isPickup =
        order.fulfillmentMethod === "pickup"

    const steps = [

        {

            id: "received",

            label: "Pedido recebido"
        },

        {

            id: "confirmed",

            label: "Pedido confirmado"
        },

        {

            id: "preparing",

            label: "Preparando seu pedido"
        }
    ]

    if (isDelivery) {

        steps.push(

            {

                id: "searching_driver",

                label: "Procurando entregador"
            },

            {

                id: "driver_assigned",

                label: "Entregador a caminho da loja"
            },

            {

                id: "on_way",

                label: "Seu pedido está a caminho"
            }
        )

    } else if (!isPickup && stage === "on_way") {

        // Pedidos antigos podem nao informar
        // a modalidade de atendimento.

        steps.push({

            id: "on_way",

            label: "Seu pedido está a caminho"
        })
    }

    steps.push({

        id: "completed",

        label: "Pedido concluído"
    })

    const aliases = {

        awaiting_payment: "received",

        payment_confirmed: "received",

        requesting_driver: "searching_driver"
    }

    const current =
        steps.findIndex(

            step =>
                step.id === (aliases[stage] || stage)
        )

    if (current < 0) {

        return (

            <p className="account-order-details__notice">

                {trackingLabels[stage] ||
                    "Situação indisponível"}

                {stage === "delivery_review" &&
                    ". Estamos verificando as informações da entrega."}

                {stage === "payment_review" &&
                    ". Não realize outro pagamento enquanto verificamos."}

            </p>
        )
    }

    return (

        <ol className="account-order-timeline">

            {steps.map((step, index) => {

                const complete =

                    index < current ||

                    (

                        stage === "completed" &&

                        index === current
                    )

                const active =
                    index === current

                return (

                    <li

                        key={step.id}

                        aria-current={
                            active ? "step" : undefined
                        }

                        className={

                            "account-order-timeline__step " +

                            (

                                complete

                                    ? "account-order-timeline__step--complete"

                                    : active

                                        ? "account-order-timeline__step--active"

                                        : ""
                            )
                        }

                    >

                        <span

                            aria-hidden="true"

                            className="account-order-timeline__icon"

                        >

                            {complete ? "✓" : index + 1}

                        </span>

                        <div>

                            <strong>{step.label}</strong>

                            {active && (

                                <small>

                                    {stage === "completed"

                                        ? "Concluído"

                                        : trackingLabels[stage]}

                                </small>
                            )}

                        </div>

                    </li>
                )
            })}

        </ol>
    )
}

function AddressDetails({ order }) {

    const address = order.address

    if (

        order.fulfillmentMethod === "pickup"

    ) {

        return (

            <p>Retirada na loja</p>
        )
    }

    if (!address) {

        return (

            <p>Endereço não disponível neste pedido.</p>
        )
    }

    return (

        <>

            <p>

                {[

                    address.street,

                    address.number,

                    address.complement

                ].filter(Boolean).join(", ")}

            </p>

            <p>

                {[

                    address.neighborhood,

                    address.city,

                    address.state

                ].filter(Boolean).join(" · ")}

            </p>

            {address.zipCode && (

                <p>CEP: {address.zipCode}</p>
            )}

            {address.reference && (

                <p>Referência: {address.reference}</p>
            )}

        </>
    )
}

function PriceRow({ label, value }) {

    if (value === null || value === undefined) {

        return null
    }

    return (

        <div className="account-order-details__row">

            <dt>{label}</dt>

            <dd>{formatPrice(value)}</dd>

        </div>
    )
}

export default function AccountOrderDetails({

    order,

    onClose,

    stale = false

}) {

    const dialogRef = useRef(null)

    const stage = getStage(order)

    const showCourier =

        order.fulfillmentMethod === "delivery" &&

        [

            "driver_assigned",

            "on_way"

        ].includes(stage)

    const courier =
        stale ? null : order.courier

    useEffect(() => {

        const previousFocus =
            document.activeElement

        const previousOverflow =
            document.body.style.overflow

        document.body.style.overflow =
            "hidden"

        const root = dialogRef.current

        root?.querySelector(
            ".popup__close"
        )?.focus()

        function handleKeyDown(event) {

            if (event.key === "Escape") {

                event.preventDefault()

                onClose()

                return
            }

            if (event.key !== "Tab" || !root) {

                return
            }

            const elements = [

                ...root.querySelectorAll(

                    'button:not([disabled]), ' +

                    'a[href], ' +

                    '[tabindex="0"]'
                )
            ]

            const first = elements[0]

            const last =
                elements[elements.length - 1]

            if (!first) return

            if (!root.contains(document.activeElement)) {

                event.preventDefault()

                first.focus()

            } else if (

                event.shiftKey &&

                document.activeElement === first

            ) {

                event.preventDefault()

                last.focus()

            } else if (

                !event.shiftKey &&

                document.activeElement === last

            ) {

                event.preventDefault()

                first.focus()
            }
        }

        document.addEventListener(

            "keydown",

            handleKeyDown
        )

        return () => {

            document.body.style.overflow =
                previousOverflow

            document.removeEventListener(

                "keydown",

                handleKeyDown
            )

            if (previousFocus?.isConnected) {

                previousFocus.focus()
            }
        }

    }, [onClose])

    const content = (

        <div className="account-order-details">

            <div className="account-order-details__heading">

                <span

                    className={

                        "account-order-badge " +

                        "account-order-badge--" +

                        getStatusClass(stage)
                    }

                >

                    {trackingLabels[stage]}

                </span>

                <span>

                    {formatDate(order.createdAt)}

                </span>

            </div>

            {order.paymentEnvironment === "test" && (

                <p className="account-order-details__notice">

                    Pedido de teste

                </p>
            )}

            {stale && (

                <p

                    className="account-order-details__notice"

                    role="status"

                >

                    Informações temporariamente desatualizadas.

                    Tentando atualizar automaticamente.

                </p>
            )}

            <section className="account-order-details__section">

                <h3>Acompanhamento do pedido</h3>

                <OrderTimeline order={order} />

            </section>

            {showCourier && (

                <section

                    className="account-order-details__section"

                    aria-label="Informações do entregador"

                >

                    <h3>Seu entregador</h3>

                    <div className="account-order-details__courier">

                        <p>

                            <strong>Nome:</strong>{" "}

                            {courier?.name ||

                                "Aguardando informação"}

                        </p>

                        <p>

                            <strong>Placa do veículo:</strong>{" "}

                            {courier?.vehicleLicensePlate ||

                                "Ainda não disponibilizada"}

                        </p>

                        {courier?.observedAt && (

                            <small>

                                Atualizado em{" "}

                                {formatDate(
                                    courier.observedAt
                                )}

                            </small>
                        )}

                    </div>

                </section>
            )}

            <section className="account-order-details__section">

                <h3>

                    {order.fulfillmentMethod === "pickup"

                        ? "Retirada"

                        : "Endereço de entrega"}

                </h3>

                <AddressDetails order={order} />

            </section>

            <section className="account-order-details__section">

                <h3>Pagamento</h3>

                <p>

                    {paymentLabels[order.paymentStatus] ||

                        "Informação não disponível"}

                </p>

                {!!order.paymentMethods?.length && (

                    <p>

                        Forma:{" "}

                        {order.paymentMethods

                            .map(method =>

                                methodLabels[method] ||
                                method

                            ).join(", ")}

                    </p>
                )}

                {order.paidAt && (

                    <p>

                        Pago em: {formatDate(order.paidAt)}

                    </p>
                )}

                {stage === "awaiting_payment" && (

                    <Link

                        className="account-order-button"

                        to="/checkout"

                    >

                        Abrir checkout

                    </Link>
                )}

            </section>

            <section className="account-order-details__section">

                <h3>Produtos</h3>

                <ul className="account-order-products">

                    {(order.items || []).map((item, index) => (

                        <li key={item._id || index}>

                            <div>

                                <strong>

                                    {item.quantity}x {item.name}

                                </strong>

                                {item.unitPrice != null && (

                                    <small>

                                        {formatPrice(item.unitPrice)}

                                        {" / unidade"}

                                    </small>
                                )}

                            </div>

                            <span>

                                {formatPrice(item.subtotal)}

                            </span>

                        </li>
                    ))}

                </ul>

                <dl className="account-order-details__prices">

                    <PriceRow

                        label="Subtotal dos produtos"

                        value={order.subtotal}

                    />

                    <PriceRow

                        label="Frete"

                        value={order.deliveryFee}

                    />

                    {order.serviceFee > 0 && (

                        <PriceRow

                            label="Taxa de serviço"

                            value={order.serviceFee}

                        />
                    )}

                    {order.promotionDiscount > 0 && (

                        <div className="account-order-details__row">

                            <dt>Economia em promoções</dt>

                            <dd>

                                {formatPrice(
                                    order.promotionDiscount
                                )}

                            </dd>

                        </div>
                    )}

                    <div

                        className={

                            "account-order-details__row " +

                            "account-order-details__row--total"
                        }

                    >

                        <dt>Total</dt>

                        <dd>{formatPrice(order.total)}</dd>

                    </div>

                </dl>

            </section>

        </div>
    )

    return createPortal(

        <div

            ref={dialogRef}

            className="account-order-dialog"

            role="dialog"

            aria-modal="true"

            aria-label={
                "Detalhes do pedido " +
                order._id.slice(-6).toUpperCase()
            }

        >

            <Popup

                onClose={onClose}

                containerClassName="account-order-popup"

                popup={{

                    title:

                        "Pedido #" +

                        order._id.slice(-6).toUpperCase(),

                    children: content
                }}

            />

        </div>,

        document.body
    )
}
