import test from "node:test"
import assert from "node:assert/strict"

import {

    CATALOG_REFRESH_MS,

    CART_HISTORY_REFRESH_MS,

    canPollDocument,

    getQuoteRetryDelay,

    createVisibleScheduler

} from "../src/utils/requestEfficiency.mjs"

test("Intervalo do catalogo", () => {

    assert.equal(CATALOG_REFRESH_MS, 120000)
})

test("Intervalo do carrinho", () => {

    assert.equal(CART_HISTORY_REFRESH_MS, 60000)
})

test("Aba oculta bloqueia polling", () => {

    assert.equal(canPollDocument("hidden"), false)
})

test("Aba visivel permite polling", () => {

    assert.equal(canPollDocument("visible"), true)
})

for (const status of [400, 401, 403, 404, 409, 422]) {

    test("HTTP " + status + " sem retry automatico", () => {

        assert.equal(getQuoteRetryDelay({ status }), null)
    })
}

test("HTTP 429 respeita espera minima", () => {

    assert.equal(

        getQuoteRetryDelay({ status: 429 }),

        120000
    )
})

test("HTTP 429 respeita Retry-After", () => {

    assert.equal(

        getQuoteRetryDelay({

            status: 429,

            retryAfterSeconds: 600

        }),

        600000
    )
})

test("Erro temporario aguarda um minuto", () => {

    assert.equal(

        getQuoteRetryDelay({ status: 503 }),

        60000
    )
})

test("Erro de rede nao gera retry imediato", () => {

    assert.equal(getQuoteRetryDelay({}), 60000)
})

function fixture() {

    let time = 0

    let listener

    let nextId = 0

    const timers = new Map()

    const documentRef = {

        visibilityState: "visible",

        addEventListener(name, callback) {

            listener = callback
        },

        removeEventListener() {

            listener = null
        }
    }

    const scheduler = createVisibleScheduler({

        documentRef,

        now: () => time,

        setTimer(callback, delay) {

            const id = ++nextId

            timers.set(id, {

                callback,

                due: time + delay
            })

            return id
        },

        clearTimer(id) {

            timers.delete(id)
        }
    })

    function advance(amount) {

        time += amount

        for (const [id, timer] of [...timers]) {

            if (timer.due <= time) {

                timers.delete(id)

                timer.callback()
            }
        }
    }

    function visibility(state) {

        documentRef.visibilityState = state

        listener?.()
    }

    return {

        scheduler,

        timers,

        advance,

        visibility
    }
}

test("Agendamento normal", () => {

    const f = fixture()

    let calls = 0

    f.scheduler.schedule(() => calls++, 1000)

    f.advance(999)

    assert.equal(calls, 0)

    f.advance(1)

    assert.equal(calls, 1)
})

test("Aba oculta suspende e retoma tarefa", () => {

    const f = fixture()

    let calls = 0

    f.scheduler.schedule(() => calls++, 1000)

    f.visibility("hidden")

    f.advance(5000)

    assert.equal(calls, 0)

    assert.equal(f.timers.size, 0)

    f.visibility("visible")

    f.advance(0)

    assert.equal(calls, 1)
})

test("Retorno antecipado preserva o prazo", () => {

    const f = fixture()

    let calls = 0

    f.scheduler.schedule(() => calls++, 1000)

    f.visibility("hidden")

    f.advance(200)

    f.visibility("visible")

    f.advance(799)

    assert.equal(calls, 0)

    f.advance(1)

    assert.equal(calls, 1)
})

test("Nova tarefa substitui agendamento anterior", () => {

    const f = fixture()

    let calls = 0

    f.scheduler.schedule(() => calls++, 100)

    f.scheduler.schedule(() => calls++, 200)

    assert.equal(f.timers.size, 1)

    f.advance(200)

    assert.equal(calls, 1)
})

test("Desmontagem cancela tarefa e listener", () => {

    const f = fixture()

    let calls = 0

    f.scheduler.schedule(() => calls++, 100)

    f.scheduler.dispose()

    f.advance(1000)

    f.visibility("hidden")

    f.visibility("visible")

    assert.equal(calls, 0)

    assert.equal(f.timers.size, 0)
})
