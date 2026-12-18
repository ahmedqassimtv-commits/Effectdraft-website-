// EffectDraft licensing client (sample for the C++ apps).
// Deps: libcurl + OpenSSL. Store refreshToken in the OS keychain
// (Windows Credential Manager / macOS Keychain), never in a plain file.
#pragma once
#include <string>

namespace effectdraft {

struct License {
  bool valid = false;          // signature ok and within exp/grace
  bool offlineGrace = false;   // past exp, still inside offlineGraceUntil
  std::string email, plan, app;
  long long expiresAt = 0, offlineGraceUntil = 0;
  std::string token, refreshToken; // persist refreshToken securely
};

class Licensing {
public:
  explicit Licensing(std::string appId); // e.g. "suite", "fontdraft"

  // 1) Email + password activation (first run / sign-in screen).
  //    Returns false and fills `error` ("invalid", "subscription_inactive",
  //    "device_limit", "unverified", ...) on failure.
  bool activate(const std::string& email, const std::string& password,
                License& out, std::string& error);

  // 2) Browser flow for Google users: shows userCode + verificationUrl,
  //    then poll pollDeviceCode() every `interval` seconds until it
  //    returns true (approved) or error != "authorization_pending".
  bool startDeviceCode(std::string& userCode, std::string& verificationUrl,
                       std::string& deviceCode, std::string& error);
  bool pollDeviceCode(const std::string& deviceCode, License& out, std::string& error);

  // 3) Online re-check (on launch + daily). Rotates the refresh token:
  //    always persist out.refreshToken after a successful call.
  //    403 subscription_inactive => stop the app, show renew screen.
  bool check(const std::string& refreshToken, License& out, std::string& error);

  // 4) Offline: verify a previously issued token's ES256 signature with the
  //    embedded public key and its exp / offlineGraceUntil. No network.
  License verifyOffline(const std::string& token) const;

  // 5) Sign out this device (frees a device slot).
  void deactivate(const std::string& refreshToken);

  static std::string deviceId(); // stable per-install UUID (persist it)
private:
  std::string appId_;
  bool post(const std::string& path, const std::string& jsonBody,
            std::string& response, long& httpCode);
  bool parseLicense(const std::string& response, License& out, std::string& error);
};

} // namespace effectdraft
