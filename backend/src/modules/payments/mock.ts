import type {
  PaymentGateway,
  GatewayContext,
  GatewayCallbackResult,
  InitiatePaymentInput,
  PaymentResult,
  BalanceResult,
} from "./gateway.ts";

function mockReceipt(): string {
  return `MOCK${Math.floor(10000000 + Math.random() * 89999999)}`;
}

export const mockGateway: PaymentGateway = {
  key: "mock",
  label: "Demo / Mock",
  descriptor: () => ({
    key: "mock",
    label: "Demo / Mock",
    description: "No-friction simulated payment for development and demos. Auto-confirms instantly.",
    credentialFields: [],
    requiresCredentials: false,
  }),
  isConfigured: () => true,
  initiatePayment: async (_config: Record<string, string>, input: InitiatePaymentInput): Promise<PaymentResult> => {
    return {
      status: "paid",
      transactionId: mockReceipt(),
      reference: input.reference,
      message: `Demo payment of ${input.amount.toFixed(2)} ${input.currency} confirmed`,
      raw: { receipt: mockReceipt(), mock: true },
    };
  },
  handleCallback: async (): Promise<GatewayCallbackResult | null> => null,
  accountBalance: async (_config: Record<string, string>, ctx: GatewayContext): Promise<BalanceResult> => {
    return {
      initiated: true,
      reference: `BAL-${Math.floor(10000 + Math.random() * 89999)}`,
      message: `Mock balance enquiry queued for store ${ctx.storeId}`,
      raw: { mock: true },
    };
  },
};
