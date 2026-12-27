-- 20-day run, D-055: the receipt, invoice or transfer number finance gives when it marks a request to spend paid is kept on the request.
ALTER TABLE "spend_requests" ADD COLUMN IF NOT EXISTS "payment_reference" VARCHAR(120);
