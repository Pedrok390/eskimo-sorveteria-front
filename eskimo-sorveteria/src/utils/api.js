import { coalesceRequest, createRequestKey } from "./requestCoalescing.mjs";

import { API_BASE_URL } from "../config/environment.js";

class Api{
    constructor(options){
        this._baseUrl = options.baseUrl;
    }
    _checkResponse(res) {
        return res.json()
            .catch(() => ({}))
            .then((data) => {
                if (res.ok) {
                    return data;
                }

                const error = new Error(
                    data.message || "Erro na requisição"
                );

                error.status = res.status;
                error.code = data.code || null;
                error.data = data;

                const retryAfter =
                    Number(
                        data.retryAfterSeconds ||
                        res.headers.get("Retry-After")
                    );

                if (
                    Number.isFinite(retryAfter) &&
                    retryAfter > 0
                ) {
                    error.retryAfterSeconds = retryAfter;
                }

                return Promise.reject(error);
            });
    }
    calculateCart(storeId, items) {
        return coalesceRequest(
            createRequestKey(this._baseUrl, "cart-calculation", storeId, items),
            () => fetch(
            `${this._baseUrl}/cart/online/calculate`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    storeId,
                    items
                })
            }
        )
        .then((res) => this._checkResponse(res))
        );
    }
    getProducts(){
        return fetch(`${this._baseUrl}/products`)
        .then((res) => this._checkResponse(res));
    }
    getStoreCatalog(storeId) {
        return coalesceRequest(
            createRequestKey(this._baseUrl, "catalog", storeId),
            () => fetch(
            `${this._baseUrl}/stores/${encodeURIComponent(storeId)}/catalog`
        )
        .then((res) => this._checkResponse(res))
        );
    }
    checkEmail(email){
        return fetch(`${this._baseUrl}/clients`,{
            method: 'POST',
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                email: email
            })
        })
        .then((res) => this._checkResponse(res))
    }

    requestRegistrationCode(email) {

        return fetch(

            this._baseUrl + "/clients/signup/send-code",

            {

                method: "POST",

                headers: {

                    "Content-Type": "application/json"
                },

                body: JSON.stringify({ email }),

                cache: "no-store"
            }

        ).then(res => this._checkResponse(res));
    }

    verifyRegistrationCode(email, code) {

        return fetch(

            this._baseUrl + "/clients/signup/verify-code",

            {

                method: "POST",

                headers: {

                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    email,

                    code
                }),

                cache: "no-store"
            }

        ).then(res => this._checkResponse(res));
    }

    signup(data){
        return fetch(`${this._baseUrl}/clients/signup`, {
            method: 'POST',
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                name: data.name,
                email: data.email,
                password: data.password,
                phone: data.tel,
                registrationToken: data.registrationToken,
            })
        })
        .then((res) => this._checkResponse(res))
    }

    logoutCustomer(token) {

        return fetch(

            this._baseUrl + "/clients/logout",

            {

                method: "POST",

                headers: {

                    Authorization:
                        "Bearer " + token
                },

                keepalive: true
            }

        ).then(res => this._checkResponse(res))
    }

    requestPasswordReset(email) {

        return fetch(
            this._baseUrl + "/clients/password/reset/request",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ email })
            }
        ).then(res => this._checkResponse(res));
    }

    verifyPasswordReset(email, code) {

        return fetch(

            this._baseUrl + "/clients/password/reset/verify",

            {

                method: "POST",

                headers: {

                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    email,

                    code
                }),

                cache: "no-store"
            }

        ).then(res => this._checkResponse(res));
    }

    resetPassword(data) {

        return fetch(
            this._baseUrl + "/clients/password/reset/confirm",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            }
        ).then(res => this._checkResponse(res));
    }

    getCurrentClient(token) {
        return fetch(`${this._baseUrl}/clients/me`, {
            method: "GET",
            headers: {
            "Authorization": `Bearer ${token}`
            }
        })
        .then((res) => this._checkResponse(res));
    }
    sendEmailCode(email) {
        return fetch(`${this._baseUrl}/clients/login/email/send-code`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email
            })
        }).then((res) => this._checkResponse(res));
    }

    verifyEmailCode(email, code) {
        return fetch(`${this._baseUrl}/clients/login/email/verify-code`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                code: code
            })
        }).then((res) => this._checkResponse(res));
    }

    loginWithPassword(email, password) {
        return fetch(`${this._baseUrl}/clients/login/password`, {
            method: "POST",
            headers: {
            "Content-Type": "application/json"
            },
            body: JSON.stringify({
            email,
            password
            })
        })
        .then((res) => this._checkResponse(res))
    }
    getMyOrders(token, { signal } = {}) {

        return fetch(

            this._baseUrl + "/orders/my",

            {

                headers: {

                    Authorization: "Bearer " + token
                },

                cache: "no-store",

                signal
            }

        ).then(res => this._checkResponse(res))
    }

    updateMyData(token, data) {
        return fetch(`${this._baseUrl}/clients/me`, {
            method: "PATCH",
            headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                name: data.name,
                phone: data.phone
            })
        })
        .then((res) => this._checkResponse(res));
    }
    searchAddresses(token, text) {
        return fetch(
            `${this._baseUrl}/clients/addresses/search?text=${encodeURIComponent(text)}`,
            {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
            }
        )
        .then((res) => this._checkResponse(res));
    }
    addMyAddress(token, data) {
        return fetch(`${this._baseUrl}/clients/me/addresses`, {
            method: "POST",
            headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                    label: data.label,
                    street: data.street,
                    number: data.number,
                    complement: data.complement,
                    neighborhood: data.neighborhood,
                    city: data.city,
                    state: data.state,
                    zipCode: data.zipCode,
                    reference: data.reference
                })
        })
        .then((res) => this._checkResponse(res));
        }

    updateMyAddress(token, addressId, data) {
        return fetch(
            `${this._baseUrl}/clients/me/addresses/${addressId}`,
            {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                    label: data.label,
                    street: data.street,
                    number: data.number,
                    complement: data.complement,
                    neighborhood: data.neighborhood,
                    city: data.city,
                    state: data.state,
                    zipCode: data.zipCode,
                    reference: data.reference
                })
            }
        )
        .then((res) => this._checkResponse(res));
        }

    deleteMyAddress(token, addressId) {
        return fetch(
            `${this._baseUrl}/clients/me/addresses/${addressId}`,
            {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${token}`
            }
            }
        )
        .then((res) => this._checkResponse(res));
    }
    getDeliveryQuote(token, data) {
        return fetch(`${this._baseUrl}/delivery/quote`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(data)
        })
        .then((res) => this._checkResponse(res));
    }
    getStoreOnlineStatus(storeId, signal) {

        return fetch(

            this._baseUrl +
            "/stores/" +
            encodeURIComponent(storeId) +
            "/online-status",

            {
                method: "GET",
                cache: "no-store",
                signal
            }

        ).then(res => this._checkResponse(res));
    }

    getStorePaymentMethods(storeId) {
        return fetch(
            `${this._baseUrl}/stores/${encodeURIComponent(storeId)}/payment-methods`
        ).then((res) => this._checkResponse(res));
    }
    createPixCheckout(token, data) {
        return fetch(`${this._baseUrl}/checkout/pix`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(data)
        })
        .then((res) => this._checkResponse(res));
    }

    getPixCheckout(token, checkoutId) {
        return fetch(
            `${this._baseUrl}/checkout/pix/${encodeURIComponent(checkoutId)}`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        )
        .then((res) => this._checkResponse(res));
    }
    getPixCheckoutByRequestId(token, requestId) {
        return fetch(
            `${this._baseUrl}/checkout/pix/request/${encodeURIComponent(requestId)}`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        )
        .then((res) => this._checkResponse(res));
    }

    // =====================================
    // CHECKOUT V2
    // =====================================

    createCheckoutV2(token, data) {

        return fetch(
            `${this._baseUrl}/checkout/v2`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },

                body: JSON.stringify(data)
            }
        )
        .then(res => this._checkResponse(res));
    }

    getCheckoutV2(token, checkoutId) {

        return fetch(
            `${this._baseUrl}/checkout/v2/${encodeURIComponent(checkoutId)}`,
            {
                method: "GET",

                cache: "no-store",

                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        )
        .then(res => this._checkResponse(res));
    }

    getCheckoutV2ByRequestId(token, requestId) {

        return fetch(
            `${this._baseUrl}/checkout/v2/request/${encodeURIComponent(requestId)}`,
            {
                method: "GET",

                cache: "no-store",

                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        )
        .then(res => this._checkResponse(res));
    }

    refreshCheckoutV2(token, checkoutId) {

        return fetch(
            `${this._baseUrl}/checkout/v2/${encodeURIComponent(checkoutId)}/refresh`,
            {
                method: "POST",

                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        )
        .then(res => this._checkResponse(res));
    }

    cancelCheckoutV2(token, checkoutId) {

        return fetch(
            `${this._baseUrl}/checkout/v2/${encodeURIComponent(checkoutId)}/cancel`,
            {
                method: "POST",

                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        )
        .then(res => this._checkResponse(res));
    }

}
const api = new Api({
    baseUrl:
    API_BASE_URL
})

export default api
