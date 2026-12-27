package cl.carlitosrachasport

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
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
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate

private val Bg = Color(0xFF0B0D10)
private val CardBg = Color(0xFF13161C)
private val Border = Color(0xFF222630)
private val Gold = Color(0xFFE0B84C)
private val Green = Color(0xFF10B981)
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
                    initialUrl = prefs.getString("backend", null)?.takeIf { it.startsWith("https://") } ?: DEFAULT_BACKEND,
                    saveUrl = { prefs.edit().putString("backend", it.trimEnd('/')).apply() }
                )
            }
        }
    }
}

data class MatchItem(val home: String, val away: String, val league: String, val time: String, val score: String = "")
data class PickItem(val event: String, val market: String, val selection: String, val odds: String, val probability: String, val ev: String, val book: String)

private suspend fun getJson(base: String, path: String): JSONObject = withContext(Dispatchers.IO) {
    require(base.startsWith("https://")) { "Dirección del servidor inválida. Debe comenzar con https://." }
    val url = URL(base.trimEnd('/') + path)
    val conn = (url.openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        connectTimeout = 12000
        readTimeout = 18000
        setRequestProperty("Accept", "application/json")
    }
    try {
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val body = stream.bufferedReader().use { it.readText() }
        val json = JSONObject(body)
        if (code !in 200..299) throw IllegalStateException(json.optString("error", "Error HTTP $code"))
        json
    } finally { conn.disconnect() }
}

@Composable
private fun SportsApp(initialUrl: String, saveUrl: (String) -> Unit) {
    var backend by remember { mutableStateOf(initialUrl) }
    var tab by remember { mutableStateOf("Inicio") }
    var status by remember { mutableStateOf("Sin comprobar") }
    var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("Conecta el servidor para consultar información real.") }
    var matches by remember { mutableStateOf(listOf<MatchItem>()) }
    var picks by remember { mutableStateOf(listOf<PickItem>()) }
    val scope = rememberCoroutineScope()
    val date = LocalDate.now().toString()

    fun loadMatches(live: Boolean = false) {
        scope.launch {
            loading = true
            message = "Consultando partidos al servidor…"
            try {
                val path = if (live) "/api/football/fixtures?live=all&timezone=America%2FSantiago"
                    else "/api/football/fixtures?date=$date&timezone=America%2FSantiago"
                val data = getJson(backend, path)
                val arr = data.optJSONArray("response")
                val result = mutableListOf<MatchItem>()
                if (arr != null) for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    val teams = item.optJSONObject("teams") ?: JSONObject()
                    val fixture = item.optJSONObject("fixture") ?: JSONObject()
                    val league = item.optJSONObject("league") ?: JSONObject()
                    val goals = item.optJSONObject("goals") ?: JSONObject()
                    val home = teams.optJSONObject("home")?.optString("name", "Local") ?: "Local"
                    val away = teams.optJSONObject("away")?.optString("name", "Visitante") ?: "Visitante"
                    val score = if (live) "${goals.opt("home") ?: "-"} - ${goals.opt("away") ?: "-"}" else ""
                    result.add(MatchItem(home, away, league.optString("name", "Competición"), fixture.optString("date", ""), score))
                }
                matches = result
                message = if (result.isEmpty()) "La API no devolvió partidos para esta consulta." else "${result.size} partidos recibidos desde API-FOOTBALL."
                status = "Conectado"
            } catch (e: Exception) {
                status = "Error de conexión"
                message = e.message ?: "No se pudo consultar el servidor."
                matches = emptyList()
            } finally { loading = false }
        }
    }

    fun runEngine() {
        scope.launch {
            loading = true
            message = "Comparando cuotas disponibles…"
            try {
                val data = getJson(backend, "/api/engine/daily?date=$date")
                val arr = data.optJSONArray("picks")
                val result = mutableListOf<PickItem>()
                if (arr != null) for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    val pick = item.optJSONObject("pick") ?: continue
                    result.add(PickItem(
                        item.optString("event", "Partido"),
                        pick.optString("market", "Mercado"),
                        pick.optString("selection", "Selección"),
                        pick.opt("odds")?.toString() ?: "—",
                        pick.opt("probability")?.toString() ?: "—",
                        pick.opt("ev")?.toString() ?: "—",
                        pick.optString("bookmaker", "Casa no informada")
                    ))
                }
                picks = result
                message = if (result.isEmpty()) "SIN APUESTA: no hay oportunidades que superen los filtros con datos disponibles." else "${result.size} oportunidades recibidas. Revisa fuente y hora de cuota."
                status = "Conectado"
            } catch (e: Exception) {
                status = "Error de conexión"
                message = e.message ?: "No se pudo ejecutar el motor."
                picks = emptyList()
            } finally { loading = false }
        }
    }

    Column(Modifier.fillMaxSize().background(Bg)) {
        Row(Modifier.fillMaxWidth().background(CardBg).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("CARLITOS RACHA SPORT", color = Gold, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                Text("MOTOR DE INTELIGENCIA 2.0", color = Muted, fontSize = 10.sp, letterSpacing = 1.5.sp)
            }
            Text(status.uppercase(), color = if (status == "Conectado") Green else Gold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("Ganador", "Gol 1T +0.5", "Córners +7.5", "Goles +2.5", "Ambos anotan").forEach {
                Surface(color = CardBg, shape = RoundedCornerShape(20.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Border)) {
                    Text(it, Modifier.padding(horizontal = 9.dp, vertical = 7.dp), color = Gold, fontSize = 9.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            listOf("Inicio", "Partidos", "En vivo", "IA Creator", "Resultados", "Cuenta").forEach { label ->
                Column(
                    Modifier.weight(1f).clickable { tab = label }.padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(label, color = if (tab == label) Gold else Muted, fontSize = 9.sp, fontWeight = if (tab == label) FontWeight.Bold else FontWeight.Normal)
                    if (tab == label) Spacer(Modifier.padding(top = 4.dp).width(22.dp).height(2.dp).background(Gold))
                }
            }
        }
        HorizontalDivider(color = Border)
        Column(Modifier.weight(1f).fillMaxWidth().padding(16.dp)) {
            when (tab) {
                "Inicio" -> {
                    Text("CENTRO DE OPERACIONES", color = Muted, fontSize = 10.sp, letterSpacing = 2.sp)
                    Spacer(Modifier.height(8.dp))
                    Text("Análisis deportivo", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(12.dp))
                    InfoCard("Estado de datos", message)
                    InfoCard("Mercados activos", "Ganador · Gol 1T +0.5 · Córners +7.5 · Goles +2.5 · Ambos anotan")
                    Button(onClick = { loadMatches() }, enabled = !loading, modifier = Modifier.fillMaxWidth()) { Text("Consultar partidos de hoy") }
                    Button(onClick = { runEngine(); tab = "IA Creator" }, enabled = !loading, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Green)) { Text("Ejecutar MOTOR 2.0") }
                }
                "Partidos", "En vivo" -> {
                    Text(if (tab == "En vivo") "PARTIDOS EN DIRECTO" else "PARTIDOS DEL DÍA", color = Gold, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { loadMatches(tab == "En vivo") }, enabled = !loading) { Text("Actualizar") }
                    if (matches.isEmpty()) Text(message, color = Muted, modifier = Modifier.padding(top = 12.dp))
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(matches) { m -> InfoCard(m.league, "${m.home} vs ${m.away}  ${m.score}  ${m.time}") }
                    }
                }
                "IA Creator" -> {
                    Text("IA CREATOR · MOTOR 2.0", color = Gold, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { runEngine() }, enabled = !loading) { Text("Buscar oportunidades reales") }
                    Text(message, color = Muted, modifier = Modifier.padding(vertical = 10.dp))
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(picks) { p -> InfoCard(p.event, "${p.market}: ${p.selection}\nCuota ${p.odds} · Prob. ${p.probability}% · EV ${p.ev}%\nCasa: ${p.book}") }
                    }
                }
                "Resultados" -> InfoCard("Historial", "El registro y la liquidación de resultados se habilitarán en la siguiente fase.")
                "Cuenta" -> {
                    Text("CONFIGURACIÓN DEL SERVIDOR", color = Gold, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(value = backend, onValueChange = { backend = it }, label = { Text("URL del backend HTTPS") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
                    Button(onClick = { if (backend.startsWith("https://")) { saveUrl(backend); status = "Configuración guardada"; message = "Dirección del servidor guardada." } else { status = "URL inválida"; message = "Usa una dirección HTTPS válida del backend." } }, modifier = Modifier.fillMaxWidth()) { Text("Guardar servidor") }
                    Button(onClick = {
                        scope.launch {
                            loading = true
                            try {
                                val data = getJson(backend, "/api/status")
                                status = if (data.optBoolean("ok")) "Conectado" else "No verificado"
                                message = if (data.optBoolean("ok")) "API-FOOTBALL responde correctamente." else "El servidor no confirmó la API."
                            } catch (e: Exception) { status = "Error de conexión"; message = e.message ?: "No se pudo verificar." }
                            loading = false
                        }
                    }, enabled = !loading, modifier = Modifier.fillMaxWidth()) { Text("Probar conexión") }
                    Text(message, color = Muted, fontSize = 12.sp)
                    Text("La clave API permanece en el servidor; nunca se guarda en el teléfono.", color = Green, fontSize = 11.sp)
                }
            }
        }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Gold)
        Text("CARLITOS RACHA SPORT · DATOS SUJETOS A COBERTURA DEL PROVEEDOR", color = Muted, fontSize = 8.sp, modifier = Modifier.fillMaxWidth().padding(10.dp))
    }
}

@Composable
private fun InfoCard(title: String, body: String) {
    Surface(
        modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp),
        color = CardBg,
        shape = RoundedCornerShape(14.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, Border)
    ) {
        Column(Modifier.padding(14.dp)) {
            Text(title, color = Gold, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            Spacer(Modifier.height(6.dp))
            Text(body, color = Color.White, fontSize = 13.sp)
        }
    }
}
