package com.agroguard.ai;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;
import com.getcapacitor.Logger;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

public class MainActivity extends BridgeActivity {

    private static final String[] LIVE_DEV_CANDIDATES = new String[] {
        "127.0.0.1",
        "192.168.1.10",
        "192.168.31.1",
        "192.168.88.1"
    };
    private static final int LIVE_DEV_PORT = 5173;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    protected void load() {
        String liveUrl = detectLiveDevServer();
        if (liveUrl != null) {
            Logger.debug("Loading live Vite web app from " + liveUrl);
            this.config = new CapConfig.Builder(this)
                .setServerUrl(liveUrl)
                .setAndroidScheme("http")
                .setAllowMixedContent(true)
                .setAllowNavigation(new String[] { "192.168.*.*", "localhost", "127.0.0.1" })
                .create();
        } else {
            Logger.debug("Live dev server unreachable; loading bundled AgroGuard standalone app.");
        }
        super.load();
    }

    private String detectLiveDevServer() {
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<String> future = pool.submit(new Callable<String>() {
                @Override
                public String call() {
                    for (String host : LIVE_DEV_CANDIDATES) {
                        try (Socket socket = new Socket()) {
                            socket.connect(new InetSocketAddress(host, LIVE_DEV_PORT), 350);
                            return "http://" + host + ":" + LIVE_DEV_PORT;
                        } catch (Exception ignored) {
                            // Try next reachable host
                        }
                    }
                    return null;
                }
            });
            return future.get(1600, TimeUnit.MILLISECONDS);
        } catch (Exception ignored) {
            return null;
        } finally {
            pool.shutdownNow();
        }
    }
}
