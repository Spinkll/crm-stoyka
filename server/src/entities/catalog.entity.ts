import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** service — услуга со временем, product — товар/блюдо, membership — абонемент */
export type ItemKind = 'service' | 'product' | 'membership';

@Entity('categories')
export class Category {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column()
  businessId: number;

  @Column()
  name: string;

  @Column({ type: 'varchar', default: 'service' })
  kind: ItemKind;

  @Column({ type: 'integer', default: 0 })
  sort: number;
}

/** Позиция каталога: услуга (со временем) или товар/блюдо (с остатком). Все суммы в копейках. */
@Entity('catalog_items')
export class CatalogItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column()
  businessId: number;

  @Column({ type: 'integer', nullable: true })
  categoryId: number | null;

  @Column({ type: 'varchar', default: 'service' })
  kind: ItemKind;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'integer', default: 0 })
  price: number;

  /** Себестоимость */
  @Column({ type: 'integer', default: 0 })
  cost: number;

  /** Длительность услуги, минут */
  @Column({ type: 'integer', default: 0 })
  duration: number;

  /** Остаток на складе. null — не отслеживается. */
  @Column({ type: 'integer', nullable: true })
  stock: number | null;

  /** Абонемент: срок действия в днях */
  @Column({ type: 'integer', nullable: true })
  validDays: number | null;

  /** Абонемент: количество посещений. null — безлимит */
  @Column({ type: 'integer', nullable: true })
  visits: number | null;

  /** Абонемент: сколько дней можно заморозить */
  @Column({ type: 'integer', default: 0 })
  freezeDays: number;

  @Column({ default: true })
  active: boolean;

  @Column({ type: 'integer', default: 0 })
  sort: number;
}
