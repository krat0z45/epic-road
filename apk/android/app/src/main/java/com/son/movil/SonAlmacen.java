package com.son.movil;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * SON · almacén nativo de recursos del juego (/assets/*).
 *
 * El juego publica en /version.json la lista de recursos (manifiesto) con la
 * huella sha256 de cada archivo. Este almacén:
 *  - descarga cada recurso la primera vez que el juego lo pide,
 *  - comprueba su sha256 contra el manifiesto antes de guardarlo,
 *  - lo guarda en la memoria interna de la app con su huella como nombre,
 *  - y las siguientes veces lo entrega directamente desde el disco.
 *
 * Los recursos que ya vienen dentro de la APK (MainActivity, paquete r/) no
 * pasan por aquí: solo se pide su huella con huella().
 *
 * Al guardar por huella (no por dirección), no importa que cambie la
 * dirección del servidor (túnel de pruebas o VPS) y un recurso actualizado en
 * el servidor se descarga solo, porque su huella cambia.
 *
 * Solo usa java.* para poder probarse fuera de Android.
 */
public final class SonAlmacen {

    private static final Pattern ENTRADA =
        Pattern.compile("\"((?:[^\"\\\\]|\\\\.)*)\":\\{\"h\":\"([0-9a-f]{64})\",\"s\":(\\d+)\\}");

    private final File dir;
    private final ConcurrentHashMap<String, Object> bloqueos = new ConcurrentHashMap<>();

    private Map<String, String> mapa;     // ruta del recurso -> sha256
    private String mapaSha;               // sha256 del manifiesto cargado
    private String mapaOrigen;            // servidor del que se comprobó
    private volatile boolean viejo = true;

    public SonAlmacen(File dir) {
        this.dir = dir;
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
    }

    /** La página se recargó: comprobar de nuevo si el servidor tiene otra versión. */
    public void marcarViejo() {
        viejo = true;
    }

    /**
     * Devuelve el archivo guardado para /assets/... (ruta tal como viene en la
     * dirección, codificada), descargándolo y verificándolo si aún no está.
     * Null si no es un recurso del manifiesto o no se pudo obtener; entonces
     * el juego lo pide por la vía normal.
     */
    public File obtener(String origen, String rutaCodificada) {
        return obtenerPorHuella(origen, rutaCodificada, huella(origen, rutaCodificada));
    }

    /**
     * Huella sha256 que el manifiesto actual del servidor da a /assets/...
     * Null si no es un recurso del manifiesto (o aún no hay manifiesto).
     */
    public String huella(String origen, String rutaCodificada) {
        if (rutaCodificada == null || !rutaCodificada.startsWith("/assets/")) return null;
        Map<String, String> m = manifiesto(origen);
        if (m == null) return null;
        return m.get(decodificar(rutaCodificada.substring("/assets/".length())));
    }

    /** Como obtener(), con la huella ya calculada. */
    public File obtenerPorHuella(String origen, String rutaCodificada, String h) {
        if (h == null) return null;
        File f = new File(dir, "b/" + h.substring(0, 2) + "/" + h);
        if (f.isFile()) return f;

        Object lk = bloqueos.computeIfAbsent(h, k -> new Object());
        synchronized (lk) {
            try {
                if (f.isFile()) return f;
                //noinspection ResultOfMethodCallIgnored
                f.getParentFile().mkdirs();
                File tmp = new File(f.getPath() + ".tmp" + Thread.currentThread().getId());
                if (!descargarVerificado(origen + rutaCodificada, h, tmp)) return null;
                if (!tmp.renameTo(f)) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                    return f.isFile() ? f : null;
                }
                return f;
            } finally {
                bloqueos.remove(h);
            }
        }
    }

    /* ------------------------------------------------------------------ */

    private synchronized Map<String, String> manifiesto(String origen) {
        if (mapa != null && !viejo && origen.equals(mapaOrigen)) return mapa;
        try {
            String ver = new String(bajar(origen + "/version.json?son=" + System.currentTimeMillis()),
                StandardCharsets.UTF_8);
            String sha = campo(ver, "manifestSha256");
            String url = campo(ver, "manifestUrl");
            if (sha == null || url == null) throw new IOException("version.json incompleto");
            if (mapa == null || !sha.equals(mapaSha)) {
                File local = new File(dir, "manifiesto-" + sha + ".json");
                byte[] b = local.isFile() ? leer(local) : null;
                if (b == null || !sha.equals(sha256(b))) {
                    b = bajar(origen + url);
                    if (!sha.equals(sha256(b))) throw new IOException("manifiesto con huella distinta");
                    escribirAtomico(local, b);
                }
                mapa = parsear(b);
                mapaSha = sha;
                escribirAtomico(new File(dir, "ultimo.txt"), sha.getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception e) {
            // Sin red o servidor caído: se usa el último manifiesto guardado.
            if (mapa == null) cargarUltimo();
        }
        mapaOrigen = origen;
        viejo = false;
        return mapa;
    }

    private void cargarUltimo() {
        try {
            File u = new File(dir, "ultimo.txt");
            if (!u.isFile()) return;
            String sha = new String(leer(u), StandardCharsets.UTF_8).trim();
            byte[] b = leer(new File(dir, "manifiesto-" + sha + ".json"));
            if (sha.equals(sha256(b))) {
                mapa = parsear(b);
                mapaSha = sha;
            }
        } catch (Exception ignored) {
            // nada guardado todavía
        }
    }

    static Map<String, String> parsear(byte[] b) {
        String s = new String(b, StandardCharsets.UTF_8);
        Map<String, String> m = new HashMap<>(16384);
        Matcher x = ENTRADA.matcher(s);
        while (x.find()) m.put(desescapar(x.group(1)), x.group(2));
        return m;
    }

    private boolean descargarVerificado(String url, String h, File destino) {
        HttpURLConnection c = null;
        try {
            c = abrir(url);
            if (c.getResponseCode() != 200) return false;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(destino)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    md.update(buf, 0, n);
                    out.write(buf, 0, n);
                }
            }
            if (!h.equals(hex(md.digest()))) {
                //noinspection ResultOfMethodCallIgnored
                destino.delete();
                return false;
            }
            return true;
        } catch (Exception e) {
            //noinspection ResultOfMethodCallIgnored
            destino.delete();
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static HttpURLConnection abrir(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(60000);
        c.setUseCaches(false);
        c.setRequestProperty("x-mmo-patcher", "1");
        return c;
    }

    private static byte[] bajar(String url) throws IOException {
        HttpURLConnection c = abrir(url);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                return todo(in);
            }
        } finally {
            c.disconnect();
        }
    }

    /* ------------------------------ utilidades ------------------------------ */

    public static String tipo(String ruta) {
        String r = ruta.toLowerCase();
        int i = r.lastIndexOf('.');
        String e = i < 0 ? "" : r.substring(i + 1);
        switch (e) {
            case "glb": return "model/gltf-binary";
            case "gltf": return "model/gltf+json";
            case "json": return "application/json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "ktx2": return "image/ktx2";
            case "svg": return "image/svg+xml";
            case "wasm": return "application/wasm";
            case "js": return "application/javascript";
            case "css": return "text/css";
            case "ogg": return "audio/ogg";
            case "mp3": return "audio/mpeg";
            case "wav": return "audio/wav";
            case "ttf": return "font/ttf";
            case "md": return "text/markdown";
            default: return "application/octet-stream";
        }
    }

    private static String campo(String json, String nombre) {
        Matcher m = Pattern.compile("\"" + nombre + "\"\\s*:\\s*\"([^\"]*)\"").matcher(json);
        return m.find() ? m.group(1) : null;
    }

    private static String desescapar(String s) {
        if (s.indexOf('\\') < 0) return s;
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (ch == '\\' && i + 1 < s.length()) {
                char n = s.charAt(++i);
                switch (n) {
                    case 'u':
                        if (i + 4 < s.length()) {
                            b.append((char) Integer.parseInt(s.substring(i + 1, i + 5), 16));
                            i += 4;
                        }
                        break;
                    case 'n': b.append('\n'); break;
                    case 't': b.append('\t'); break;
                    default: b.append(n);
                }
            } else {
                b.append(ch);
            }
        }
        return b.toString();
    }

    /** Decodifica %XX (UTF-8). A diferencia de URLDecoder, no convierte '+'. */
    static String decodificar(String s) {
        if (s.indexOf('%') < 0) return s;
        ByteArrayOutputStream o = new ByteArrayOutputStream(s.length());
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (ch == '%' && i + 2 < s.length()) {
                o.write(Integer.parseInt(s.substring(i + 1, i + 3), 16));
                i += 2;
            } else {
                byte[] bs = String.valueOf(ch).getBytes(StandardCharsets.UTF_8);
                o.write(bs, 0, bs.length);
            }
        }
        return new String(o.toByteArray(), StandardCharsets.UTF_8);
    }

    private static byte[] todo(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(1 << 16);
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
        return o.toByteArray();
    }

    private static byte[] leer(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            return todo(in);
        }
    }

    private static void escribirAtomico(File f, byte[] b) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (OutputStream o = new FileOutputStream(tmp)) {
            o.write(b);
        }
        if (!tmp.renameTo(f)) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
            if (!tmp.renameTo(f)) throw new IOException("no se pudo guardar " + f);
        }
    }

    static String sha256(byte[] b) throws Exception {
        return hex(MessageDigest.getInstance("SHA-256").digest(b));
    }

    private static String hex(byte[] d) {
        StringBuilder s = new StringBuilder(d.length * 2);
        for (byte x : d) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }
}
