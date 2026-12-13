
import test from "node:test"

import assert from "node:assert/strict"

import {

    validateOnlineStoreStatus,

    getOnlineStorePresentation

} from "../src/utils/onlineStoreStatus.js"

const STORE = "111111111111111111111111"

function fixture() {

    return {

        storeId: STORE,

        open: true,

        configured: true,

        reason: "within_hours",

        timeZone: "America/Sao_Paulo",

        evaluatedAt: "2026-12-14T15:00:00.000Z",

        opensAt: "11:00",

        closesAt: "20:00"
    }
}

test("Situacao valida da loja aceita", () => {

    const result =
        validateOnlineStoreStatus(

            fixture(),

            STORE
        )

    assert.equal(result.open, true)

    assert.equal(result.storeId, STORE)
})

test("Resposta de outra unidade rejeitada", () => {

    assert.throws(

        () => validateOnlineStoreStatus(

            fixture(),

            "222222222222222222222222"
        )
    )
})

test("Resposta sem situacao valida rejeitada", () => {

    assert.throws(

        () => validateOnlineStoreStatus(

            {

                ...fixture(),

                open: "true"
            },

            STORE
        )
    )
})

test("Motivo de funcionamento desconhecido rejeitado", () => {

    assert.throws(

        () => validateOnlineStoreStatus(

            {

                ...fixture(),

                reason: "unknown"
            },

            STORE
        )
    )
})

test("Resposta contraditoria rejeitada", () => {

    assert.throws(

        () => validateOnlineStoreStatus(

            {

                ...fixture(),

                reason: "manual_closed"
            },

            STORE
        )
    )
})

test("Fuso horario divergente rejeitado", () => {

    assert.throws(

        () => validateOnlineStoreStatus(

            {

                ...fixture(),

                timeZone: "UTC"
            },

            STORE
        )
    )
})

test("Horario invertido rejeitado", () => {

    assert.throws(

        () => validateOnlineStoreStatus(

            {

                ...fixture(),

                opensAt: "20:00",

                closesAt: "10:00"
            },

            STORE
        )
    )
})

test("Loja aberta possui indicador verde", () => {

    const result =
        getOnlineStorePresentation({

            status: fixture()
        })

    assert.equal(result.title, "Loja aberta")

    assert.equal(result.tone, "open")

    assert.match(
        result.description,
        /11:00.*20:00/
    )
})

test("Loja fora do expediente possui indicador vermelho", () => {

    const result =
        getOnlineStorePresentation({

            status: {

                ...fixture(),

                open: false,

                reason: "outside_hours"
            }
        })

    assert.equal(result.title, "Loja fechada")

    assert.equal(result.tone, "closed")
})

test("Dia fechado possui mensagem propria", () => {

    const result =
        getOnlineStorePresentation({

            status: {

                ...fixture(),

                open: false,

                reason: "closed_day"
            }
        })

    assert.equal(
        result.title,
        "Loja fechada hoje"
    )
})

test("Suspensao manual possui indicador amarelo", () => {

    const result =
        getOnlineStorePresentation({

            status: {

                ...fixture(),

                open: false,

                reason: "manual_closed"
            }
        })

    assert.equal(result.tone, "warning")
})

test("Falha de consulta nao apresenta loja aberta", () => {

    const result =
        getOnlineStorePresentation({

            status: fixture(),

            error: true
        })

    assert.equal(result.tone, "neutral")
})

test("Consulta inicial possui indicador neutro", () => {

    const result =
        getOnlineStorePresentation({

            loading: true
        })

    assert.equal(result.tone, "neutral")
})

test("Loja sem configuracao permanece compativel", () => {

    const status =
        validateOnlineStoreStatus({

            ...fixture(),

            configured: false,

            reason: "not_configured",

            opensAt: null,

            closesAt: null

        }, STORE)

    assert.equal(status.open, true)

    assert.equal(

        getOnlineStorePresentation({
            status
        }).title,

        "Loja aberta"
    )
})

test("Fechamento no final do dia apresentado como meia-noite", () => {

    const status =
        validateOnlineStoreStatus({

            ...fixture(),

            closesAt: "24:00"

        }, STORE)

    const result =
        getOnlineStorePresentation({ status })

    assert.match(
        result.description,
        /00:00/
    )
})

test("Configuracao invalida nao apresenta loja aberta", () => {

    const result =
        getOnlineStorePresentation({

            status: {

                ...fixture(),

                open: false,

                reason: "invalid_configuration"
            }
        })

    assert.equal(result.tone, "neutral")
})


import {

    canStartOnlineCheckout,

    getCheckoutAvailabilityMessage

} from "../src/utils/onlineStoreStatus.js"

function checkoutState(status = fixture()) {

    return {

        status,

        loading: false,

        error: false
    }
}

test("Loja aberta permite novo checkout", () => {

    assert.equal(

        canStartOnlineCheckout(
            checkoutState()
        ),

        true
    )
})

test("Loja fechada bloqueia novo checkout", () => {

    assert.equal(

        canStartOnlineCheckout(

            checkoutState({

                ...fixture(),

                open: false,

                reason: "outside_hours"
            })
        ),

        false
    )
})

test("Suspensao manual bloqueia geracao de Pix", () => {

    assert.equal(

        canStartOnlineCheckout(

            checkoutState({

                ...fixture(),

                open: false,

                reason: "manual_closed"
            })
        ),

        false
    )
})

test("Falha de comunicacao bloqueia novo pagamento", () => {

    assert.equal(

        canStartOnlineCheckout({

            ...checkoutState(),

            error: true
        }),

        false
    )
})

test("Consulta inicial nao libera pagamento", () => {

    assert.equal(

        canStartOnlineCheckout({

            status: null,

            loading: true,

            error: false
        }),

        false
    )
})

test("Resposta inconsistente nao libera pagamento", () => {

    assert.equal(

        canStartOnlineCheckout(

            checkoutState({

                ...fixture(),

                open: true,

                reason: "manual_closed"
            })
        ),

        false
    )
})

test("Loja sem horario cadastrado permanece compativel", () => {

    assert.equal(

        canStartOnlineCheckout(

            checkoutState({

                ...fixture(),

                configured: false,

                reason: "not_configured"
            })
        ),

        true
    )
})

test("Suspensao possui mensagem especifica no checkout", () => {

    assert.equal(

        getCheckoutAvailabilityMessage(

            checkoutState({

                ...fixture(),

                open: false,

                reason: "manual_closed"
            })
        ),

        "Pedidos temporariamente suspensos"
    )
})

test("Estado indisponivel nao libera checkout", () => {

    assert.equal(
        canStartOnlineCheckout(null),
        false
    )

    assert.equal(
        canStartOnlineCheckout(undefined),
        false
    )
})
