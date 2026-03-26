declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: number;
        username: string;
      };
    }
  }
}

export {};
