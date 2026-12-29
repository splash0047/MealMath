# Local offer extraction and cart optimization

29 December 2026 · Desktop web experiment · Synthetic test data

This pilot reads visible offer text with Qwen2.5 0.5B Instruct and checks the answer against the original text. The pricing code selects the lowest food cost for each basket. Neither step logs into a delivery service. Use a cropped test image with no account, payment or address details. The [Android 0.3 pilot](../pilot-android/README.md) runs a separate native build with the same weights. The portable web export and the previous Android 0.2 pilot use rules alone.

## Run on your computer

Use Node 24 and a current Chromium browser. Download [llama.cpp b13793](https://github.com/ggml-org/llama.cpp/releases/tag/b13793) for your operating system and CPU. Extract the archive with its libraries together. Put the directory containing llama-server on PATH or set LLAMA_SERVER to the full executable path. The following PowerShell example assumes you extracted it to C:\llama. Run it from the repository root.

```powershell
npm ci
New-Item -ItemType Directory -Force models
curl.exe -fL "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf" -o models/qwen2.5-0.5b-instruct-q4_k_m.gguf
$env:LLAMA_SERVER = "C:\llama\llama-server.exe"
npm run hybrid
```

On Linux, use `mkdir -p models` and `curl` with the same URL and output file. Export LLAMA_SERVER with the path to the Linux binary. If using unpacked shared libraries, add their folder to LD_LIBRARY_PATH. Run the same npm commands. The test run used Linux x64.

The [Qwen model](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) is a separate 491 MB download. The launcher verifies SHA-256 `74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db`. To reuse a downloaded file, set MEALMATH_MODEL to its absolute path. Keep ports 43127 and 8091 free. The command starts the web server and the local model together. Stop both with Ctrl+C. If startup fails, check the digest, binary and ports, or use `npm run demo` for offline rules.

## Compare two offers

1. For the two-offer fixture, stop the launcher after the web build and run `npm run test:hybrid` with the same model environment and Playwright Chromium installed.
2. The test supplies a synthetic tab to OCR, verifies two model calls without fallback, confirms the reading and checks the following order.
3. For a manual run on [localhost](http://localhost:43127), use **Scan offer** and share a single non-sensitive test tab. The app contains no example button.

| Basket | Subtotal | Best coupon shown | Discount | Before fees |
| --- | ---: | --- | ---: | ---: |
| Poha ₹120 + idli ₹80 | ₹200 | 80% up to ₹160 above ₹199 | ₹160 | **₹40** |
| Poha ₹120 + dosa ₹79 | ₹199 | 70% up to ₹140 above ₹149 | ₹139.30 | ₹59.70 |

Adding ₹1 of food saves ₹19.70 here. “Above ₹199” leaves equality unresolved, so the ₹199 option can only use the second offer. “From ₹199” would allow equality. Results assume all selected dishes count. Unknown fees, tax and account eligibility keep the delivered total and budget status unset. Always recheck checkout.

## How it works

- OCR runs locally. The optional web pilot sends only a short allowed phrase per offer to its same-origin endpoint. The loopback server checks the source again and asks the local model for percentage, discount cap or flat amount, and minimum spend. It never needs the image or menu. Provider connections are disabled in this mode.
- The validator checks each value and its role against the text. The wording controls the threshold. Unsupported terms can stop a scan. When inference fails or exceeds 75 seconds per offer, the scanner can still recognize simple supported banners with rules and labels the method. A correct extraction cannot repair an OCR mistake, so compare the review with the source.
- Scan up to four distinct complete offers and ten priced rows from the same outlet. The diner confirms the outlet and selects a required dish. The solver visits baskets of one to three items in price order and tests each offer separately using integer paise and basis points. Scans use each row once. The engine can also accept explicit quantity limits.
- The exact search skips a branch only when its subtotal less the largest possible discount already exceeds the worst retained price. Equal prices still compete. It keeps up to eight ranked qualifying baskets and shows the first four. The plain dish provides a separate comparison if it is cheaper. Coverage is limited to recognized dishes and supported terms.

## Verify

Run `npm run typecheck` and `npm test`. The reference test enumerates quantity vectors independently on 160 generated menus. For a browser test, stop the pilot and keep its model and llama-server settings. Install Chromium with `npx playwright-core install chromium` or point CHROMIUM_PATH to a compatible executable, then run `npm run build:web` and `npm run test:hybrid`. The test requires real Qwen inference for both banners and checks browser traffic, OCR, review, ordering and prices. Synthetic examples establish behavior for those inputs only. Accuracy on real delivery screens and performance on phones remain unmeasured.
