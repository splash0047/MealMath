#include <jni.h>
#include <llama.h>
#include <algorithm>
#include <cmath>
#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace {
using Clock = std::chrono::steady_clock;
std::mutex single;
std::once_flag ready;
std::atomic<jlong> cancelled{0};
struct Request {
    jlong id;
    Clock::time_point deadline = Clock::now() + std::chrono::seconds(70);
};
bool stopped(void *data) {
    const auto &job = *static_cast<Request *>(data);
    return cancelled.load() == job.id || Clock::now() >= job.deadline;
}

std::string predict(const std::string &path, jlong offset, const std::string &offer, Request &job) {
    std::lock_guard<std::mutex> lock(single);
    if (stopped(&job) || offer.empty() || offer.size() > 200 ||
        offer.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789% ,:") != std::string::npos) return {};
    std::call_once(ready, [] {
        llama_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
#ifndef __ANDROID__
        ggml_backend_load_all_from_path(std::getenv("LD_LIBRARY_PATH"));
#endif
        llama_backend_init();
    });
    // Read the aligned uncompressed asset directly from the signed APK.
    std::unique_ptr<FILE, decltype(&fclose)> file(fopen(path.c_str(), "rb"), fclose);
    if (!file || offset < 0 || offset % 32 || fseeko(file.get(), offset, SEEK_SET)) return {};
    auto mp = llama_model_default_params();
    mp.load_mode = LLAMA_LOAD_MODE_MMAP;
    mp.n_gpu_layers = 0;
    mp.progress_callback = [](float, void *p) { return !stopped(p); };
    mp.progress_callback_user_data = &job;
    std::unique_ptr<llama_model, decltype(&llama_model_free)> model(
        llama_model_load_from_file_ptr(file.get(), mp), llama_model_free);
    if (!model || stopped(&job)) return {};
    auto cp = llama_context_default_params();
    cp.n_ctx = 640;
    cp.n_batch = 512;
    cp.n_ubatch = 128;
    cp.n_threads = cp.n_threads_batch = 2;
    cp.abort_callback = stopped;
    cp.abort_callback_data = &job;
    std::unique_ptr<llama_context, decltype(&llama_free)> ctx(
        llama_init_from_model(model.get(), cp), llama_free);
    if (!ctx) return {};
    const auto *vocab = llama_model_get_vocab(model.get());
    // ChatML for the pinned model. Only one filtered offer is variable.
    std::string prompt = R"PROMPT(<|im_start|>system
Extract one offer as JSON. Copy numbers exactly. percent is the rate (0 for flat). discount is the maximum rupees off or flat rupees. minimum is the spend in rupees. Do not calculate.<|im_end|>
<|im_start|>user
40% off up to rs 150 above rs 79<|im_end|>
<|im_start|>assistant
{"percent":40,"discount":150,"minimum":79}<|im_end|>
<|im_start|>user
get 50% off up to rs 90 on orders above rs 149<|im_end|>
<|im_start|>assistant
{"percent":50,"discount":90,"minimum":149}<|im_end|>
<|im_start|>user
minimum order of rs 250, save 30% capped at rs 75<|im_end|>
<|im_start|>assistant
{"percent":30,"discount":75,"minimum":250}<|im_end|>
<|im_start|>user
flat rs 45 off from rs 120<|im_end|>
<|im_start|>assistant
{"percent":0,"discount":45,"minimum":120}<|im_end|>
<|im_start|>user
)PROMPT" + offer + "<|im_end|>\n<|im_start|>assistant\n";
    std::vector<llama_token> tokens(512);
    auto count = llama_tokenize(vocab, prompt.data(), prompt.size(), tokens.data(), tokens.size(), true, true);
    if (count <= 0 || stopped(&job)) return {};
    constexpr auto grammar = R"GRAM(root ::= "{\"percent\":" num ",\"discount\":" num ",\"minimum\":" num "}"
num ::= [0-9]{1,5}
)GRAM";
    std::unique_ptr<llama_sampler, decltype(&llama_sampler_free)> chain(
        llama_sampler_chain_init(llama_sampler_chain_default_params()), llama_sampler_free);
    auto *constraint = llama_sampler_init_grammar(vocab, grammar, "root");
    if (!constraint) return {};
    llama_sampler_chain_add(chain.get(), constraint);
    llama_sampler_chain_add(chain.get(), llama_sampler_init_greedy());
    auto batch = llama_batch_get_one(tokens.data(), count);
    std::string result;
    llama_token next;
    for (int i = 0; i < 50 && !stopped(&job); ++i) {
        if (llama_decode(ctx.get(), batch) != 0 || stopped(&job)) return {};
        // Check the most likely token before filtering the whole vocabulary.
        const float *logits = llama_get_logits_ith(ctx.get(), -1);
        if (!logits) return {};
        next = std::max_element(logits, logits + llama_vocab_n_tokens(vocab)) - logits;
        llama_token_data first{next, logits[next], 0};
        llama_token_data_array trial{&first, 1, -1, true};
        llama_sampler_apply(constraint, &trial);
        if (std::isfinite(first.logit)) llama_sampler_accept(chain.get(), next);
        else next = llama_sampler_sample(chain.get(), ctx.get(), -1);
        if (llama_vocab_is_eog(vocab, next)) break;
        char buf[128];
        auto n = llama_token_to_piece(vocab, next, buf, sizeof(buf), 0, false);
        if (n <= 0) return {};
        result.append(buf, n);
        if (result.back() == '}') return result;
        batch = llama_batch_get_one(&next, 1);
    }
    return {};
}
std::string fromJava(JNIEnv *env, jstring value) {
    const char *s = env->GetStringUTFChars(value, nullptr);
    if (!s) return {};
    std::string text(s);
    env->ReleaseStringUTFChars(value, s);
    return text;
}
} // namespace

extern "C" JNIEXPORT jstring JNICALL Java_app_mealmath_scan_OfferRuntime_predict(
        JNIEnv *env, jobject, jstring path, jlong offset, jstring text, jlong id) {
    try {
        Request job{id};
        auto raw = predict(fromJava(env, path), offset, fromJava(env, text), job);
        return env->NewStringUTF(raw.c_str());
    } catch (...) { return nullptr; }
}
extern "C" JNIEXPORT void JNICALL Java_app_mealmath_scan_OfferRuntime_cancel(
        JNIEnv *, jobject, jlong id) {
    cancelled.store(id);
}
