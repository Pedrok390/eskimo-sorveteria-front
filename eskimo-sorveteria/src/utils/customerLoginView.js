export function normalizeCustomerEmail(value) {
    return typeof value === "string" ? value.trim().toLowerCase() : ""
}
export function isCustomerEmail(value) {
    return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}
export function resolveCustomerStep(response) {
    if (response === false || response?.exists === false) return "register"
    if (response?.exists === true) return "method"
    throw new Error("Não foi possível confirmar o cadastro. Tente novamente.")
}
export function customerReturnPath(from) {
    return from === "/checkout" ? "/checkout" : "/"
}
export function normalizeCode(value) {
    return String(value ?? "").replace(/\D/g, "").slice(0, 6)
}
export function normalizePhone(value) {
    return String(value ?? "").replace(/\D/g, "").slice(0, 11)
}
export function formatPhone(value) {
    const digits = normalizePhone(value)
    if (!digits) return ""
    if (digits.length <= 2) return "(" + digits
    const local = digits.slice(2)
    const split = digits.length <= 10 ? 4 : 5
    return "(" + digits.slice(0, 2) + ") " + local.slice(0, split) + (local.length > split ? "-" + local.slice(split) : "")
}
export function validateCustomerRegistration(form) {
    const errors = {}
    const name = typeof form.name === "string" ? form.name.trim() : ""
    const email = normalizeCustomerEmail(form.email)
    const password = typeof form.password === "string" ? form.password : ""
    if (name.length < 3 || name.length > 120 || /[\x00-\x1f\x7f]/.test(name)) errors.name = "Informe um nome válido de 3 a 120 caracteres."
    if (!isCustomerEmail(email)) errors.email = "Informe um e-mail válido."
    if (password.length < 8 || new TextEncoder().encode(password).length > 72 || password.trim().length < 8) errors.password = "Use pelo menos 8 caracteres e no máximo 72 bytes."
    if (password !== form.confirmation) errors.confirmation = "As senhas não coincidem."
    if (!/^\d{11}$/.test(form.tel || "")) errors.tel = "Informe um celular com DDD e 11 dígitos."
    return errors
}
export function customerRegistrationPayload(form) {
    if (Object.keys(validateCustomerRegistration(form)).length) throw new Error("Revise os campos do cadastro.")
    return { name: form.name.trim(), email: normalizeCustomerEmail(form.email), password: form.password, tel: form.tel }
}
