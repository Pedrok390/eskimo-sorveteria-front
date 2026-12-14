import test from "node:test"
import assert from "node:assert/strict"

import {
    POPUP_HISTORY_KEY,
    createPopupHistoryController
} from "../src/utils/popupHistory.js"

function createBrowser() {

    const listeners = new Set()
    const deferred = []
    const navigation = []

    let entries = [
        {
            href: "https://eskimo.test/",
            state: {
                idx: 0,
                key: "home"
            }
        },
        {
            href: "https://eskimo.test/catalog",
            state: {
                idx: 1,
                key: "catalog",
                usr: {
                    category: "Todos"
                }
            }
        }
    ]

    let index = 1

    const browser = {

        location: {

            get href() {

                return entries[index].href
            }
        },

        history: {

            get state() {

                return entries[index].state
            },

            get length() {

                return entries.length
            },

            pushState(state, title, href) {

                entries = entries.slice(
                    0,
                    index + 1
                )

                entries.push({
                    state,
                    href
                })

                index++
            },

            back() {

                navigation.push(-1)
            },

            forward() {

                navigation.push(1)
            }
        },

        addEventListener(name, callback) {

            assert.equal(name, "popstate")

            listeners.add(callback)
        },

        removeEventListener(name, callback) {

            listeners.delete(callback)
        }
    }

    function flush() {

        let iterations = 0

        while (
            deferred.length ||
            navigation.length
        ) {

            assert.ok(
                ++iterations < 100,
                "Loop de navegacao detectado."
            )

            while (deferred.length) {

                deferred.shift()()
            }

            if (navigation.length) {

                const delta = navigation.shift()

                const next = index + delta

                if (
                    next < 0 ||
                    next >= entries.length
                ) {

                    continue
                }

                index = next

                for (const callback of [...listeners]) {

                    callback({
                        state: entries[index].state
                    })
                }
            }
        }
    }

    const controller =
        createPopupHistoryController(
            browser,
            callback => deferred.push(callback)
        )

    function open({
        canClose = () => true
    } = {}) {

        let closed = 0

        const unregister = controller.register({

            close() {

                closed++

                unregister()
            },

            canClose
        })

        return {

            unregister,

            get closed() {

                return closed
            }
        }
    }

    return {

        browser,

        controller,

        open,

        flush
    }
}

test("Abrir popup cria entrada na mesma pagina", () => {

    const {
        browser,
        open
    } = createBrowser()

    open()

    assert.equal(
        browser.location.href,
        "https://eskimo.test/catalog"
    )

    assert.equal(
        browser.history.length,
        3
    )

    assert.ok(
        browser.history.state[POPUP_HISTORY_KEY]
    )
})

test("Estado do React Router preservado", () => {

    const {
        browser,
        open
    } = createBrowser()

    open()

    assert.equal(
        browser.history.state.idx,
        2
    )

    assert.equal(
        browser.history.state.key,
        "catalog"
    )

    assert.deepEqual(
        browser.history.state.usr,
        {
            category: "Todos"
        }
    )
})

test("Voltar fecha popup sem sair do catalogo", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    const popup = open()

    browser.history.back()

    flush()

    assert.equal(popup.closed, 1)

    assert.equal(
        browser.location.href,
        "https://eskimo.test/catalog"
    )

    assert.equal(
        browser.history.state.idx,
        1
    )
})

test("Segundo voltar navega normalmente", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    open()

    browser.history.back()

    flush()

    browser.history.back()

    flush()

    assert.equal(
        browser.location.href,
        "https://eskimo.test/"
    )
})

test("Fechamento normal retorna a entrada original", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    const popup = open()

    popup.unregister()

    flush()

    assert.equal(
        browser.history.state.idx,
        1
    )

    assert.equal(
        browser.history.state[POPUP_HISTORY_KEY],
        undefined
    )
})

test("Fechar e voltar nao exige um clique adicional", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    const popup = open()

    popup.unregister()

    flush()

    browser.history.back()

    flush()

    assert.equal(
        browser.location.href,
        "https://eskimo.test/"
    )
})

test("StrictMode nao duplica entradas", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    const first = open()

    first.unregister()

    const second = open()

    flush()

    assert.equal(
        browser.history.length,
        3
    )

    assert.equal(
        browser.history.state.idx,
        2
    )

    browser.history.back()

    flush()

    assert.equal(
        second.closed,
        1
    )
})

test("Troca de popup reutiliza entrada existente", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    const search = open()

    search.unregister()

    const address = open()

    flush()

    assert.equal(
        browser.history.length,
        3
    )

    browser.history.back()

    flush()

    assert.equal(
        address.closed,
        1
    )

    assert.equal(
        browser.location.href,
        "https://eskimo.test/catalog"
    )
})

test("Salvamento em andamento impede fechamento", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    let saving = true

    const popup = open({

        canClose: () => !saving
    })

    browser.history.back()

    flush()

    assert.equal(popup.closed, 0)

    assert.ok(
        browser.history.state[POPUP_HISTORY_KEY]
    )

    saving = false

    browser.history.back()

    flush()

    assert.equal(popup.closed, 1)

    assert.equal(
        browser.history.state.idx,
        1
    )
})

test("Avancar nao reabre popup antigo", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    const popup = open()

    browser.history.back()

    flush()

    browser.history.forward()

    flush()

    assert.equal(popup.closed, 1)

    assert.equal(
        browser.history.state.idx,
        1
    )
})

test("Abrir e fechar varias vezes nao acumula entradas", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    for (let i = 0; i < 10; i++) {

        const popup = open()

        popup.unregister()

        flush()
    }

    assert.equal(
        browser.history.length,
        3
    )

    assert.equal(
        browser.history.state.idx,
        1
    )
})

test("Sem popup aberto a navegacao permanece normal", () => {

    const {
        browser,
        flush
    } = createBrowser()

    browser.history.back()

    flush()

    assert.equal(
        browser.location.href,
        "https://eskimo.test/"
    )
})

test("Desmontagem externa remove entrada do popup", () => {

    const {
        browser,
        open,
        flush
    } = createBrowser()

    const popup = open()

    popup.unregister()

    flush()

    assert.equal(popup.closed, 0)

    assert.equal(
        browser.history.state.idx,
        1
    )
})
