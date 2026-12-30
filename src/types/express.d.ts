import type { SellerStatus, UserRole } from "../constants/roles.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        name: string;
        email: string;
        phone: string | null;
        profileImage: string | null;
        role: UserRole;
        sellerStatus: SellerStatus | null;
        isBanned: boolean;
      };
    }
  }
}

export {};
