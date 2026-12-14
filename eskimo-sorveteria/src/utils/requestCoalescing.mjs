const pendingRequests = new Map();

export function createRequestKey(...parts) {

    return JSON.stringify(parts);
}

export function coalesceRequest(key, request) {

    if (pendingRequests.has(key)) {

        return pendingRequests.get(key);
    }

    const promise = Promise.resolve()
        .then(request);

    pendingRequests.set(key, promise);

    function cleanup() {

        if (pendingRequests.get(key) === promise) {

            pendingRequests.delete(key);
        }
    }

    promise.then(cleanup, cleanup);

    return promise;
}

export function createInitialRequestDelay(
    delayMs = 350
) {

    let first = true;
    let cancelled = false;

    let timer = null;
    let pending = null;
    let rejectPending = null;

    function cancellationError() {

        const error = new Error(
            "Request cancelled"
        );

        error.name = "AbortError";
        error.code = "REQUEST_DELAY_CANCELLED";

        return error;
    }

    function invoke(request) {

        return Promise.resolve().then(() => {

            if (cancelled) {

                throw cancellationError();
            }

            return request();
        });
    }

    function run(request) {

        if (cancelled) {

            return Promise.reject(
                cancellationError()
            );
        }

        if (pending) {

            return pending;
        }

        if (!first) {

            return invoke(request);
        }

        first = false;

        pending = new Promise((resolve, reject) => {

            rejectPending = reject;

            timer = setTimeout(() => {

                timer = null;
                pending = null;
                rejectPending = null;

                invoke(request)
                    .then(resolve, reject);

            }, delayMs);
        });

        return pending;
    }

    function cancel() {

        cancelled = true;

        if (timer !== null) {

            clearTimeout(timer);

            timer = null;
        }

        const reject = rejectPending;

        pending = null;
        rejectPending = null;

        if (reject) {

            reject(cancellationError());
        }
    }

    return {
        run,
        cancel
    };
}
