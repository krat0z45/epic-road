package com.son.movil;

import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.File;
import java.io.BufferedReader;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * SON · actividad principal.
 *
 * Capacitor abre www/index.html (lanzador) y este navega al servidor del juego.
 * Aquí solo se ajusta lo propio de un juego móvil:
 *  - pantalla completa inmersiva (sin barras del sistema) y uso del notch,
 *  - pantalla siempre encendida mientras se juega,
 *  - botón «atrás» = tecla Escape del juego (cierra ventanas) en vez de salir,
 *  - WebView afinado para Babylon.js (caché, audio sin gesto, sin zoom),
 *  - almacén nativo de recursos (SonAlmacen): /assets/* se guarda en la
 *    memoria de la app verificado por sha256 y se entrega desde el disco,
 *  - paquete de recursos dentro de la APK (r/<sha256>.<ext>, índice en
 *    r/indice.txt): si la huella que pide el servidor ya viene en la APK, se
 *    lee de ahí y no se descarga nada.
 */
public class MainActivity extends BridgeActivity {

    private SonAlmacen almacen;
    /** Recursos dentro de la APK: sha256 -> {extensión, tamaño}. */
    private volatile Map<String, String[]> paquete;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        pantallaCompleta();

        WebView wv = getBridge().getWebView();
        WebSettings s = wv.getSettings();
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        wv.setVerticalScrollBarEnabled(false);
        wv.setHorizontalScrollBarEnabled(false);
        wv.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        // La página del juego reconoce la APK con almacén nativo por esta marca.
        s.setUserAgentString(s.getUserAgentString() + " SONAlmacen/1");

        almacen = new SonAlmacen(new File(getFilesDir(), "recursos"));
        // Lo que ya se había descargado y ahora viene dentro de la APK se borra
        // (libera hasta 1,3 GB de la versión anterior de la app).
        new Thread(this::limpiarDuplicados, "son-limpieza").start();
        final Bridge bridge = getBridge();
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse r = servirRecurso(request);
                return r != null ? r : super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                almacen.marcarViejo();
                super.onPageStarted(view, url, favicon);
            }
        });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                    WebResourceResponse r = servirRecurso(request);
                    return r != null ? r : bridge.getLocalServer().shouldInterceptRequest(request);
                }
            });
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript(
                    "(function(){if(window.__SON_ATRAS__){window.__SON_ATRAS__();return 1}return 0})()",
                    r -> {
                        // Fuera del juego (lanzador): comportamiento normal.
                        if (!"1".equals(r)) {
                            setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                            setEnabled(true);
                        }
                    });
            }
        });
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) pantallaCompleta();
    }

    @Override
    public void onResume() {
        super.onResume();
        pantallaCompleta();
    }

    /** /assets/* del servidor del juego desde el almacén nativo; null = vía normal. */
    private WebResourceResponse servirRecurso(WebResourceRequest req) {
        try {
            if (almacen == null || !"GET".equals(req.getMethod())) return null;
            Uri u = req.getUrl();
            String esquema = u.getScheme();
            if (!"https".equals(esquema) && !"http".equals(esquema)) return null;
            if ("localhost".equals(u.getHost())) return null; // lanzador propio de la app
            String ruta = u.getEncodedPath();
            if (ruta == null || !ruta.startsWith("/assets/") || u.getEncodedQuery() != null) return null;
            Map<String, String> pedidas = req.getRequestHeaders();
            if (pedidas != null && (pedidas.containsKey("Range") || pedidas.containsKey("range"))) return null;

            String origen = esquema + "://" + u.getEncodedAuthority();
            String huella = almacen.huella(origen, ruta);
            if (huella == null) return null;

            // 1) Dentro de la APK: sin descargar nada.
            String[] p = paquete().get(huella);
            if (p != null) {
                try {
                    InputStream in = getAssets().open("r/" + huella + "." + p[0]);
                    return respuesta(ruta, Long.parseLong(p[1]), in);
                } catch (Exception ignored) {
                    // si falla, se usa el almacén normal
                }
            }

            // 2) Almacén nativo: descargado una vez y guardado en la app.
            File f = almacen.obtenerPorHuella(origen, ruta, huella);
            if (f == null) return null;
            return respuesta(ruta, f.length(), new FileInputStream(f));
        } catch (Exception e) {
            return null;
        }
    }

    private static WebResourceResponse respuesta(String ruta, long largo, InputStream in) {
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Cache-Control", "no-cache");
        h.put("Content-Length", String.valueOf(largo));
        return new WebResourceResponse(SonAlmacen.tipo(ruta), null, 200, "OK", h, in);
    }

    private void limpiarDuplicados() {
        try {
            Map<String, String[]> p = paquete();
            if (p.isEmpty()) return;
            File[] grupos = new File(new File(getFilesDir(), "recursos"), "b").listFiles();
            if (grupos == null) return;
            for (File g : grupos) {
                File[] fs = g.listFiles();
                if (fs == null) continue;
                for (File f : fs) {
                    if (p.containsKey(f.getName())) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
            }
        } catch (Exception ignored) {
            // no es importante
        }
    }

    /** Lee r/indice.txt de la APK una sola vez. */
    private Map<String, String[]> paquete() {
        Map<String, String[]> m = paquete;
        if (m != null) return m;
        synchronized (this) {
            if (paquete != null) return paquete;
            m = new HashMap<>(16384);
            try (BufferedReader r = new BufferedReader(new InputStreamReader(
                    getAssets().open("r/indice.txt"), StandardCharsets.US_ASCII))) {
                String l;
                while ((l = r.readLine()) != null) {
                    if (l.isEmpty() || l.charAt(0) == '#') continue;
                    String[] c = l.split(" ");
                    if (c.length == 3) m.put(c[0], new String[] { c[1], c[2] });
                }
            } catch (Exception ignored) {
                // APK sin paquete: todo va por el almacén normal
            }
            paquete = m;
            return m;
        }
    }

    private void pantallaCompleta() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
