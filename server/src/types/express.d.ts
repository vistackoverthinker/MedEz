import type { UserRole } from "@medez/shared";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: UserRole;
  clientId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      clientScopeId?: string;
    }
  }
}

export {};
