import {
    POPUP_HISTORY_KEY
} from "./popupHistory.js"

export function getOverlayNavigation(
    browser,
    destination
) {

    const current = new URL(
        browser.location.href
    )

    const target = new URL(
        destination,
        current.href
    )

    if (target.origin !== current.origin) {

        throw new Error(
            "Destino externo nao permitido."
        )
    }

    const marker =
        browser.history.state?.[
            POPUP_HISTORY_KEY
        ]

    const hasOverlayEntry = Boolean(
        marker?.id &&
        marker.href === current.href
    )

    return {

        closeOnly:
            target.href === current.href,

        replace:
            hasOverlayEntry
    }
}

export function navigateFromOverlay(
    navigate,
    destination,
    close,
    browser = window
) {

    const action = getOverlayNavigation(
        browser,
        destination
    )

    close()

    if (action.closeOnly) {

        return
    }

    navigate(
        destination,
        {
            replace: action.replace
        }
    )
}

export function isPlainNavigationClick(event) {

    const target =
        event.currentTarget?.getAttribute?.(
            "target"
        )

    return (
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        !event.altKey &&
        (!target || target === "_self")
    )
}

export function handleOverlayLink(
    event,
    navigate,
    destination,
    close,
    browser = window
) {

    if (!isPlainNavigationClick(event)) {

        return
    }

    event.preventDefault()

    navigateFromOverlay(
        navigate,
        destination,
        close,
        browser
    )
}
