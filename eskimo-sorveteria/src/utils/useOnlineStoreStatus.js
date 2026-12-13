
import {
    useEffect,
    useState
} from "react"

import api from "./api"

import {

    STATUS_REFRESH_MS,

    STATUS_TIMEOUT_MS,

    validateOnlineStoreStatus

} from "./onlineStoreStatus"

export default function useOnlineStoreStatus(storeId) {

    const [state, setState] = useState({

        storeId: null,

        status: null,

        loading: true,

        error: false
    })

    useEffect(() => {

        let active = true

        let running = false

        let controller = null

        let timer = null

        setState({

            storeId,

            status: null,

            loading: true,

            error: false
        })

        if (!storeId) {

            setState({

                storeId,

                status: null,

                loading: false,

                error: true
            })

            return
        }

        function scheduleRefresh() {

            clearTimeout(timer)

            if (!active) return

            timer = setTimeout(

                refresh,

                STATUS_REFRESH_MS
            )
        }

        async function refresh() {

            if (!active || running) return

            if (document.visibilityState === "hidden") {

                scheduleRefresh()

                return
            }

            clearTimeout(timer)

            running = true

            const requestController =
                new AbortController()

            controller = requestController

            const timeout = setTimeout(

                () => requestController.abort(),

                STATUS_TIMEOUT_MS
            )

            try {

                const response =
                    await api.getStoreOnlineStatus(

                        storeId,

                        requestController.signal
                    )

                const status =
                    validateOnlineStoreStatus(

                        response,

                        storeId
                    )

                if (

                    !active ||

                    requestController.signal.aborted

                ) {

                    if (active) {

                        throw new Error(
                            "Consulta expirada."
                        )
                    }

                    return
                }

                setState({

                    storeId,

                    status,

                    loading: false,

                    error: false
                })

            } catch {

                if (!active) return

                // Nao continuar apresentando uma
                // situacao aberta desatualizada.

                setState({

                    storeId,

                    status: null,

                    loading: false,

                    error: true
                })

            } finally {

                clearTimeout(timeout)

                running = false

                if (controller === requestController) {

                    controller = null
                }

                scheduleRefresh()
            }
        }

        function handleVisibility() {

            if (document.visibilityState === "visible") {

                refresh()
            }
        }

        document.addEventListener(

            "visibilitychange",

            handleVisibility
        )

        window.addEventListener("focus", refresh)

        window.addEventListener("online", refresh)

        refresh()

        return () => {

            active = false

            clearTimeout(timer)

            controller?.abort()

            document.removeEventListener(

                "visibilitychange",

                handleVisibility
            )

            window.removeEventListener(

                "focus",

                refresh
            )

            window.removeEventListener(

                "online",

                refresh
            )
        }

    }, [storeId])

    // Nunca apresentar dados de outra unidade.

    if (state.storeId !== storeId) {

        return {

            status: null,

            loading: true,

            error: false
        }
    }

    return state
}
