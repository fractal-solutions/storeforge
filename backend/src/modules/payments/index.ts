import { registerGateway } from "./gateway.ts";
import { mockGateway } from "./mock.ts";
import { darajaGateway } from "./daraja.ts";

registerGateway(mockGateway);
registerGateway(darajaGateway);

export * from "./gateway.ts";
export { mockGateway, darajaGateway };
