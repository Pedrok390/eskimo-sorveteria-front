import {
    useLayoutEffect,
    useRef
} from "react"

import {
    createPopupHistoryController
} from "../utils/popupHistory"

let controller = null

function getController() {

    if (!controller) {

        controller =
            createPopupHistoryController(window)
    }

    return controller
}

export default function usePopupHistory(
    onClose,
    canClose = true
) {

    const callbacks = useRef({
        onClose,
        canClose
    })

    useLayoutEffect(() => {

        callbacks.current = {
            onClose,
            canClose
        }

    }, [onClose, canClose])

    useLayoutEffect(() => {

        const historyController =
            getController()

        return historyController.register({

            close: () => {

                callbacks.current.onClose?.()
            },

            canClose: () => {

                return callbacks.current.canClose
            }
        })

    }, [])
}

// Evitar listeners duplicados durante
// atualizacoes do Vite em desenvolvimento.

if (import.meta.hot) {

    import.meta.hot.dispose(() => {

        controller?.dispose()

        controller = null
    })
}
