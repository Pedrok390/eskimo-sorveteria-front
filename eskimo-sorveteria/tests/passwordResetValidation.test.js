import test from "node:test"
import assert from "node:assert/strict"

import {
    validatePasswordReset
} from "../src/utils/passwordResetValidation.js"

const valid = {
    code: "012345",
    password: "NovaSenha123",
    confirmation: "NovaSenha123"
}

test("Recuperacao valida aceita", () => {

    assert.equal(
        validatePasswordReset(valid),
        ""
    )
})

test("Codigo incompleto rejeitado", () => {

    assert.ok(
        validatePasswordReset({
            ...valid,
            code: "123"
        })
    )
})

test("Codigo com letras rejeitado", () => {

    assert.ok(
        validatePasswordReset({
            ...valid,
            code: "123ABC"
        })
    )
})

test("Codigo numerico rejeitado", () => {

    assert.ok(
        validatePasswordReset({
            ...valid,
            code: 123456
        })
    )
})

test("Senha curta rejeitada", () => {

    assert.ok(
        validatePasswordReset({
            ...valid,
            password: "1234567",
            confirmation: "1234567"
        })
    )
})

test("Confirmacao diferente rejeitada", () => {

    assert.ok(
        validatePasswordReset({
            ...valid,
            confirmation: "OutraSenha"
        })
    )
})

test("Limite de 72 bytes respeitado", () => {

    const password = "a".repeat(73)

    assert.ok(
        validatePasswordReset({
            ...valid,
            password,
            confirmation: password
        })
    )
})

test("Limite considera caracteres UTF8", () => {

    const password = "\u00e9".repeat(37)

    assert.ok(
        validatePasswordReset({
            ...valid,
            password,
            confirmation: password
        })
    )
})
