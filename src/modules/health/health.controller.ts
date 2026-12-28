import type { Request, Response } from "express";
import { getDatabaseStatus } from "../../config/db.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";

const checkHealth = catchAsync(
  async (
    _req: Request & { requestId?: string },
    res: Response,
  ): Promise<void> => {
    const db = getDatabaseStatus();

    if (!db.isConnected) {
      res.status(503).json({
        success: false,
        message: "Service unavailable: database disconnected",
        error: {
          code: ERROR_CODES.SERVICE_UNAVAILABLE,
          requestId: _req.requestId ?? "unknown",
        },
        data: {
          status: "DOWN",
          database: db.status,
          timestamp: new Date().toISOString(),
        },
      });

      return;
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Service is healthy",
      data: {
        status: "UP",
        database: db.status,
        timestamp: new Date().toISOString(),
      },
    });
  },
);

export const HealthController = {
  checkHealth,
};
