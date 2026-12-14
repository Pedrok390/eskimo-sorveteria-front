import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"

const component = fs.readFileSync(

    "src/components/Login/components/VerifiedRegister.jsx",

    "utf8"
)

const login = fs.readFileSync(

    "src/components/Login/Login.jsx",

    "utf8"
)

const api = fs.readFileSync(

    "src/utils/api.js",

    "utf8"
)

test("Cadastro comeca pela confirmacao de email", () => {

    assert.match(

        component,

        /useState\("request"\)/
    )
})

test("Formulario de cadastro nao aparece na tela inicial", () => {

    const section = component.slice(

        component.indexOf('if (step === "request")'),

        component.indexOf('if (step === "code")')
    )

    assert.doesNotMatch(section, /<Register/)
})

test("Tela do codigo nao exibe formulario cadastral", () => {

    const section = component.slice(

        component.indexOf('if (step === "code")'),

        component.indexOf("if (expired || !authorization)")
    )

    assert.doesNotMatch(section, /<Register/)

    assert.match(section, /Confirmar código/)
})

test("Confirmacao utiliza API do servidor", () => {

    assert.match(

        component,

        /api\.verifyRegistrationCode/
    )
})

test("Cadastro exige autorizacao temporaria", () => {

    assert.match(

        component,

        /registrationToken: authorization\.token/
    )
})

test("Autorizacao nao usa armazenamento persistente", () => {

    assert.doesNotMatch(

        component,

        /localStorage|sessionStorage/
    )
})

test("Login utiliza cadastro verificado", () => {

    assert.match(login, /<VerifiedRegister/)

    assert.doesNotMatch(login, /<Register\s/)
})

test("API envia autorizacao ao concluir cadastro", () => {

    assert.match(

        api,

        /registrationToken: data\.registrationToken/
    )
})

test("Rotas de cadastro sao independentes", () => {

    assert.match(

        api,

        /\/clients\/signup\/send-code/
    )

    assert.match(

        api,

        /\/clients\/signup\/verify-code/
    )
})
