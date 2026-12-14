export function normalizeCatalogText(value) {

    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/(\d)\s*(?:litros?|l)\b/g, "$1l")
        .replace(/(\d)\s*(?:mililitros?|ml)\b/g, "$1ml")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ")
}

export function filterCatalogProducts(
    products,
    query = "",
    category = "Todos"
) {

    if (!Array.isArray(products)) {

        return []
    }

    const terms = normalizeCatalogText(query)
        .split(" ")
        .filter(Boolean)

    return products.filter(product => {

        if (!product) {

            return false
        }

        if (
            category !== "Todos" &&
            product.category !== category
        ) {

            return false
        }

        const searchable = normalizeCatalogText(
            [
                product.name,
                product.category
            ].join(" ")
        )

        return terms.every(term =>
            searchable.includes(term)
        )
    })
}

export function groupCatalogProducts(products) {

    const groups = new Map()

    for (const product of products) {

        const category = product.category

        if (!groups.has(category)) {

            groups.set(category, [])
        }

        groups.get(category).push(product)
    }

    return Array.from(
        groups,
        ([category, products]) => ({
            category,
            products
        })
    ).sort((first, second) =>
        String(first.category).localeCompare(
            String(second.category),
            "pt-BR"
        )
    )
}
