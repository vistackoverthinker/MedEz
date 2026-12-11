import { Router, type Request, type Response } from "express";
import {
  cancelInvoiceSchema,
  generateInvoiceSchema,
  invoiceListQuerySchema,
  recordPaymentSchema,
  type CancelInvoiceInput,
  type GenerateInvoiceInput,
  type InvoiceListQuery,
  type RecordPaymentInput
} from "@medez/shared";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import { renderInvoicePdfBuffer } from "./invoicePdf.js";
import {
  cancelInvoiceWithCreditNote,
  generateInvoiceForOrder,
  getInvoiceDetail,
  listInvoices,
  recordInvoicePayment
} from "./invoices.service.js";

function paramString(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function createAdminInvoicesRouter() {
  const router = Router();

  router.get("/", validateQuery(invoiceListQuerySchema), async (_req: Request, res: Response) => {
    const query = res.locals.validatedQuery as InvoiceListQuery;
    const result = await listInvoices(query);
    res.status(200).json(result);
  });

  router.post(
    "/from-order",
    validateBody(generateInvoiceSchema),
    async (req: Request, res: Response) => {
      const input = req.body as GenerateInvoiceInput;
      const invoice = await generateInvoiceForOrder(
        input.orderId,
        req.user!,
        { ipAddress: req.ip, userAgent: req.get("user-agent") },
        input.notes
      );
      res.status(201).json({ invoice });
    }
  );

  router.get("/:id", async (req: Request, res: Response) => {
    const invoice = await getInvoiceDetail(paramString(req.params.id));
    res.status(200).json({ invoice });
  });

  router.get("/:id/pdf", async (req: Request, res: Response) => {
    const invoice = await getInvoiceDetail(paramString(req.params.id));
    const pdf = await renderInvoicePdfBuffer(invoice);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    res.status(200).send(pdf);
  });

  router.post(
    "/:id/payments",
    validateBody(recordPaymentSchema),
    async (req: Request, res: Response) => {
      const invoice = await recordInvoicePayment(
        paramString(req.params.id),
        req.body as RecordPaymentInput,
        req.user!,
        { ipAddress: req.ip, userAgent: req.get("user-agent") }
      );
      res.status(200).json({ invoice });
    }
  );

  router.post(
    "/:id/cancel",
    validateBody(cancelInvoiceSchema),
    async (req: Request, res: Response) => {
      const invoice = await cancelInvoiceWithCreditNote(
        paramString(req.params.id),
        req.body as CancelInvoiceInput,
        req.user!,
        { ipAddress: req.ip, userAgent: req.get("user-agent") }
      );
      res.status(200).json({ invoice });
    }
  );

  return router;
}

export function createPortalInvoicesRouter() {
  const router = Router();

  router.get("/", validateQuery(invoiceListQuerySchema), async (req: Request, res: Response) => {
    const query = res.locals.validatedQuery as InvoiceListQuery;
    const result = await listInvoices(query, req.clientScopeId!);
    res.status(200).json(result);
  });

  router.get("/:id", async (req: Request, res: Response) => {
    const invoice = await getInvoiceDetail(paramString(req.params.id), req.clientScopeId!);
    res.status(200).json({ invoice });
  });

  router.get("/:id/pdf", async (req: Request, res: Response) => {
    const invoice = await getInvoiceDetail(paramString(req.params.id), req.clientScopeId!);
    const pdf = await renderInvoicePdfBuffer(invoice);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    res.status(200).send(pdf);
  });

  return router;
}
