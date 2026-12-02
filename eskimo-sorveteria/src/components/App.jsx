
import { useState, useEffect, useCallback } from "react"
import { Route, Routes, useLocation, Navigate } from "react-router-dom"

import Header from "./Header/Header"
import Main from "./Main/Main"
import About from "./About/About"
import Footer from "./Footer/Footer"
import Catalog from "./Catalog/Catalog"
import Login from "./Login/Login"
import Checkout from "./Checkout/Checkout"

import Account from "./Account/components/Account"
import AccountRoute from "./Account/components/AccountRoute"
import AccountData from "./Account/components/AccountData"
import AccountAddresses from "./Account/components/AccountAddresses"
import AccountOrders from "./Account/components/AccountOrders"

import CurrentCartContext from "../contexts/CurrentCartContext"
import api from "../utils/api"

const storeId = import.meta.env.VITE_STORE_ID
const cartStorageKey = `cart-v2:${storeId}`

function App() {

    const [enabledPaymentMethods, setEnabledPaymentMethods] = useState([]);
    const [paymentMethodsLoading, setPaymentMethodsLoading] = useState(true);
    const [paymentMethodsError, setPaymentMethodsError] = useState("");
    // =====================================
    // CATÁLOGO
    // =====================================

    const [selectedCategories, setSelectedCategories] = useState("Todos")
    const [products, setProducts] = useState([])
    const [productsLoading, setProductsLoading] = useState(true)
    const [productsError, setProductsError] = useState("")

    const categories = [
        "Todos",
        ...[...new Set(
            products.map((product) => product.category)
        )].sort((a, b) => a.localeCompare(b, "pt-BR"))
    ]

    // =====================================
    // INTERFACE
    // =====================================

    const [sideBar, setSideBar] = useState(null)
    const [popup, setPopup] = useState(null)
    const [productQuantity, setProductQuantity] = useState(1)

    const location = useLocation()

    // =====================================
    // AUTENTICAÇÃO
    // =====================================

    const [isLoggedIn, setIsLoggedIn] = useState(false)
    const [currentClient, setCurrentClient] = useState(null)

    const [isCheckingAuth, setIsCheckingAuth] = useState(
        () => Boolean(localStorage.getItem("customerToken"))
    )

    // =====================================
    // CARRINHO - LOCALSTORAGE
    // =====================================

    const [cart, setCart] = useState(() => {
        try {
            const saved = JSON.parse(
                localStorage.getItem(cartStorageKey) || "[]"
            )

            if (!Array.isArray(saved)) {
                return []
            }

            const items = new Map()

            saved.forEach((item) => {
                const productId = item?.productId
                const quantity = item?.quantity

                if (
                    typeof productId !== "string" ||
                    !/^[a-f0-9]{24}$/i.test(productId) ||
                    !Number.isInteger(quantity) ||
                    quantity <= 0
                ) {
                    return
                }

                items.set(
                    productId,
                    (items.get(productId) || 0) + quantity
                )
            })

            return Array.from(
                items,
                ([productId, quantity]) => ({
                    productId,
                    quantity
                })
            )
        } catch {
            return []
        }
    })

    // =====================================
    // CARRINHO - CÁLCULO DO BACKEND
    // =====================================

    const [cartCalculation, setCartCalculation] = useState(null)
    const [cartLoading, setCartLoading] = useState(false)
    const [cartError, setCartError] = useState("")

    // =====================================
    // PEDIDOS
    // =====================================

    const [orders, setOrders] = useState([])
    const [ordersLoading, setOrdersLoading] = useState(false)
    const [ordersError, setOrdersError] = useState("")

    // =====================================
    // CARREGAR CATÁLOGO
    // =====================================

    useEffect(() => {
        if (!storeId) {
            setPaymentMethodsError("Loja não configurada");
            setPaymentMethodsLoading(false);
            return;
        }

        let active = true;

        api.getStorePaymentMethods(storeId)
            .then((data) => {
                if (!active) return;

                setEnabledPaymentMethods(
                    Array.isArray(data.methods)
                        ? data.methods
                        : []
                );

                setPaymentMethodsError("");
            })
            .catch((error) => {
                if (!active) return;

                setEnabledPaymentMethods([]);
                setPaymentMethodsError(error.message);
            })
            .finally(() => {
                if (active) {
                    setPaymentMethodsLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        let active = true
        let timeout

        function loadProducts() {
            api.getStoreCatalog(storeId)
                .then((data) => {
                    if (!active) return

                    setProducts(data)
                    setProductsError("")
                })
                .catch((err) => {
                    if (active) {
                        setProductsError(err.message)
                    }
                })
                .finally(() => {
                    if (active) {
                        setProductsLoading(false)

                        timeout = setTimeout(
                            loadProducts,
                            60000
                        )
                    }
                })
        }

        if (!storeId) {
            setProductsError("Loja não configurada")
            setProductsLoading(false)
            return
        }

        loadProducts()

        return () => {
            active = false
            clearTimeout(timeout)
        }
    }, [])

    // =====================================
    // SALVAR CARRINHO NO LOCALSTORAGE
    // =====================================

    useEffect(() => {
        localStorage.setItem(
            cartStorageKey,
            JSON.stringify(cart)
        )
    }, [cart])

    // =====================================
    // CALCULAR CARRINHO NO BACKEND
    // =====================================

    useEffect(() => {
        if (cart.length === 0) {
            setCartCalculation(null)
            setCartLoading(false)
            setCartError("")
            return
        }

        if (!storeId) {
            setCartCalculation(null)
            setCartLoading(false)
            setCartError("Loja não configurada")
            return
        }

        let active = true

        setCartLoading(true)
        setCartError("")
        setCartCalculation(null)

        api.calculateCart(storeId, cart)
            .then((result) => {
                if (active) {
                    setCartCalculation(result)
                }
            })
            .catch((err) => {
                if (active) {
                    setCartError(err.message)
                }
            })
            .finally(() => {
                if (active) {
                    setCartLoading(false)
                }
            })

        return () => {
            active = false
        }
    }, [cart])

    // =====================================
    // VERIFICAR SESSÃO DO CLIENTE
    // =====================================

    useEffect(() => {
        const token = localStorage.getItem("customerToken")

        if (!token) {
            setIsCheckingAuth(false)
            return
        }

        let cancelled = false

        api.getCurrentClient(token)
            .then((client) => {
                if (
                    cancelled ||
                    localStorage.getItem("customerToken") !== token
                ) {
                    return
                }

                setCurrentClient(client)
                setIsLoggedIn(true)
            })
            .catch((error) => {
                if (
                    cancelled ||
                    localStorage.getItem("customerToken") !== token
                ) {
                    return
                }

                if (
                    error.status === 401 ||
                    error.status === 403
                ) {
                    localStorage.removeItem("customerToken")
                } else {
                    console.error(
                        "Não foi possível validar a sessão:",
                        error
                    )
                }

                setCurrentClient(null)
                setIsLoggedIn(false)
            })
            .finally(() => {
                if (!cancelled) {
                    setIsCheckingAuth(false)
                }
            })

        return () => {
            cancelled = true
        }
    }, [])

    // =====================================
    // CARREGAR PEDIDOS DO CLIENTE
    // =====================================

    useEffect(() => {
        if (
            !isLoggedIn ||
            location.pathname !== "/minha-conta/pedidos"
        ) {
            return
        }

        const token = localStorage.getItem("customerToken")

        if (!token) return

        let cancelled = false

        setOrdersLoading(true)
        setOrdersError("")

        api.getMyOrders(token)
            .then((data) => {
                if (!cancelled) {
                    setOrders(data)
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setOrdersError(err.message)
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setOrdersLoading(false)
                }
            })

        return () => {
            cancelled = true
        }
    }, [isLoggedIn, location.pathname])

    // =====================================
    // SIDEBAR E POPUP
    // =====================================

    function handleCloseSideBar() {
        setSideBar(null)
    }

    function handleOpenSideBar(sidebar) {
        setSideBar(sidebar)
    }

    function handleOpenPopup(popup) {
        setProductQuantity(1)
        setPopup(popup)
    }

    function handleClosePopup() {
        setPopup(null)
        setProductQuantity(1)
    }

    // =====================================
    // CARRINHO - ADICIONAR PRODUTO
    // =====================================

    function addToCart(product, quantity) {
        const productId = product?._id
        const stock = Number(product?.stock)

        if (
            !productId ||
            !Number.isInteger(quantity) ||
            quantity <= 0 ||
            !Number.isFinite(stock) ||
            stock <= 0
        ) {
            return
        }

        setCart((currentCart) => {
            const existingItem = currentCart.find(
                (item) => item.productId === productId
            )

            const existingQuantity = existingItem?.quantity || 0

            if (existingQuantity + quantity > stock) {
                return currentCart
            }

            if (existingItem) {
                return currentCart.map((item) =>
                    item.productId === productId
                        ? {
                            ...item,
                            quantity: item.quantity + quantity
                        }
                        : item
                )
            }

            return [
                ...currentCart,
                {
                    productId,
                    quantity
                }
            ]
        })

        setProductQuantity(1)
        setPopup(null)
    }

    // =====================================
    // CARRINHO - REMOVER PRODUTO
    // =====================================

    function removeFromCart(productId) {
        setCart((currentCart) =>
            currentCart.filter(
                (item) => item.productId !== productId
            )
        )
    }

    // =====================================
    // CARRINHO - AUMENTAR QUANTIDADE
    // =====================================

    function increaseQuantity(productId) {
        const product = products.find(
            (item) => item._id === productId
        )

        if (!product) return

        const stock = Number(product.stock)

        setCart((currentCart) =>
            currentCart.map((item) => {
                if (item.productId !== productId) {
                    return item
                }

                if (
                    !Number.isFinite(stock) ||
                    item.quantity >= stock
                ) {
                    return item
                }

                return {
                    ...item,
                    quantity: item.quantity + 1
                }
            })
        )
    }

    // =====================================
    // CARRINHO - DIMINUIR QUANTIDADE
    // =====================================

    function decreaseQuantity(productId) {
        setCart((currentCart) =>
            currentCart
                .map((item) =>
                    item.productId === productId
                        ? {
                            ...item,
                            quantity: item.quantity - 1
                        }
                        : item
                )
                .filter((item) => item.quantity > 0)
        )
    }

    // =====================================
    // LOGIN E CADASTRO
    // =====================================

    function handleCustomerSession(response) {
        if (!response?.token) {
            throw new Error("Token não recebido do servidor")
        }

        const token = response.token

        return api.getCurrentClient(token)
            .then((client) => {
                localStorage.setItem("customerToken", token)

                setCurrentClient(client)
                setIsLoggedIn(true)

                return client
            })
    }

    function handleCheckEmail(email) {
        return api.checkEmail(email)
    }

    function handleRegister(data) {
        return api.signup(data)
    }

    function handleVerifyCode(email, code) {
        return api.verifyEmailCode(email, code)
            .then(handleCustomerSession)
    }

    function handleLoginPassword(email, password) {
        return api.loginWithPassword(email, password)
            .then(handleCustomerSession)
    }

    function handleSendEmail(email) {
        return api.sendEmailCode(email)
    }

    function handleLogout() {
        localStorage.removeItem("customerToken")

        setCurrentClient(null)
        setIsLoggedIn(false)
        setIsCheckingAuth(false)

        setOrders([])
        setOrdersError("")
        setOrdersLoading(false)
    }

    // =====================================
    // ATUALIZAÇÕES DO CLIENTE
    // =====================================

    function handleClientMutation(request) {
        const token = localStorage.getItem("customerToken")

        if (!token) {
            return Promise.reject(
                new Error("Faça login novamente")
            )
        }

        return request(token)
            .then((updatedClient) => {
                if (
                    localStorage.getItem("customerToken") !== token
                ) {
                    throw new Error("A sessão foi alterada")
                }

                setCurrentClient(updatedClient)

                return updatedClient
            })
    }

    function handleUpdateMyData(data) {
        return handleClientMutation((token) =>
            api.updateMyData(token, data)
        )
    }

    function handleAddMyAddress(data) {
        return handleClientMutation((token) =>
            api.addMyAddress(token, data)
        )
    }

    function handleUpdateMyAddress(addressId, data) {
        return handleClientMutation((token) =>
            api.updateMyAddress(token, addressId, data)
        )
    }

    function handleDeleteMyAddress(addressId) {
        return handleClientMutation((token) =>
            api.deleteMyAddress(token, addressId)
        )
    }

    const handleSearchAddresses = useCallback((text) => {
        const token = localStorage.getItem("customerToken")

        if (!token) {
            return Promise.reject(
                new Error("Faça login para pesquisar endereços")
            )
        }

        return api.searchAddresses(token, text)
    }, [])
    const handleQuoteDelivery = useCallback((addressId) => {
        const token = localStorage.getItem("customerToken");

        if (!token) {
            return Promise.reject(
                new Error("Faça login para calcular a entrega")
            );
        }

        return api.getDeliveryQuote(token, {
            storeId,
            addressId,
            items: cart
        });
    }, [cart]);

    
    
    // =====================================
    // CRIAR CHECKOUT PIX V2
    // =====================================

    const handleCreatePixCheckout = useCallback(

        ({
            addressId,
            cpf,
            requestId,
            expectedAmountInCents
        }) => {

            const token =
                localStorage.getItem("customerToken");

            if (!token) {

                return Promise.reject(
                    new Error(
                        "Faça login para realizar o pagamento"
                    )
                );
            }

            return api.createCheckoutV2(token, {

                storeId,

                addressId,

                items: cart.map(item => ({

                    productId: item.productId,

                    quantity: item.quantity

                })),

                cpf,

                requestId,

                expectedAmountInCents

            });
        },

        [cart]

    );

    // =====================================
    // RECUPERAR CHECKOUT PELO REQUEST ID
    // =====================================

    const handleRecoverPixCheckout = useCallback(

        (requestId) => {

            const token =
                localStorage.getItem("customerToken");

            if (!token) {

                return Promise.reject(
                    new Error("Faça login novamente")
                );
            }

            return api.getCheckoutV2ByRequestId(

                token,

                requestId

            );
        },

        []

    );

    // =====================================
    // CONSULTAR CHECKOUT
    // =====================================

    const handleGetPixCheckout = useCallback(

        (checkoutId) => {

            const token =
                localStorage.getItem("customerToken");

            if (!token) {

                return Promise.reject(
                    new Error("Faça login novamente")
                );
            }

            return api.getCheckoutV2(

                token,

                checkoutId

            );
        },

        []

    );

    // =====================================
    // SINCRONIZAR PAGAMENTO
    // =====================================

    
    const pixCheckoutId =
        pixCheckout?.checkoutId

    const handleUpdatePixCheckout = useCallback(

        async (action = "read") => {

            if (
                !pixCheckoutId ||
                pixRefreshingRef.current
            ) {
                return false
            }

            pixRefreshingRef.current = true

            setPixRefreshing(true)

            setPixError("")

            try {

                let checkout

                switch (action) {

                    case "refresh":

                        checkout =
                            await onRefreshPixCheckout(
                                pixCheckoutId
                            )

                        break

                    case "cancel":

                        checkout =
                            await onCancelPixCheckout(
                                pixCheckoutId
                            )

                        break

                    default:

                        checkout =
                            await onGetPixCheckout(
                                pixCheckoutId
                            )

                }

                if (!mountedRef.current) {

                    return false
                }

                if (
                    !checkout?.checkoutId ||

                    checkout.checkoutId !==
                        pixCheckoutId
                ) {

                    throw new Error(
                        "Resposta inválida do checkout."
                    )
                }

                setPixCheckout(checkout)

                return true

            } catch (error) {

                if (mountedRef.current) {

                    setPixError(
                        error.message ||
                        "Não foi possível consultar o pagamento."
                    )
                }

                return false

            } finally {

                pixRefreshingRef.current = false

                if (mountedRef.current) {

                    setPixRefreshing(false)
                }
            }

        },

        [
            pixCheckoutId,

            onGetPixCheckout,

            onRefreshPixCheckout,

            onCancelPixCheckout
        ]

    )

    function handleRefreshPixCheckout() {

        return handleUpdatePixCheckout("refresh")
    }

    async function handleCancelPixCheckout() {

        if (
            pixRefreshingRef.current ||

            pixCheckout?.paymentStatus !== "unpaid" ||

            pixCheckout?.needsReview
        ) {

            return false
        }

        const confirmed = window.confirm(

            "Deseja cancelar esta compra? " +
            "O sistema verificará a situação do pagamento."

        )

        if (!confirmed) {

            return false
        }

        return handleUpdatePixCheckout("cancel")
    }


    // =====================================
    // CANCELAR CHECKOUT
    // =====================================

    const handleCancelPixCheckout = useCallback(

        (checkoutId) => {

            const token =
                localStorage.getItem("customerToken");

            if (!token) {

                return Promise.reject(
                    new Error("Faça login novamente")
                );
            }

            return api.cancelCheckoutV2(

                token,

                checkoutId

            );
        },

        []

    );


    // =====================================
    // RENDERIZAÇÃO
    // =====================================

    return (
        <CurrentCartContext.Provider
            value={{
                // Carrinho
                cart,
                cartCalculation,
                cartLoading,
                cartError,
                addToCart,
                removeFromCart,
                increaseQuantity,
                decreaseQuantity,

                // Produtos
                products,
                productsLoading,
                productsError,
                productQuantity,
                setProductQuantity,
                storeId,

                // Cliente
                isLoggedIn,
                currentClient,
                isCheckingAuth
            }}
        >
            <div className="page">

                <Header
                    onOpenSideBar={handleOpenSideBar}
                    onCloseSideBar={handleCloseSideBar}
                    sideBar={sideBar}
                    onLogout={handleLogout}
                />

                <Routes>

                    <Route
                        path="/"
                        element={<Main />}
                    />

                    <Route
                        path="/about"
                        element={<About />}
                    />

                    <Route
                        path="/catalog"
                        element={
                            <Catalog
                                popup={popup}
                                onOpenPopup={handleOpenPopup}
                                onClosePopup={handleClosePopup}
                                categories={categories}
                                selectedCategories={selectedCategories}
                                setSelectedCategories={setSelectedCategories}
                            />
                        }
                    />

                    <Route
                        path="/sign"
                        element={
                            <Login
                                handleCheckEmail={handleCheckEmail}
                                handleRegister={handleRegister}
                                handleSendEmail={handleSendEmail}
                                handleVerifyCode={handleVerifyCode}
                                handleLoginPassword={handleLoginPassword}
                                popup={popup}
                                onOpenPopup={handleOpenPopup}
                                onClosePopup={handleClosePopup}
                            />
                        }
                    />

                    <Route
                        path="/minha-conta"
                        element={<AccountRoute />}
                    >

                        <Route
                            element={
                                <Account onLogout={handleLogout} />
                            }
                        >

                            <Route
                                index
                                element={
                                    <Navigate
                                        to="dados"
                                        replace
                                    />
                                }
                            />

                            <Route
                                path="dados"
                                element={
                                    <AccountData
                                        client={currentClient}
                                        onSave={handleUpdateMyData}
                                    />
                                }
                            />

                            <Route
                                path="enderecos"
                                element={
                                    <AccountAddresses
                                        addresses={
                                            currentClient?.addresses || []
                                        }
                                        onSearch={handleSearchAddresses}
                                        onAdd={handleAddMyAddress}
                                        onUpdate={handleUpdateMyAddress}
                                        onDelete={handleDeleteMyAddress}
                                    />
                                }
                            />

                            <Route
                                path="pedidos"
                                element={
                                    <AccountOrders
                                        orders={orders}
                                        loading={ordersLoading}
                                        error={ordersError}
                                    />
                                }
                            />

                        </Route>

                    </Route>
                    
                    <Route
                        path="/checkout"
                        element={
                            <Checkout
                                onSearchAddress={handleSearchAddresses}
                                onAddAddress={handleAddMyAddress}
                                onQuoteDelivery={handleQuoteDelivery}
                                enabledPaymentMethods={
                                    enabledPaymentMethods
                                }
                                paymentMethodsLoading={
                                    paymentMethodsLoading
                                }
                                paymentMethodsError={
                                    paymentMethodsError
                                }
                                onCreatePixCheckout={
                                    handleCreatePixCheckout
                                }
                                onGetPixCheckout={
                                    handleGetPixCheckout
                                }
                                onRecoverPixCheckout={
                                    handleRecoverPixCheckout
                                }
                                onRefreshPixCheckout={
                                    handleRefreshPixCheckout
                                }
                                onCancelPixCheckout={
                                    handleCancelPixCheckout
                                }
                            />

                        }
                    />


                </Routes>

                <Footer />

            </div>
        </CurrentCartContext.Provider>
    )
}

export default App
