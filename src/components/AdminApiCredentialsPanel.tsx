"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MessageCircle,
  Save,
  Send,
  Smartphone,
} from "lucide-react";

interface ProviderSettingsView {
  whatsappProvider: "outbox" | "wasenderapi" | "meta_whatsapp";
  wasenderApiKeyMasked: string;
  hasWasenderApiKey: boolean;
  metaWhatsappTokenMasked: string;
  hasMetaWhatsappToken: boolean;
  metaWhatsappPhoneNumberId: string;

  smsProvider: "outbox" | "twilio" | "termii" | "africastalking" | "custom_webhook";
  twilioAccountSid: string;
  twilioAuthTokenMasked: string;
  hasTwilioAuthToken: boolean;
  twilioFromNumber: string;
  termiiApiKeyMasked: string;
  hasTermiiApiKey: boolean;
  termiiSenderId: string;
  africasTalkingUsername: string;
  africasTalkingApiKeyMasked: string;
  hasAfricasTalkingApiKey: boolean;
  africasTalkingFrom: string;
  smsWebhookUrl: string;
  smsWebhookBearerMasked: string;
  hasSmsWebhookBearer: boolean;

  emailProvider: "outbox" | "resend" | "custom_webhook";
  resendApiKeyMasked: string;
  hasResendApiKey: boolean;
  emailFrom: string;
  emailWebhookUrl: string;
  emailWebhookBearerMasked: string;
  hasEmailWebhookBearer: boolean;
}

export function AdminApiCredentialsPanel({ onNotify }: { onNotify: (msg: string) => void }) {
  const [activeTab, setActiveTab] = useState<"whatsapp" | "sms" | "email">("whatsapp");
  const [current, setCurrent] = useState<ProviderSettingsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showSecrets, setShowSecrets] = useState(false);

  // Editable form state (empty secret strings keep existing saved keys)
  const [whatsappProvider, setWhatsappProvider] = useState<
    "outbox" | "wasenderapi" | "meta_whatsapp"
  >("outbox");
  const [wasenderApiKey, setWasenderApiKey] = useState("");
  const [metaWhatsappToken, setMetaWhatsappToken] = useState("");
  const [metaWhatsappPhoneNumberId, setMetaWhatsappPhoneNumberId] = useState("");

  const [smsProvider, setSmsProvider] = useState<
    "outbox" | "twilio" | "termii" | "africastalking" | "custom_webhook"
  >("outbox");
  const [twilioAccountSid, setTwilioAccountSid] = useState("");
  const [twilioAuthToken, setTwilioAuthToken] = useState("");
  const [twilioFromNumber, setTwilioFromNumber] = useState("");
  const [termiiApiKey, setTermiiApiKey] = useState("");
  const [termiiSenderId, setTermiiSenderId] = useState("JessePratt");
  const [africasTalkingUsername, setAfricasTalkingUsername] = useState("");
  const [africasTalkingApiKey, setAfricasTalkingApiKey] = useState("");
  const [africasTalkingFrom, setAfricasTalkingFrom] = useState("");
  const [smsWebhookUrl, setSmsWebhookUrl] = useState("");
  const [smsWebhookBearer, setSmsWebhookBearer] = useState("");

  const [emailProvider, setEmailProvider] = useState<"outbox" | "resend" | "custom_webhook">(
    "outbox"
  );
  const [resendApiKey, setResendApiKey] = useState("");
  const [emailFrom, setEmailFrom] = useState(
    "Jesse Pratt Ministries <tickets@jesseprattministries.com>"
  );
  const [emailWebhookUrl, setEmailWebhookUrl] = useState("");
  const [emailWebhookBearer, setEmailWebhookBearer] = useState("");

  // Test send state
  const [testRecipient, setTestRecipient] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/messaging-providers");
      if (!res.ok) return;
      const data = await res.json();
      const s: ProviderSettingsView = data.settings;
      setCurrent(s);
      setWhatsappProvider(s.whatsappProvider);
      setMetaWhatsappPhoneNumberId(s.metaWhatsappPhoneNumberId || "");
      setSmsProvider(s.smsProvider);
      setTwilioAccountSid(s.twilioAccountSid || "");
      setTwilioFromNumber(s.twilioFromNumber || "");
      setTermiiSenderId(s.termiiSenderId || "JessePratt");
      setAfricasTalkingUsername(s.africasTalkingUsername || "");
      setAfricasTalkingFrom(s.africasTalkingFrom || "");
      setSmsWebhookUrl(s.smsWebhookUrl || "");
      setEmailProvider(s.emailProvider);
      setEmailFrom(s.emailFrom || "Jesse Pratt Ministries <tickets@jesseprattministries.com>");
      setEmailWebhookUrl(s.emailWebhookUrl || "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/messaging-providers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          whatsappProvider,
          wasenderApiKey,
          metaWhatsappToken,
          metaWhatsappPhoneNumberId,
          smsProvider,
          twilioAccountSid,
          twilioAuthToken,
          twilioFromNumber,
          termiiApiKey,
          termiiSenderId,
          africasTalkingUsername,
          africasTalkingApiKey,
          africasTalkingFrom,
          smsWebhookUrl,
          smsWebhookBearer,
          emailProvider,
          resendApiKey,
          emailFrom,
          emailWebhookUrl,
          emailWebhookBearer,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save settings");
      // Clear secret inputs after saving so saved keys stay masked
      setWasenderApiKey("");
      setMetaWhatsappToken("");
      setTwilioAuthToken("");
      setTermiiApiKey("");
      setAfricasTalkingApiKey("");
      setSmsWebhookBearer("");
      setResendApiKey("");
      setEmailWebhookBearer("");
      await loadSettings();
      onNotify(data.message || "API settings saved!");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleSendTest() {
    if (!testRecipient.trim()) {
      setTestResult({
        ok: false,
        text:
          activeTab === "email"
            ? "Enter an email address to test."
            : "Enter a phone number with country code (e.g. +231777429913).",
      });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/messaging-providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: activeTab,
          recipient: testRecipient.trim(),
          message: `Live ${activeTab.toUpperCase()} API test from Jesse Pratt Ministries — your integration is active!`,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setTestResult({
          ok: true,
          text:
            data.provider === "outbox"
              ? "Logged to Outbox (Test Mode). Select a live API provider and save your key to deliver externally."
              : `Delivered via ${data.provider}! Check your ${activeTab}.`,
        });
      } else {
        setTestResult({
          ok: false,
          text: data.error || "Delivery failed — check your API key and sender settings.",
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : "Test request failed",
      });
    } finally {
      setTesting(false);
    }
  }

  const fieldCls =
    "w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3.5 py-2.5 text-base sm:text-xs text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="rounded-[24px] border border-[#7DA0CA]/25 bg-white p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#052659] text-white">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#021024]">
              Messaging API Keys (WhatsApp · SMS · Email)
            </h2>
            <p className="text-xs text-[#5483B3]">
              Plug in your live API keys here and test delivery immediately — no code changes needed.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowSecrets((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-3 py-1.5 text-xs font-semibold text-[#052659]"
        >
          {showSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {showSecrets ? "Hide Keys" : "Show Keys"}
        </button>
      </div>

      {/* 3-Channel Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F2F5F9] p-1.5">
        {(
          [
            {
              id: "whatsapp",
              label: "WhatsApp API",
              icon: MessageCircle,
              active: current?.whatsappProvider !== "outbox",
            },
            {
              id: "sms",
              label: "SMS API",
              icon: Smartphone,
              active: current?.smsProvider !== "outbox",
            },
            {
              id: "email",
              label: "Email API",
              icon: Mail,
              active: current?.emailProvider !== "outbox",
            },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const selected = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setTestResult(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs font-bold transition ${
                selected ? "bg-[#052659] text-white shadow-xs" : "text-[#5483B3] hover:text-[#021024]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
              {t.active && (
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" title="Live provider active" />
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-6 text-center text-xs text-[#5483B3]">Loading API configuration...</div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {/* WHATSAPP TAB */}
          {activeTab === "whatsapp" && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                  WhatsApp Provider
                </label>
                <select
                  value={whatsappProvider}
                  onChange={(e) =>
                    setWhatsappProvider(
                      e.target.value as "outbox" | "wasenderapi" | "meta_whatsapp"
                    )
                  }
                  className={fieldCls}
                >
                  <option value="wasenderapi">WasenderAPI (Recommended — Easy Session Key)</option>
                  <option value="meta_whatsapp">Meta WhatsApp Cloud API</option>
                  <option value="outbox">Outbox Only (Test Mode — No External Send)</option>
                </select>
              </div>

              {whatsappProvider === "wasenderapi" && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label className="font-semibold text-[#052659]">WasenderAPI Session API Key</label>
                    {current?.hasWasenderApiKey && (
                      <span className="font-mono text-[11px] font-semibold text-emerald-700">
                        Saved: {current.wasenderApiKeyMasked}
                      </span>
                    )}
                  </div>
                  <input
                    type={showSecrets ? "text" : "password"}
                    value={wasenderApiKey}
                    onChange={(e) => setWasenderApiKey(e.target.value)}
                    placeholder={
                      current?.hasWasenderApiKey
                        ? "Leave blank to keep existing key, or paste new key"
                        : "Paste your WasenderAPI Bearer token"
                    }
                    className={fieldCls}
                  />
                </div>
              )}

              {whatsappProvider === "meta_whatsapp" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label className="font-semibold text-[#052659]">Meta Access Token</label>
                      {current?.hasMetaWhatsappToken && (
                        <span className="font-mono text-[11px] text-emerald-700">
                          {current.metaWhatsappTokenMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={metaWhatsappToken}
                      onChange={(e) => setMetaWhatsappToken(e.target.value)}
                      placeholder="EAAG..."
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      Phone Number ID
                    </label>
                    <input
                      type="text"
                      value={metaWhatsappPhoneNumberId}
                      onChange={(e) => setMetaWhatsappPhoneNumberId(e.target.value)}
                      placeholder="109876543210"
                      className={fieldCls}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SMS TAB */}
          {activeTab === "sms" && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                  SMS Provider
                </label>
                <select
                  value={smsProvider}
                  onChange={(e) =>
                    setSmsProvider(
                      e.target.value as
                        | "outbox"
                        | "twilio"
                        | "termii"
                        | "africastalking"
                        | "custom_webhook"
                    )
                  }
                  className={fieldCls}
                >
                  <option value="twilio">Twilio SMS</option>
                  <option value="termii">Termii (Africa / Liberia SMS)</option>
                  <option value="africastalking">Africa&apos;s Talking SMS</option>
                  <option value="custom_webhook">Custom SMS HTTP Webhook</option>
                  <option value="outbox">Disabled / Outbox Only</option>
                </select>
              </div>

              {smsProvider === "twilio" && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      Account SID
                    </label>
                    <input
                      type="text"
                      value={twilioAccountSid}
                      onChange={(e) => setTwilioAccountSid(e.target.value)}
                      placeholder="ACxxxxxxxx..."
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label className="font-semibold text-[#052659]">Auth Token</label>
                      {current?.hasTwilioAuthToken && (
                        <span className="font-mono text-[10px] text-emerald-700">
                          {current.twilioAuthTokenMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={twilioAuthToken}
                      onChange={(e) => setTwilioAuthToken(e.target.value)}
                      placeholder="Auth token"
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      From Number
                    </label>
                    <input
                      type="text"
                      value={twilioFromNumber}
                      onChange={(e) => setTwilioFromNumber(e.target.value)}
                      placeholder="+1234567890"
                      className={fieldCls}
                    />
                  </div>
                </div>
              )}

              {smsProvider === "termii" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label className="font-semibold text-[#052659]">Termii API Key</label>
                      {current?.hasTermiiApiKey && (
                        <span className="font-mono text-[10px] text-emerald-700">
                          {current.termiiApiKeyMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={termiiApiKey}
                      onChange={(e) => setTermiiApiKey(e.target.value)}
                      placeholder="TLxxxxxxxx..."
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      Sender ID
                    </label>
                    <input
                      type="text"
                      value={termiiSenderId}
                      onChange={(e) => setTermiiSenderId(e.target.value)}
                      placeholder="JessePratt"
                      className={fieldCls}
                    />
                  </div>
                </div>
              )}

              {smsProvider === "africastalking" && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      Username
                    </label>
                    <input
                      type="text"
                      value={africasTalkingUsername}
                      onChange={(e) => setAfricasTalkingUsername(e.target.value)}
                      placeholder="sandbox or live username"
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label className="font-semibold text-[#052659]">API Key</label>
                      {current?.hasAfricasTalkingApiKey && (
                        <span className="font-mono text-[10px] text-emerald-700">
                          {current.africasTalkingApiKeyMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={africasTalkingApiKey}
                      onChange={(e) => setAfricasTalkingApiKey(e.target.value)}
                      placeholder="AT API Key"
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      Sender ID (optional)
                    </label>
                    <input
                      type="text"
                      value={africasTalkingFrom}
                      onChange={(e) => setAfricasTalkingFrom(e.target.value)}
                      placeholder="JessePratt"
                      className={fieldCls}
                    />
                  </div>
                </div>
              )}

              {smsProvider === "custom_webhook" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      SMS Webhook URL (POST JSON)
                    </label>
                    <input
                      type="url"
                      value={smsWebhookUrl}
                      onChange={(e) => setSmsWebhookUrl(e.target.value)}
                      placeholder="https://your-sms-gateway.com/send"
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label className="font-semibold text-[#052659]">Bearer Token (optional)</label>
                      {current?.hasSmsWebhookBearer && (
                        <span className="font-mono text-[10px] text-emerald-700">
                          {current.smsWebhookBearerMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={smsWebhookBearer}
                      onChange={(e) => setSmsWebhookBearer(e.target.value)}
                      placeholder="Optional Bearer key"
                      className={fieldCls}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* EMAIL TAB */}
          {activeTab === "email" && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                  Email Provider
                </label>
                <select
                  value={emailProvider}
                  onChange={(e) =>
                    setEmailProvider(
                      e.target.value as "outbox" | "resend" | "custom_webhook"
                    )
                  }
                  className={fieldCls}
                >
                  <option value="resend">Resend (Recommended — High Deliverability)</option>
                  <option value="custom_webhook">Custom Email HTTP Webhook</option>
                  <option value="outbox">Outbox Only (Test Mode — No External Send)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                  From Name & Email Address
                </label>
                <input
                  type="text"
                  value={emailFrom}
                  onChange={(e) => setEmailFrom(e.target.value)}
                  placeholder="Jesse Pratt Ministries <tickets@jesseprattministries.com>"
                  className={fieldCls}
                />
              </div>

              {emailProvider === "resend" && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label className="font-semibold text-[#052659]">Resend API Key</label>
                    {current?.hasResendApiKey && (
                      <span className="font-mono text-[11px] font-semibold text-emerald-700">
                        Saved: {current.resendApiKeyMasked}
                      </span>
                    )}
                  </div>
                  <input
                    type={showSecrets ? "text" : "password"}
                    value={resendApiKey}
                    onChange={(e) => setResendApiKey(e.target.value)}
                    placeholder={
                      current?.hasResendApiKey
                        ? "Leave blank to keep existing key, or paste new re_... key"
                        : "re_xxxxxxxx..."
                    }
                    className={fieldCls}
                  />
                </div>
              )}

              {emailProvider === "custom_webhook" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                      Email Webhook URL
                    </label>
                    <input
                      type="url"
                      value={emailWebhookUrl}
                      onChange={(e) => setEmailWebhookUrl(e.target.value)}
                      placeholder="https://your-email-hook.com/send"
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label className="font-semibold text-[#052659]">Bearer Token (optional)</label>
                      {current?.hasEmailWebhookBearer && (
                        <span className="font-mono text-[10px] text-emerald-700">
                          {current.emailWebhookBearerMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={emailWebhookBearer}
                      onChange={(e) => setEmailWebhookBearer(e.target.value)}
                      placeholder="Optional Bearer key"
                      className={fieldCls}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#7DA0CA]/20">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#021024] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#052659] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save API Settings"}
            </button>

            <div className="flex flex-1 sm:flex-initial items-center gap-2 min-w-[240px]">
              <input
                type="text"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder={
                  activeTab === "email"
                    ? "Test email (you@domain.com)"
                    : "Test phone (+231777429913)"
                }
                className="flex-1 rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3 py-2 text-base sm:text-xs text-[#021024]"
              />
              <button
                type="button"
                disabled={testing}
                onClick={handleSendTest}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {testing ? "Testing..." : `Test ${activeTab.toUpperCase()}`}
              </button>
            </div>
          </div>

          {testResult && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                testResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{testResult.text}</span>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
