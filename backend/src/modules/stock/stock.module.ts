import { Body, Controller, Delete, Get, Module, NotFoundException, Param, Put, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsInt, IsUUID, Max, Min, ValidateNested } from 'class-validator';
import { productInclude, serializeProduct } from '../../common/serialize';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class StockItemDto {
  @IsUUID()
  sizeId!: string;

  @IsInt()
  @Min(0)
  @Max(9999)
  quantity!: number;
}

class SaveStockDto {
  @IsArray()
  @ArrayUnique((item: StockItemDto) => item.sizeId)
  @ValidateNested({ each: true })
  @Type(() => StockItemDto)
  items!: StockItemDto[];
}

@Controller('admin/stock')
@UseGuards(JwtAuthGuard)
export class StockController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const rows = await this.prisma.product.findMany({
      where: { OR: [{ readyToShip: true }, { stockSizes: { some: {} } }] },
      include: productInclude,
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => ({
      ...serializeProduct(row),
      quantities: Object.fromEntries(row.stockSizes.map((item) => [item.sizeId, item.quantity])),
    }));
  }

  @Put(':id')
  async save(@Param('id') id: string, @Body() dto: SaveStockDto) {
    await this.assertProduct(id);
    await this.prisma.$transaction([
      this.prisma.productStockSize.deleteMany({ where: { productId: id } }),
      this.prisma.productStockSize.createMany({
        data: dto.items.map((item) => ({ productId: id, sizeId: item.sizeId, quantity: item.quantity })),
      }),
      this.prisma.product.update({
        where: { id },
        data: { readyToShip: dto.items.some((item) => item.quantity > 0) },
      }),
    ]);
    return { ok: true };
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.assertProduct(id);
    await this.prisma.$transaction([
      this.prisma.productStockSize.deleteMany({ where: { productId: id } }),
      this.prisma.product.update({ where: { id }, data: { readyToShip: false } }),
    ]);
    return { ok: true };
  }

  private async assertProduct(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) throw new NotFoundException('Produto não encontrado.');
  }
}

@Module({ controllers: [StockController] })
export class StockModule {}
