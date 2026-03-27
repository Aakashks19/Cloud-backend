import { Router } from "express";
import { authRouter } from "./auth.js";
import { filesRouter } from "./files.js";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/", filesRouter);

