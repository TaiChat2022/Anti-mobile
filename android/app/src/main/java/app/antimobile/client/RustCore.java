package app.antimobile.client;

public final class RustCore {
    private static boolean loaded = false;

    static {
        try {
            System.loadLibrary("anti_jni");
            loaded = true;
        } catch (UnsatisfiedLinkError ignored) {
            loaded = false;
        }
    }

    private RustCore() {}

    public static boolean isLoaded() {
        return loaded;
    }

    public static native String buildAntigravityUrl(int authUser);

    public static native String stepMultiQueue(String queueJson, int currentIndex, int targetOverride);

    public static native String dispatchAction(String stateJson, String actionJson);

    public static native String parseOfficialManifest(String manifestJson);
}
