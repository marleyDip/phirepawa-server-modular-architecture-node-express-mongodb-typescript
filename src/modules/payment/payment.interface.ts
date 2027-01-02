import type { Types } from "mongoose";
import type {
  PaymentMethod,
  PaymentRecordStatus,
} from "../../constants/payment.js";

export interface IPayment {
  orderId: Types.ObjectId;
  buyerId: Types.ObjectId;
  sellerId: Types.ObjectId;

  transactionId: string;
  amount: number;

  method: PaymentMethod;
  status: PaymentRecordStatus;

  /**
   * Raw or normalized gateway response.
   * Never store sensitive credentials or card information.
   */
  gatewayResponse: Record<string, unknown> | null;

  /**
   * Set only after successful server-side gateway verification.
   * Retained after refund to prevent another successful payment.
   */
  successfulAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export type ICreatePayment = Pick<
  IPayment,
  "orderId" | "buyerId" | "sellerId" | "transactionId" | "amount" | "method"
>;

export type IUpdatePayment = Partial<
  Pick<IPayment, "status" | "gatewayResponse" | "successfulAt">
>;
