package pl.example.nawigacja3d

import com.android.billingclient.api.*
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin

/** Google Play Billing 9 (subskrypcje). Aplikacja tylko kupuje i oddaje token; potwierdza i akceptuje go serwer (worker/billing.js).
 *  build.gradle: implementation "com.android.billingclient:billing:9.2.1" ; MainActivity: registerPlugin(ProBillingPlugin::class.java) */
@CapacitorPlugin(name = "ProBilling")
class ProBillingPlugin : Plugin() {
    private var waiting: PluginCall? = null
    private val products = mutableMapOf<String, ProductDetails>()
    private val client by lazy {
        BillingClient.newBuilder(context).setListener { result, list -> finish(result, list) }
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection().build()
    }

    private fun ready(call: PluginCall, work: () -> Unit) {
        if (client.isReady) return work()
        client.startConnection(object : BillingClientStateListener {
            private var done = false
            override fun onBillingSetupFinished(r: BillingResult) { if (done) return; done = true; if (r.responseCode == BillingClient.BillingResponseCode.OK) work() else call.reject("sklep niedostępny") }
            override fun onBillingServiceDisconnected() { if (!done) { done = true; call.reject("sklep niedostępny") } }
        })
    }

    @PluginMethod fun purchases(call: PluginCall) = ready(call) {
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build()) { r, list ->
            if (r.responseCode != BillingClient.BillingResponseCode.OK) { call.reject("sklep niedostępny"); return@queryPurchasesAsync }
            val out = JSArray(); list.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }.forEach { out.put(JSObject().put("token", it.purchaseToken).put("product", it.products.firstOrNull())) }
            call.resolve(JSObject().put("items", out))
        }
    }

    @PluginMethod fun offers(call: PluginCall) = ready(call) {
        val ids = call.getArray("ids").toList<String>()
        val query = QueryProductDetailsParams.newBuilder().setProductList(ids.map { QueryProductDetailsParams.Product.newBuilder().setProductId(it).setProductType(BillingClient.ProductType.SUBS).build() }).build()
        client.queryProductDetailsAsync(query) { r, result ->
            if (r.responseCode != BillingClient.BillingResponseCode.OK) { call.reject("sklep niedostępny"); return@queryProductDetailsAsync }
            val out = JSArray()
            result.productDetailsList.forEach { p ->
                products[p.productId] = p
                val price = p.subscriptionOfferDetails?.firstOrNull()?.pricingPhases?.pricingPhaseList?.lastOrNull()?.formattedPrice ?: return@forEach
                out.put(JSObject().put("id", p.productId).put("name", p.name).put("price", price))
            }
            call.resolve(JSObject().put("items", out))
        }
    }

    @PluginMethod fun buy(call: PluginCall) = ready(call) {
        val p = products[call.getString("id")]; val offer = p?.subscriptionOfferDetails?.firstOrNull()?.offerToken
        if (p == null || offer == null || waiting != null) { call.reject("produkt niedostępny"); return@ready }
        waiting = call
        activity.runOnUiThread {
            val r = client.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(
                BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).setOfferToken(offer).build())).build())
            if (r.responseCode != BillingClient.BillingResponseCode.OK) finish(r, null)
        }
    }

    private fun finish(r: BillingResult, list: List<Purchase>?) {
        val call = waiting ?: return; waiting = null
        when (r.responseCode) {
            BillingClient.BillingResponseCode.OK, BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> call.resolve(JSObject().put("pending", list?.any { it.purchaseState == Purchase.PurchaseState.PENDING } ?: false))
            BillingClient.BillingResponseCode.USER_CANCELED -> call.resolve(JSObject().put("cancelled", true))
            else -> call.reject("zakup nieudany")
        }
    }
}
