import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/User.js";

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(200)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200)
});

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("Missing JWT_SECRET");
  return jwt.sign(
    { sub: String(user._id), email: user.email, name: user.name },
    secret,
    { expiresIn: "7d" }
  );
}

authRouter.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error("Invalid input");
      err.statusCode = 400;
      err.details = parsed.error.flatten();
      throw err;
    }

    const { name, email, password } = parsed.data;
    const emailLower = email.toLowerCase();
    const existing = await User.findOne({ email: emailLower }).lean();
    if (existing) {
      const err = new Error("Email already registered");
      err.statusCode = 409;
      throw err;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email: emailLower, passwordHash });
    const token = signToken(user);
    res.json({ token, user: { id: String(user._id), name: user.name, email: user.email } });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error("Invalid input");
      err.statusCode = 400;
      err.details = parsed.error.flatten();
      throw err;
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      const err = new Error("Invalid email or password");
      err.statusCode = 401;
      throw err;
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      const err = new Error("Invalid email or password");
      err.statusCode = 401;
      throw err;
    }
    const token = signToken(user);
    res.json({ token, user: { id: String(user._id), name: user.name, email: user.email } });
  } catch (e) {
    next(e);
  }
});

