import test from "node:test"
import assert from "node:assert/strict"

import {

    canRequestPixCancellation,

    getPixExitDestination,

    canReleasePixRequest

} from "../src/utils/pixCheckoutNavigation.mjs"

function fixture(overrides = {}) {

    return {

        requestId: "request-test",

        orderId: "order-test",

        status: "submitted",

        paymentStatus: "unpaid",

        needsReview: false,

        requiresRecovery: false,

        ...overrides
    }
}

test("Compra pendente nao redireciona", () => {

    assert.equal(

        getPixExitDestination(fixture()),

        null
    )
})

test("Compra cancelada redireciona ao inicio", () => {

    assert.equal(

        getPixExitDestination(

            fixture({ status: "cancelled" })
        ),

        "/"
    )
})

test("Compra paga redireciona a Meus pedidos", () => {

    assert.equal(

        getPixExitDestination(

            fixture({

                status: "completed",

                paymentStatus: "paid"
            })
        ),

        "/minha-conta/pedidos"
    )
})

test("Pagamento aprovado em finalizacao pode consultar pedido", () => {

    assert.equal(

        getPixExitDestination(

            fixture({ paymentStatus: "paid" })
        ),

        "/minha-conta/pedidos"
    )
})

test("Compra em analise nao libera tentativa", () => {

    const checkout = fixture({

        status: "cancelled",

        needsReview: true
    })

    assert.equal(

        getPixExitDestination(checkout),

        null
    )

    assert.equal(

        canReleasePixRequest(checkout, "request-test"),

        false
    )
})

test("Pagamento pendente preserva identificador", () => {

    assert.equal(

        canReleasePixRequest(fixture(), "request-test"),

        false
    )
})

test("Cancelamento confirmado libera apenas a tentativa correta", () => {

    const checkout =
        fixture({ status: "cancelled" })

    assert.equal(

        canReleasePixRequest(checkout, "request-test"),

        true
    )

    assert.equal(

        canReleasePixRequest(checkout, "different-request"),

        false
    )
})

test("Compra concluida libera identificador correspondente", () => {

    assert.equal(

        canReleasePixRequest(

            fixture({

                status: "completed",

                paymentStatus: "paid"
            }),

            "request-test"
        ),

        true
    )
})

test("Pagamento aprovado ainda em finalizacao preserva tentativa", () => {

    assert.equal(

        canReleasePixRequest(

            fixture({ paymentStatus: "paid" }),

            "request-test"
        ),

        false
    )
})

test("Recuperacao financeira pendente bloqueia remocao", () => {

    assert.equal(

        canReleasePixRequest(

            fixture({

                status: "cancelled",

                requiresRecovery: true
            }),

            "request-test"
        ),

        false
    )
})

test("Compra pendente permite solicitar cancelamento", () => {

    assert.equal(

        canRequestPixCancellation(fixture()),

        true
    )
})

test("Compra paga nao permite cancelamento", () => {

    assert.equal(

        canRequestPixCancellation(

            fixture({ paymentStatus: "paid" })
        ),

        false
    )
})

test("Compra em analise nao permite cancelamento", () => {

    assert.equal(

        canRequestPixCancellation(

            fixture({ needsReview: true })
        ),

        false
    )
})

test("Compra cancelada nao solicita novo cancelamento", () => {

    assert.equal(

        canRequestPixCancellation(

            fixture({ status: "cancelled" })
        ),

        false
    )
})
