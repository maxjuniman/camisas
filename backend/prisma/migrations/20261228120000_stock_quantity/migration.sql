-- Os tamanhos já marcados como pronta entrega começam com 1 peça, para não sumirem do site.
ALTER TABLE "ProductStockSize" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "ProductStockSize" ALTER COLUMN "quantity" SET DEFAULT 0;
