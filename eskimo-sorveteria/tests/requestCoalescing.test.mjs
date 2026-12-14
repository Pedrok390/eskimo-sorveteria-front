import test from "node:test";
import assert from "node:assert/strict";

import {

    createRequestKey,

    coalesceRequest,

    createInitialRequestDelay

} from "../src/utils/requestCoalescing.mjs";

test("Requisicoes identicas compartilham a mesma promise", async () => {

    let calls = 0;

    const request = async () => {

        calls += 1;

        return "catalogo";
    };

    const first = coalesceRequest(
        "catalog-test-1",
        request
    );

    const second = coalesceRequest(
        "catalog-test-1",
        request
    );

    assert.equal(first, second);

    assert.deepEqual(
        await Promise.all([first, second]),
        ["catalogo", "catalogo"]
    );

    assert.equal(calls, 1);
});

test("Lojas diferentes possuem chaves diferentes", () => {

    assert.notEqual(

        createRequestKey("catalog", "store-a"),

        createRequestKey("catalog", "store-b")
    );
});

test("Quantidades diferentes nao compartilham calculos", () => {

    assert.notEqual(

        createRequestKey(
            "cart",
            [{ productId: "a", quantity: 1 }]
        ),

        createRequestKey(
            "cart",
            [{ productId: "a", quantity: 2 }]
        )
    );
});

test("Nao reutiliza resposta de requisicao concluida", async () => {

    let calls = 0;

    const request = () => ++calls;

    assert.equal(

        await coalesceRequest(
            "no-permanent-cache",
            request
        ),

        1
    );

    assert.equal(

        await coalesceRequest(
            "no-permanent-cache",
            request
        ),

        2
    );
});

test("Falhas nao permanecem armazenadas", async () => {

    await assert.rejects(

        coalesceRequest(
            "failed-request",
            async () => {

                throw new Error("Falha");
            }
        )
    );

    assert.equal(

        await coalesceRequest(
            "failed-request",
            async () => "recuperado"
        ),

        "recuperado"
    );
});

test("Erro sincrono tambem permite nova requisicao", async () => {

    await assert.rejects(

        coalesceRequest(
            "sync-error",
            () => {

                throw new Error("Falha sincrona");
            }
        )
    );

    assert.equal(

        await coalesceRequest(
            "sync-error",
            () => "ok"
        ),

        "ok"
    );
});

test("Primeiro calculo aguarda o debounce", async () => {

    const delay = createInitialRequestDelay(15);

    let calls = 0;

    const pending = delay.run(() => {

        calls += 1;

        return "calculado";
    });

    assert.equal(calls, 0);

    assert.equal(
        await pending,
        "calculado"
    );

    assert.equal(calls, 1);

    delay.cancel();
});

test("Atualizacoes seguintes nao recebem atraso adicional", async () => {

    const delay = createInitialRequestDelay(5);

    await delay.run(() => "primeiro");

    let called = false;

    const pending = delay.run(() => {

        called = true;

        return "segundo";
    });

    await Promise.resolve();

    assert.equal(called, true);

    assert.equal(
        await pending,
        "segundo"
    );

    delay.cancel();
});

test("Alteracao do carrinho cancela requisicao ainda nao enviada", async () => {

    const delay = createInitialRequestDelay(350);

    let calls = 0;

    const pending = delay.run(() => {

        calls += 1;
    });

    const rejection = assert.rejects(

        pending,

        {
            code: "REQUEST_DELAY_CANCELLED"
        }
    );

    delay.cancel();

    await rejection;

    assert.equal(calls, 0);
});

test("Chamadas durante o debounce nao duplicam a requisicao", async () => {

    const delay = createInitialRequestDelay(5);

    let calls = 0;

    const request = () => ++calls;

    const first = delay.run(request);
    const second = delay.run(request);

    assert.equal(first, second);

    assert.deepEqual(

        await Promise.all([first, second]),

        [1, 1]
    );

    assert.equal(calls, 1);

    delay.cancel();
});
