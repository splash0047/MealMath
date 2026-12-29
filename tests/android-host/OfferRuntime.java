package app.mealmath.scan;

// Linux JNI harness for the same C++ source as the ARM64 target.
class OfferRuntime {
    native String predict(String file, long offset, String text, long id);
    native void cancel(long id);

    public static void main(String[] args) {
        System.load(System.getenv("HOST_LIB"));
        var engine = new OfferRuntime();
        long offset = Long.parseLong(args[1]);
        engine.cancel(42);
        if (!"".equals(engine.predict(args[0], offset, args[2], 42))) {
            throw new AssertionError("Cancellation failed");
        }
        String result = engine.predict(args[0], offset, args[2], 43);
        if (result == null || result.isEmpty()) throw new AssertionError("No model reply");
        System.out.println(result);
    }
}
