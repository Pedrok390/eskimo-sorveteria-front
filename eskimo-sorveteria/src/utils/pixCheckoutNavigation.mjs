export function canRequestPixCancellation(checkout) {

    return Boolean(

        checkout &&

        checkout.paymentStatus === "unpaid" &&

        !checkout.needsReview &&

        ["open", "submitted"].includes(
            checkout.status
        )
    )
}

export function getPixExitDestination(checkout) {

    if (!checkout) {

        return null
    }

    if (

        checkout.paymentStatus === "paid" &&

        typeof checkout.orderId === "string" &&

        checkout.orderId.length > 0

    ) {

        return "/minha-conta/pedidos"
    }

    if (

        checkout.status === "cancelled" &&

        checkout.paymentStatus === "unpaid" &&

        !checkout.needsReview &&

        !checkout.requiresRecovery

    ) {

        return "/"
    }

    return null
}

export function canReleasePixRequest(

    checkout,

    storedRequestId

) {

    if (

        !checkout ||

        checkout.needsReview ||

        checkout.requiresRecovery ||

        typeof checkout.requestId !== "string" ||

        !checkout.requestId ||

        storedRequestId !== checkout.requestId

    ) {

        return false
    }

    return (

        (

            checkout.status === "completed" &&

            checkout.paymentStatus === "paid"

        ) ||

        (

            checkout.status === "cancelled" &&

            checkout.paymentStatus === "unpaid"
        )
    )
}
