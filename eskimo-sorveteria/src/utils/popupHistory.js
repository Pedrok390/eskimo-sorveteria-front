export const POPUP_HISTORY_KEY =
    "__eskimoPopupHistory"

export function createPopupHistoryController(
    browser,
    defer = queueMicrotask
) {

    let active = null
    let pendingBack = null
    let sequence = 0

    const sessionId =
        Date.now().toString(36) +
        Math.random().toString(36).slice(2)

    function readMarker() {

        return browser.history.state?.[
            POPUP_HISTORY_KEY
        ] || null
    }

    function isCurrent(marker) {

        return Boolean(
            marker &&
            readMarker()?.id === marker.id &&
            browser.location.href === marker.href
        )
    }

    function arm() {

        const existing = readMarker()

        // Reutilizar a entrada existente durante
        // a troca de um popup por outro.

        if (
            existing &&
            existing.href === browser.location.href
        ) {

            return existing
        }

        const previousState =
            browser.history.state || {}

        const marker = {
            id: sessionId + ":" + (++sequence),
            href: browser.location.href
        }

        // Preservar as propriedades utilizadas
        // pelo React Router.

        const nextState = {
            ...previousState,

            [POPUP_HISTORY_KEY]: marker
        }

        if (Number.isInteger(previousState.idx)) {

            nextState.idx = previousState.idx + 1
        }

        browser.history.pushState(
            nextState,
            "",
            browser.location.href
        )

        return marker
    }

    function removeEntry(marker) {

        if (
            pendingBack ||
            !isCurrent(marker)
        ) {

            return
        }

        pendingBack = marker

        browser.history.back()
    }

    function handlePopState() {

        // Retorno provocado pelo fechamento
        // normal de um popup.

        if (pendingBack) {

            const previous = pendingBack

            pendingBack = null

            // Caso outro popup tenha aberto
            // durante a transicao, protegemos
            // o novo popup.

            if (
                active &&
                browser.location.href === previous.href
            ) {

                active.marker = arm()
            }

            return
        }

        // Nao reabrir popups antigos quando
        // o usuario utiliza o botao Avancar.

        if (!active) {

            const stale = readMarker()

            if (
                stale &&
                stale.href === browser.location.href
            ) {

                removeEntry(stale)
            }

            return
        }

        const entry = active

        if (!entry.marker) {

            return
        }

        if (isCurrent(entry.marker)) {

            return
        }

        // Nao impedir uma navegacao explicita
        // para outra pagina.

        if (
            browser.location.href !==
            entry.marker.href
        ) {

            entry.marker = null

            if (entry.canClose()) {

                entry.close()
            }

            return
        }

        // Preservar operacoes que nao podem
        // ser interrompidas, como salvamentos.

        if (!entry.canClose()) {

            entry.marker = arm()

            return
        }

        // O navegador ja consumiu a entrada
        // do popup. Nao voltar novamente.

        entry.marker = null

        entry.close()
    }

    function register({
        close,
        canClose = () => true
    }) {

        const entry = {

            close,

            canClose,

            marker: pendingBack
                ? null
                : arm()
        }

        active = entry

        return function unregister() {

            if (active !== entry) {

                return
            }

            active = null

            // Aguardar a conclusao da atualizacao
            // do React antes de remover o historico.
            //
            // Isso evita entradas duplicadas no
            // StrictMode e na troca entre popups.

            defer(() => {

                if (
                    active ||
                    pendingBack ||
                    !entry.marker
                ) {

                    return
                }

                removeEntry(entry.marker)
            })
        }
    }

    browser.addEventListener(
        "popstate",
        handlePopState
    )

    function dispose() {

        active = null

        browser.removeEventListener(
            "popstate",
            handlePopState
        )
    }

    return {

        register,

        dispose
    }
}
