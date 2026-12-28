import cors, { type CorsOptions } from "cors";
import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import helmet from "helmet";
import env from "./config/env.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";
import { notFoundHandler } from "./middlewares/notFoundHandler.js";
import { requestIdMiddleware } from "./middlewares/requestId.js";
import router from "./routes/index.js";
import { sendResponse } from "./utils/sendResponse.js";

// const corsOptions: CorsOptions = {
//   origin: (origin, callback) => {
//     // Allow non-browser clients (curl, Postman, server-to-server) and allow-listed origins
//     if (!origin || env.CORS_ORIGINS.includes(origin)) {
//       callback(null, true);
//       return;
//     }
//     callback(new AppError(403, 'Origin not allowed by CORS', ERROR_CODES.FORBIDDEN));
//   },
//   credentials: true,
//   methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
//   allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'Idempotency-Key'],
// };

const app: Application = express();
const corsOptions: CorsOptions = {
  origin: "*",
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Request-Id",
    "Idempotency-Key",
  ],
};
if (env.TRUST_PROXY) {
  app.set("trust proxy", 1);
}

app.use(requestIdMiddleware);
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));

app.get("/", (_req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: 200,
    message: "PhirePawa API is running",
    data: {
      service: "phirepawa-api",
      version: "v1",
      environment: env.NODE_ENV,
    },
  });
});

app.use("/api/v1", router);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
