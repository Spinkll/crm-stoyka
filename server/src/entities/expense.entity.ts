import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Категории расходов. Подписи переводятся на фронтенде. */
export const EXPENSE_CATEGORIES = ['rent', 'salary', 'supplies', 'utilities', 'marketing', 'equipment', 'taxes', 'other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** Расход заведения. Сумма в копейках, дата — локальная дата заведения. */
@Entity('expenses')
@Index(['businessId', 'date'])
export class Expense {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column()
  date: string;

  @Column({ type: 'varchar', default: 'other' })
  category: ExpenseCategory;

  @Column({ type: 'integer' })
  amount: number;

  /** cash | card | transfer */
  @Column({ type: 'varchar', default: 'cash' })
  method: string;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @Column({ type: 'integer', nullable: true })
  staffId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
