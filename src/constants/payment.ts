export const PAYMENT_METHODS = {
  SSLCOMMERZ: "sslcommerz",
} as const;

export type PaymentMethod =
  (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const PAYMENT_RECORD_STATUSES = {
  PENDING: "pending",
  PAID: "paid",
  FAILED: "failed",
  REFUNDED: "refunded",
} as const;

export type PaymentRecordStatus =
  (typeof PAYMENT_RECORD_STATUSES)[keyof typeof PAYMENT_RECORD_STATUSES];

export const PAYMENT_RECORD_STATUS_VALUES = Object.values(
  PAYMENT_RECORD_STATUSES,
);

export const PAYMENT_METHOD_VALUES = Object.values(PAYMENT_METHODS);
