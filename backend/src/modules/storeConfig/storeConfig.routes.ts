import { Router } from "express";
import { getStoreConfig } from "./storeConfig.controller.js";

export const storeConfigRouter = Router();

// Read-only public store configuration status; no public mutation routes exist.
storeConfigRouter.get("/", getStoreConfig);
