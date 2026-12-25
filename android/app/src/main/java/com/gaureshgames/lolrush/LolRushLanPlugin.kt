package com.gaureshgames.lolrush

import android.content.Intent
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.PrintWriter
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Native Offline LAN Multiplayer Plugin for LOL RUSH! V1.0
 * - UDP Broadcast Discovery on port 45454 (global + interface subnet broadcast)
 * - Host-Authoritative TCP JSON-Lines Server on port 45455 (up to 8 players)
 * - 6-Character Room Code validation & cosmetic loadout synchronization
 * - Zero internet dependency (works strictly on Android Mobile Hotspot / Local Wi-Fi)
 * - Status: Implemented & audited; requires physical multi-device Android testing.
 */
@CapacitorPlugin(name = "LolRushLan")
class LolRushLanPlugin : Plugin() {

    private val discoveryPort = 45454
    private val tcpPort = 45455
    private val maxPacketBytes = 8192
    private val executor = Executors.newCachedThreadPool()

    private val hostOnlyPacketTypes = setOf(
        "round_qualify",
        "round_eliminate",
        "round_timer",
        "round_end",
        "tournament_standings",
        "start_match",
        "roster",
        "chaos"
    )

    private val isHosting = AtomicBoolean(false)
    private val isDiscovering = AtomicBoolean(false)
    private val isGuestConnected = AtomicBoolean(false)

    private var hostServerSocket: ServerSocket? = null
    private var discoverySocket: DatagramSocket? = null
    private var guestSocket: Socket? = null
    private var guestWriter: PrintWriter? = null

    private var currentRoomCode: String = ""
    private var hostName: String = "Host"
    private var hostPlayerId: String = ""
    private var hostLoadoutJson: String = "{}"
    private var maxPlayers: Int = 8

    private data class ClientConn(
        val playerId: String,
        val name: String,
        val loadoutJson: String,
        val socket: Socket,
        val writer: PrintWriter,
        var lastStatePacketMs: Long = 0L
    )

    private val clients = ConcurrentHashMap<String, ClientConn>()

    private fun getLocalNetworkInfo(): Pair<String, List<InetAddress>> {
        var bestIp = "0.0.0.0"
        val broadcasts = mutableListOf<InetAddress>()
        try {
            val interfaces = NetworkInterface.getNetworkInterfaces()
            while (interfaces.hasMoreElements()) {
                val nif = interfaces.nextElement()
                if (!nif.isUp || nif.isLoopback) continue
                for (ifAddr in nif.interfaceAddresses) {
                    val addr = ifAddr.address
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        val ip = addr.hostAddress ?: ""
                        if (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172.")) {
                            bestIp = ip
                            ifAddr.broadcast?.let { broadcasts.add(it) }
                        }
                    }
                }
            }
        } catch (_: Exception) {
        }
        try {
            broadcasts.add(InetAddress.getByName("255.255.255.255"))
        } catch (_: Exception) {
        }
        return Pair(bestIp, broadcasts.distinct())
    }

    private fun parseLoadoutOrNull(raw: String): JSONObject? {
        return try {
            if (raw.isBlank() || raw == "{}") null else JSONObject(raw)
        } catch (_: Exception) {
            null
        }
    }

    private fun broadcastRoster() {
        val arr = JSONArray()
        arr.put(JSONObject().apply {
            put("id", hostPlayerId)
            put("name", hostName)
            put("isHost", true)
            put("connected", true)
            parseLoadoutOrNull(hostLoadoutJson)?.let { put("loadout", it) }
        })
        for (c in clients.values) {
            arr.put(JSONObject().apply {
                put("id", c.playerId)
                put("name", c.name)
                put("isHost", false)
                put("connected", true)
                parseLoadoutOrNull(c.loadoutJson)?.let { put("loadout", it) }
            })
        }
        val pkt = JSONObject().apply {
            put("type", "roster")
            put("players", arr)
            put("ts", System.currentTimeMillis())
        }.toString()

        broadcastToClients(pkt)
        notifyListeners("packetReceived", JSObject().put("json", pkt))
    }

    private fun safeWriteLine(writer: PrintWriter, line: String) {
        synchronized(writer) {
            writer.println(line)
            writer.flush()
        }
    }

    private fun broadcastToClients(line: String, excludeId: String? = null) {
        for (c in clients.values) {
            if (excludeId != null && c.playerId == excludeId) continue
            try {
                safeWriteLine(c.writer, line)
            } catch (_: Exception) {
            }
        }
    }

    @PluginMethod
    fun checkNetworkInfo(call: PluginCall) {
        val (ip, _) = getLocalNetworkInfo()
        val isHotspotLikely = ip.startsWith("192.168.43.") || ip.startsWith("192.168.137.") || ip.startsWith("192.168.")
        val res = JSObject()
        res.put("wifiConnected", ip != "0.0.0.0")
        res.put("localIp", ip)
        res.put("isHotspotLikely", isHotspotLikely)
        call.resolve(res)
    }

    @PluginMethod
    fun openHotspotSettings(call: PluginCall) {
        try {
            val intent = Intent(Settings.ACTION_WIRELESS_SETTINGS)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            call.resolve()
        } catch (_: Exception) {
            val fallback = Intent(Settings.ACTION_SETTINGS)
            fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(fallback)
            call.resolve()
        }
    }

    @PluginMethod
    fun startHost(call: PluginCall) {
        stopHostInternal()
        hostName = (call.getString("hostName") ?: "Host").take(16)
        hostPlayerId = call.getString("playerId") ?: "host"
        hostLoadoutJson = call.getString("loadoutJson") ?: "{}"
        currentRoomCode = (call.getString("roomCode") ?: "RUSH01").uppercase()
        maxPlayers = (call.getInt("maxPlayers") ?: 8).coerceIn(2, 8)

        val (localIp, _) = getLocalNetworkInfo()
        isHosting.set(true)

        // Start TCP Server
        executor.execute {
            try {
                val server = ServerSocket()
                server.reuseAddress = true
                server.bind(InetSocketAddress(tcpPort))
                hostServerSocket = server
                while (isHosting.get()) {
                    val socket = server.accept()
                    handleIncomingClient(socket)
                }
            } catch (_: Exception) {
            }
        }

        // Start UDP Beacon Broadcast every 1.2s to global & subnet broadcast addresses
        executor.execute {
            try {
                val udp = DatagramSocket()
                udp.broadcast = true
                while (isHosting.get()) {
                    val (ipNow, targets) = getLocalNetworkInfo()
                    val payload = JSONObject().apply {
                        put("app", "LOL_RUSH_V1")
                        put("roomCode", currentRoomCode)
                        put("hostName", hostName)
                        put("hostAddress", ipNow)
                        put("port", tcpPort)
                        put("playerCount", 1 + clients.size)
                        put("maxPlayers", maxPlayers)
                    }.toString().toByteArray(Charsets.UTF_8)
                    for (target in targets) {
                        try {
                            udp.send(DatagramPacket(payload, payload.size, target, discoveryPort))
                        } catch (_: Exception) {
                        }
                    }
                    Thread.sleep(1200)
                }
                udp.close()
            } catch (_: Exception) {
            }
        }

        val res = JSObject()
        res.put("roomCode", currentRoomCode)
        res.put("port", tcpPort)
        res.put("localIp", localIp)
        call.resolve(res)
    }

    private fun handleIncomingClient(socket: Socket) {
        executor.execute {
            var registeredId: String? = null
            var activeConn: ClientConn? = null
            try {
                socket.tcpNoDelay = true
                val reader = BufferedReader(InputStreamReader(socket.getInputStream()))
                val writer = PrintWriter(socket.getOutputStream(), true)

                val helloLine = reader.readLine() ?: return@execute
                if (helloLine.length > maxPacketBytes) return@execute
                val hello = JSONObject(helloLine)
                val code = hello.optString("roomCode", "").uppercase()
                val pid = hello.optString("playerId", "")
                val pName = hello.optString("playerName", "Guest").take(16)
                val pLoadout = hello.optString("loadoutJson", "{}").take(2048)

                val isReconnect = pid.isNotBlank() && clients.containsKey(pid)
                if (code != currentRoomCode || pid.isBlank() || (!isReconnect && clients.size >= maxPlayers - 1)) {
                    safeWriteLine(
                        writer,
                        JSONObject().put("type", "reject").put("reason", "Invalid room code or room full.").toString()
                    )
                    socket.close()
                    return@execute
                }

                // Close stale socket cleanly if same player reconnects
                if (isReconnect) {
                    clients.remove(pid)?.let { old ->
                        try { old.socket.close() } catch (_: Exception) {}
                    }
                }

                registeredId = pid
                val conn = ClientConn(pid, pName, pLoadout, socket, writer)
                activeConn = conn
                clients[pid] = conn
                safeWriteLine(writer, JSONObject().put("type", "accept").put("roomCode", currentRoomCode).toString())
                broadcastRoster()

                while (isHosting.get()) {
                    val line = reader.readLine() ?: break
                    if (line.length > maxPacketBytes) continue
                    val parsedType = try {
                        JSONObject(line).optString("type", "")
                    } catch (_: Exception) {
                        continue
                    }
                    // Reject spoofed host-authoritative packets from guests
                    if (parsedType in hostOnlyPacketTypes) continue
                    // Rate-limit only high-frequency state updates so events/votes/emotes never drop
                    if (parsedType == "state") {
                        val now = System.currentTimeMillis()
                        if (now - conn.lastStatePacketMs < 30) continue
                        conn.lastStatePacketMs = now
                    }
                    broadcastToClients(line, excludeId = pid)
                    notifyListeners("packetReceived", JSObject().put("json", line))
                }
            } catch (_: Exception) {
            } finally {
                if (registeredId != null && activeConn != null && clients[registeredId] === activeConn) {
                    clients.remove(registeredId)
                    broadcastRoster()
                    notifyListeners("playerLeft", JSObject().put("playerId", registeredId))
                }
                try { socket.close() } catch (_: Exception) {}
            }
        }
    }

    @PluginMethod
    fun stopHost(call: PluginCall) {
        stopHostInternal()
        call.resolve()
    }

    private fun stopHostInternal() {
        isHosting.set(false)
        for (c in clients.values) {
            try { c.socket.close() } catch (_: Exception) {}
        }
        clients.clear()
        try { hostServerSocket?.close() } catch (_: Exception) {}
        hostServerSocket = null
    }

    @PluginMethod
    fun startDiscovery(call: PluginCall) {
        isDiscovering.set(false)
        try { discoverySocket?.close() } catch (_: Exception) {}
        isDiscovering.set(true)

        executor.execute {
            try {
                val sock = DatagramSocket(null)
                sock.reuseAddress = true
                sock.broadcast = true
                sock.bind(InetSocketAddress(discoveryPort))
                discoverySocket = sock
                val buf = ByteArray(2048)
                while (isDiscovering.get()) {
                    val dp = DatagramPacket(buf, buf.size)
                    sock.receive(dp)
                    val msg = String(dp.data, 0, dp.length, Charsets.UTF_8)
                    val obj = JSONObject(msg)
                    if (obj.optString("app") != "LOL_RUSH_V1") continue
                    val out = JSObject().apply {
                        put("roomCode", obj.optString("roomCode"))
                        put("hostName", obj.optString("hostName"))
                        put("hostAddress", dp.address.hostAddress ?: obj.optString("hostAddress"))
                        put("port", obj.optInt("port", tcpPort))
                        put("playerCount", obj.optInt("playerCount", 1))
                        put("maxPlayers", obj.optInt("maxPlayers", 8))
                    }
                    notifyListeners("hostDiscovered", out)
                }
            } catch (_: Exception) {
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun stopDiscovery(call: PluginCall) {
        isDiscovering.set(false)
        try { discoverySocket?.close() } catch (_: Exception) {}
        discoverySocket = null
        call.resolve()
    }

    @PluginMethod
    fun joinHost(call: PluginCall) {
        val roomCode = (call.getString("roomCode") ?: "").uppercase()
        val hostAddress = call.getString("hostAddress") ?: ""
        val port = call.getInt("port") ?: tcpPort
        val playerId = call.getString("playerId") ?: ""
        val playerName = (call.getString("playerName") ?: "Guest").take(16)
        val loadoutJson = (call.getString("loadoutJson") ?: "{}").take(2048)

        executor.execute {
            var resolved = false
            var wasConnected = false
            try {
                val sock = Socket()
                sock.tcpNoDelay = true
                sock.connect(InetSocketAddress(hostAddress, port), 5000)
                sock.soTimeout = 0
                val writer = PrintWriter(sock.getOutputStream(), true)
                val reader = BufferedReader(InputStreamReader(sock.getInputStream()))

                val hello = JSONObject().apply {
                    put("roomCode", roomCode)
                    put("playerId", playerId)
                    put("playerName", playerName)
                    put("loadoutJson", loadoutJson)
                }
                safeWriteLine(writer, hello.toString())

                val replyLine = reader.readLine() ?: throw Exception("No response from host.")
                val reply = JSONObject(replyLine)
                if (reply.optString("type") != "accept") {
                    sock.close()
                    resolved = true
                    call.resolve(JSObject().put("connected", false).put("error", reply.optString("reason", "Rejected")))
                    return@execute
                }

                guestSocket = sock
                guestWriter = writer
                isGuestConnected.set(true)
                wasConnected = true
                resolved = true
                call.resolve(JSObject().put("connected", true))

                while (isGuestConnected.get()) {
                    val line = reader.readLine() ?: break
                    if (line.length > maxPacketBytes) continue
                    notifyListeners("packetReceived", JSObject().put("json", line))
                }
                // Host closed the TCP connection cleanly while guest expected to stay connected
                if (isGuestConnected.get()) {
                    notifyListeners("connectionLost", JSObject().put("reason", "Host disconnected from the session."))
                }
            } catch (e: Exception) {
                if (!resolved) {
                    call.resolve(JSObject().put("connected", false).put("error", e.message ?: "Connection failed"))
                } else if (wasConnected && isGuestConnected.get()) {
                    notifyListeners("connectionLost", JSObject().put("reason", "Lost connection to host."))
                }
            } finally {
                isGuestConnected.set(false)
                guestWriter = null
                try { guestSocket?.close() } catch (_: Exception) {}
                guestSocket = null
            }
        }
    }

    @PluginMethod
    fun disconnect(call: PluginCall) {
        isGuestConnected.set(false)
        guestWriter = null
        try { guestSocket?.close() } catch (_: Exception) {}
        guestSocket = null
        call.resolve()
    }

    @PluginMethod
    fun sendMessage(call: PluginCall) {
        val json = call.getString("json") ?: return call.resolve()
        if (json.length > maxPacketBytes) return call.resolve()
        if (isHosting.get()) {
            executor.execute { broadcastToClients(json) }
        } else if (isGuestConnected.get()) {
            val w = guestWriter
            if (w != null) {
                executor.execute {
                    try {
                        safeWriteLine(w, json)
                    } catch (_: Exception) {
                    }
                }
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun kickPlayer(call: PluginCall) {
        val pid = call.getString("playerId") ?: return call.resolve()
        val conn = clients.remove(pid)
        try { conn?.socket?.close() } catch (_: Exception) {}
        broadcastRoster()
        call.resolve()
    }

    override fun handleOnDestroy() {
        stopHostInternal()
        isDiscovering.set(false)
        try { discoverySocket?.close() } catch (_: Exception) {}
        isGuestConnected.set(false)
        try { guestSocket?.close() } catch (_: Exception) {}
        executor.shutdownNow()
        super.handleOnDestroy()
    }
}
