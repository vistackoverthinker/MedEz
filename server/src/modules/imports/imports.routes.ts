import { Router, type Request, type Response } from "express";
import multer from "multer";
import { validateCsvImportRequestSchema, type ValidateCsvImportRequest } from "@medez/shared";
import { validateBody } from "../../middleware/validate.js";
import { AppError } from "../../utils/errors.js";
import {
  confirmStagedCsvImport,
  generateImportErrorReportCsv,
  listCsvImportHistory,
  stageUploadedCsv,
  validateStagedCsv
} from "./imports.service.js";

export function createImportsRouter(uploadDir: string, maxCsvFileSizeMb: number) {
  const router = Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxCsvFileSizeMb * 1024 * 1024
    },
    fileFilter: (_req, file, cb) => {
      const isCsvExt = file.originalname.toLowerCase().endsWith(".csv");
      const allowedMimes = ["text/csv", "application/csv", "application/vnd.ms-excel", "text/plain"];
      if (!isCsvExt && !allowedMimes.includes(file.mimetype)) {
        cb(new AppError(400, "INVALID_FILE_TYPE", "Only .csv files are accepted"));
        return;
      }
      cb(null, true);
    }
  });

  router.get("/", async (req: Request, res: Response) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const result = await listCsvImportHistory(page, limit);
    res.status(200).json(result);
  });

  router.post("/upload", upload.single("file"), async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError(400, "FILE_REQUIRED", "CSV file is required (field name: file)");
    }

    const staged = await stageUploadedCsv({
      originalFileName: req.file.originalname,
      buffer: req.file.buffer,
      uploadDir,
      actor: req.user!,
      meta: {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
      }
    });

    res.status(201).json(staged);
  });

  router.post(
    "/:id/validate",
    validateBody(validateCsvImportRequestSchema),
    async (req: Request, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await validateStagedCsv(id ?? "", req.body as ValidateCsvImportRequest);
      res.status(200).json(result);
    }
  );

  router.get("/:id/errors.csv", async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const report = await generateImportErrorReportCsv(id ?? "");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${report.fileName}"`);
    res.status(200).send(report.csv);
  });

  router.post("/:id/confirm", async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const committed = await confirmStagedCsvImport(id ?? "", req.user!, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });
    res.status(200).json({ importRecord: committed });
  });

  return router;
}
