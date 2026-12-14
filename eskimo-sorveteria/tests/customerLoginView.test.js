import test from "node:test"
import assert from "node:assert/strict"
import { normalizeCustomerEmail, isCustomerEmail, resolveCustomerStep, customerReturnPath, normalizeCode, normalizePhone, formatPhone, validateCustomerRegistration, customerRegistrationPayload } from "../src/utils/customerLoginView.js"
const form = { name: " Cliente Teste ", email: " TESTE@EXAMPLE.INVALID ", password: "senha-segura", confirmation: "senha-segura", tel: "21999999999" }
test("Email normalizado", () => assert.equal(normalizeCustomerEmail(form.email), "teste@example.invalid"))
test("Email invalido rejeitado", () => assert.equal(isCustomerEmail("invalido"), false))
test("Resposta antiga de conta inexistente aceita", () => assert.equal(resolveCustomerStep(false), "register"))
test("Resposta explicita de conta inexistente aceita", () => assert.equal(resolveCustomerStep({exists:false}), "register"))
test("Conta existente preserva escolha de login", () => assert.equal(resolveCustomerStep({exists:true}), "method"))
test("Resposta inesperada nao inicia cadastro", () => assert.throws(() => resolveCustomerStep({})))
test("Checkout preservado, destino externo rejeitado", () => { assert.equal(customerReturnPath("/checkout"), "/checkout"); assert.equal(customerReturnPath("https://example.invalid"), "/") })
test("Codigo numerico preserva zero inicial", () => assert.equal(normalizeCode("0a1234567"), "012345"))
test("Celular normalizado e formatado", () => { assert.equal(normalizePhone("(21) 99999-9999"), "21999999999"); assert.equal(formatPhone("21999999999"), "(21) 99999-9999") })
test("Cadastro valido preserva contrato existente", () => assert.deepEqual(customerRegistrationPayload(form), {name:"Cliente Teste",email:"teste@example.invalid",password:"senha-segura",tel:"21999999999"}))
test("Confirmacao divergente bloqueia cadastro", () => assert.ok(validateCustomerRegistration({...form,confirmation:"outra"}).confirmation))
test("Senha curta bloqueada", () => assert.ok(validateCustomerRegistration({...form,password:"123",confirmation:"123"}).password))
test("Senha acima do limite bcrypt bloqueada", () => assert.ok(validateCustomerRegistration({...form,password:"é".repeat(37),confirmation:"é".repeat(37)}).password))
test("Nome e telefone invalidos bloqueados", () => {const errors=validateCustomerRegistration({...form,name:"  ",tel:"123"}); assert.ok(errors.name);assert.ok(errors.tel)})
