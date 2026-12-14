import test from "node:test"
import assert from "node:assert/strict"

import {
    POPUP_HISTORY_KEY
} from "../src/utils/popupHistory.js"

import {
    getOverlayNavigation,
    navigateFromOverlay,
    isPlainNavigationClick,
    handleOverlayLink
} from "../src/utils/overlayNavigation.js"

function createBrowser(
    pathname = "/catalog",
    hasOverlay = true
) {

    const href =
        "https://eskimo.test" + pathname

    return {

        location: {
            href
        },

        history: {
            state: hasOverlay
                ? {
                    idx: 2,

                    [POPUP_HISTORY_KEY]: {
                        id: "overlay-1",
                        href
                    }
                }
                : {
                    idx: 1
                }
        }
    }
}

function createEvent(overrides = {}) {

    return {

        button: 0,

        defaultPrevented: false,

        preventDefault() {

            this.defaultPrevented = true
        },

        ...overrides
    }
}

test("Checkout substitui entrada temporaria do carrinho", () => {

    const action = getOverlayNavigation(
        createBrowser(),
        "/checkout"
    )

    assert.deepEqual(action, {
        closeOnly: false,
        replace: true
    })
})

test("Navegacao sem overlay utiliza entrada normal", () => {

    const action = getOverlayNavigation(
        createBrowser("/catalog", false),
        "/checkout"
    )

    assert.equal(
        action.replace,
        false
    )
})

test("Link para pagina atual apenas fecha menu", () => {

    const action = getOverlayNavigation(
        createBrowser(),
        "/catalog"
    )

    assert.equal(
        action.closeOnly,
        true
    )
})

test("Fechamento acontece antes da navegacao", () => {

    const calls = []

    navigateFromOverlay(
        (destination, options) => {

            calls.push([
                "navigate",
                destination,
                options
            ])
        },

        "/checkout",

        () => calls.push("close"),

        createBrowser()
    )

    assert.deepEqual(calls, [
        "close",

        [
            "navigate",
            "/checkout",
            {
                replace: true
            }
        ]
    ])
})

test("Pagina atual nao cria entrada duplicada", () => {

    let closed = 0
    let navigated = 0

    navigateFromOverlay(

        () => navigated++,

        "/catalog",

        () => closed++,

        createBrowser()
    )

    assert.equal(closed, 1)
    assert.equal(navigated, 0)
})

test("Marcador antigo de outra pagina nao substitui historico", () => {

    const browser = createBrowser()

    browser.history.state[
        POPUP_HISTORY_KEY
    ].href = "https://eskimo.test/"

    const action = getOverlayNavigation(
        browser,
        "/checkout"
    )

    assert.equal(
        action.replace,
        false
    )
})

test("Destino externo rejeitado", () => {

    assert.throws(
        () => getOverlayNavigation(
            createBrowser(),
            "https://example.com/"
        )
    )
})

test("Clique normal utiliza navegacao controlada", () => {

    const event = createEvent()

    const calls = []

    handleOverlayLink(

        event,

        (destination, options) => {

            calls.push([
                destination,
                options
            ])
        },

        "/minha-conta/dados",

        () => calls.push("close"),

        createBrowser()
    )

    assert.equal(
        event.defaultPrevented,
        true
    )

    assert.deepEqual(calls, [
        "close",

        [
            "/minha-conta/dados",
            {
                replace: true
            }
        ]
    ])
})

test("Ctrl e clique preservam abertura em nova aba", () => {

    const event = createEvent({
        ctrlKey: true
    })

    assert.equal(
        isPlainNavigationClick(event),
        false
    )
})

test("Command e clique preservam comportamento do navegador", () => {

    const event = createEvent({
        metaKey: true
    })

    assert.equal(
        isPlainNavigationClick(event),
        false
    )
})

test("Clique com botao do meio permanece normal", () => {

    const event = createEvent({
        button: 1
    })

    assert.equal(
        isPlainNavigationClick(event),
        false
    )
})

test("Link com destino blank permanece normal", () => {

    const event = createEvent({

        currentTarget: {

            getAttribute() {

                return "_blank"
            }
        }
    })

    assert.equal(
        isPlainNavigationClick(event),
        false
    )
})

test("Evento anteriormente cancelado nao navega", () => {

    const event = createEvent({
        defaultPrevented: true
    })

    assert.equal(
        isPlainNavigationClick(event),
        false
    )
})

test("Link modificado nao fecha overlay", () => {

    let closed = 0
    let navigated = 0

    const event = createEvent({
        shiftKey: true
    })

    handleOverlayLink(

        event,

        () => navigated++,

        "/checkout",

        () => closed++,

        createBrowser()
    )

    assert.equal(closed, 0)
    assert.equal(navigated, 0)

    assert.equal(
        event.defaultPrevented,
        false
    )
})
