import { Body, Controller, Delete, Get, Module, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { CatalogItem, Category, ItemKind } from '../entities';
import { AuthUser, CurrentUser, Manager } from '../common/auth';
import { orFail } from '../common/util';
import { AuditService } from '../audit/audit.module';

export class CategoryDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(60) name?: string;
  @IsOptional() @IsIn(['service', 'product', 'membership']) kind?: ItemKind;
  @IsOptional() @IsInt() sort?: number;
}

export class ItemDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @IsIn(['service', 'product', 'membership']) kind?: ItemKind;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() categoryId?: number | null;
  @IsOptional() @IsString() description?: string;
  /** В копейках */
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(0) cost?: number;
  @IsOptional() @IsInt() @Min(0) @Max(24 * 60) duration?: number;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() stock?: number | null;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() sort?: number;
  /** Абонемент */
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(3660) validDays?: number | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(1000) visits?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(365) freezeDays?: number;
}

@Controller('catalog')
export class CatalogController {
  constructor(
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(CatalogItem) private readonly items: Repository<CatalogItem>,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async list(@CurrentUser() u: AuthUser) {
    const [categories, items] = await Promise.all([
      this.categories.find({ where: { businessId: u.bid }, order: { sort: 'ASC', id: 'ASC' } }),
      this.items.find({ where: { businessId: u.bid }, order: { sort: 'ASC', id: 'ASC' } }),
    ]);
    return { categories, items };
  }

  @Manager()
  @Post('categories')
  createCategory(@CurrentUser() u: AuthUser, @Body() dto: CategoryDto) {
    return this.categories.save(this.categories.create({ kind: 'service', name: 'Новая категория', ...dto, businessId: u.bid }));
  }

  @Manager()
  @Patch('categories/:id')
  async updateCategory(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CategoryDto) {
    const c = orFail(await this.categories.findOneBy({ id, businessId: u.bid }), 'Категория не найдена');
    return this.categories.save(Object.assign(c, dto));
  }

  @Manager()
  @Delete('categories/:id')
  async removeCategory(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    orFail(await this.categories.findOneBy({ id, businessId: u.bid }), 'Категория не найдена');
    await this.items.update({ businessId: u.bid, categoryId: id }, { categoryId: null });
    await this.categories.delete({ id, businessId: u.bid });
    return { ok: true };
  }

  @Manager()
  @Post('items')
  createItem(@CurrentUser() u: AuthUser, @Body() dto: ItemDto) {
    return this.items.save(this.items.create({ kind: 'service', name: 'Новая позиция', ...dto, businessId: u.bid }));
  }

  @Manager()
  @Patch('items/:id')
  async updateItem(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ItemDto) {
    const it = orFail(await this.items.findOneBy({ id, businessId: u.bid }), 'Позиция не найдена');
    const oldPrice = it.price;
    const saved = await this.items.save(Object.assign(it, dto));
    if (dto.price !== undefined && dto.price !== oldPrice) {
      await this.audit.log(u, 'item.price', 'item', id, { name: it.name, old: oldPrice, new: dto.price });
    }
    return saved;
  }

  /** Позиция скрывается, а не удаляется: на неё ссылаются старые чеки */
  @Manager()
  @Delete('items/:id')
  async removeItem(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const it = orFail(await this.items.findOneBy({ id, businessId: u.bid }), 'Позиция не найдена');
    it.active = false;
    await this.items.save(it);
    await this.audit.log(u, 'item.hide', 'item', id, { name: it.name });
    return { ok: true };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Category, CatalogItem])],
  controllers: [CatalogController],
})
export class CatalogModule {}
