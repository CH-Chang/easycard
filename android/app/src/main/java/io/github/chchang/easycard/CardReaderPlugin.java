package io.github.chchang.easycard;

import android.app.Activity;
import android.content.Intent;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.IsoDep;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;

/**
 * Reads the part of a chip EasyCard that is open to any reader: card number,
 * balance and pass dates. It uses no keys and never writes to the card.
 */
@CapacitorPlugin(name = "CardReader")
public class CardReaderPlugin extends Plugin {

    /** SELECT the EasyCard application, A000000322100701. */
    private static final byte[] SELECT = bytes(0x00, 0xA4, 0x04, 0x00, 0x08, 0xA0, 0x00, 0x00, 0x03, 0x22, 0x10, 0x07, 0x01, 0x00);
    /** Card number and balance. The pass record can only be read after this. */
    private static final byte[] READ_CARD = bytes(0x80, 0x30, 0x00, 0x00, 0x08, 0x01, 0x02, 0x01, 0x03, 0x02, 0x02, 0x02, 0x01, 0x00);
    /** READ RECORD 1 of file 5: the pass. */
    private static final byte[] READ_PASS = bytes(0x00, 0xB2, 0x01, 0x2C, 0x00);

    private boolean listening;

    @PluginMethod
    public void status(PluginCall call) {
        NfcAdapter adapter = NfcAdapter.getDefaultAdapter(getContext());
        call.resolve(new JSObject().put("status", adapter == null ? "none" : adapter.isEnabled() ? "ready" : "off"));
    }

    /** Emits `card` or `failed` for every card held to the phone, until stop(). */
    @PluginMethod
    public void start(PluginCall call) {
        listening = true;
        getActivity().runOnUiThread(this::enable);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        listening = false;
        getActivity().runOnUiThread(this::disable);
        call.resolve();
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_NFC_SETTINGS));
        call.resolve();
    }

    /** Android ends reader mode whenever the activity pauses. */
    @Override
    protected void handleOnResume() {
        if (listening) enable();
    }

    private void enable() {
        Activity activity = getActivity();
        NfcAdapter adapter = NfcAdapter.getDefaultAdapter(activity);
        if (adapter == null || !listening) return;
        adapter.enableReaderMode(activity, this::read, NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B | NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK, null);
    }

    private void disable() {
        NfcAdapter adapter = NfcAdapter.getDefaultAdapter(getActivity());
        if (adapter != null) adapter.disableReaderMode(getActivity());
    }

    private void read(Tag tag) {
        IsoDep card = IsoDep.get(tag);
        if (card == null) {
            fail("UNSUPPORTED");
            return;
        }
        try (card) {
            card.connect();
            card.setTimeout(3000);
            if (!succeeded(card.transceive(SELECT))) {
                fail("UNSUPPORTED");
                return;
            }
            byte[] data = card.transceive(READ_CARD);
            if (!succeeded(data)) {
                fail("UNREADABLE");
                return;
            }
            byte[] pass = card.transceive(READ_PASS);
            notifyListeners("card", new JSObject().put("data", hex(data)).put("pass", succeeded(pass) ? hex(pass) : ""));
        } catch (IOException | SecurityException e) {
            fail("MOVED");
        }
    }

    private void fail(String reason) {
        notifyListeners("failed", new JSObject().put("reason", reason));
    }

    private static boolean succeeded(byte[] response) {
        int n = response.length;
        return n >= 2 && response[n - 2] == (byte) 0x90 && response[n - 1] == 0;
    }

    /** Leaves out the two status bytes. */
    private static String hex(byte[] response) {
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < response.length - 2; i++) text.append(String.format("%02x", response[i]));
        return text.toString();
    }

    private static byte[] bytes(int... values) {
        byte[] result = new byte[values.length];
        for (int i = 0; i < values.length; i++) result[i] = (byte) values[i];
        return result;
    }
}
