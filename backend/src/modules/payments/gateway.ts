export const PAYMENT_STATUSES = ["unpaid", "pending", "paid", "failed", "cancelled"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface GatewayCredentialField {
  key: string;
  label: string;
  type: "text" | "password";
  required: boolean;
  placeholder?: string;
  help?: string;
}

export interface GatewayDescriptor {
  key: string;
  label: string;
  description: string;
  credentialFields: GatewayCredentialField[];
  requiresCredentials: boolean;
}

export interface GatewayContext {
  appBaseUrl: string;
  storeId: string;
}

export interface InitiatePaymentInput {
  orderId: string;
  amount: number;
  currency: string;
  phone?: string;
  reference: string;
  description?: string;
}

export interface PaymentResult {
  status: Exclude<PaymentStatus, "unpaid">;
  transactionId?: string;
  reference?: string;
  message?: string;
  raw?: unknown;
}

export interface GatewayCallbackResult {
  reference: string;
  status: Exclude<PaymentStatus, "unpaid">;
  transactionId?: string;
  message?: string;
  raw?: unknown;
}

export interface BalanceResult {
  initiated: boolean;
  reference?: string;
  message: string;
  raw?: unknown;
}

export interface PaymentGateway {
  key: string;
  label: string;
  descriptor(): GatewayDescriptor;
  isConfigured(config: Record<string, string>): boolean;
  initiatePayment(config: Record<string, string>, input: InitiatePaymentInput, ctx: GatewayContext): Promise<PaymentResult>;
  handleCallback(config: Record<string, string>, body: unknown, ctx: GatewayContext): Promise<GatewayCallbackResult | null>;
  handleC2BConfirmation?(config: Record<string, string>, body: unknown): Promise<GatewayCallbackResult | null>;
  accountBalance?(config: Record<string, string>, ctx: GatewayContext): Promise<BalanceResult>;
}

const registry = new Map<string, PaymentGateway>();

export function registerGateway(gateway: PaymentGateway): void {
  registry.set(gateway.key, gateway);
}

export function getGateway(key: string): PaymentGateway | undefined {
  return registry.get(key);
}

export function listGateways(): PaymentGateway[] {
  return [...registry.values()];
}
