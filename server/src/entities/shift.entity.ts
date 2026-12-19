import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { User } from './user.entity';

/** Кассовая смена: остаток наличных на начало, движения, пересчёт на конец */
@Entity('shifts')
@Index(['businessId', 'status'])
export class Shift {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column({ type: 'varchar', default: 'open' })
  status: 'open' | 'closed';

  @Column({ type: 'integer', nullable: true })
  openedBy: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'openedBy' })
  opener: User | null;

  /** Локальное время открытия YYYY-MM-DDTHH:mm:ss — сравнивается с paidAt чеков */
  @Column()
  openedLocal: string;

  @CreateDateColumn()
  openedAt: Date;

  @Column({ type: 'integer', default: 0 })
  openingCash: number;

  @Column({ type: 'integer', nullable: true })
  closedBy: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'closedBy' })
  closer: User | null;

  @Column({ type: 'varchar', nullable: true })
  closedLocal: string | null;

  /** Пересчитано фактически */
  @Column({ type: 'integer', nullable: true })
  closingCash: number | null;

  /** Должно было быть по расчёту системы */
  @Column({ type: 'integer', nullable: true })
  expectedCash: number | null;

  /** Итоги смены на момент закрытия (по способам оплаты, чеки, возвраты) */
  @Column({ type: 'simple-json', nullable: true })
  summary: Record<string, number> | null;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @OneToMany(() => CashMovement, (m) => m.shift)
  movements: CashMovement[];
}

/** Внесение или изъятие наличных в течение смены */
@Entity('cash_movements')
export class CashMovement {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Index()
  @Column()
  shiftId: number;

  @ManyToOne(() => Shift, (s) => s.movements, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shiftId' })
  shift: Shift;

  @Column({ type: 'varchar' })
  type: 'in' | 'out';

  @Column({ type: 'integer' })
  amount: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @Column({ type: 'integer', nullable: true })
  staffId: number | null;

  @Column()
  local: string;

  @CreateDateColumn()
  createdAt: Date;
}
