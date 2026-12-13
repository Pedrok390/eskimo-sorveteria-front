
export function normalizeCpf(value) {
    return String(value || "").replace(/\D/g, "");
}

export function formatCpf(value) {
    return normalizeCpf(value)
        .slice(0, 11)
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function isValidCpf(value) {
    const cpf = normalizeCpf(value);

    if (
        cpf.length !== 11 ||
        /^(\d)\1{10}$/.test(cpf)
    ) {
        return false;
    }

    function calculateDigit(length) {
        let sum = 0;

        for (let i = 0; i < length; i++) {
            sum += Number(cpf[i]) * (length + 1 - i);
        }

        const remainder = (sum * 10) % 11;

        return remainder === 10 ? 0 : remainder;
    }

    return (
        calculateDigit(9) === Number(cpf[9]) &&
        calculateDigit(10) === Number(cpf[10])
    );
}


// =====================================
// IDENTIFICACAO FISCAL DO COMPRADOR
// =====================================

export function resolveFiscalRecipientCpf(
    payerCpf,
    alternativeCpf,
    useAlternative = false
) {

    if (typeof useAlternative !== "boolean") {

        return null;
    }

    if (!isValidCpf(payerCpf)) {

        return null;
    }

    const selected = useAlternative

        ? alternativeCpf

        : payerCpf;

    return isValidCpf(selected)

        ? normalizeCpf(selected)

        : null;
}
