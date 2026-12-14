const UUID_PATTERN =
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

const OBJECT_ID_PATTERN =
    /^[a-f0-9]{24}$/i;

export async function recoverLegacyPix({

    identifier,

    token,

    api

}) {

    if (!token) {

        return {

            status: "unauthenticated",

            message:
                "Entre novamente na sua conta para verificar o pagamento anterior."
        };
    }

    if (typeof identifier !== "string") {

        return {

            status: "invalid",

            message:
                "Identificador da tentativa anterior invalido."
        };
    }

    let checkout;

    try {

        if (UUID_PATTERN.test(identifier)) {

            checkout =
                await api.getPixCheckoutByRequestId(

                    token,

                    identifier
                );

        } else if (OBJECT_ID_PATTERN.test(identifier)) {

            checkout =
                await api.getPixCheckout(

                    token,

                    identifier
                );

        } else {

            return {

                status: "invalid",

                message:
                    "Identificador antigo invalido. A tentativa precisa de verificacao."
            };
        }

    } catch (error) {

        if (error.status === 404) {

            return {

                status: "not_found",

                message:

                    "A tentativa anterior nao foi localizada neste ambiente. " +

                    "Verifique o banco e o historico do Mercado Pago antes de iniciar outra compra."
            };
        }

        if ([401, 403].includes(error.status)) {

            return {

                status: "unauthenticated",

                message:
                    "Nao foi possivel autorizar a consulta do pagamento anterior."
            };
        }

        return {

            status: "unavailable",

            message:

                "Nao foi possivel consultar o pagamento anterior agora. " +

                "Tente verificar novamente."
        };
    }

    if (

        !checkout?.checkoutId ||

        checkout.payment?.provider !== "mercado_pago" ||

        checkout.payment?.method !== "pix"

    ) {

        return {

            status: "invalid_response",

            message:
                "O pagamento anterior retornou dados inconsistentes. Verificacao necessaria."
        };
    }

    const descriptions = {

        creating:

            "A tentativa anterior ainda esta em criacao.",

        awaiting_payment:

            "O pagamento Pix anterior ainda esta pendente.",

        payment_approved:

            "O pagamento Pix anterior foi aprovado. Confira o pedido antes de realizar outra compra.",

        payment_cancelled:

            "O pagamento Pix anterior foi cancelado. A tentativa pode ser revisada para liberar uma nova compra.",

        payment_rejected:

            "O pagamento Pix anterior foi rejeitado. A tentativa pode ser revisada para liberar uma nova compra.",

        needs_review:

            "O pagamento Pix anterior precisa de verificacao."
    };

    const knownStatus =
        Object.hasOwn(descriptions, checkout.status);

    return {

        status: knownStatus
            ? checkout.status
            : "unknown",

        message: knownStatus
            ? descriptions[checkout.status]
            : "Situacao do pagamento anterior desconhecida. Verificacao necessaria."
    };
}
