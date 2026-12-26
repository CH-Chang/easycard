package io.github.chchang.easycard;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Downloads a release APK and hands it to the system installer. */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile boolean cancelled;

    private File apk() {
        return new File(getContext().getCacheDir(), "updates/update.apk");
    }

    /** Resolves once the file is complete and matches the expected SHA-256. */
    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String sha256 = call.getString("sha256");
        long size = call.getData().optLong("size");
        if (url == null || sha256 == null || size <= 0) {
            call.reject("Missing url, sha256 or size", "INVALID");
            return;
        }
        cancelled = false;
        worker.execute(() -> {
            File file = apk();
            try {
                // A finished download stays usable when the user backs out of the installer.
                if (!file.exists() || !sha256.equalsIgnoreCase(hash(file))) {
                    fetch(url, file, size);
                    if (!sha256.equalsIgnoreCase(hash(file))) {
                        file.delete();
                        call.reject("The download does not match the release", "MISMATCH");
                        return;
                    }
                }
                PackageInfo info = getContext().getPackageManager().getPackageArchiveInfo(file.getPath(), 0);
                if (info == null || !getContext().getPackageName().equals(info.packageName)) {
                    file.delete();
                    call.reject("The download is not this app", "MISMATCH");
                    return;
                }
                call.resolve();
            } catch (Exception e) {
                file.delete();
                if (cancelled) call.reject("Cancelled", "CANCELLED");
                else call.reject("Download failed", "NETWORK", e);
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled = true;
        call.resolve();
    }

    /** Android asks the user to confirm, and rejects an APK signed with another key. */
    @PluginMethod
    public void install(PluginCall call) {
        File file = apk();
        if (!file.exists()) {
            call.reject("Nothing downloaded", "MISSING");
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent intent = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No installer on this device", "NO_INSTALLER", e);
        }
    }

    @Override
    protected void handleOnDestroy() {
        cancelled = true;
        worker.shutdown();
    }

    private void fetch(String url, File file, long size) throws IOException {
        File folder = file.getParentFile();
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No room for the download");
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(20_000);
        connection.setReadTimeout(30_000);
        try {
            if (connection.getResponseCode() != 200) throw new IOException("HTTP " + connection.getResponseCode());
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(file)) {
                byte[] buffer = new byte[64 * 1024];
                long received = 0;
                long reported = 0;
                int count;
                while ((count = in.read(buffer)) != -1) {
                    if (cancelled) throw new IOException("Cancelled");
                    received += count;
                    if (received > size) throw new IOException("Larger than the release");
                    out.write(buffer, 0, count);
                    long now = System.currentTimeMillis();
                    if (now - reported >= 100 || received == size) {
                        reported = now;
                        notifyListeners("progress", new JSObject().put("received", received));
                    }
                }
            }
        } finally {
            connection.disconnect();
        }
    }

    private static String hash(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            int count;
            while ((count = in.read(buffer)) != -1) digest.update(buffer, 0, count);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format("%02x", b));
        return hex.toString();
    }
}
