import {
  isValidObjectId,
  Types,
  type QueryFilter,
  type SortOrder,
} from "mongoose";

import { PUBLIC_STATUSES } from "../../constants/listing.js";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
} from "../../constants/order.js";
import { USER_ROLES } from "../../constants/roles.js";

import type { Request } from "express";
import type { IOrder } from "./order.interface.js";
import type { CreateOrderInput, OrderQuery } from "./order.validation.js";

import { AppError } from "../../utils/AppError.js";
import {
  buildPagination,
  searchRegex,
  skipFor,
} from "../../utils/pagination.js";

import { Listing } from "../listing/listing.model.js";
import { notify } from "../notification/notification.service.js";
import { Payment } from "../payment/payment.model.js";
import { User } from "../user/user.model.js";
import { Order } from "./order.model.js";

/**
 * Authenticated user shape comes from the Express Request augmentation.
 * No separate AuthUser interface is required.
 */
type OrderActor = NonNullable<Request["user"]>;

const ORDER_POPULATE = [
  {
    path: "buyerId",
    select: "name email phone",
  },
  {
    path: "sellerId",
    select: "name businessName email phone",
  },
];

/**
 * Prevent notification failures from making an already-completed
 * order operation appear unsuccessful.
 */
async function notifySafely(
  recipientId: string | Types.ObjectId,
  title: string,
  message: string,
  link: string,
): Promise<void> {
  try {
    await notify(recipientId.toString(), title, message, link);
  } catch {
    // Notification failure must not roll back or invalidate the order operation.
  }
}

/**
 * Creates an inclusive local-time date range.
 *
 * `from` includes the beginning of the selected day.
 * `to` includes the entire selected day.
 */
function buildOrderDateFilter(
  query: Pick<OrderQuery, "from" | "to">,
): QueryFilter<IOrder> {
  const dateFilter: {
    $gte?: Date;
    $lte?: Date;
  } = {};

  if (query.from) {
    const startDate = new Date(query.from);
    startDate.setHours(0, 0, 0, 0);
    dateFilter.$gte = startDate;
  }

  if (query.to) {
    const endDate = new Date(query.to);
    endDate.setHours(23, 59, 59, 999);
    dateFilter.$lte = endDate;
  }

  return Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
}

/**
 * Create an order from an existing public listing.
 *
 * Price, seller, title and image are always taken from the database.
 * Buyer-controlled data is limited to the listing ID and shipping address.
 */
export async function create(buyer: OrderActor, data: CreateOrderInput) {
  if (!isValidObjectId(data.listingId)) {
    throw new AppError(400, "Invalid listing ID");
  }

  const listing = await Listing.findOne({
    _id: data.listingId,
    status: { $in: PUBLIC_STATUSES },
    isDeleted: false,
  });

  if (!listing) {
    throw new AppError(409, "This listing is no longer available");
  }

  if (listing.sellerId.toString() === buyer.id) {
    throw new AppError(400, "You cannot buy your own listing");
  }

  const orderValues = {
    amount: listing.price,
    shippingAddress: data.shippingAddress,
    listingSnapshot: {
      title: listing.title,
      image: listing.images[0] ?? null,
    },
  };

  /**
   * Reuse only an unpaid or failed pending order.
   * A paid pending order must never have its shipping information
   * silently overwritten by a new checkout request.
   */
  const existingOrderFilter: QueryFilter<IOrder> = {
    buyerId: new Types.ObjectId(buyer.id),
    listingId: listing._id,
    status: ORDER_STATUSES.PENDING,
    paymentStatus: {
      $in: [PAYMENT_STATUSES.UNPAID, PAYMENT_STATUSES.FAILED],
    },
  };

  const existingOrder = await Order.findOneAndUpdate(
    existingOrderFilter,
    {
      $set: orderValues,
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (existingOrder) {
    return existingOrder;
  }

  return Order.create({
    ...orderValues,
    buyerId: buyer.id,
    sellerId: listing.sellerId,
    listingId: listing._id,
    status: ORDER_STATUSES.PENDING,
    paymentStatus: PAYMENT_STATUSES.UNPAID,
    timeline: [
      {
        status: ORDER_STATUSES.PENDING,
        at: new Date(),
      },
    ],
  });
}

/**
 * Shared order-list implementation.
 */
async function list(baseFilter: QueryFilter<IOrder>, query: OrderQuery) {
  const andFilters: QueryFilter<IOrder>[] = [baseFilter];

  if (query.status) {
    andFilters.push({ status: query.status });
  }

  if (query.paymentStatus) {
    andFilters.push({ paymentStatus: query.paymentStatus });
  }

  const dateFilter = buildOrderDateFilter(query);

  if (Object.keys(dateFilter).length > 0) {
    andFilters.push(dateFilter);
  }

  if (query.search) {
    const search = query.search.trim();

    if (isValidObjectId(search)) {
      andFilters.push({
        _id: new Types.ObjectId(search),
      });
    } else {
      const term = searchRegex(search);

      const matchingUserIds = (await User.distinct("_id", {
        $or: [{ name: term }, { email: term }, { businessName: term }],
      })) as Types.ObjectId[];

      andFilters.push({
        $or: [
          { buyerId: { $in: matchingUserIds } },
          { sellerId: { $in: matchingUserIds } },
        ],
      });
    }
  }

  const filter: QueryFilter<IOrder> = {
    $and: andFilters,
  };

  const sortDirection: SortOrder = query.sortOrder === "asc" ? 1 : -1;

  const sortOptions: Record<string, SortOrder> = {
    [query.sortBy]: sortDirection,
  };

  const [data, total] = await Promise.all([
    Order.find(filter)
      .populate(ORDER_POPULATE)
      .sort(sortOptions)
      .skip(skipFor(query))
      .limit(query.limit)
      .lean(),

    Order.countDocuments(filter),
  ]);

  return {
    data,
    pagination: buildPagination(query, total),
  };
}

/**
 * Buyer's purchase history.
 */
export function listPurchases(buyerId: string, query: OrderQuery) {
  return list({ buyerId }, query);
}

/**
 * Seller's sales history.
 *
 * Only paid or refunded orders are included.
 */
export function listSales(sellerId: string, query: OrderQuery) {
  return list(
    {
      sellerId,
      paymentStatus: {
        $in: [PAYMENT_STATUSES.PAID, PAYMENT_STATUSES.REFUNDED],
      },
    },
    query,
  );
}

/**
 * Admin order listing.
 */
export function listAll(query: OrderQuery) {
  return list({}, query);
}

/**
 * Get an order only when the authenticated user is authorized to view it.
 *
 * Return 404 for unauthorized access to avoid exposing order existence.
 */
export async function getOne(id: string, user: OrderActor) {
  if (!isValidObjectId(id)) {
    throw new AppError(404, "Order not found");
  }

  const order = await Order.findById(id).lean();

  if (!order) {
    throw new AppError(404, "Order not found");
  }

  const isAdmin = user.role === USER_ROLES.ADMIN;
  const isBuyer = order.buyerId.toString() === user.id;
  const isSeller = order.sellerId.toString() === user.id;

  if (!isAdmin && !isBuyer && !isSeller) {
    throw new AppError(404, "Order not found");
  }

  return Order.findById(id).populate(ORDER_POPULATE).lean();
}

/**
 * Retrieve an order and its successful payment record.
 */
export async function receipt(id: string, user: OrderActor) {
  const order = await getOne(id, user);

  const payment = await Payment.findOne({
    orderId: id,
    status: {
      $in: [PAYMENT_STATUSES.PAID, PAYMENT_STATUSES.REFUNDED],
    },
  })
    .select("transactionId amount method status createdAt")
    .lean();

  if (!payment) {
    throw new AppError(409, "A receipt is available only for paid orders");
  }

  return {
    order,
    payment,
  };
}

/**
 * Atomically transition an order.
 *
 * The MongoDB filter enforces ownership and the expected current state.
 * This prevents concurrent requests from applying the same transition
 * after the order has already moved to another state.
 */
async function transition(
  filter: QueryFilter<IOrder>,
  status: OrderStatus,
  errorMessage: string,
) {
  const order = await Order.findOneAndUpdate(
    filter,
    {
      $set: { status },
      $push: {
        timeline: {
          status,
          at: new Date(),
        },
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  ).lean<IOrder>();

  if (!order) {
    throw new AppError(409, errorMessage);
  }

  return order;
}

/**
 * Seller ships a confirmed and paid order.
 */
export async function ship(id: string, sellerId: string) {
  const order = await transition(
    {
      _id: id,
      sellerId,
      status: ORDER_STATUSES.CONFIRMED,
      paymentStatus: PAYMENT_STATUSES.PAID,
      refundLock: false,
    },
    ORDER_STATUSES.SHIPPED,
    "Only your confirmed, paid orders can be shipped",
  );

  await notifySafely(
    order.buyerId,
    "Order shipped",
    "Your order is on the way.",
    `/orders/${id}`,
  );

  return order;
}

/**
 * Buyer confirms receipt of a shipped order.
 *
 * Sellers cannot mark their own orders as delivered.
 */
export async function deliver(id: string, buyerId: string) {
  const order = await transition(
    {
      _id: id,
      buyerId,
      status: ORDER_STATUSES.SHIPPED,
      refundLock: false,
    },
    ORDER_STATUSES.DELIVERED,
    "Only your shipped orders can be marked as delivered",
  );

  await notifySafely(
    order.sellerId,
    "Order delivered",
    "The buyer has confirmed delivery of the order.",
    `/orders/${id}`,
  );

  return order;
}

/**
 * Buyer cancels an unpaid or failed pending order.
 */
export function cancel(id: string, buyerId: string) {
  return transition(
    {
      _id: id,
      buyerId,
      status: ORDER_STATUSES.PENDING,
      paymentStatus: {
        $in: [PAYMENT_STATUSES.UNPAID, PAYMENT_STATUSES.FAILED],
      },
      refundLock: false,
    },
    ORDER_STATUSES.CANCELLED,
    "Only unpaid pending orders can be cancelled",
  );
}

/**
 * Buyer submits a refund request.
 *
 * The request is accepted only once and locks further order transitions
 * while the refund is being reviewed.
 */
export async function requestRefund(
  id: string,
  buyerId: string,
  reason: string,
) {
  const refundFilter: QueryFilter<IOrder> = {
    _id: new Types.ObjectId(id),
    buyerId: new Types.ObjectId(buyerId),
    paymentStatus: PAYMENT_STATUSES.PAID,
    status: {
      $in: [
        ORDER_STATUSES.CONFIRMED,
        ORDER_STATUSES.SHIPPED,
        ORDER_STATUSES.DELIVERED,
      ],
    },
    refundLock: false,
    refundRequest: { $exists: false },
  };

  const order = await Order.findOneAndUpdate(
    refundFilter,
    {
      $set: {
        refundRequest: {
          reason,
          requestedAt: new Date(),
        },
        refundLock: true,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!order) {
    throw new AppError(409, "A refund cannot be requested for this order");
  }

  const adminIds = (await User.distinct("_id", {
    role: USER_ROLES.ADMIN,
    isBanned: false,
  })) as unknown as Array<string | Types.ObjectId>;

  await Promise.allSettled(
    adminIds.map((adminId) =>
      notifySafely(adminId, "Refund requested", reason, `/orders/${id}`),
    ),
  );

  return order;
}

/**
 * Admin processes a refund for an eligible order.
 */

import { refund as processPaymentRefund } from "../payment/payment.service.js";

/**
 * Admin processes a refund for an eligible order.
 */
export async function refund(id: string) {
  if (!isValidObjectId(id)) {
    throw new AppError(400, "Invalid order ID");
  }

  const order = await Order.findOne({
    _id: id,
    paymentStatus: PAYMENT_STATUSES.PAID,
    refundLock: true,
    refundRequest: { $exists: true },
    status: {
      $in: [
        ORDER_STATUSES.CONFIRMED,
        ORDER_STATUSES.SHIPPED,
        ORDER_STATUSES.DELIVERED,
      ],
    },
  });

  if (!order) {
    throw new AppError(409, "This order is not eligible for refund processing");
  }

  // Delegate actual refund processing to the payment module.
  return processPaymentRefund(id);
}

/* export async function refund(id: string) {
  if (!isValidObjectId(id)) {
    throw new AppError(400, "Invalid order ID");
  }

  const order = await Order.findById(id).lean<IOrder>();

  const eligibleStatuses: OrderStatus[] = [
    ORDER_STATUSES.CONFIRMED,
    ORDER_STATUSES.SHIPPED,
    ORDER_STATUSES.DELIVERED,
  ];

  if (
    !order ||
    order.paymentStatus !== PAYMENT_STATUSES.PAID ||
    !order.refundLock ||
    !order.refundRequest ||
    !eligibleStatuses.includes(order.status)
  ) {
    throw new AppError(409, "This order is not eligible for refund processing");
  }

  // Delegate actual refund processing to the payment module.
  return processPaymentRefund(id);
} */
