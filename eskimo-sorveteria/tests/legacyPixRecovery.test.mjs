import test from "node:test";

import assert from "node:assert/strict";

import {

    recoverLegacyPix

} from "../src/utils/legacyPixRecovery.mjs";

const REQUEST_ID =
    "11111111-2222-4333-8444-555555555555";

const CHECKOUT_ID =
    "111111111111111111111111";

function fixture(status) {

    return {

        checkoutId: CHECKOUT_ID,

        status,

        payment: {

            provider: "mercado_pago",

            method: "pix"
        }
    };
}

for (const status of [

    "creating",

    "awaiting_payment",

    "payment_approved",

    "payment_cancelled",

    "payment_rejected",

    "needs_review"

]) {

    test("Recuperar pagamento anterior: " + status, async () => {

        let calls = 0;

        const result = await recoverLegacyPix({

            identifier: REQUEST_ID,

            token: "fixture-token",

            api: {

                async getPixCheckoutByRequestId(token, id) {

                    calls++;

                    assert.equal(token, "fixture-token");

                    assert.equal(id, REQUEST_ID);

                    return fixture(status);
                }
            }
        });

        assert.equal(result.status, status);

        assert.ok(result.message);

        assert.equal(calls, 1);
    });
}

test("Identificador antigo por checkoutId", async () => {

    const result = await recoverLegacyPix({

        identifier: CHECKOUT_ID,

        token: "fixture-token",

        api: {

            async getPixCheckout(token, id) {

                assert.equal(id, CHECKOUT_ID);

                return fixture("payment_cancelled");
            }
        }
    });

    assert.equal(
        result.status,
        "payment_cancelled"
    );
});

test("Tentativa nao localizada exige verificacao", async () => {

    const result = await recoverLegacyPix({

        identifier: REQUEST_ID,

        token: "fixture-token",

        api: {

            async getPixCheckoutByRequestId() {

                throw Object.assign(

                    new Error("Not found"),

                    { status: 404 }
                );
            }
        }
    });

    assert.equal(result.status, "not_found");
});

test("Falha de rede nao libera tentativa", async () => {

    const result = await recoverLegacyPix({

        identifier: REQUEST_ID,

        token: "fixture-token",

        api: {

            async getPixCheckoutByRequestId() {

                throw new Error("Network error");
            }
        }
    });

    assert.equal(result.status, "unavailable");
});

test("Consulta exige autenticacao", async () => {

    const result = await recoverLegacyPix({

        identifier: REQUEST_ID,

        token: null,

        api: {}
    });

    assert.equal(
        result.status,
        "unauthenticated"
    );
});

test("Identificador invalido nao aciona API", async () => {

    const result = await recoverLegacyPix({

        identifier: "../invalid",

        token: "fixture-token",

        api: {}
    });

    assert.equal(result.status, "invalid");
});

test("Resposta invalida exige verificacao", async () => {

    const result = await recoverLegacyPix({

        identifier: REQUEST_ID,

        token: "fixture-token",

        api: {

            async getPixCheckoutByRequestId() {

                return {};
            }
        }
    });

    assert.equal(
        result.status,
        "invalid_response"
    );
});

test("Status desconhecido nao autoriza nova compra", async () => {

    const result = await recoverLegacyPix({

        identifier: REQUEST_ID,

        token: "fixture-token",

        api: {

            async getPixCheckoutByRequestId() {

                return fixture("unknown_status");
            }
        }
    });

    assert.equal(result.status, "unknown");
});
