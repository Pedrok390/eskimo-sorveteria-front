export function validateResetCode(code) {

    if (

        typeof code !== "string" ||

        !/^\d{6}$/.test(code)

    ) {

        return "Informe o código de 6 dígitos."
    }

    return ""
}

export function validateNewPassword({

    password,

    confirmation

}) {

    if (

        typeof password !== "string" ||

        password.length < 8

    ) {

        return "A senha precisa ter pelo menos 8 caracteres."
    }

    if (

        new TextEncoder().encode(password).length > 72

    ) {

        return "A senha ultrapassa o limite de 72 bytes."
    }

    if (password !== confirmation) {

        return "As senhas não coincidem."
    }

    return ""
}

// Preservar compatibilidade dos testes anteriores.

export function validatePasswordReset(data) {

    return validateResetCode(data.code) ||

        validateNewPassword(data)
}
