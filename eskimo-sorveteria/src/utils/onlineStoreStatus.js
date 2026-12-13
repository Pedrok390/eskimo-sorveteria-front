
export const STATUS_REFRESH_MS = 30000

export const STATUS_TIMEOUT_MS = 8000

const REASONS = new Set([
    "not_configured",
    "within_hours",
    "outside_hours",
    "closed_day",
    "manual_closed",
    "store_inactive",
    "invalid_configuration"
])

const timePattern =
    /^(?:[01]\d|2[0-3]):[0-5]\d$/

export function validateOnlineStoreStatus(data, storeId) {

    if (

        !data ||

        data.storeId !== storeId ||

        data.timeZone !== "America/Sao_Paulo" ||

        typeof data.open !== "boolean" ||

        typeof data.configured !== "boolean" ||

        !REASONS.has(data.reason) ||

        typeof data.evaluatedAt !== "string" ||

        !Number.isFinite(
            Date.parse(data.evaluatedAt)
        )

    ) {

        throw new Error(
            "Situacao da loja invalida."
        )
    }

    const expectedOpen = [

        "not_configured",

        "within_hours"

    ].includes(data.reason)

    if (data.open !== expectedOpen) {

        throw new Error(
            "Situacao da loja inconsistente."
        )
    }

    if (
        data.reason === "not_configured" &&
        data.configured
    ) {

        throw new Error(
            "Configuracao da loja inconsistente."
        )
    }

    const hasInterval = [

        "within_hours",

        "outside_hours"

    ].includes(data.reason)

    if (hasInterval) {

        if (

            !data.configured ||

            !timePattern.test(data.opensAt || "") ||

            !(
                timePattern.test(data.closesAt || "") ||
                data.closesAt === "24:00"
            ) ||

            data.opensAt >= data.closesAt

        ) {

            throw new Error(
                "Horario de funcionamento invalido."
            )
        }
    }

    if (

        [
            "closed_day",
            "manual_closed",
            "invalid_configuration"
        ].includes(data.reason) &&

        !data.configured

    ) {

        throw new Error(
            "Configuracao de funcionamento inconsistente."
        )
    }

    return {

        storeId: data.storeId,

        open: data.open,

        configured: data.configured,

        reason: data.reason,

        evaluatedAt: data.evaluatedAt,

        opensAt: data.opensAt ?? null,

        closesAt: data.closesAt ?? null
    }
}

function formatTime(value) {

    return value === "24:00"
        ? "00:00"
        : value
}

function getHoursDescription(status) {

    if (!status.opensAt || !status.closesAt) {

        return ""
    }

    return "Hor\u00e1rio de hoje: " +

        formatTime(status.opensAt) +

        " \u00e0s " +

        formatTime(status.closesAt)
}

export function getOnlineStorePresentation({

    status = null,

    loading = false,

    error = false

} = {}) {

    if (error) {

        return {

            title: "Hor\u00e1rio indispon\u00edvel",

            description:
                "N\u00e3o foi poss\u00edvel consultar o funcionamento da loja.",

            tone: "neutral"
        }
    }

    if (loading || !status) {

        return {

            title: "Consultando hor\u00e1rio",

            description: "",

            tone: "neutral"
        }
    }

    if (status.open) {

        return {

            title: "Loja aberta",

            description: getHoursDescription(status),

            tone: "open"
        }
    }

    if (status.reason === "manual_closed") {

        return {

            title: "Temporariamente fechada",

            description:
                "O recebimento de novos pedidos est\u00e1 temporariamente suspenso.",

            tone: "warning"
        }
    }

    if (status.reason === "closed_day") {

        return {

            title: "Loja fechada hoje",

            description:
                "Voc\u00ea pode continuar navegando pelo cat\u00e1logo.",

            tone: "closed"
        }
    }

    if (status.reason === "outside_hours") {

        return {

            title: "Loja fechada",

            description:
                getHoursDescription(status),

            tone: "closed"
        }
    }

    return {

        title: "Loja indispon\u00edvel",

        description:
            "Consulte novamente mais tarde.",

        tone: "neutral"
    }
}


export function canStartOnlineCheckout(state) {

    return Boolean(

        state &&

        state.loading === false &&

        state.error === false &&

        state.status?.open === true &&

        [
            "within_hours",
            "not_configured"
        ].includes(state.status.reason)
    )
}

export function getCheckoutAvailabilityMessage(state) {

    if (state?.loading) {

        return "Consultando funcionamento da loja"
    }

    if (
        state?.error ||
        !state?.status
    ) {

        return "Horario da loja indisponivel"
    }

    if (state.status.reason === "manual_closed") {

        return "Pedidos temporariamente suspensos"
    }

    if (!canStartOnlineCheckout(state)) {

        return "Loja fechada para novos pedidos"
    }

    return ""
}
