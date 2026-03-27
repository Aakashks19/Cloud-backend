import jwt from "jsonwebtoken";
import { User } from "../models/User.js";

export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    const [, token] = header.split(" ");
    if (!token) {
      const err = new Error("Missing auth token");
      err.statusCode = 401;
      throw err;
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      const err = new Error("Server misconfigured (JWT_SECRET)");
      err.statusCode = 500;
      throw err;
    }
    const payload = jwt.verify(token, secret);
    const user = await User.findById(payload.sub).lean();
    if (!user) {
      const err = new Error("Invalid auth token");
      err.statusCode = 401;
      throw err;
    }
    req.user = { id: String(user._id), email: user.email, name: user.name };
    next();
  } catch {
    const err = new Error("Unauthorized");
    err.statusCode = 401;
    next(err);
  }
}

