import {
    useContext,
    useMemo,
    useRef,
    useState
} from "react"

import {
    FiSearch,
    FiX
} from "react-icons/fi"

import Categories from "./components/Categories/Categories"
import Popup from "./components/Popup/Popup"

import CurrentCartContext from "../../contexts/CurrentCartContext"

import {
    filterCatalogProducts,
    groupCatalogProducts
} from "../../utils/catalogSearch"

export default function Catalog(props) {

    const {
        categories,
        selectedCategories,
        setSelectedCategories,
        onOpenPopup,
        onClosePopup,
        popup
    } = props

    const {
        products,
        productsLoading,
        productsError
    } = useContext(CurrentCartContext)

    const [query, setQuery] = useState("")

    const contentRef = useRef(null)
    const searchRef = useRef(null)

    const activeCategory = categories.includes(
        selectedCategories
    )
        ? selectedCategories
        : "Todos"

    const filteredProducts = useMemo(
        () => filterCatalogProducts(
            products,
            query,
            activeCategory
        ),
        [
            products,
            query,
            activeCategory
        ]
    )

    const groups = useMemo(
        () => groupCatalogProducts(
            filteredProducts
        ),
        [filteredProducts]
    )

    const hasSearch = query.trim().length > 0

    const hasFilters =
        hasSearch ||
        activeCategory !== "Todos"

    function scrollToResults() {

        const content = contentRef.current

        if (!content) {

            return
        }

        if (
            content.getBoundingClientRect().top < 80
        ) {

            content.scrollIntoView({
                block: "start",
                behavior: "auto"
            })
        }
    }

    function handleCategoryChange(category) {

        setSelectedCategories(category)

        scrollToResults()
    }

    function handleSearchChange(event) {

        setQuery(event.target.value)

        scrollToResults()
    }

    function clearSearch() {

        setQuery("")

        scrollToResults()

        searchRef.current?.focus()
    }

    function clearFilters() {

        setQuery("")
        setSelectedCategories("Todos")

        scrollToResults()
    }

    return (
        <>
            <div className="catalog">

                {/* CATEGORIAS - DESKTOP */}

                <aside className="catalog__selector">

                    <h2 className="catalog__selector-title">
                        Categorias
                    </h2>

                    <div className="catalog__selector-container">

                        {categories.map(category => (

                            <button
                                key={category}
                                type="button"
                                className={
                                    category === activeCategory
                                        ? "catalog__button catalog__button--selected"
                                        : "catalog__button"
                                }
                                aria-pressed={
                                    category === activeCategory
                                }
                                onClick={() =>
                                    handleCategoryChange(category)
                                }
                            >
                                {category}
                            </button>

                        ))}

                    </div>

                </aside>

                {/* CONTEUDO DO CATALOGO */}

                <div
                    className="catalog__content"
                    ref={contentRef}
                >

                    <div className="categories__title-container">

                        <h1 className="categories__title">
                            Nossos produtos
                        </h1>

                    </div>

                    {/* PESQUISA E FILTROS */}

                    <div className="catalog__toolbar">

                        <div
                            className="catalog-search"
                            role="search"
                            aria-label="Pesquisar no catálogo"
                        >

                            <FiSearch
                                className="catalog-search__icon"
                                aria-hidden="true"
                            />

                            <input
                                ref={searchRef}
                                className="catalog-search__input"
                                type="search"
                                autoComplete="off"
                                placeholder="Buscar produto ou categoria..."
                                aria-label="Buscar produto ou categoria"
                                value={query}
                                onChange={handleSearchChange}
                            />

                            {query.length > 0 && (

                                <button
                                    className="catalog-search__clear"
                                    type="button"
                                    aria-label="Limpar pesquisa"
                                    onClick={clearSearch}
                                >

                                    <FiX aria-hidden="true" />

                                </button>

                            )}

                        </div>

                        {/* SELETOR DE CATEGORIA - MOBILE */}

                        <div className="catalog__mobile-filter">

                            <label
                                className="catalog__mobile-label"
                                htmlFor="catalog-category"
                            >
                                Categoria
                            </label>

                            <select
                                id="catalog-category"
                                className="catalog__mobile-select"
                                value={activeCategory}
                                onChange={event =>
                                    handleCategoryChange(
                                        event.target.value
                                    )
                                }
                            >

                                {categories.map(category => (

                                    <option
                                        key={category}
                                        value={category}
                                    >
                                        {category === "Todos"
                                            ? "Todas as categorias"
                                            : category}
                                    </option>

                                ))}

                            </select>

                        </div>

                        {/* QUANTIDADE DE RESULTADOS */}

                        {!productsLoading && !productsError && (

                            <div className="catalog__results-bar">

                                <p
                                    className="catalog__results-count"
                                    role="status"
                                    aria-live="polite"
                                >

                                    {filteredProducts.length}

                                    {filteredProducts.length === 1
                                        ? " produto encontrado"
                                        : " produtos encontrados"}

                                </p>

                                {hasSearch &&
                                    activeCategory !== "Todos" && (

                                    <button
                                        className="catalog__search-all"
                                        type="button"
                                        onClick={() =>
                                            handleCategoryChange(
                                                "Todos"
                                            )
                                        }
                                    >
                                        Buscar em todas
                                    </button>

                                )}

                                {hasFilters && (

                                    <button
                                        className="catalog__reset"
                                        type="button"
                                        onClick={clearFilters}
                                    >
                                        Limpar filtros
                                    </button>

                                )}

                            </div>

                        )}

                    </div>

                    {/* RESULTADOS */}

                    {productsLoading ? (

                        <p className="catalog__loading">
                            Carregando produtos...
                        </p>

                    ) : productsError ? (

                        <p
                            className="catalog__error"
                            role="alert"
                        >
                            {productsError}
                        </p>

                    ) : products.length === 0 ? (

                        <p className="catalog__empty">
                            Nenhum produto disponível no momento.
                        </p>

                    ) : filteredProducts.length === 0 ? (

                        <div className="catalog__no-results">

                            <FiSearch
                                className="catalog__no-results-icon"
                                aria-hidden="true"
                            />

                            <h2 className="catalog__no-results-title">
                                Nenhum produto encontrado
                            </h2>

                            <p className="catalog__no-results-description">
                                Tente pesquisar por outro nome,
                                sabor ou categoria.
                            </p>

                            <button
                                type="button"
                                className="catalog__no-results-button"
                                onClick={clearFilters}
                            >
                                Ver todos os produtos
                            </button>

                        </div>

                    ) : (

                        <Categories
                            groups={groups}
                            onOpen={onOpenPopup}
                        />

                    )}

                </div>

            </div>

            {popup && (

                <Popup
                    popup={popup}
                    onClose={onClosePopup}
                />

            )}

        </>
    )
}
