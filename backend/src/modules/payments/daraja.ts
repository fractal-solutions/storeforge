import { badRequest } from "../../lib/errors.ts";
import type {
  PaymentGateway,
  GatewayContext,
  GatewayCallbackResult,
  InitiatePaymentInput,
  PaymentResult,
  BalanceResult,
  GatewayCredentialField,
} from "./gateway.ts";

const DARAJA_BASES = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
} as const;

const DARAJA_PATHS = {
  token: "/oauth/v1/generate",
  stkPush: "/mpesa/stkpush/v1/processrequest",
  c2bRegister: "/mpesa/c2b/v1/registerurl",
  c2bSimulate: "/mpesa/c2b/v1/simulate",
  accountBalance: "/mpesa/accountbalance/v1/query",
} as const;

export const DARAJA_CALLBACK_PATH = "/api/v1/payments/gateways/daraja/callback";
export const DARAJA_C2B_CONFIRM_PATH = "/api/v1/payments/gateways/daraja/c2b/confirmation";
export const DARAJA_C2B_VALIDATE_PATH = "/api/v1/payments/gateways/daraja/c2b/validation";

const credentialFields: GatewayCredentialField[] = [
  { key: "environment", label: "Environment", type: "text", required: false, placeholder: "sandbox", help: "sandbox or production" },
  { key: "consumerKey", label: "Consumer Key", type: "text", required: true, help: "App consumer key from the Safaricom developer portal" },
  { key: "consumerSecret", label: "Consumer Secret", type: "password", required: true, help: "App consumer secret" },
  { key: "passkey", label: "Lipa na M-Pesa Passkey", type: "password", required: true, help: "Online passkey for STK push (obtained from your M-PESA portal)" },
  { key: "shortcode", label: "Paybill / Business Shortcode", type: "text", required: true, placeholder: "600383", help: "BusinessShortCode / PartyB" },
  { key: "initiatorName", label: "Initiator Name", type: "text", required: false, help: "API initiator username (required for account balance)" },
  { key: "securityCredential", label: "Security Credential", type: "password", required: false, help: "Encrypted initiator password (required for account balance)" },
  { key: "callbackUrl", label: "Callback URL (STK Push)", type: "text", required: false, help: "Public HTTPS URL for M-PESA callbacks. Defaults to this app's base URL + /api/v1/payments/gateways/daraja/callback" },
];

function baseUrl(config: Record<string, string>): string {
  return config.environment === "production" ? DARAJA_BASES.production : DARAJA_BASES.sandbox;
}

function darajaTimestamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("254") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `254${digits.slice(1)}`;
  if (digits.startsWith("7") && digits.length === 9) return `254${digits}`;
  if (digits.startsWith("1") && digits.length === 9) return `254${digits}`;
  throw badRequest("INVALID_PHONE", "Provide a valid Kenyan M-PESA number (e.g. 254712345678 or 0712345678)");
}

const tokenCache = new Map<string, { token: string; expiresAt: number }>();

async function getAccessToken(config: Record<string, string>): Promise<string> {
  const base = baseUrl(config);
  const cacheKey = `${config.consumerKey}:${config.consumerSecret}:${base}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.token;

  const auth = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString("base64");
  let res: Response;
  try {
    res = await fetch(`${base}${DARAJA_PATHS.token}?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` },
    });
  } catch {
    throw badRequest("DARAJA_NETWORK_ERROR", `Could not reach the Daraja API at ${base}. Check your network or environment setting.`);
  }
  if (!res.ok) {
    throw badRequest("DARAJA_AUTH_FAILED", `Daraja authorization failed (HTTP ${res.status})`);
  }
  const json = (await res.json()) as { access_token?: string; expires_in?: string };
  const token = json.access_token;
  if (!token) {
    throw badRequest("DARAJA_AUTH_FAILED", "Daraja did not return an access token");
  }
  const expiresIn = Math.max(60, Number(json.expires_in ?? 3599));
  tokenCache.set(cacheKey, { token, expiresAt: Date.now() + (expiresIn - 60) * 1000 });
  return token;
}

async function darajaRequest(
  config: Record<string, string>,
  method: string,
  path: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; json: Record<string, unknown> | null }> {
  const token = await getAccessToken(config);
  let res: Response;
  try {
    res = await fetch(`${baseUrl(config)}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw badRequest("DARAJA_NETWORK_ERROR", "Could not reach the Daraja API. Check your network connection.");
  }
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json };
}

function callbackUrl(config: Record<string, string>, ctx: GatewayContext, path: string): string {
  return config.callbackUrl || `${ctx.appBaseUrl}${path}`;
}

export const darajaGateway: PaymentGateway = {
  key: "daraja",
  label: "M-PESA (Daraja)",
  descriptor: () => ({
    key: "daraja",
    label: "M-PESA (Daraja)",
    description: "Safaricom M-PESA via the Daraja API — STK Push (Lipa na M-PESA Online), C2B paybill, and account balance.",
    credentialFields,
    requiresCredentials: true,
  }),
  isConfigured(config: Record<string, string>): boolean {
    return Boolean(config.consumerKey && config.consumerSecret && config.passkey && config.shortcode);
  },
  async initiatePayment(config, input, ctx): Promise<PaymentResult> {
    if (input.currency !== "KES") {
      throw badRequest("INVALID_CURRENCY", "M-PESA (Daraja) only supports KES. Set the store currency to KES to accept M-PESA.");
    }
    const phone = normalizePhone(input.phone ?? "");
    const shortcode = config.shortcode;
    const amount = Math.round(input.amount);
    if (amount <= 0) throw badRequest("INVALID_AMOUNT", "Payment amount must be greater than zero");

    const ts = darajaTimestamp();
    const password = Buffer.from(`${shortcode}${config.passkey}${ts}`).toString("base64");

    const payload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: ts,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: shortcode,
      PhoneNumber: phone,
      CallBackURL: callbackUrl(config, ctx, DARAJA_CALLBACK_PATH),
      AccountReference: input.reference.slice(0, 12),
      TransactionDesc: (input.description || "StoreForge payment").slice(0, 13),
    };

    const { json } = await darajaRequest(config, "POST", DARAJA_PATHS.stkPush, payload);
    const responseCode = json?.ResponseCode;
    if (responseCode === "0") {
      return {
        status: "pending",
        transactionId: String(json?.CheckoutRequestID ?? ""),
        reference: String(json?.MerchantRequestID ?? ""),
        message: String(json?.CustomerMessage ?? json?.ResponseDescription ?? "M-PESA prompt sent to your phone"),
        raw: json,
      };
    }
    return {
      status: "failed",
      message: String(json?.ResponseDescription ?? "M-PESA request was rejected"),
      raw: json,
    };
  },
  async handleCallback(_config, body): Promise<GatewayCallbackResult | null> {
    const stk = (body as { Body?: { stkCallback?: Record<string, unknown> } })?.Body?.stkCallback;
    if (!stk) return null;
    const meta = stk.CallbackMetadata as { Item?: { Name?: string; Value?: unknown }[] } | undefined;
    let receipt = "";
    for (const item of meta?.Item ?? []) {
      if (item.Name === "MpesaReceiptNumber" && typeof item.Value === "string") receipt = item.Value;
    }
    const success = Number(stk.ResultCode ?? -1) === 0;
    return {
      reference: String(stk.CheckoutRequestID ?? ""),
      status: success ? "paid" : "failed",
      transactionId: receipt || String(stk.CheckoutRequestID ?? ""),
      message: String(stk.ResultDesc ?? ""),
      raw: body,
    };
  },
  async handleC2BConfirmation(_config, body): Promise<GatewayCallbackResult | null> {
    const b = body as { TransID?: string; BillRefNumber?: string; TransAmount?: number } | null;
    if (!b || !b.TransID) return null;
    return {
      reference: String(b.BillRefNumber ?? b.TransID),
      status: "paid",
      transactionId: String(b.TransID),
      message: `C2B payment of ${b.TransAmount}`,
      raw: body,
    };
  },
  async accountBalance(config, ctx): Promise<BalanceResult> {
    const payload = {
      CommandID: "AccountBalance",
      PartyA: config.shortcode,
      IdentifierType: "4",
      Remarks: "StoreForge balance enquiry",
      Initiator: config.initiatorName ?? "",
      SecurityCredential: config.securityCredential ?? "",
      QueueTimeOutURL: callbackUrl(config, ctx, DARAJA_CALLBACK_PATH),
      ResultURL: callbackUrl(config, ctx, DARAJA_CALLBACK_PATH),
    };
    const { json } = await darajaRequest(config, "POST", DARAJA_PATHS.accountBalance, payload);
    return {
      initiated: Boolean(json?.ResponseCode),
      reference: String(json?.ConversationID ?? json?.OriginatorConversationID ?? ""),
      message: String(json?.ResponseDescription ?? "Balance enquiry initiated"),
      raw: json,
    };
  },
};
