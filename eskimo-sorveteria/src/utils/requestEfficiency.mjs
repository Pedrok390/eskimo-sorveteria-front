export const CATALOG_REFRESH_MS = 120000

export const CART_HISTORY_REFRESH_MS = 60000

export function canPollDocument(visibilityState) {

    return visibilityState !== "hidden"
}

export function getQuoteRetryDelay(error = {}) {

    const status = Number(error.status)

    const retryAfter = Number(error.retryAfterSeconds)

    if ([400, 401, 403, 404, 409, 422].includes(status)) {

        return null
    }

    const minimum = status === 429

        ? 120000

        : 60000

    return Math.max(

        minimum,

        Number.isFinite(retryAfter) && retryAfter > 0

            ? retryAfter * 1000

            : 0
    )
}

export function createVisibleScheduler({

    documentRef = globalThis.document,

    now = Date.now,

    setTimer = globalThis.setTimeout,

    clearTimer = globalThis.clearTimeout

} = {}) {

    let timer = null

    let task = null

    let dueAt = null

    let disposed = false

    function pause() {

        if (timer !== null) {

            clearTimer(timer)

            timer = null
        }
    }

    function resume() {

        pause()

        if (

            disposed ||

            !task ||

            !canPollDocument(documentRef.visibilityState)

        ) {

            return
        }

        const remaining = Math.max(

            0,

            dueAt - now()
        )

        timer = setTimer(() => {

            timer = null

            if (

                disposed ||

                !canPollDocument(documentRef.visibilityState)

            ) {

                return
            }

            if (now() < dueAt) {

                resume()

                return
            }

            const currentTask = task

            task = null

            dueAt = null

            currentTask()

        }, Math.min(remaining, 2147483647))
    }

    function schedule(callback, delay) {

        if (disposed) return

        task = callback

        dueAt = now() + Math.max(0, delay)

        resume()
    }

    function dispose() {

        disposed = true

        pause()

        task = null

        documentRef.removeEventListener(

            "visibilitychange",

            resume
        )
    }

    documentRef.addEventListener(

        "visibilitychange",

        resume
    )

    return {

        schedule,

        dispose
    }
}
