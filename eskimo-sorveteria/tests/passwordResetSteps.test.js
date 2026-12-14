import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"

import {

    validateResetCode,

    validateNewPassword

} from "../src/utils/passwordResetValidation.js"

test("Codigo valido preserva zero inicial", () => {

    assert.equal(validateResetCode("012345"), "")
})

test("Codigo incompleto rejeitado", () => {

    assert.ok(validateResetCode("123"))
})

test("Nova senha nao exige codigo novamente", () => {

    assert.equal(

        validateNewPassword({

            password: "NovaSenha123",

            confirmation: "NovaSenha123"
        }),

        ""
    )
})

test("Nova senha exige confirmacao", () => {

    assert.ok(

        validateNewPassword({

            password: "NovaSenha123",

            confirmation: ""
        })
    )
})

test("Tela inicial nao exibe campos de senha", () => {

    const source = fs.readFileSync(

        "src/components/Login/components/ResetPassword.jsx",

        "utf8"
    )

    const request = source.slice(

        source.indexOf('if (step === "request")'),

        source.indexOf('if (step === "code")')
    )

    assert.doesNotMatch(request, /password-reset-new/)
})

test("Tela do codigo nao exibe campos de senha", () => {

    const source = fs.readFileSync(

        "src/components/Login/components/ResetPassword.jsx",

        "utf8"
    )

    const code = source.slice(

        source.indexOf('if (step === "code")'),

        source.indexOf("if (authorizationExpired || !authorization)")
    )

    assert.match(code, /Confirmar código/)

    assert.doesNotMatch(code, /password-reset-new/)

    assert.doesNotMatch(code, /password-reset-confirmation/)
})

test("Autorizacao temporaria nao e armazenada no navegador", () => {

    const source = fs.readFileSync(

        "src/components/Login/components/ResetPassword.jsx",

        "utf8"
    )

    assert.doesNotMatch(

        source,

        /localStorage|sessionStorage/
    )
})
