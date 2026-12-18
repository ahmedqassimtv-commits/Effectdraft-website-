#include "EffectDraftLicense.h"
#include <curl/curl.h>
#include <openssl/evp.h>
#include <openssl/pem.h>
#include <openssl/ecdsa.h>
#include <openssl/bn.h>
#include <ctime>
#include <cstring>
#include <fstream>
#include <random>
#include <sstream>
#if defined(_WIN32)
#include <windows.h>
#else
#include <unistd.h>
#endif

namespace effectdraft {
namespace {
const char* kBase = "https://effectdraft.com";
// ES256 public key (kid ed-2026-1). Private key lives only as a Worker secret.
const char* kPublicKeyPem =
  "-----BEGIN PUBLIC KEY-----\n"
  "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEyN48/Ztsfh074wGqA5hs2IhaTUUc\n"
  "+jBAPs2RS5QJkCs73Tp+r77dyUmiWxqcZwmohhMY9maSQUaJB/POoYNKzg==\n"
  "-----END PUBLIC KEY-----\n";

std::string esc(const std::string& s) {
  std::string o;
  for (char c : s) { if (c == '"' || c == '\\') o += '\\'; if (c >= 0x20) o += c; }
  return o;
}
// Tiny JSON field readers — enough for our flat API responses.
std::string jstr(const std::string& j, const std::string& key) {
  auto p = j.find("\"" + key + "\":\"");
  if (p == std::string::npos) return "";
  p += key.size() + 4; std::string o;
  for (; p < j.size() && j[p] != '"'; ++p) { if (j[p] == '\\' && p + 1 < j.size()) ++p; o += j[p]; }
  return o;
}
long long jnum(const std::string& j, const std::string& key) {
  auto p = j.find("\"" + key + "\":");
  return p == std::string::npos ? 0 : std::atoll(j.c_str() + p + key.size() + 3);
}
std::string b64urlDecode(const std::string& in) {
  std::string s = in;
  for (auto& c : s) { if (c == '-') c = '+'; if (c == '_') c = '/'; }
  while (s.size() % 4) s += '=';
  std::string out; out.resize(s.size() * 3 / 4 + 3);
  int n = EVP_DecodeBlock(reinterpret_cast<unsigned char*>(&out[0]),
                          reinterpret_cast<const unsigned char*>(s.data()), (int)s.size());
  if (n < 0) return "";
  int pad = (!s.empty() && s.back() == '=') + (s.size() > 1 && s[s.size() - 2] == '=');
  out.resize(n - pad); return out;
}
size_t writeCb(void* p, size_t sz, size_t n, void* u) {
  static_cast<std::string*>(u)->append(static_cast<char*>(p), sz * n); return sz * n;
}
std::string deviceName() {
#if defined(_WIN32)
  char buf[256] = {}; DWORD len = sizeof(buf);
  return GetComputerNameA(buf, &len) ? buf : "Windows PC";
#else
  char buf[256] = {}; return gethostname(buf, sizeof(buf)) == 0 ? buf : "Computer";
#endif
}
} // namespace

Licensing::Licensing(std::string appId) : appId_(std::move(appId)) {}

std::string Licensing::deviceId() {
  // Persist next to app data; in production keep it in the OS keychain too.
  const char* path = "effectdraft-device-id.txt";
  std::ifstream in(path); std::string id;
  if (in >> id && id.size() >= 8) return id;
  std::random_device rd; std::stringstream ss;
  for (int i = 0; i < 4; ++i) { ss << std::hex << rd(); if (i < 3) ss << '-'; }
  id = ss.str(); std::ofstream(path) << id; return id;
}

bool Licensing::post(const std::string& path, const std::string& body,
                     std::string& response, long& httpCode) {
  CURL* c = curl_easy_init(); if (!c) return false;
  std::string url = kBase + path;
  curl_slist* h = curl_slist_append(nullptr, "Content-Type: application/json");
  curl_easy_setopt(c, CURLOPT_URL, url.c_str());
  curl_easy_setopt(c, CURLOPT_POSTFIELDS, body.c_str());
  curl_easy_setopt(c, CURLOPT_HTTPHEADER, h);
  curl_easy_setopt(c, CURLOPT_WRITEFUNCTION, writeCb);
  curl_easy_setopt(c, CURLOPT_WRITEDATA, &response);
  curl_easy_setopt(c, CURLOPT_TIMEOUT, 15L);
  bool ok = curl_easy_perform(c) == CURLE_OK;
  curl_easy_getinfo(c, CURLINFO_RESPONSE_CODE, &httpCode);
  curl_slist_free_all(h); curl_easy_cleanup(c);
  return ok;
}

bool Licensing::parseLicense(const std::string& r, License& out, std::string& error) {
  error = jstr(r, "error");
  out.token = jstr(r, "license"); out.refreshToken = jstr(r, "refreshToken");
  if (out.token.empty()) return false;
  License v = verifyOffline(out.token);
  v.token = out.token; v.refreshToken = out.refreshToken;
  out = v; return out.valid;
}

bool Licensing::activate(const std::string& email, const std::string& password,
                         License& out, std::string& error) {
  std::string body = "{\"email\":\"" + esc(email) + "\",\"password\":\"" + esc(password) +
    "\",\"deviceId\":\"" + deviceId() + "\",\"deviceName\":\"" + esc(deviceName()) +
    "\",\"platform\":\"desktop\",\"appId\":\"" + appId_ + "\",\"appVersion\":\"1.0.0\"}";
  std::string r; long code = 0;
  if (!post("/api/activate", body, r, code)) { error = "network"; return false; }
  return parseLicense(r, out, error);
}

bool Licensing::startDeviceCode(std::string& userCode, std::string& url,
                                std::string& deviceCode, std::string& error) {
  std::string body = "{\"deviceId\":\"" + deviceId() + "\",\"deviceName\":\"" + esc(deviceName()) +
    "\",\"platform\":\"desktop\",\"appId\":\"" + appId_ + "\",\"appVersion\":\"1.0.0\"}";
  std::string r; long code = 0;
  if (!post("/api/device/code", body, r, code)) { error = "network"; return false; }
  userCode = jstr(r, "userCode"); url = jstr(r, "verificationUrl");
  deviceCode = jstr(r, "deviceCode"); error = jstr(r, "error");
  return !deviceCode.empty();
}

bool Licensing::pollDeviceCode(const std::string& deviceCode, License& out, std::string& error) {
  std::string r; long code = 0;
  if (!post("/api/device/token", "{\"deviceCode\":\"" + esc(deviceCode) + "\"}", r, code)) {
    error = "network"; return false;
  }
  return parseLicense(r, out, error); // error == "authorization_pending" => keep polling
}

bool Licensing::check(const std::string& refreshToken, License& out, std::string& error) {
  std::string body = "{\"refreshToken\":\"" + esc(refreshToken) + "\",\"deviceId\":\"" +
                     deviceId() + "\",\"appVersion\":\"1.0.0\"}";
  std::string r; long code = 0;
  if (!post("/api/license/check", body, r, code)) { error = "network"; return false; }
  return parseLicense(r, out, error);
}

void Licensing::deactivate(const std::string& refreshToken) {
  std::string r; long code = 0;
  post("/api/license/deactivate",
       "{\"refreshToken\":\"" + esc(refreshToken) + "\",\"deviceId\":\"" + deviceId() + "\"}", r, code);
}

License Licensing::verifyOffline(const std::string& token) const {
  License lic; lic.token = token;
  auto p1 = token.find('.'), p2 = token.rfind('.');
  if (p1 == std::string::npos || p2 == p1) return lic;
  std::string signedPart = token.substr(0, p2);
  std::string payload = b64urlDecode(token.substr(p1 + 1, p2 - p1 - 1));
  std::string rawSig = b64urlDecode(token.substr(p2 + 1)); // JOSE raw r||s
  if (payload.empty() || rawSig.size() != 64) return lic;
  // Convert raw r||s to DER for OpenSSL.
  ECDSA_SIG* es = ECDSA_SIG_new();
  ECDSA_SIG_set0(es, BN_bin2bn((const unsigned char*)rawSig.data(), 32, nullptr),
                     BN_bin2bn((const unsigned char*)rawSig.data() + 32, 32, nullptr));
  unsigned char* der = nullptr; int derLen = i2d_ECDSA_SIG(es, &der); ECDSA_SIG_free(es);
  BIO* bio = BIO_new_mem_buf(kPublicKeyPem, -1);
  EVP_PKEY* key = PEM_read_bio_PUBKEY(bio, nullptr, nullptr, nullptr); BIO_free(bio);
  EVP_MD_CTX* ctx = EVP_MD_CTX_new();
  bool ok = key && EVP_DigestVerifyInit(ctx, nullptr, EVP_sha256(), nullptr, key) == 1 &&
            EVP_DigestVerifyUpdate(ctx, signedPart.data(), signedPart.size()) == 1 &&
            EVP_DigestVerifyFinal(ctx, der, derLen) == 1;
  EVP_MD_CTX_free(ctx); EVP_PKEY_free(key); OPENSSL_free(der);
  if (!ok) return lic;
  lic.email = jstr(payload, "email"); lic.plan = jstr(payload, "plan");
  lic.app = jstr(payload, "app");
  lic.expiresAt = jnum(payload, "exp");
  lic.offlineGraceUntil = jnum(payload, "offlineGraceUntil");
  long long now = (long long)std::time(nullptr);
  lic.offlineGrace = now > lic.expiresAt && now <= lic.offlineGraceUntil;
  lic.valid = now <= lic.offlineGraceUntil;
  return lic;
}

} // namespace effectdraft
