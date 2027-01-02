import type { Types } from "mongoose";
import type { OrderStatus, PaymentStatus } from "../../constants/order.js";

export interface IOrderListingSnapshot {
  title: string;
  image: string | null;
}

export interface IShippingAddress {
  name: string;
  phone: string;
  address: string;
  city: string;
}

export interface IRefundRequest {
  reason: string;
  requestedAt: Date;
}

export interface IOrderTimeline {
  status: OrderStatus;
  at: Date;
}

export interface IOrder {
  buyerId: Types.ObjectId;
  sellerId: Types.ObjectId;
  listingId: Types.ObjectId;

  listingSnapshot: IOrderListingSnapshot;

  amount: number;

  status: OrderStatus;
  paymentStatus: PaymentStatus;

  shippingAddress: IShippingAddress;

  refundRequest?: IRefundRequest;
  refundLock: boolean;

  timeline: IOrderTimeline[];

  createdAt: Date;
  updatedAt: Date;
}

/**
 * Buyer-submitted order information.
 * Identity, price, snapshot, and initial statuses are server-controlled.
 */
export type ICreateOrder = Pick<IOrder, "listingId" | "shippingAddress">;

/**
 * Order status and payment status are managed through dedicated
 * service operations, not general buyer updates.
 */
export type IUpdateOrderStatus = Pick<IOrder, "status">;

export type ICreateRefundRequest = Pick<IRefundRequest, "reason">;
