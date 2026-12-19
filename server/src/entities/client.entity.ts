import { BeforeInsert, BeforeUpdate, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('clients')
@Index(['businessId', 'phone'])
export class Client {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column()
  businessId: number;

  @Column()
  name: string;

  @Column({ type: 'varchar', nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', nullable: true })
  email: string | null;

  /** YYYY-MM-DD */
  @Column({ type: 'varchar', nullable: true })
  birthday: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'simple-json' })
  tags: string[];

  /** Откуда пришёл: walk-in, online, phone, instagram, referral */
  @Column({ type: 'varchar', default: 'walk-in' })
  source: string;

  /** Бонусный баланс, в копейках */
  @Column({ type: 'integer', default: 0 })
  bonusBalance: number;

  /** Персональная скидка, % */
  @Column({ type: 'integer', default: 0 })
  discountPercent: number;

  @Column({ type: 'integer', default: 0 })
  visits: number;

  /** Сумма всех оплаченных чеков, в копейках */
  @Column({ type: 'integer', default: 0 })
  totalSpent: number;

  /** YYYY-MM-DD */
  @Column({ type: 'varchar', nullable: true })
  lastVisit: string | null;

  /** Строка для поиска в нижнем регистре (SQLite не умеет регистронезависимо искать кириллицу) */
  @Column({ type: 'text', default: '', select: false })
  search: string;

  @CreateDateColumn()
  createdAt: Date;

  @BeforeInsert()
  @BeforeUpdate()
  updateSearch() {
    this.search = [this.name, this.email, this.phone].filter(Boolean).join(' ').toLowerCase();
  }
}
