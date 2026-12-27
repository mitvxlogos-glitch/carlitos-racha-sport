package cl.carlitosrachasport

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONTokener
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate

private val Bg = Color(0xFF0B0D10)
private val CardBg = Color(0xFF13161C)
private val Border = Color(0xFF222630)
private val Gold = Color(0xFFE0B84C)
private val Green = Color(0xFF10B981)
private val Red = Color(0xFFEF6474)
private val Muted = Color(0xFF9AA3B2)
private const val DEFAULT_BACKEND = "https://carlitos-racha-sport-api.onrender.com"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("crs", MODE_PRIVATE)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = Gold, secondary = Green, background = Bg, surface = CardBg
            )) {
                SportsApp(
                    initialUrl = prefs.getString("backend", null)?.takeIf { it.isNotBlank() && it.startsWith("https://") } ?: DEFAULT_BACKEND,
                    saveUrl = { prefs.edit().putString("backend", it.trimEnd('/')).apply() }
                )
            }
        }
    }
}

data class PickItem(
    val event: String,
    val league: String,
    val kickoff: String,
    val market: String,
    val selection: String,
    val odds: Double,
    val probability: Double,
    val ev: Double,
    val bookmaker: String,
    val booksCount: Int,
    val source: String
)

private suspend fun getJson(base: String, path: String): JSONObject = withContext(Dispatchers.IO) {
    require(base.startsWith("https://")) { "La dirección del servidor debe comenzar con https://." }
    val conn = (URL(base.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        connectTimeout = 15000
        readTimeout = 30000
        setRequestProperty("Accept", "application/json")
    }
    try {
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val body = stream.bufferedReader().use { it.readText() }
        val parsed = try { JSONTokener(body).nextValue() } catch (_: Exception) {
            throw IllegalStateException("El servidor respondió con un formato no JSON (HTTP $code): ${body.take(180)}")
        }
        val json = parsed as? JSONObject ?: throw IllegalStateException(
            "Respuesta inesperada del servidor (HTTP $code). Se esperaba un objeto JSON y llegó: ${body.take(180)}"
        )
        if (code !in 200..299) throw IllegalStateException(json.optString("error", "Error HTTP $code"))
        json
    } finally { conn.disconnect() }
}

@Composable
private fun SportsApp(initialUrl: String, saveUrl: (String) -> Unit) {
    var backend by remember { mutableStateOf(initialUrl) }
    var tab by remember { mutableStateOf("Inicio") }
    var status by remember { mutableStateOf("SIN VERIFICAR") }
    var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("Pulsa Buscar oportunidades para consultar partidos y cuotas.") }
    var picks by remember { mutableStateOf(listOf<PickItem>()) }
    var scanInfo by remember { mutableStateOf("Todavía no se ha ejecutado el escaneo.") }
    var lastScanDate by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val date = LocalDate.now().toString()

    fun runEngine(force: Boolean = false) {
        if (loading) return
        if (!force && lastScanDate == date && picks.isNotEmpty()) return
        scope.launch {
            loading = true
            message = "Buscando partidos y comparando cuotas reales…"
            try {
                val data = getJson(backend, "/api/engine/daily?date=$date")
                val arr = data.optJSONArray("picks")
                val result = mutableListOf<PickItem>()
                if (arr != null) for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    val pick = item.optJSONObject("pick") ?: continue
                    val market = pick.optString("market", "")
                    val allowed = listOf("Ganador", "Gol 1T +0.5", "Goles +2.5", "Ambos anotan", "Córners +7.5")
                    if (allowed.none { market.contains(it, ignoreCase = true) }) continue
                    val odds = pick.optDouble("odds", 0.0)
                    val probability = pick.optDouble("probability", 0.0)
                    val ev = pick.optDouble("ev", 0.0)
                    if (odds <= 1.0 || probability <= 0.0 || ev.isNaN()) continue
                    result.add(
                        PickItem(
                            event = item.optString("event", "Partido"),
                            league = item.optString("league", "Fútbol"),
                            kickoff = item.optString("kickoff", ""),
                            market = market,
                            selection = pick.optString("selection", "Selección"),
                            odds = odds,
                            probability = probability,
                            ev = ev,
                            bookmaker = pick.optString("bookmaker", "Casa no informada"),
                            booksCount = pick.optInt("booksCount", 0),
                            source = pick.optString("source", "API-FOOTBALL")
                        )
                    )
                }
                picks = result.sortedByDescending { it.ev }
                val checked = data.optInt("fixturesChecked", 0)
                val eligible = data.optInt("eligibleCount", result.size)
                lastScanDate = date
                status = "CONECTADO"
                scanInfo = "Consulta: $date · Partidos revisados: $checked · Oportunidades: $eligible"
                message = if (result.isEmpty()) {
                    "SIN APUESTA: no hay oportunidades que superen los filtros con las cuotas disponibles."
                } else {
                    "${result.size} oportunidades detectadas con cuotas de casas verificadas."
                }
            } catch (e: Exception) {
                status = "ERROR DE CONEXIÓN"
                message = e.message ?: "No se pudo consultar el servidor. Comprueba que Render esté activo."
                scanInfo = "No se pudo completar el escaneo."
                picks = emptyList()
            } finally {
                loading = false
            }
        }
    }

    fun testConnection() {
        if (loading) return
        scope.launch {
            loading = true
            message = "Verificando servidor y API-FOOTBALL…"
            try {
                val health = getJson(backend, "/api/health")
                if (health.optBoolean("ok")) {
                    val data = getJson(backend, "/api/status")
                    if (data.optBoolean("ok")) {
                        status = "CONECTADO"
                        message = "Servidor activo y API-FOOTBALL verificada. Ya puedes buscar oportunidades."
                    } else {
                        status = "SERVIDOR ACTIVO · API NO VERIFICADA"
                        message = data.optString("error", "El servidor responde, pero API-FOOTBALL no confirmó la conexión.")
                    }
                } else {
                    status = "SERVIDOR NO VERIFICADO"
                    message = "El backend no confirmó su estado de salud."
                }
            } catch (e: Exception) {
                status = "ERROR DE CONEXIÓN"
                message = e.message ?: "No se pudo verificar el servidor."
            } finally { loading = false }
        }
    }

    LaunchedEffect(tab) {
        if (tab == "Partidos" || tab == "IA Creator") runEngine()
    }

    Column(Modifier.fillMaxSize().background(Bg)) {
        Row(
            Modifier.fillMaxWidth().background(CardBg).padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text("CARLITOS RACHA SPORT", color = Gold, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                Text("MOTOR DE INTELIGENCIA 2.0", color = Muted, fontSize = 10.sp, letterSpacing = 1.5.sp)
            }
            Text(status, color = if (status == "CONECTADO") Green else Gold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        }
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 9.dp),
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            listOf("Ganador", "Gol 1T +0.5", "Córners +7.5", "Goles +2.5", "Ambos anotan").forEach {
                Surface(color = CardBg, shape = RoundedCornerShape(20.dp), border = BorderStroke(1.dp, Border)) {
                    Text(it, Modifier.padding(horizontal = 8.dp, vertical = 7.dp), color = Gold, fontSize = 8.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            listOf("Inicio", "Partidos", "En vivo", "IA Creator", "Resultados", "Cuenta").forEach { label ->
                Column(
                    Modifier.weight(1f).clickable { tab = label }.padding(vertical = 9.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(label, color = if (tab == label) Gold else Muted, fontSize = 9.sp, fontWeight = if (tab == label) FontWeight.Bold else FontWeight.Normal)
                    if (tab == label) Spacer(Modifier.padding(top = 4.dp).width(22.dp).height(2.dp).background(Gold))
                }
            }
        }
        HorizontalDivider(color = Border)
        Column(Modifier.weight(1f).fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp)) {
            when (tab) {
                "Inicio" -> {
                    Text("CENTRO DE OPERACIONES", color = Muted, fontSize = 10.sp, letterSpacing = 2.sp)
                    Spacer(Modifier.height(8.dp))
                    Text("Análisis deportivo", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(10.dp))
                    InfoCard("Estado del escáner", message)
                    InfoCard("Mercados activos", "Ganador · Gol 1T +0.5 · Córners +7.5 · Goles +2.5 · Ambos anotan")
                    Button(onClick = { tab = "Partidos" }, modifier = Modifier.fillMaxWidth()) { Text("Buscar oportunidades") }
                    Button(onClick = { tab = "IA Creator" }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Green)) { Text("Abrir IA Creator") }
                }
                "Partidos", "IA Creator" -> {
                    Text(if (tab == "Partidos") "GREEN PICKS · ESCÁNER AUTOMÁTICO" else "IA CREATOR · MOTOR 2.0", color = Gold, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Fútbol · $date", color = Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
                    Spacer(Modifier.height(9.dp))
                    Button(
                        onClick = { runEngine(true) },
                        enabled = !loading,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Gold, contentColor = Color(0xFF17130A))
                    ) { Text(if (loading) "BUSCANDO PARTIDOS Y CUOTAS…" else "↻ BUSCAR OPORTUNIDADES REALES") }
                    if (loading) LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 8.dp), color = Gold)
                    Text(scanInfo, color = Muted, fontSize = 10.sp, modifier = Modifier.padding(top = 9.dp))
                    Text(message, color = if (picks.isEmpty()) Muted else Green, fontSize = 12.sp, modifier = Modifier.padding(vertical = 8.dp))
                    if (picks.isEmpty() && !loading) {
                        InfoCard("Sin selecciones verificadas", "El motor no inventa cuotas. Si no hay al menos tres casas con el mercado disponible y valor suficiente, mostrará SIN APUESTA.")
                    }
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(picks) { pick -> PickCard(pick) }
                    }
                }
                "En vivo" -> {
                    Text("EN VIVO", color = Gold, fontWeight = FontWeight.Bold)
                    InfoCard("Consulta en directo", "La siguiente fase conectará esta pestaña al endpoint de partidos en vivo.")
                    Button(onClick = { tab = "Partidos" }, modifier = Modifier.fillMaxWidth()) { Text("Buscar oportunidades") }
                }
                "Resultados" -> InfoCard("Historial", "El registro y la liquidación de resultados se habilitarán en la siguiente fase.")
                "Cuenta" -> {
                    Text("CONFIGURACIÓN DEL SERVIDOR", color = Gold, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = backend,
                        onValueChange = { backend = it },
                        label = { Text("URL del backend HTTPS") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                    Button(
                        onClick = {
                            if (backend.startsWith("https://")) {
                                saveUrl(backend)
                                status = "CONFIGURADO"
                                message = "Dirección guardada. Pulsa Probar conexión."
                            } else {
                                status = "URL INVÁLIDA"
                                message = "Usa una dirección HTTPS válida."
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Guardar servidor") }
                    Button(onClick = { testConnection() }, enabled = !loading, modifier = Modifier.fillMaxWidth()) { Text("Probar conexión") }
                    Text(message, color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                    Text("La clave API permanece en el servidor; nunca se guarda en el teléfono.", color = Green, fontSize = 11.sp, modifier = Modifier.padding(top = 8.dp))
                }
            }
        }
        Text("CARLITOS RACHA SPORT · CUOTAS SUJETAS A COBERTURA DEL PROVEEDOR", color = Muted, fontSize = 8.sp, modifier = Modifier.fillMaxWidth().padding(10.dp))
    }
}

@Composable
private fun PickCard(p: PickItem) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = CardBg,
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, Border)
    ) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("⚽  ${p.league.uppercase()} · ${p.kickoff.take(16).replace("T", " ")}", color = Muted, fontSize = 10.sp, modifier = Modifier.weight(1f))
                Surface(color = Green.copy(alpha = 0.14f), shape = RoundedCornerShape(8.dp)) {
                    Text("VALOR DETECTADO", color = Green, fontSize = 9.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 7.dp, vertical = 5.dp))
                }
            }
            Text(p.event, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Text("🎯 ${p.selection}  ·  ${p.market}", color = Color.White, fontSize = 13.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("📊 Cuota ${"%.2f".format(p.odds)}", color = Gold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                Text("Prob. ${"%.1f".format(p.probability)}%", color = Color.White, fontSize = 13.sp)
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("EV ${if (p.ev >= 0) "+" else ""}${"%.1f".format(p.ev)}%", color = Green, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Spacer(Modifier.width(10.dp))
                Text("Casa: ${p.bookmaker}", color = Muted, fontSize = 11.sp)
            }
            Text("Comparación: ${p.booksCount} casas · ${p.source}", color = Muted, fontSize = 9.sp)
        }
    }
}

@Composable
private fun InfoCard(title: String, body: String) {
    Surface(
        modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp),
        color = CardBg,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, Border)
    ) {
        Column(Modifier.padding(14.dp)) {
            Text(title, color = Gold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Spacer(Modifier.height(6.dp))
            Text(body, color = Color.White, fontSize = 13.sp)
        }
    }
}
