import test from "node:test"
import assert from "node:assert/strict"

import {
    normalizeCatalogText,
    filterCatalogProducts,
    groupCatalogProducts
} from "../src/utils/catalogSearch.js"

const products = [
    {
        _id: "1",
        name: "Açaí Energy",
        category: "Açaí"
    },
    {
        _id: "2",
        name: "Chocolate",
        category: "Picolé Zero Açúcar"
    },
    {
        _id: "3",
        name: "Coco",
        category: "Picolé Zero Açúcar"
    },
    {
        _id: "4",
        name: "Morango",
        category: "Potes 2L"
    },
    {
        _id: "5",
        name: "Chocolate",
        category: "Potes 2L"
    },
    {
        _id: "6",
        name: "Crocante",
        category: "Potes 1L"
    }
]

test("Pesquisa remove acentos", () => {

    assert.equal(
        normalizeCatalogText("Açaí"),
        "acai"
    )
})

test("Pesquisa ignora maiusculas", () => {

    assert.equal(
        normalizeCatalogText("CHOCOLATE"),
        "chocolate"
    )
})

test("Pesquisa normaliza espacos", () => {

    assert.equal(
        normalizeCatalogText("  Zero   Açúcar "),
        "zero acucar"
    )
})

test("Pesquisa normaliza litros", () => {

    assert.equal(
        normalizeCatalogText("Potes 2 litros"),
        "potes 2l"
    )
})

test("Pesquisa normaliza mililitros", () => {

    assert.equal(
        normalizeCatalogText("300 mililitros"),
        "300ml"
    )
})

test("Pesquisa encontra nome sem acentos", () => {

    const result = filterCatalogProducts(
        products,
        "acai"
    )

    assert.deepEqual(
        result.map(product => product._id),
        ["1"]
    )
})

test("Pesquisa encontra nomes iguais em categorias diferentes", () => {

    const result = filterCatalogProducts(
        products,
        "chocolate"
    )

    assert.equal(result.length, 2)
})

test("Pesquisa considera categoria", () => {

    const result = filterCatalogProducts(
        products,
        "zero acucar"
    )

    assert.deepEqual(
        result.map(product => product._id),
        ["2", "3"]
    )
})

test("Pesquisa combina nome e categoria", () => {

    const result = filterCatalogProducts(
        products,
        "chocolate zero"
    )

    assert.deepEqual(
        result.map(product => product._id),
        ["2"]
    )
})

test("Pesquisa aceita termos em ordem diferente", () => {

    const result = filterCatalogProducts(
        products,
        "zero chocolate"
    )

    assert.deepEqual(
        result.map(product => product._id),
        ["2"]
    )
})

test("Pesquisa respeita categoria selecionada", () => {

    const result = filterCatalogProducts(
        products,
        "chocolate",
        "Potes 2L"
    )

    assert.deepEqual(
        result.map(product => product._id),
        ["5"]
    )
})

test("Pesquisa vazia preserva todos os produtos", () => {

    assert.deepEqual(
        filterCatalogProducts(products, ""),
        products
    )
})

test("Pesquisa sem resultado retorna lista vazia", () => {

    assert.deepEqual(
        filterCatalogProducts(
            products,
            "produto inexistente"
        ),
        []
    )
})

test("Pesquisa por capacidade encontra categoria", () => {

    const result = filterCatalogProducts(
        products,
        "pote 2 litros"
    )

    assert.deepEqual(
        result.map(product => product._id),
        ["4", "5"]
    )
})

test("Agrupamento nao apresenta categorias vazias", () => {

    const filtered = filterCatalogProducts(
        products,
        "chocolate"
    )

    const groups = groupCatalogProducts(filtered)

    assert.equal(groups.length, 2)

    assert.ok(
        groups.every(group =>
            group.products.length > 0
        )
    )
})

test("Agrupamento preserva ordem dos produtos da categoria", () => {

    const groups = groupCatalogProducts(products)

    const group = groups.find(
        item => item.category === "Potes 2L"
    )

    assert.deepEqual(
        group.products.map(product => product._id),
        ["4", "5"]
    )
})

test("Pesquisa nao altera lista original", () => {

    const original = JSON.stringify(products)

    filterCatalogProducts(products, "chocolate")

    groupCatalogProducts(products)

    assert.equal(
        JSON.stringify(products),
        original
    )
})

test("Lista vazia permanece compativel", () => {

    assert.deepEqual(
        filterCatalogProducts([], "morango"),
        []
    )

    assert.deepEqual(
        groupCatalogProducts([]),
        []
    )
})
