-- An amount an office handles is kept in minor units (kobo, cents). A 32-bit column holds no more than about ₦21 million,
-- so ₦92,500,000 (9,250,000,000 kobo) could not be saved. Both money columns are 64-bit now.
ALTER TABLE "reported_figures" ALTER COLUMN "minor_units" SET DATA TYPE BIGINT;
ALTER TABLE "differences" ALTER COLUMN "minor_units" SET DATA TYPE BIGINT;
